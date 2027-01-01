import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError, type Request } from '../src/shared/http.ts';
import {
  messages,
  saveFirstPasskey,
  saveUpgrade,
} from '../src/pages/login/passkeySave.ts';
import {
  followLink,
  linkToken,
  previewLink,
  signInEmail,
} from '../src/pages/login/emailLink.ts';
import {
  githubAccount,
  githubOffered,
  parseGitHubResult,
  parseStart,
  suggestedHandle,
} from '../src/pages/login/githubSignIn.ts';
import { passkeyOrigin, publicOrigin } from '../src/shared/brand.ts';
import {
  canRetryInWindow,
  getWindowAssertion,
  nativeEnrollment,
  prompt,
  ready,
  result,
} from '../src/pages/login/passkeyWindow.ts';

const signal = new AbortController().signal;
const credential = {} as RegistrationResponseJSON;

test('browser failure never submits a credential or claims a save', async () => {
  // A provider can fail even after the user confirms a biometric prompt.
  assert.match(messages.retry, /No new passkey received/);
  assert.doesNotMatch(messages.retry, /cancel|blocked/i);
  let submissions = 0;
  const request: Request = async () => {
    submissions++;
    throw new Error('unexpected verification');
  };
  for (const [name, expected] of [
    ['NotAllowedError', 'retry'],
    ['AbortError', 'retry'],
    ['InvalidStateError', 'duplicate'],
    ['SecurityError', 'unavailable'],
    ['NotSupportedError', 'unavailable'],
  ]) {
    assert.equal(
      await saveUpgrade(request, signal, async () => {
        throw new DOMException('', name);
      }),
      expected,
    );
  }
  const cancelled = new AbortController();
  cancelled.abort();
  await saveUpgrade(request, cancelled.signal, async () => credential);
  assert.equal(submissions, 0);
});

test('a lost or rejected response never replays a submitted registration', async () => {
  for (const [code, status] of [
    [400, 'renew'],
    [401, 'signedOut'],
    [403, 'signedOut'],
    [409, 'conflict'],
    [500, 'uncertain'],
    [0, 'uncertain'],
  ] as const) {
    let attempts = 0;
    const request: Request = async () => {
      attempts++;
      if (code === 0) throw new TypeError('offline');
      throw new HttpError(code, '');
    };
    assert.equal(
      await saveUpgrade(request, signal, async () => credential),
      status,
    );
    assert.equal(attempts, 1);
  }
});

test('only an explicit server confirmation shows saved', async () => {
  for (const ok of [false, undefined, true]) {
    const request: Request = async <T>(
      path: string,
      method?: string,
      body?: object,
    ) => {
      assert.equal(path, '/app/auth/passkeys/verify');
      assert.equal(method, 'POST');
      assert.equal(body, credential);
      return { ok } as T;
    };
    assert.equal(
      await saveUpgrade(request, signal, async () => credential),
      ok ? 'saved' : 'uncertain',
    );
  }
});

test('only suggest the fallback after a browser refusal on the exact related site', () => {
  for (const name of ['SecurityError', 'NotAllowedError']) {
    const error = new DOMException('test', name);
    assert.ok(canRetryInWindow(error, publicOrigin));
    for (const origin of [
      passkeyOrigin,
      publicOrigin + '.test',
      'null',
      'http://localhost:3000',
    ]) {
      assert.ok(!canRetryInWindow(error, origin));
    }
  }
  assert.ok(!canRetryInWindow(new Error('NotAllowedError'), publicOrigin));
  assert.ok(
    !canRetryInWindow(new DOMException('test', 'AbortError'), publicOrigin),
  );
});

