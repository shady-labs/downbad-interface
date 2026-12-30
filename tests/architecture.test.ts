// Source layout rules that keep the codebase TypeScript-only and the UI layers independent.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, posix, sep } from 'node:path';
import { format } from 'prettier';
import { parsers } from 'prettier/plugins/typescript';
import test from 'node:test';
import { built } from './helpers.ts';

const files = (root: string) =>
  readdirSync(root, { recursive: true, encoding: 'utf8' }).map((path) =>
    path.split(sep).join('/'),
  );

test('source, scripts and tests contain no JavaScript files', () => {
  for (const root of ['src', 'scripts', 'tests']) {
    for (const file of files(root))
      assert.doesNotMatch(file, /\.[cm]?jsx?$/i, root + '/' + file);
  }
});

type SourceFacts = {
  imports: string[];
  explicitAny: boolean;
  reexports: boolean;
  directFetch: boolean;
  opaqueImport: boolean;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function literal(value: unknown): string | null {
  return record(value) && typeof value.value === 'string' ? value.value : null;
}

async function sourceFacts(
  source: string,
  filepath: string,
): Promise<SourceFacts> {
  const facts: SourceFacts = {
    imports: [],
    explicitAny: false,
    reexports: false,
    directFetch: false,
    opaqueImport: false,
  };
  function visit(value: unknown) {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!record(value)) return;
    const type = value.type;
    if (type === 'TSAnyKeyword') facts.explicitAny = true;
    if (
      type === 'ExportAllDeclaration' ||
      (type === 'ExportNamedDeclaration' && value.source)
    )
      facts.reexports = true;
    if (type === 'CallExpression' && record(value.callee)) {
      const callee = value.callee;
      if (
        callee.name === 'fetch' ||
        (record(callee.object) &&
          ['globalThis', 'window', 'self'].includes(
            String(callee.object.name),
          ) &&
          record(callee.property) &&
          (callee.property.name === 'fetch' ||
            literal(callee.property) === 'fetch'))
      )
        facts.directFetch = true;
    }
    const dependency =
      type === 'ImportDeclaration' ||
      type === 'ImportExpression' ||
      type === 'ExportAllDeclaration' ||
      type === 'ExportNamedDeclaration'
        ? literal(value.source)
        : type === 'TSImportType'
          ? literal(value.source)
          : null;
    if (dependency) facts.imports.push(dependency);
    if (type === 'ImportExpression' && !dependency) facts.opaqueImport = true;
    Object.values(value).forEach(visit);
  }
  // Reuse the pinned formatter's actual TypeScript parser, including type-only
  // and dynamic imports. Do not guess dependencies from comments or strings.
  await format(source, {
    filepath,
    parser: 'typescript',
    plugins: [
      {
        parsers: {
          typescript: {
            ...parsers.typescript,
            async parse(text, options) {
              const ast: unknown = await parsers.typescript.parse(
                text,
                options,
              );
              visit(ast);
              return ast;
            },
          },
        },
      },
    ],
  });
  return facts;
}

const lowerLayers: Record<string, readonly string[]> = {
  shared: ['shared'],
  ui: ['ui', 'shared'],
  components: ['components', 'ui', 'shared'],
  pages: ['pages', 'components', 'ui', 'shared'],
  // The public site: landing page, radar, docs and changelog.
  landing: ['landing', 'components', 'ui', 'shared'],
  entries: ['entries', 'landing', 'pages', 'components', 'ui', 'shared'],
  // The server reads only the Markdown guides from the public site.
  server: ['server', 'shared', 'entries', 'landing'],
};

function assertFlow(graph: ReadonlyMap<string, readonly string[]>) {
  const active = new Set<string>();
  const done = new Set<string>();
  function walk(file: string, trail: string[]) {
    assert.ok(
      !active.has(file),
      'Circular flow: ' + [...trail, file].join(' → '),
    );
    if (done.has(file)) return;
    active.add(file);
    const layer = file.split('/')[1] ?? '';
    for (const dependency of graph.get(file) ?? []) {
      const target = dependency.split('/')[1] ?? '';
      const allowed = file === 'src/index.ts' ? ['server'] : lowerLayers[layer];
      assert.ok(
        allowed?.includes(target),
        'Upward dependency: ' + file + ' → ' + dependency,
      );
      walk(dependency, [...trail, file]);
    }
    active.delete(file);
    done.add(file);
  }
  for (const file of graph.keys()) walk(file, []);
}

