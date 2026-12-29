// Builds browser assets into public/assets and the server renderer (src/ui/entries/render.tsx) into dist/render.mjs.
import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import { build, type BuildOptions, type Plugin } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const shared: BuildOptions = { absWorkingDir: root, bundle: true, logLevel: 'info' };

// Compiles tailwind.css into the utilities that the UI source actually uses.
const tailwind: Plugin = {
  name: 'tailwind',
  setup(build) {
    build.onLoad({ filter: /[\\/]tailwind\.css$/ }, async ({ path }) => {
      const base = fileURLToPath(new URL('../src/ui/styles/', import.meta.url));
      const compiler = await compile(await readFile(path, 'utf8'), { base, from: path, onDependency: () => {} });
      const scanner = new Scanner({ sources: compiler.sources });
      return { contents: compiler.build(scanner.scan()), loader: 'css' };
    });
  },
};

await Promise.all([
  // The pre-paint theme script must run synchronously without module imports.
  build({ ...shared, entryPoints: ['src/ui/entries/theme-init.ts'], outfile: 'public/assets/theme-init.js', format: 'iife', minify: true }),
  // Keep tiny standalone scripts out of React's split graph. Otherwise even a
  // shared constant can add a network request to every dashboard load.
  build({
    ...shared,
    entryPoints: {
      guide: 'src/ui/entries/guide.ts',
      delhi: 'src/ui/entries/delhi.ts',
      analytics: 'src/ui/entries/analytics.ts',
    },
    outdir: 'public/assets',
    format: 'esm',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
  build({
    ...shared,
    entryPoints: {
      main: 'src/ui/entries/main.tsx',
      'delhi-pilot': 'src/ui/entries/delhi-pilot.tsx',
      'delhi-pilot-style': 'src/ui/styles/delhi-pilot.css',
      'delhi-style': 'src/ui/styles/delhi.css',
      'status-history': 'src/ui/entries/status-history.tsx',
      theme: 'src/ui/styles/theme.css',
      app: 'src/ui/styles/app.css',
      home: 'src/ui/styles/home.css',
      status: 'src/ui/styles/status.css',
      workspace: 'src/ui/styles/workspace.css',
      tailwind: 'src/ui/styles/tailwind.css',
      'geist-mono-LICENSE': 'src/ui/assets/geist-mono-LICENSE.txt',
      'down-bad': 'src/ui/assets/down-bad.svg',
    },
    outdir: 'public/assets',
    splitting: true,
    format: 'esm',
    minify: true,
    external: ['/assets/pninefive.svg'],
    plugins: [tailwind],
    loader: { '.png': 'file', '.woff2': 'file', '.svg': 'copy', '.txt': 'copy' },
    assetNames: '[name]-[hash]',
    chunkNames: 'chunks/[name]-[hash]',
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
  build({ ...shared, entryPoints: ['src/ui/entries/render.tsx'], outfile: 'dist/render.mjs', platform: 'node', format: 'esm', packages: 'external' }),
]);

// Mail clients and link previews need stable paths across builds.
const assets = new URL('../public/assets/', import.meta.url);
await mkdir(assets, { recursive: true });
await copyFile(new URL('down-bad.svg', assets), new URL('pninefive.svg', assets));
for (const name of ['email-logo-v1.png', 'email-bot-v1.png', 'delhi-guide.png']) {
  await copyFile(new URL('../src/ui/assets/' + name, import.meta.url), new URL(name, assets));
}