test('only the expected passkey window can request a challenge or return the assertion', async (t) => {
  const sent: unknown[] = [];
  const child = {
    closed: false,
    close() {
      this.closed = true;
    },
    postMessage(data: unknown, origin: string) {
      sent.push([data, origin]);
    },
  };
  const parent = Object.assign(new EventTarget(), {
    open(url: string) {
      assert.equal(url, passkeyOrigin + '/app?passkey-window');
      return child;
    },
    setTimeout,
    setInterval,
  });
  Object.assign(globalThis, {
    window: parent,
    location: { origin: publicOrigin },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'location');
  });
  const controller = new AbortController();
  t.after(() => controller.abort());
  let requests = 0;
  const request: Request = async <T>(path: string, method?: string) => {
    assert.equal(path, '/app/auth/login/window-options');
    assert.equal(method, 'POST');
    requests++;
    return { challenge: 'fixture' } as T;
  };
  const credential = { type: 'public-key', response: { signature: 'fixture' } };
  function message(
    type: string,
    origin = passkeyOrigin,
    source: object = child,
  ) {
    parent.dispatchEvent(
      Object.assign(new Event('message'), {
        origin,
        source,
        data: { type, credential },
      }),
    );
  }
  const pending = getWindowAssertion(request, controller.signal);
  message(result);
  message(ready, passkeyOrigin + '.test');
  message(ready, passkeyOrigin, {});
  assert.equal(requests, 0);
  message(ready);
  message(ready);
  await Promise.resolve();
  assert.equal(requests, 1);
  assert.deepEqual(sent, [
    [
      { type: prompt, options: { challenge: 'fixture' }, purpose: 'login' },
      passkeyOrigin,
    ],
  ]);
  message(result, 'null');
  message(result, passkeyOrigin, {});
  assert.ok(!child.closed);
  message(result);
  assert.equal(await pending, credential);
  assert.ok(child.closed);
  child.closed = false;
  const backupRequest: Request = async <T>(path: string) => {
    assert.equal(path, '/app/auth/passkeys/window-options');
    return { challenge: 'backup' } as T;
  };
  const backup = getWindowAssertion(
    backupRequest,
    controller.signal,
    'passkeys',
  );
  message(ready);
  await Promise.resolve();
  assert.deepEqual(sent[1], [
    { type: prompt, options: { challenge: 'backup' }, purpose: 'passkeys' },
    passkeyOrigin,
  ]);
  message(result);
  assert.equal(await backup, credential);
  child.closed = false;
  const cancelled = getWindowAssertion(request, controller.signal);
  controller.abort();
  await assert.rejects(cancelled, /stopped/);
  assert.ok(child.closed);
  message(ready);
  assert.equal(requests, 1);
  Object.assign(parent, { open: () => null });
  assert.throws(
    () => getWindowAssertion(request, new AbortController().signal),
    /Allow pop-ups/,
  );
  assert.equal(requests, 1);
});

test('only offer native enrollment for the new origin, its exact RP and a verified discoverable credential', () => {
  const options: PublicKeyCredentialCreationOptionsJSON = {
    challenge: 'test',
    rp: { name: 'pninefive', id: 'pninefive.xyz' },
    user: { id: 'id', name: 'fixture', displayName: 'Fixture' },
    pubKeyCredParams: [],
    authenticatorSelection: {
      userVerification: 'required',
      residentKey: 'required',
    },
  };
  assert.ok(nativeEnrollment(options, publicOrigin));
  assert.ok(!nativeEnrollment(options, passkeyOrigin));
  for (const id of ['overline-pilot.vercel.app', 'pninefive.xyz.invalid', '']) {
    assert.ok(
      !nativeEnrollment({ ...options, rp: { name: 'test', id } }, publicOrigin),
    );
  }
  for (const choice of [
    {},
    { residentKey: 'required' },
    { userVerification: 'required' },
  ] as AuthenticatorSelectionCriteria[]) {
    assert.ok(
      !nativeEnrollment(
        { ...options, authenticatorSelection: choice },
        publicOrigin,
      ),
    );
  }
});

