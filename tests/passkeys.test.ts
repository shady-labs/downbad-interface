import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError, type Request } from '../src/shared/http.ts';
import { messages, saveUpgrade } from '../src/pages/login/passkeySave.ts';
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
