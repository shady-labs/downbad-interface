import test from 'node:test';
import assert from 'node:assert/strict';
import {emailRule,emailSummary} from '../src/ui/workspace/email-rule.ts';
import {createDemo} from '../src/ui/workspace/demo-model.ts';
import {build} from 'esbuild';

const inboxes=[{id:'staff',verified:true},{id:'team',verified:true},{id:'not-yet',verified:false}];
function form() {
  const fields=new FormData();
  for(const [key,value] of Object.entries({name:'DB',cpu:'75',memory:'0',disk:'87',sustain:'3',cooldown:'5',offline:'on',checks:'on',recovery:'on'}))
    fields.set(key,value);
  fields.append('recipient','staff'); fields.append('recipient','team');
  return fields;
}

test('server-specific rules preserve recipients and disable individual thresholds',()=>{
  const rule=emailRule(form(),'servers','db',inboxes);
  assert.deepEqual(rule,{name:'DB',source:'servers',targetId:'db',recipientIds:['staff','team'],
    settings:{cpu:75,memory:0,disk:87,sustain:3,cooldown:5,offline:true,checks:true,containers:false,recovery:true}});
  assert.match(emailSummary(rule),/75%/);
  assert.doesNotMatch(emailSummary(rule),/Memory/);
  const monitors=emailRule(form(),'monitors','',inboxes);
  assert.deepEqual(monitors.settings,{cpu:0,memory:0,disk:0,sustain:0,cooldown:5,offline:false,checks:false,containers:false,recovery:true});
});
test('reject a stale, empty or unverified choice and invalid thresholds',()=>{
  const submit=f=>emailRule(f,'servers','db',inboxes);
  for (const [key,value] of [['recipient','not-yet'],['recipient','gone'],['cpu','101'],['sustain','61'],['disk','1.2'],['cooldown','-1']]){
    const f=form(); f.set(key,value); assert.throws(()=>submit(f));
  }
  const f=form(); f.delete('recipient'); assert.throws(()=>submit(f));
});
test('verification uses a single cookie-free POST without redirects and rejects invalid tokens',async t=>{
  const {outputFiles}=await build({entryPoints:['src/ui/shared/http.ts'],write:false,bundle:true,format:'esm'});
  const {verifyEmail}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  const token='a'.repeat(43);
  let calls=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    ++calls;
    assert.equal(url,'/app/api/email-verification');
    assert.equal(options.method,'POST'); assert.equal(options.credentials,'omit'); assert.equal(options.redirect,'error');
    assert.equal(JSON.parse(options.body).token,token);
    return Response.json({ok:true});
  });
  assert.equal(await verifyEmail(token+'?'),false);
  assert.equal(await verifyEmail(token),true);
  assert.equal(calls,1);
});
test('demo email and tests stay inside the current simulated session',()=>{
  const a=createDemo(), b=createDemo(), base='/app/api/email-alerts';
  const recipient=a.request(base).recipients[0].id;
  const f=form(); f.set('recipient',recipient);
  a.request(base+'/rules','POST',emailRule(f,'servers','',a.request(base).recipients));
  const id=a.request(base).rules[0].id;
  a.request(base+'/rules/'+id+'/test','POST',{});
  assert.equal(a.request(base).deliveries[0].state,'simulated');
  assert.equal(b.request(base).rules.length,0);
  assert.equal(b.request(base).deliveries.length,0);
});