test('an email link proof is used only when exact, and only by an explicit choice', async () => {
  const token = 'a'.repeat(43);
  assert.equal(linkToken('#email-sign-in=' + token), token);
  for (const hash of [
    '#email-sign-in=short',
    '#email-sign-in=' + token + 'x',
    '#email-sign-in=' + token + '&next=/admin',
    '#verify-email=' + token,
  ])
    assert.equal(linkToken(hash), null);

  // Checking a link never uses it; a used or expired link reads as unavailable.
  const paths: string[] = [];
  const expired: Request = async (path) => {
    paths.push(path);
    throw new HttpError(400, 'This link is invalid or no longer available.');
  };
  assert.equal(await previewLink(expired, token, signal), null);
  assert.deepEqual(paths, ['/app/auth/email/preview']);
  const malformed: Request = async <T>() => ({ purpose: 'admin' }) as T;
  await assert.rejects(previewLink(malformed, token, signal));

  // Only an explicit server confirmation counts as signed in.
  const unconfirmed: Request = async <T>() => ({ purpose: 'sign-in' }) as T;
  await assert.rejects(followLink(unconfirmed, token, null));
  const confirmed: Request = async <T>() =>
    ({ ok: true, purpose: 'sign-up', suggestPasskey: true }) as T;
  assert.deepEqual(await followLink(confirmed, token, null), {
    purpose: 'sign-up',
    suggestPasskey: true,
  });

  // Older APIs omit the address, so settings stay hidden instead of claiming none.
  assert.deepEqual(signInEmail({ user: { name: 'Ada' } }), {
    kind: 'unsupported',
  });
  assert.deepEqual(signInEmail({ user: { name: 'Ada', email: null } }), {
    kind: 'none',
  });
  assert.deepEqual(signInEmail({ user: { email: 'ada@example.test' } }), {
    kind: 'set',
    address: 'ada@example.test',
  });
});

test('a refused first passkey never opens a device prompt', async () => {
  for (const [status, expected] of [
    [401, 'signedOut'],
    [409, 'conflict'],
    [503, 'unavailable'],
  ] as const) {
    const paths: string[] = [];
    const request: Request = async (path) => {
      paths.push(path);
      throw new HttpError(status, 'refused');
    };
    assert.equal(await saveFirstPasskey(request, signal), expected);
    assert.deepEqual(paths, ['/app/auth/passkeys/first']);
  }
});

test('GitHub sign-in follows only a GitHub authorize URL and trusts only confirmed results', () => {
  const authorize = 'https://github.com/login/oauth/authorize?client_id=x';
  assert.equal(parseStart({ url: authorize }), authorize);
  for (const url of [
    'https://github.com.example.test/login/oauth/authorize?x',
    'https://github.com/login/oauth/access_token?x',
    'javascript:alert(1)',
    '/app',
    7,
  ])
    assert.equal(parseStart({ url }), null);

  assert.equal(parseGitHubResult({ purpose: 'sign-in', login: 'octo' }), null);
  assert.equal(parseGitHubResult({ ok: true, purpose: 'admin' }), null);
  assert.deepEqual(
    parseGitHubResult({ ok: true, purpose: 'connect', login: 'octo' }),
    { purpose: 'connect', login: 'octo', suggestPasskey: false },
  );

  // Older APIs and unconfigured ones show no GitHub option.
  assert.equal(githubOffered({ user: null }), false);
  assert.equal(githubOffered({ user: null, githubSignIn: true }), true);
  assert.deepEqual(githubAccount({ user: { name: 'Ada' } }), {
    kind: 'unsupported',
  });
  assert.deepEqual(githubAccount({ user: { github: null } }), { kind: 'none' });
  assert.deepEqual(githubAccount({ user: { github: 'octo' } }), {
    kind: 'set',
    login: 'octo',
  });
  assert.equal(suggestedHandle('Octo-Cat'), 'octo-cat');
  assert.equal(suggestedHandle('9lives'), '');
});
