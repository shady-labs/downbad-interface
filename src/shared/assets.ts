// The build fingerprints every file a page links to and replaces these with the
// built names, so browsers can cache each file for a year. A renderer loaded
// straight from source (in a test, say) has no build output and keeps plain names.
declare const __ASSETS__: Partial<Record<string, string>> | undefined;
declare const __PRELOAD__: Partial<Record<string, string[]>> | undefined;

const built = typeof __ASSETS__ === 'undefined' ? null : __ASSETS__;

/** The URL of a built page asset, by its unhashed name such as `main.js`. */
export function asset(name: string): string {
  if (!built) return '/assets/' + name;
  const file = built[name];
  if (!file) throw new Error('The build has no asset named ' + name);
  return file;
}

/** Every chunk a page hydrates with, for modulepreload links. */
export function pageChunks(page: string): string[] {
  return (
    (typeof __PRELOAD__ === 'undefined' ? null : __PRELOAD__)?.[page] ?? []
  );
}
