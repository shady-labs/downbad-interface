import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {statusHtml} from '../dist/render.mjs';
import {affectedService} from '../src/ui/shared/status-summary.ts';

const {outputFiles}=await build({entryPoints:['src/ui/workspace/AlertEditor.tsx'],write:false,bundle:true,format:'esm',define:{'process.env.NODE_ENV':'"production"'}});
const {alertOrigin,sameTarget}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('alert review keeps an exact source and rejects missing or retargeted selections',()=>{
  assert.deepEqual(alertOrigin('#alerts?server=second'),{source:'servers',id:'second'});
  assert.deepEqual(alertOrigin('#alerts?monitor=first'),{source:'monitors',id:'first'});
  assert.equal(alertOrigin('#alerts'),undefined);
  assert.equal(alertOrigin('#alerts?server=').id,'missing');
  const before={id:'a',name:'Service',target:'https://one.example/'};
  assert.ok(sameTarget(before,{...before}));
  assert.ok(!sameTarget(before,{...before,target:'https://two.example/'}));
  assert.ok(!sameTarget(before,undefined));
});

const base={theme:'light',title:'Orbit',updatedAt:new Date(1800000000000).toISOString(),incidents:[]};
const incident={id:'issue',title:'Payments failing',state:'identified',impact:'major',updates:[]};
const service={id:'gateway',name:'Gateway',state:'operational'};
function render(components,incidents){
  return statusHtml({...base,components,incidents},'orbit').split('<main>')[1].replaceAll('<!-- -->','');
}

test('public incidents explain affected manual and monitored rows without a conflicting count',()=>{
  for(const source of ['manual','monitor']){
    const html=render([{...service,source}],[{...incident,componentId:'gateway'}]);
    assert.match(html,/Service disruption/);
    assert.match(html,/Reported incident · Payments failing/);
    assert.match(html,source==='manual'?/last manual status/:/measured check result/);
    assert.doesNotMatch(html,/1 of 1 operational/);
  }
  assert.match(render([service],[incident]),/Page-wide incident/);
  assert.equal(affectedService({monitor:'gateway'}),'gateway');
  assert.equal(affectedService({component:'gateway'}),'gateway');
  assert.match(render([service],[{...incident,state:'resolved'}]),/1 of 1 operational/);
});

test('a successful but slow public interval names the degradation reason',()=>{
  const windows=[{days:90,until:1800000000000,total:3,passing:3,buckets:[{slot:89,total:3,passing:3,degraded:true}]}];
  const html=render([{...service,source:'monitor',windows}],[]);
  assert.match(html,/Uptime 100%, Checks 3, Failed 0, Performance Slow responses detected/);
  assert.match(html,/data-tone="degraded"/);
});
