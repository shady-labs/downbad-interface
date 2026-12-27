// Focused pure-model check; no browser, account or network access.
import assert from 'node:assert/strict';
import {plan,completeRows,clearRows,drop} from '../src/ui/workspace/tetris.ts';
assert.equal(drop([{x:0,y:0}],4,[{x:0,y:0}],0),1);
const sample=[...Array.from({length:4},(_,x)=>({x,y:0})),{x:1,y:1}];
assert.deepEqual(clearRows(sample,completeRows(sample,4)),[{x:1,y:0}]);
let seed=42;
const random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
let board=[],lines=0;
for(let i=0;i<160;i++){
  const move=plan(board,22,6,random);
  assert.ok(move,'autoplay cannot stall');
  const locked=[...board,...move.cells.map(p=>({x:p.x+move.x,y:p.y+move.y}))];
  assert.equal(new Set(locked.map(p=>p.x+','+p.y)).size,locked.length);
  assert.ok(locked.every(p=>p.y<6&&p.x>=0&&p.x<22));
  lines+=move.rows.length;board=clearRows(locked,move.rows);
}
assert.ok(lines>10);
console.log('PASS collision, row clearing, partial-row preservation and bounded autoplay.');
