import {useState} from 'react';
import {utcTime} from './monitorFlow.ts';
import {ageLabel} from './monitorState.ts';

// The workspace refresh drives ages. Exact time is available without hover.
export function ObservedAt({at,label='Checked'}:{at:number;label?:string}) {
  const [open,show]=useState(false);
  const exact=utcTime(at);
  return <button type="button" className="max-w-full p-0 [border:0] [background:none] [font:inherit] [color:inherit] [text-align:inherit] [overflow-wrap:anywhere] cursor-pointer hover:underline focus-visible:underline" aria-label={label+' '+exact}
    onFocus={()=>show(true)} onClick={()=>show(true)} onBlur={()=>show(false)}
    onKeyDown={event=>{if(event.key==='Escape')show(false);}}>
    <time dateTime={new Date(at).toISOString()}>{open?exact:ageLabel(at)}</time>
  </button>;
}
