import assert from 'node:assert/strict';
import test from 'node:test';
import {HttpError, type Request} from '../src/ui/shared/http.ts';
import {messages, saveUpgrade} from '../src/ui/workspace/account/passkeySave.ts';

const signal=new AbortController().signal;
const credential={} as RegistrationResponseJSON;

test('browser failure never submits a credential or claims a save',async()=>{
  // A provider can fail even after the user confirms a biometric prompt.
  assert.match(messages.retry,/No new passkey received/);
  assert.doesNotMatch(messages.retry,/cancel|blocked/i);
  let submissions=0;
  const request:Request=async()=>{submissions++;throw new Error('unexpected verification');};
  for (const [name,expected] of [
    ['NotAllowedError','retry'],['AbortError','retry'],['InvalidStateError','duplicate'],
    ['SecurityError','unavailable'],['NotSupportedError','unavailable']
  ]) {
    assert.equal(await saveUpgrade(request,signal,async()=>{throw new DOMException('',name);}),expected);
  }
  const cancelled=new AbortController();
  cancelled.abort();
  await saveUpgrade(request,cancelled.signal,async()=>credential);
  assert.equal(submissions,0);
});

test('a lost or rejected response never replays a submitted registration',async()=>{
  for (const [code,status] of [[400,'renew'],[401,'signedOut'],[403,'signedOut'],[409,'conflict'],[500,'uncertain'],[0,'uncertain']] as const) {
    let attempts=0;
    const request:Request=async()=>{
      attempts++;
      if (code===0) throw new TypeError('offline');
      throw new HttpError(code,'');
    };
    assert.equal(await saveUpgrade(request,signal,async()=>credential),status);
    assert.equal(attempts,1);
  }
});

test('only an explicit server confirmation shows saved',async()=>{
  for (const ok of [false,undefined,true]) {
    const request:Request=async<T>(path:string,method?:string,body?:object)=>{
      assert.equal(path,'/app/auth/passkeys/verify');
      assert.equal(method,'POST');
      assert.equal(body,credential);
      return {ok} as T;
    };
    assert.equal(await saveUpgrade(request,signal,async()=>credential),ok?'saved':'uncertain');
  }
});
