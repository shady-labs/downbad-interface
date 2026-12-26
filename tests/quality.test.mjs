import assert from 'node:assert/strict';
import test from 'node:test';
import {checkState, safeTarget, targetIdentity} from '../src/ui/workspace/monitorState.ts';
import {statusHtml} from '../dist/render.mjs';
import {serverReport} from '../src/ui/workspace/diagnostics.ts';

test('target consent treats a default port as equivalent without exposing query values',()=>{
  assert.equal(targetIdentity('https://EXAMPLE.com:443','http'),targetIdentity('https://example.com/','http'));
  assert.notEqual(targetIdentity('https://example.com/a','http'),targetIdentity('https://example.com/b','http'));
  assert.equal(safeTarget('https://user:secret@example.org/check?key=hidden#private'),'example.org/check?…');
  assert.equal(safeTarget('db.example.org:5432'),'db.example.org:5432');
});
test('scheduler grace, pending, paused and active outages are distinct',()=>{
  const m={intervalSeconds:60,status:'operational',checkedAt:1000};
  assert.equal(checkState(m,151000),'operational');
  assert.equal(checkState(m,151001),'stale');
  assert.equal(checkState({...m,paused:true},151001),'paused');
  assert.equal(checkState({...m,status:'down'},151001),'down');
  assert.equal(checkState({...m,checkedAt:null},151001),'pending');
});
test('public freshness is independent from a newly rendered page and manual state',()=>{
  const render=component=>statusHtml({theme:'light',title:'Orbit',updatedAt:new Date(200000).toISOString(),incidents:[],
    components:[{id:'app',name:'Test',state:'operational',checkedAt:1000,intervalSeconds:60,...component}]},'pilot');
  assert.match(render({}),/Some checks are overdue/);
  assert.match(render({source:'manual'}),/All services operational/);
  assert.match(render({state:'down'}),/Service disruption/);
  assert.match(render({checkedAt:200000}),/All services operational/);
});
test('assistant diagnostics retain partial coverage without private service identifiers',()=>{
  const report=serverReport({state:'online',history:[{time:200000,services:{dockerComplete:false,dockerLimit:50,
    checksComplete:false,containers:[{name:'private-name',health:'unhealthy'}],checks:[]}}]});
  assert.match(report,/"dockerComplete": false/);
  assert.match(report,/"checksComplete": false/);
  assert.doesNotMatch(report,/private-name/);
});

import {monitorReport, probeEvidence} from '../src/ui/workspace/diagnostics.ts';
test('observations retain their own location and threshold across edits and gaps',()=>{
 const c={time:1000,region:'bom1',httpStatus:200,durationMs:500,slowMs:500,state:'degraded',detail:'private'};
 const report=monitorReport({type:'http',region:'sin1',coverageGap:2000,slowMs:700},[c],[]);
 assert.match(report,/bom1/);
 assert.match(report,/Slow response/);
 assert.match(report,/coverageGapAt/);
 assert.doesNotMatch(report,/private|sin1|700/);
 assert.deepEqual(probeEvidence({detail:'HTTP 200',latency:567,state:'degraded'}),{region:null,httpStatus:200,durationMs:567,slowMs:null,reason:'Unknown'});
 assert.equal(probeEvidence({...c,region:'private',slowMs:0}).reason,'Unknown');
});
