import assert from 'node:assert/strict';
import test from 'node:test';
import {migrationSummary, passkeyLabel} from '../src/ui/admin/passkeyMigration.ts';

test('account totals include unclassified users and old-key use after migration',()=>{
  assert.deepEqual(migrationSummary([
    {passkey_status:'migrated',legacy_login:250},
    {passkey_status:'pending',legacy_login:100},
    {passkey_status:'unknown',legacy_login:null}, {}
  ]),{total:4,migrated:1,pending:1,unknown:2,percent:25,latest:250});
  assert.equal(passkeyLabel({}), 'Unknown');
  assert.equal(passkeyLabel({passkey_status:'pending'}),'Pending');
  assert.equal(passkeyLabel({passkey_status:'migrated',legacy_login:250}),'Migrated');
});

test('empty and incomplete account lists cannot show 100% migrated',()=>{
  assert.equal(migrationSummary([]).percent,null);
  const all=Array.from({length:201},()=>({passkey_status:'migrated' as const}));
  assert.equal(migrationSummary([...all,{}]).percent,99);
  assert.equal(migrationSummary(all).percent,100);
  assert.equal(migrationSummary(all).latest,0);
});
