import test from 'node:test';
import assert from 'node:assert/strict';
import {checkState,retryLabel,ageLabel} from '../src/ui/workspace/monitorState.ts';
import {createDemo} from '../src/ui/workspace/demo-model.ts';

test('retry evidence requires a matching snapshot and never replaces the monitor decision',()=>{
  const at=Date.now();
  const m={intervalSeconds:120,checkedAt:at,status:'operational',failureThreshold:3,
    consecutiveFailures:2,recentChecks:[{time:at,state:'down'}]};
  assert.equal(checkState(m),'operational');
  assert.equal(retryLabel(m),'Retrying · 2 of 3 checks failed');
  assert.equal(retryLabel({...m,status:'pending'}),'Retrying · 2 of 3 checks failed');
  for(const change of [{checkedAt:at+1},{recentChecks:[]},{paused:true},{status:'down'},{freshness:'stale'},
    {recentChecks:[{time:at,state:'operational'}]}])assert.equal(retryLabel({...m,...change}),'');
  assert.equal(checkState(m,at+211000),'stale');
  assert.deepEqual([-5,59,60,250,3600,86400].map(s=>ageLabel(at-s*1000,at)),['0s ago','59s ago','1m ago','4m ago','1h ago','1d ago']);
});

test('simulated monitors reject malformed targets before generating observations',()=>{
  const {request}=createDemo();
  const add=(type,target)=>request('/app/api/monitors','POST',{type,target,name:'Example'});
  const count=()=>request('/app/api/monitors').items.length;
  const before=count();
  for(const [type,target] of [['http',''],['http','broken'],['http','example.org:443'],['http','https://user:pw@example.org'],['tcp','example.org'],['tcp','example.org:65536']]){
    assert.throws(()=>add(type,target));
  }
  assert.equal(count(),before);
  assert.equal(add('http','https://example.org/health').target,'https://example.org/health');
  assert.equal(add('tcp','example.org:443').target,'example.org:443');
  assert.equal(count(),before+2);
});
