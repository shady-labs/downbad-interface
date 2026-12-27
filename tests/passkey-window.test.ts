import assert from 'node:assert/strict';
import test from 'node:test';
import {passkeyOrigin, publicOrigin} from '../src/ui/shared/brand.ts';
import {canRetryInWindow, getWindowAssertion, prompt, ready, result} from '../src/ui/workspace/account/passkeyWindow.ts';
import type {Request} from '../src/ui/shared/http.ts';

test('only offer a window for browser errors on the exact related site', () => {
  for (const name of ['SecurityError','NotAllowedError']) {
    const error = new DOMException('test',name);
    assert.ok(canRetryInWindow(error,publicOrigin));
    for (const origin of [passkeyOrigin,publicOrigin+'.test','null','http://localhost:3000']) {
      assert.ok(!canRetryInWindow(error,origin));
    }
  }
  assert.ok(!canRetryInWindow(new Error('NotAllowedError'),publicOrigin));
  assert.ok(!canRetryInWindow(new DOMException('test','AbortError'),publicOrigin));
});

test('only the expected passkey window can request a challenge or return the assertion', async t => {
  const sent: unknown[] = [];
  const child = {
    closed:false,
    close(){this.closed=true;},
    postMessage(data:unknown,origin:string){sent.push([data,origin]);},
  };
  const parent = Object.assign(new EventTarget(),{
    open(url:string) {assert.equal(url,passkeyOrigin+'/app?passkey-window');return child;},
    setTimeout,setInterval,
  });
  Object.assign(globalThis,{window:parent,location:{origin:publicOrigin}});
  t.after(()=>{ Reflect.deleteProperty(globalThis,'window'); Reflect.deleteProperty(globalThis,'location'); });
  const controller = new AbortController();
  t.after(()=>controller.abort());
  let requests = 0;
  const request:Request = async <T>(path:string, method?:string) => {
    assert.equal(path,'/app/auth/login/window-options');
    assert.equal(method,'POST');
    requests++;
    return {challenge:'fixture'} as T;
  };
  const credential = {type:'public-key',response:{signature:'fixture'}};
  function message(type:string,origin=passkeyOrigin,source:object=child) {
    parent.dispatchEvent(Object.assign(new Event('message'),{origin,source,data:{type,credential}}));
  }
  const pending = getWindowAssertion(request,controller.signal);
  message(result);
  message(ready,passkeyOrigin+'.test');
  message(ready,passkeyOrigin,{});
  assert.equal(requests,0);
  message(ready);
  message(ready);
  await Promise.resolve();
  assert.equal(requests,1);
  assert.deepEqual(sent,[[{type:prompt,options:{challenge:'fixture'}},passkeyOrigin]]);
  message(result,'null');
  message(result,passkeyOrigin,{});
  assert.ok(!child.closed);
  message(result);
  assert.equal(await pending,credential);
  assert.ok(child.closed);
  child.closed=false;
  const cancelled=getWindowAssertion(request,controller.signal);
  controller.abort();
  await assert.rejects(cancelled,/stopped/);
  assert.ok(child.closed);
  message(ready);
  assert.equal(requests,1);
  Object.assign(parent,{open:()=>null});
  assert.throws(()=>getWindowAssertion(request,new AbortController().signal),/Allow pop-ups/);
  assert.equal(requests,1);
});
