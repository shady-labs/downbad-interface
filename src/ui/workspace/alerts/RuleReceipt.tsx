import {useEffect,useRef} from 'react';
import type {SavedRule} from './AlertEditor.tsx';

// Mount only beside the row identified by the create response, never by name or position.
export function RuleReceipt({rule}:{rule:SavedRule}){
  const ref=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    ref.current?.focus({preventScroll:true});
    ref.current?.scrollIntoView({block:'center'});
  },[rule]);
  return <span className="rule-saved block mt-2 [overflow-wrap:anywhere]" tabIndex={-1} ref={ref} role="status">{rule.text}</span>;
}
