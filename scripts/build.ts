// Builds browser assets into public/assets and the server renderer into dist/render.js.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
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

// Every file a page links to carries a content hash, so browsers keep it for a
// year and a deploy can never serve a page with mismatched files.
const fingerprint: BuildOptions = {
  ...shared,
  metafile: true,
  outdir: 'public/assets',
  entryNames: '[name]-[hash]',
};
const app = client();
const builds = await Promise.all([
  // The pre-paint theme script must run synchronously without module imports.
  build({
    ...fingerprint,
    entryPoints: { 'theme-init': 'src/entries/theme-init.ts' },
    format: 'iife',
    minify: true,
  }),
  // Keep tiny standalone scripts out of React's split graph. Otherwise even a
  // shared constant can add a network request to every dashboard load.
  build({
    ...fingerprint,
    entryPoints: {
      guide: 'src/entries/guide.ts',
      scrollbars: 'src/entries/scrollbars.ts',
      delhi: 'src/entries/delhi.ts',
      analytics: 'src/entries/analytics.ts',
    },
    format: 'esm',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
  app,
]);

// The renderer links files by their unhashed name, e.g. main.js.
const files: Record<string, string> = {};
for (const { metafile } of builds) {
  if (!metafile) throw new Error('A fingerprinted build has no metafile');
  for (const [file, output] of Object.entries(metafile.outputs)) {
    const [, base, extension] =
      file.match(/^public\/assets\/([\w-]+)-[A-Z0-9]{8}(\.\w+)$/) ?? [];
    if (!output.entryPoint || !base || !extension) continue;
    const key = base + extension;
    if (files[key]) throw new Error('Two builds emit ' + key);
    files[key] = file.replace(/^public/, '');
  }
}

// The browser only finds a chunk after it has downloaded the file that imports
// it, so a page would wait for several round trips before it can hydrate. List
// every chunk each page needs so the renderer can preload them in parallel.
const { metafile } = await app;
if (!metafile) throw new Error('The client build has no metafile');
const { outputs } = metafile;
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

// The framed widget loads its own entry, not main.js. Preload the chunks it
// shares with the rest of the site so a cold frame waits for one round trip.
const widget = output('src/entries/widget.tsx');
if (!widget) throw new Error('No output for the widget entry');
preload.widget = [...closure(widget)]
  .filter((file) => file !== widget)
  .map((file) => file.replace(/^public/, ''));

const communityProbes = output('src/entries/community-probes.tsx');
if (!communityProbes)
  throw new Error('No output for the community probes entry');
preload['community-probes'] = [...closure(communityProbes)]
  .filter((file) => file !== communityProbes)
  .map((file) => file.replace(/^public/, ''));

await build({
  ...shared,
  entryPoints: ['src/entries/render.tsx'],
  outfile: 'dist/render.js',
  platform: 'node',
  format: 'esm',
  packages: 'external',
  define: {
    __PRELOAD__: JSON.stringify(preload),
    __ASSETS__: JSON.stringify(files),
  },
});
// Tests and the release smoke check look built names up here.
await writeFile(root + 'dist/assets.json', JSON.stringify(files, null, 2));

async function client() {
  return build({
    ...fingerprint,
    entryPoints: {
      main: 'src/entries/main.tsx',
      'delhi-pilot': 'src/entries/delhi-pilot.tsx',
      'community-probes': 'src/entries/community-probes.tsx',
      'delhi-pilot-style': 'src/pages/delhi/pilot.css',
      'delhi-style': 'src/pages/delhi/guide.css',
      'status-history': 'src/entries/status-history.tsx',
      widget: 'src/entries/widget.tsx',
      theme: 'src/shared/theme.css',
      app: 'src/entries/app.css',
      home: 'src/landing/landing.css',
      status: 'src/pages/status/status.css',
      workspace: 'src/pages/dashboard/dashboard.css',
      tailwind: 'src/shared/tailwind.css',
    },
    splitting: true,
    format: 'esm',
    minify: true,
    external: ['/assets/pninefive.svg'],
    plugins: [tailwind],
    loader: {
      '.png': 'file',
      '.woff2': 'file',
    },
    assetNames: '[name]-[hash]',
    chunkNames: 'chunks/[name]-[hash]',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
}

// Mail clients, link previews and other sites need stable paths across builds.
const assets = new URL('../public/assets/', import.meta.url);
await mkdir(assets, { recursive: true });
const stable: [string, string][] = [
  ['assets/down-bad.svg', 'down-bad.svg'],
  ['assets/pninefive.svg', 'pninefive.svg'],
  ['assets/geist-mono-LICENSE.txt', 'geist-mono-LICENSE.txt'],
  ['assets/email/email-logo-v1.png', 'email-logo-v1.png'],
  ['assets/email/email-bot-v1.png', 'email-bot-v1.png'],
  ['pages/delhi/delhi-guide.png', 'delhi-guide.png'],
  ['landing/preview.png', 'preview.png'],
];
for (const [source, name] of stable) {
  await copyFile(
    new URL('../src/' + source, import.meta.url),
    new URL(name, assets),
  );
}
