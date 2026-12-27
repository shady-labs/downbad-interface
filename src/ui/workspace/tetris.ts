export type Point={x:number;y:number};
export type Tone='red'|'yellow'|'purple'|'green';
export type Block=Point&{piece:number;code:number;tone:Tone};
const bases:Point[][]=[
  [{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}],
  [{x:0,y:0},{x:0,y:1},{x:0,y:2},{x:1,y:0}],
  [{x:1,y:0},{x:1,y:1},{x:1,y:2},{x:0,y:0}],
  [{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:1,y:1}],
  [{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:2,y:1}],
  [{x:1,y:0},{x:2,y:0},{x:0,y:1},{x:1,y:1}],
  [{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}],
];
function normalize(cells:Point[]):Point[]{
  const minX=Math.min(...cells.map(p=>p.x)),minY=Math.min(...cells.map(p=>p.y));
  return cells.map(p=>({x:p.x-minX,y:p.y-minY})).sort((a,b)=>a.y-b.y||a.x-b.x);
}
export const shapes=bases.map(base=>{
  const variants:Point[][]=[];let cells=base;
  for(let i=0;i<4;i++){
    cells=normalize(cells);
    if(!variants.some(v=>JSON.stringify(v)===JSON.stringify(cells)))variants.push(cells);
    cells=cells.map(p=>({x:-p.y,y:p.x}));
  }
  return variants;
});
export function completeRows(board:Point[],width:number):number[]{
  const counts=new Map<number,number>();
  for(const p of board)counts.set(p.y,(counts.get(p.y)??0)+1);
  return [...counts].filter(([,count])=>count===width).map(([row])=>row).sort((a,b)=>a-b);
}
export function clearRows<T extends Point>(board:T[],rows:number[]):T[]{
  return board.filter(p=>!rows.includes(p.y)).map(p=>({...p,y:p.y-rows.filter(row=>row<p.y).length}));
}
export function drop(board:Point[],width:number,cells:Point[],x:number):number|undefined{
  if(cells.some(p=>p.x+x<0||p.x+x>=width))return;
  const occupied=new Set(board.map(p=>p.x+','+p.y));
  let y=Math.max(0,...board.map(p=>p.y+1));
  while(cells.every(p=>p.y+y-1>=0&&!occupied.has((p.x+x)+','+(p.y+y-1))))y--;
  return y;
}
function quality(board:Point[],width:number){
  const heights=Array.from({length:width},()=>0),occupied=new Set(board.map(p=>p.x+','+p.y));
  for(const p of board)heights[p.x]=Math.max(heights[p.x],p.y+1);
  let holes=0;
  for(let x=0;x<width;x++)for(let y=0;y<heights[x];y++)if(!occupied.has(x+','+y))holes++;
  const height=Math.max(0,...heights);
  const bump=heights.slice(1).reduce((sum,h,i)=>sum+Math.abs(h-heights[i]),0);
  return {holes,height,score:-holes*120-height*4-heights.reduce((sum,h)=>sum+h,0)*.8-bump*.8};
}
export type Move={kind:number;cells:Point[];x:number;y:number;rows:number[];score:number;holes:number;height:number};
/** Autoplay chooses rotations/positions; collision and full-row rules remain ordinary Tetris. */
export function plan(board:Point[],width:number,maxRows:number,random:()=>number=Math.random,requestedKind?:number):Move|undefined{
  const moves:Move[]=[];
  for(let kind=0;kind<shapes.length;kind++)for(const cells of shapes[kind]){
    const pieceWidth=Math.max(...cells.map(p=>p.x))+1;
    for(let x=0;x<=width-pieceWidth;x++){
      const y=drop(board,width,cells,x);
      if(y===undefined||cells.some(p=>p.y+y>=maxRows))continue;
      const locked=[...board,...cells.map(p=>({x:p.x+x,y:p.y+y}))];
      const rows=completeRows(locked,width),q=quality(clearRows(locked,rows),width);
      moves.push({kind,cells,x,y,rows,...q,score:q.score+rows.length*100});
    }
  }
  if(!moves.length)return;
  const current=quality(board,width),requested=requestedKind??Math.floor(random()*shapes.length);
  const danger=current.height>=maxRows-1||current.holes>2;
  // Early play follows the shuffled shape, including imperfect placements.
  // Rescue planning is reserved for a crowded board, not every easy line.
  let pool=danger?moves.filter(m=>m.rows.length>0):[];
  if(!pool.length){
    const preferred=moves.filter(m=>m.kind===requested&&m.holes<=current.holes+1);
    const safe=moves.filter(m=>m.holes<=current.holes);
    pool=!danger&&preferred.length?preferred:safe.length?safe:preferred.length?preferred:moves;
  }
  const best=Math.max(...pool.map(m=>m.score));
  const choices=pool.filter(m=>m.score>=best-(danger?1:8));
  return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
}
