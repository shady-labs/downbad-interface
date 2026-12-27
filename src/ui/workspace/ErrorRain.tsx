import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {clearRows,completeRows,plan,type Block,type Move,type Point,type Tone} from './tetris';

const warnings=[400,401,408,409,422,429];
const failures=[403,404,500,502,503,504];
const toneOf=(code:number):Tone=>code===200?'green':code===403||code===404||code>=500?'red':Math.random()<.5?'yellow':'purple';
const choose=(values:number[])=>values[Math.floor(Math.random()*values.length)];
function shuffle(values:number[]){
  const result=[...values];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
type Falling={id:number;move:Move;code:number;tone:Tone;turns:number};
function labelCells(cells:Point[]){
  const selected:Point[]=[];
  for(const cell of [...cells].sort((a,b)=>a.y-b.y||a.x-b.x)){
    if(selected.every(p=>Math.abs(p.x-cell.x)+Math.abs(p.y-cell.y)>1))selected.push(cell);
    if(selected.length===2)break;
  }
  return selected;
}

/** Decorative autoplay with real cell collision, rotations and horizontal line clears. */
export function ErrorRain(){
  const gridId=useId(),host=useRef<HTMLDivElement>(null),sequence=useRef(0);
  const pieceBag=useRef<number[]>([]),codeBag=useRef<number[]>([]);
  const [size,setSize]=useState({width:0,height:0,columns:0,rows:0,limit:0});
  const [board,setBoard]=useState<Block[]>([]);
  const [falling,setFalling]=useState<Falling>();
  const [lines,setLines]=useState<number[]>([]);
  const [paused,setPaused]=useState(false),[reduced,setReduced]=useState(false),[hidden,setHidden]=useState(document.hidden);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const motion=()=>setReduced(media.matches),visibility=()=>setHidden(document.hidden);
    motion();media.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility);
    const scene=host.current?.parentElement,heading=scene?.querySelector('.auth-copy h1');
    const measure=()=>{
      if(!scene)return;
      const bounds=scene.getBoundingClientRect(),width=scene.clientWidth,height=scene.clientHeight;
      const rows=Math.max(1,Math.round(height/40)),cellHeight=height/rows;
      const headingBottom=(heading?.getBoundingClientRect().bottom??bounds.top)-bounds.top;
      setSize({width,height,columns:Math.round(width/40),rows,
        limit:cellHeight?Math.max(0,Math.min(6,Math.floor((height-headingBottom-24)/cellHeight))):0});
    };
    const observer=new ResizeObserver(measure);
    if(scene)observer.observe(scene);if(heading)observer.observe(heading);measure();
    return()=>{observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  useEffect(()=>{setBoard([]);setFalling(undefined);setLines([]);},[size.width,size.height,size.limit]);
  useEffect(()=>{
    if(paused||reduced||hidden||falling||lines.length||size.columns<4||size.limit<3)return;
    const timer=setTimeout(()=>{
      if(!pieceBag.current.length)pieceBag.current=shuffle([0,1,2,3,4,5,6]);
      const move=plan(board,size.columns,size.limit,Math.random,pieceBag.current.pop());
      if(!move)return;
      // One failure in each four-code bag keeps red from dominating the scene.
      if(!codeBag.current.length)codeBag.current=shuffle([choose(warnings),choose(warnings),choose(warnings),choose(failures)]);
      const code=move.rows.length?200:codeBag.current.pop()!;
      const width=Math.max(...move.cells.map(p=>p.x))+1,height=Math.max(...move.cells.map(p=>p.y))+1;
      const margin=Math.max(0,(height-width)/2);
      const canTurn=move.kind!==6&&move.x>=margin&&move.x+width+margin<=size.columns;
      setFalling({id:sequence.current++,move,code,tone:toneOf(code),turns:canTurn?(Math.random()<.65?1:2):0});
    },850);
    return()=>clearTimeout(timer);
  },[board,falling,lines,paused,reduced,hidden,size]);
  useEffect(()=>{
    if(!lines.length||paused||hidden)return;
    const timer=setTimeout(()=>{setBoard(current=>clearRows(current,lines));setLines([]);},400);
    return()=>clearTimeout(timer);
  },[lines,paused,hidden]);
  function lock(piece:Falling){
    const {move,id,code,tone}=piece;
    const locked=[...board,...move.cells.map(p=>({x:p.x+move.x,y:p.y+move.y,piece:id,code,tone}))];
    setBoard(locked);setFalling(undefined);setLines(completeRows(locked,size.columns));
  }
  const staticBoard=useMemo(()=>{
    if(size.columns<4||size.limit<3)return [];
    let cells:Block[]=[];
    for(let i=0;i<4;i++){
      const move=plan(cells,size.columns,size.limit,()=>.37);if(!move)break;
      const code=move.rows.length?200:warnings[i%warnings.length];
      cells=clearRows([...cells,...move.cells.map(p=>({x:p.x+move.x,y:p.y+move.y,piece:i,code,tone:toneOf(code)}))],move.rows);
    }
    return cells;
  },[size.columns,size.limit]);
  const cells=reduced?staticBoard:board,cellWidth=size.width/Math.max(1,size.columns),cellHeight=size.height/Math.max(1,size.rows);
  const labels=[...new Set(cells.map(c=>c.piece))].flatMap(id=>{
    const group=cells.filter(c=>c.piece===id);
    return labelCells(group).map(point=>({...point,code:group[0].code,tone:group[0].tone,piece:id}));
  });
  const playState=paused||hidden?'paused':'running';
  function block(x:number,y:number){return <>
    <rect x={x+1} y={y+1} width="38" height="38" className="error-cell"/>
    <path d={`M${x+3} ${y+37}V${y+3}H${x+37}`} className="error-cell-shine"/>
    <path d={`M${x+3} ${y+37}H${x+37}V${y+3}`} className="error-cell-shadow"/>
  </>;}
  function label(point:Point,rows:number,code:number){
    const x=point.x*40,y=(rows-1-point.y)*40;
    return <>
      <rect x={x+4} y={y+10} width="32" height="20" rx="2" className="settled-code-bed"/>
      <text x={x+20} y={y+20} textAnchor="middle" dominantBaseline="central">{code}</text>
    </>;
  }
  function active(piece:Falling){
    const {move}=piece,width=Math.max(...move.cells.map(p=>p.x))+1,height=Math.max(...move.cells.map(p=>p.y))+1;
    const left=move.x*cellWidth,bottom=move.y*cellHeight;
    return <span className={'error-tile falling '+piece.tone} data-code={piece.code}
      style={{left,bottom,width:width*cellWidth,height:height*cellHeight,animationPlayState:playState,
        '--fall-distance':`${size.height-bottom}px`,
        '--fall-steps':Math.max(1,size.rows-move.y),
        '--label-offset':`${Math.max(0,(Math.max(width,height)-height)*cellHeight/2)+28}px`} as React.CSSProperties}
      onAnimationEnd={event=>{if(event.target===event.currentTarget)lock(piece);}}>
      <svg className="tetris-turn" viewBox={`0 0 ${width*40} ${height*40}`} width="100%" height="100%" aria-hidden="true"
        style={{animationPlayState:playState,'--turn-start':`${-90*piece.turns}deg`,'--turn-mid':`${piece.turns===2?-90:0}deg`} as React.CSSProperties}>
        {move.cells.map(p=><g key={p.x+','+p.y}>{block(p.x*40,(height-1-p.y)*40)}</g>)}
      </svg>
      <span className="fall-code">{piece.code}</span>
    </span>;
  }
  return <>
    <svg className="auth-console-grid" viewBox={`0 0 ${Math.max(1,size.columns)*40} ${Math.max(1,size.rows)*40}`} preserveAspectRatio="none" aria-hidden="true">
      <defs><pattern id={gridId} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40"/></pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${gridId})`}/>
    </svg>
    <div className="error-rain" ref={host} aria-hidden="true">
      {size.limit>0&&<svg className="tetris-stack" viewBox={`0 0 ${size.columns*40} ${size.limit*40}`} preserveAspectRatio="none" style={{height:size.limit*cellHeight}}>
        {cells.map(c=><g key={c.x+','+c.y} data-x={c.x} data-row={c.y} data-piece={c.piece}
          className={'tetris-cell '+c.tone+(!reduced&&lines.includes(c.y)?' line-complete':'')} style={{animationPlayState:playState}}>
          {block(c.x*40,(size.limit-1-c.y)*40)}
        </g>)}
        {labels.map(c=><g key={c.piece+':'+c.x+':'+c.y} className={'tetris-label '+c.tone+(!reduced&&lines.includes(c.y)?' line-complete':'')} style={{animationPlayState:playState}}>
          {label(c,size.limit,c.code)}
        </g>)}
      </svg>}
      {!reduced&&falling&&active(falling)}
    </div>
    {!reduced&&<button type="button" className="error-rain-toggle" aria-label={paused?'Play falling error tiles':'Pause falling error tiles'}
      title={paused?'Play animation':'Pause animation'} onClick={()=>setPaused(!paused)}>
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">{paused?<path d="m5 3 8 5-8 5Z"/>:<path d="M4 3h3v10H4zm5 0h3v10H9z"/>}</svg>
    </button>}
  </>;
}
