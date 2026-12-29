import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {importBundle} from './helpers.ts';
import type {AdminOverview} from '../src/ui/shared/contracts.ts';

const {Attention}=await importBundle<typeof import('../src/ui/admin/Admin.tsx')>(
  "export {Attention} from './src/ui/admin/Admin.tsx';",{external:true});

test('overview needs a complete current snapshot for all clear',()=>{
  const now=Date.now();
  const settings={heartbeat:now,completed:now,overdue:0,capacity:100};
  const healthy:AdminOverview={settings,now,handle:'sample',until:now+60000,worker:true,canManageAdmins:false,
    users:[],workspaces:[],deliveries:[],servers:[],monitors:[],audit:[]};
  const view=(patch:Partial<AdminOverview>,failed=false)=>renderToStaticMarkup(createElement(Attention,{data:{...healthy,...patch},failed}));
  assert.match(view({}),/All clear/);
  assert.match(view({},true),/Incomplete snapshot/);
  assert.match(view({settings:{...settings,completed:undefined}}),/Waiting for a completed worker cycle/);
  assert.match(view({settings:{...settings,overdue:undefined}}),/Unavailable · late checks/);
  assert.match(view({settings:{...settings,overdue:2}}),/2 late checks/);
  assert.match(view({worker:false}),/Needs attention/);
});
