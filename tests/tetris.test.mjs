import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,route,shapes,labelCell,clearRows,completeRows,widthOf} from '../src/ui/workspace/tetris.ts';

const seeded=seed=>()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
const key=p=>p.x+','+p.y;

test('every frame of a falling piece sits on the grid, moves one step and never overlaps the stack', () => {
  for(const [width,rows,limit] of [[22,22,6],[14,18,5],[8,12,3]]){
    const random=seeded(width*rows);let board=[],cleared=0,resets=0;
    for(let n=0;n<120;n++){
      const move=plan(board,width,limit,random);
      if(!move){assert.ok(board.length>0);board=[];resets++;continue;} // the component clears a full board
      const frames=route(move,width,rows,limit,random),occupied=new Set(board.map(key));
      assert.ok(frames.length>0);
      let prev={rotation:frames[0].rotation,x:frames[0].x,y:rows};
      for(const f of frames){
        const cells=shapes[move.kind][f.rotation];
        assert.ok(Number.isInteger(f.x)&&Number.isInteger(f.y));
        assert.ok(f.x>=0&&f.x+widthOf(cells)<=width,'piece stays inside the board');
        assert.equal(f.y,prev.y-1,'gravity moves exactly one row');
        const turned=f.rotation!==prev.rotation,shifted=Math.abs(f.x-prev.x);
        assert.ok(!(turned&&f.y<limit)&&!(shifted&&f.y<limit),'moves finish above the stack');
        if(!turned)assert.ok(shifted<=1,'at most one column per step');
        assert.ok(cells.every(p=>!occupied.has(key({x:p.x+f.x,y:p.y+f.y}))),'no overlap');
        prev=f;
      }
      const last=frames.at(-1);
      assert.deepEqual(shapes[move.kind][last.rotation],move.cells);
      assert.deepEqual([last.x,last.y],[move.x,move.y]);
      const locked=[...board,...move.cells.map(p=>({x:p.x+move.x,y:p.y+move.y}))];
      cleared+=move.rows.length;board=clearRows(locked,completeRows(locked,width));
    }
    assert.ok(cleared>0,'rows clear');
    assert.ok(resets<5,'full-board resets stay rare');
  }
});

test('the status code label sits inside the piece near its centre', () => {
  for(const variants of shapes)for(const cells of variants){
    const label=labelCell(cells);
    assert.ok(cells.some(p=>p.x===label.x&&p.y===label.y));
  }
  assert.deepEqual(labelCell([{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:1,y:1}]),{x:1,y:0});
});
