import { once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { TestContext } from 'node:test';
import { readFileSync } from 'node:fs';
import { writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

/** Starts a throwaway HTTP server on a random loopback port and closes it when the test ends. */
export async function listen(
  t: TestContext,
  handler: RequestListener,
): Promise<string> {
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
}

/** Temporarily sets or clears an environment variable and restores it when the test ends. */
export function setEnv(
  t: TestContext,
  name: string,
  value: string | undefined,
): void {
  const previous = process.env[name];
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

/**
 * Builds TSX modules with esbuild and imports the result, because Node's type stripping cannot run JSX.
 * `T` is the module shape, usually `typeof import('../src/…')`. With `external`, npm packages stay
 * as imports, so the bundle is written next to node_modules under dist/ and removed after loading.
 */
export async function importBundle<T>(
  source: string,
  options: { external?: boolean } = {},
): Promise<T> {
  const { outputFiles } = await build({
    stdin: { contents: source, resolveDir: process.cwd(), loader: 'ts' },
    write: false,
    bundle: true,
    format: 'esm',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    ...(options.external ? { platform: 'node', packages: 'external' } : {}),
  });
  const [output] = outputFiles;
  if (!output) throw new Error('esbuild produced no output.');
  const code = output.contents;
  if (!options.external) {
    const module: unknown = await import(
      'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
    );
    return module as T;
  }
  const file = join(
    process.cwd(),
    'dist',
    'test-bundle-' + process.pid + '-' + ++bundles + '.js',
  );
  await writeFile(file, code);
  try {
    const module: unknown = await import(pathToFileURL(file).href);
    return module as T;
  } finally {
    await unlink(file);
  }
}
let bundles = 0;

/** Test fixtures supply only the fields the code under test reads. */
export const fixture = <T>(value: Partial<T>): T => value as T;

/** Reads a JSON response body without letting `any` leak into the test. */
export const json = async (response: Response): Promise<unknown> =>
  response.json();

/** A promise with its resolver exposed, like `Promise.withResolvers()` (ES2024 is newer than the configured lib). */
export function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** The served path of a fingerprinted page asset, such as `main.js` → `/assets/main-HASH.js`. */
export function built(name: string): string {
  const files: unknown = JSON.parse(readFileSync('dist/assets.json', 'utf8'));
  const file: unknown =
    typeof files === 'object' && files !== null
      ? Reflect.get(files, name)
      : undefined;
  if (typeof file !== 'string') throw new Error('No built asset ' + name);
  return file;
}
