// Builds browser assets into public/assets and the server renderer into dist/render.js.
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import { build, type BuildOptions, type Plugin } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const shared: BuildOptions = {
  absWorkingDir: root,
  bundle: true,
  logLevel: 'info',
};

// Compiles tailwind.css into the utilities that the UI source actually uses.
const tailwind: Plugin = {
  name: 'tailwind',
  setup(build) {
    build.onLoad({ filter: /[\\/]tailwind\.css$/ }, async ({ path }) => {
      const base = fileURLToPath(new URL('../src/shared/', import.meta.url));
      const compiler = await compile(await readFile(path, 'utf8'), {
        base,
        from: path,
        onDependency: () => {},
      });
      const scanner = new Scanner({ sources: compiler.sources });
      return { contents: compiler.build(scanner.scan()), loader: 'css' };
    });
  },
};

// Both directories contain generated output only. Discard old chunks before rebuilding.
await Promise.all(
  ['public/assets', 'dist'].map((path) =>
    rm(root + path, { recursive: true, force: true }),
  ),
);

const app = client();
await Promise.all([
  // The pre-paint theme script must run synchronously without module imports.
  build({
    ...shared,
    entryPoints: ['src/entries/theme-init.ts'],
    outfile: 'public/assets/theme-init.js',
    format: 'iife',
    minify: true,
  }),
  // Keep tiny standalone scripts out of React's split graph. Otherwise even a
  // shared constant can add a network request to every dashboard load.
  build({
    ...shared,
    entryPoints: {
      guide: 'src/entries/guide.ts',
      delhi: 'src/entries/delhi.ts',
      analytics: 'src/entries/analytics.ts',
    },
    outdir: 'public/assets',
    format: 'esm',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
  app,
]);

// The browser only finds a chunk after it has downloaded the file that imports
// it, so a page would wait for several round trips before it can hydrate. List
// every chunk each page needs so the renderer can preload them in parallel.
const { outputs } = (await app).metafile;
const output = (entry: string) =>
  Object.keys(outputs).find((file) => outputs[file]?.entryPoint === entry);
function closure(file: string | undefined, found = new Set<string>()) {
  if (!file || found.has(file)) return found;
  found.add(file);
  for (const item of outputs[file]?.imports ?? [])
    if (item.kind === 'import-statement') closure(item.path, found);
  return found;
}
const main = output('src/entries/main.tsx');
const preload: Record<string, string[]> = {};
for (const [page, source] of Object.entries({
  home: 'src/landing/Landing.tsx',
  workspace: 'src/pages/dashboard/Dashboard.tsx',
  connect: 'src/pages/dashboard/Dashboard.tsx',
  visit: 'src/pages/dashboard/Dashboard.tsx',
  demo: 'src/pages/dashboard/demo/Demo.tsx',
  admin: 'src/pages/guard-mode/GuardMode.tsx',
})) {
  const chunks = closure(output(source), closure(main));
  chunks.delete(main ?? '');
  const files = [...chunks].map((file) => file.replace(/^public/, ''));
  if (!main || files.length === 0) throw new Error('No chunks for ' + page);
  preload[page] = files;
}

await build({
  ...shared,
  entryPoints: ['src/entries/render.tsx'],
  outfile: 'dist/render.js',
  platform: 'node',
  format: 'esm',
  packages: 'external',
  define: { __PRELOAD__: JSON.stringify(preload) },
});

async function client() {
  return build({
    ...shared,
    metafile: true,
    entryPoints: {
      main: 'src/entries/main.tsx',
      'delhi-pilot': 'src/entries/delhi-pilot.tsx',
      'delhi-pilot-style': 'src/pages/delhi/pilot.css',
      'delhi-style': 'src/pages/delhi/guide.css',
      'status-history': 'src/entries/status-history.tsx',
      theme: 'src/shared/theme.css',
      app: 'src/entries/app.css',
      home: 'src/landing/landing.css',
      status: 'src/pages/status/status.css',
      workspace: 'src/pages/dashboard/dashboard.css',
      tailwind: 'src/shared/tailwind.css',
      'geist-mono-LICENSE': 'src/assets/geist-mono-LICENSE.txt',
      'down-bad': 'src/assets/down-bad.svg',
    },
    outdir: 'public/assets',
    splitting: true,
    format: 'esm',
    minify: true,
    external: ['/assets/pninefive.svg'],
    plugins: [tailwind],
    loader: {
      '.png': 'file',
      '.woff2': 'file',
      '.svg': 'copy',
      '.txt': 'copy',
    },
    assetNames: '[name]-[hash]',
    chunkNames: 'chunks/[name]-[hash]',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
}

// Mail clients and link previews need stable paths across builds.
const assets = new URL('../public/assets/', import.meta.url);
await mkdir(assets, { recursive: true });
await copyFile(
  new URL('down-bad.svg', assets),
  new URL('pninefive.svg', assets),
);
for (const source of [
  'assets/email/email-logo-v1.png',
  'assets/email/email-bot-v1.png',
  'pages/delhi/delhi-guide.png',
]) {
  await copyFile(
    new URL('../src/' + source, import.meta.url),
    new URL(source.split('/').pop() ?? source, assets),
  );
}
