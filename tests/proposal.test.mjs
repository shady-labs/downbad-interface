import {test} from 'node:test';
import assert from 'node:assert/strict';
import {describeChange} from '../src/ui/workspace/proposal.ts';

test('human-readable changes resolve exact resource IDs, never the first name',()=>{
  const resources={monitors:[{id:'a',name:'Gateway'},{id:'b',name:'Gateway east'}],hooks:[{id:'a',name:'Test webhook'}]};
  const plan={action:'monitor.slowMs',target:'b',before:'0',after:'500'};
  const result=describeChange(plan,resources);
  assert.equal(result.name,'Gateway east');
  assert.equal(result.before,'Off');
  assert.equal(result.after,'500 ms');
  assert.match(result.effect,/500 ms/);
  assert.ok(!describeChange({...plan,target:'missing'},resources).name);
  assert.ok(!describeChange(plan,undefined).name);
  assert.ok(!describeChange({...plan,action:'unknown'},resources).name);
  const webhook=describeChange({action:'alert.enabled',target:'a',before:'true',after:'false'},resources);
  assert.equal(webhook.name,'Test webhook');
  assert.equal(webhook.after,'Disabled');
  assert.equal(describeChange({action:'status.theme',target:'status-page',before:'light',after:'graphite'}).name,'Workspace status page');
});