test('all source follows one acyclic dependency direction with typed boundaries', async () => {
  const paths = files('src')
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => 'src/' + file);
  const available = new Set(paths);
  const graph = new Map<string, string[]>();
  for (const file of paths) {
    const facts = await sourceFacts(readFileSync(file, 'utf8'), file);
    assert.equal(facts.explicitAny, false, file + ' declares any');
    assert.equal(
      facts.opaqueImport,
      false,
      file + ' hides a dependency in a computed import',
    );
    assert.equal(
      facts.reexports,
      false,
      file + ' hides ownership behind a re-export',
    );
    if (!file.startsWith('src/server/') && file !== 'src/shared/http.ts')
      assert.equal(
        facts.directFetch,
        false,
        file + ' bypasses the request boundary',
      );
    const dependencies: string[] = [];
    for (const specifier of facts.imports) {
      assert.doesNotMatch(
        specifier,
        /^(?:pg|@supabase\/)/,
        file + ' owns no database access',
      );
      const target =
        specifier === '#render'
          ? 'src/entries/render.tsx'
          : specifier.startsWith('.')
            ? posix.normalize(posix.join(posix.dirname(file), specifier))
            : null;
      if (!target) continue;
      assert.ok(
        !target.startsWith('../') && existsSync(target),
        file + ' imports missing/outside source ' + target,
      );
      if (/\.tsx?$/.test(target)) {
        assert.ok(
          available.has(target),
          file + ' imports a noncanonical TypeScript path ' + target,
        );
        dependencies.push(target);
      }
    }
    graph.set(file, dependencies);
  }
  assertFlow(graph);
});

test('flow checks reject cycles, upward imports and hidden or untyped dependencies', async () => {
  assert.throws(
    () =>
      assertFlow(
        new Map([
          ['src/pages/a.ts', ['src/pages/b.ts']],
          ['src/pages/b.ts', ['src/pages/a.ts']],
        ]),
      ),
    /Circular flow/,
  );
  assert.throws(
    () =>
      assertFlow(
        new Map([
          ['src/shared/model.ts', ['src/components/View.tsx']],
          ['src/components/View.tsx', []],
        ]),
      ),
    /Upward dependency/,
  );
  const facts = await sourceFacts(
    "// import './not-code.ts'\nimport type { X } from './model.ts';\ntype T = import('./types.ts').Value;\nconst request = import('./service.ts');\nconst opaque = import(selected);\nconst value: any = null;\nwindow.fetch('/unscoped');\nexport * from './hidden.ts';",
    'fixture.ts',
  );
  assert.deepEqual(facts.imports, [
    './model.ts',
    './types.ts',
    './service.ts',
    './hidden.ts',
  ]);
  assert.equal(facts.explicitAny, true);
  assert.equal(facts.reexports, true);
  assert.equal(facts.directFetch, true);
  assert.equal(facts.opaqueImport, true);
});

function git(...args: string[]) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function reviewBase(): string {
  const provided = process.env.PNINEFIVE_REVIEW_BASE;
  if (provided) {
    assert.match(
      provided,
      /^[a-f0-9]{40}$/,
      'Review base must be a complete commit SHA',
    );
    git('cat-file', '-e', provided + '^{commit}');
    return provided;
  }
  // A pushed branch compares with its upstream; an unpushed one with where it
  // left master, so every commit on the branch is reviewed, not only the last.
  for (const ref of ['@{upstream}', 'origin/master']) {
    try {
      return git('merge-base', 'HEAD', ref);
    } catch {
      continue;
    }
  }
  return git('rev-parse', '--verify', 'HEAD^');
}

function assertAdditions(
  additions: readonly string[],
  reasons: ReadonlyMap<string, readonly [string, string]>,
  untracked: ReadonlySet<string> = new Set(),
) {
  for (const path of additions) {
    const reason = reasons.get(path);
    assert.ok(
      reason &&
        reason.every((text) => text && !/^(?:todo|tbd|n\/a|none)$/i.test(text)),
      path +
        (untracked.has(path)
          ? ' is untracked: commit it with a purpose row in ai/README.md, or move scratch files to a temporary directory'
          : ': document its purpose and why an existing owner cannot contain it in ai/README.md'),
    );
  }
}

test('file review rejects missing, placeholder and folder-only explanations', () => {
  const reasons = new Map<string, readonly [string, string]>([
    [
      'src/feature/',
      ['Feature ownership', 'A cohesive new workflow needs an owner'],
    ],
    ['src/feature/model.ts', ['TODO', 'TBD']],
  ]);
  assert.throws(
    () => assertAdditions(['src/feature/view.tsx'], reasons),
    /view.tsx/,
  );
  assert.throws(
    () => assertAdditions(['src/feature/model.ts'], reasons),
    /model.ts/,
  );
  assert.doesNotThrow(() => assertAdditions(['src/feature/'], reasons));
  assert.throws(
    () => assertAdditions(['notes.md'], reasons, new Set(['notes.md'])),
    /notes.md is untracked: .*temporary directory/,
  );
});

test('every added file and folder has a concrete purpose and reuse justification', () => {
  const base = reviewBase();
  const previous = new Set(
    git('ls-tree', '-z', '-r', '--name-only', base).split('\0').filter(Boolean),
  );
  const current = git(
    'ls-files',
    '-z',
    '--cached',
    '--others',
    '--exclude-standard',
  )
    .split('\0')
    .filter((file) => file && existsSync(file));
  const untracked = new Set(
    git('ls-files', '-z', '--others', '--exclude-standard')
      .split('\0')
      .filter(Boolean),
  );
  const reasons = new Map<string, [string, string]>();
  const guidance = readFileSync('ai/README.md', 'utf8');
  for (const row of guidance.matchAll(
    /^\|\s*`([^`]+)`\s*\|([^|]+)\|([^|]+)\|/gm,
  )) {
    const [, path, purpose, reuse] = row;
    if (path && purpose && reuse)
      reasons.set(path, [purpose.trim(), reuse.trim()]);
  }
  const directories = (paths: Iterable<string>) => {
    const result = new Set<string>();
    for (const path of paths) {
      let parent = dirname(path).split(sep).join('/');
      while (parent !== '.') {
        result.add(parent + '/');
        parent = posix.dirname(parent);
      }
    }
    return result;
  };
  const oldDirectories = directories(previous);
  const additions = [
    ...current.filter((path) => !previous.has(path)),
    ...[...directories(current)].filter((path) => !oldDirectories.has(path)),
  ];
  assertAdditions(additions, reasons, untracked);
});

test('the theme initializer can run as a classic script before hydration', () => {
  const source = readFileSync('public' + built('theme-init.js'), 'utf8');
  assert.doesNotMatch(source, /\b(import|export)\b/);
});

test('standalone scripts load without shared app chunks', () => {
  for (const name of ['guide', 'analytics', 'delhi']) {
    assert.doesNotMatch(
      readFileSync('public' + built(name + '.js'), 'utf8'),
      /\.\/chunks\//,
      name,
    );
  }
});

test('interactive product charts share the same inspection controls', () => {
  for (const file of [
    'landing/radar/RadarChart',
    'pages/status/Status',
    'pages/dashboard/monitors/MonitorAnalytics',
    'pages/dashboard/infrastructure/ServerMetrics',
  ]) {
    const source = readFileSync('src/' + file + '.tsx', 'utf8');
    assert.ok(source.includes('components/Chart'), file);
    assert.doesNotMatch(source, /<title>|onPointerMove=/);
  }
});

test('Tailwind output never redefines design tokens', () => {
  // A theme key named like a token (e.g. --radius-panel) emits `--x: var(--x)` at :root and blanks the token.
  // Tailwind's own --tw-* registrations are fine.
  const css = readFileSync('public' + built('tailwind.css'), 'utf8');
  assert.doesNotMatch(css, /:root/);
});

test('Vercel deploys master and opted-in preview branches', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.deepEqual(config.git.deploymentEnabled, {
    '**': false,
    master: false,
    'preview/*': true,
  });
});
