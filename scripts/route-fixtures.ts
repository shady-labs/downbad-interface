import type {Monitor, RadarItem, StatusSnapshot} from '../src/ui/shared/contracts.ts';
import {slots} from '../src/ui/pages/radar/radarHistory.ts';

export const histories = ['empty','sparse','stale','full'] as const;
export type History = typeof histories[number];

export function fixtures(history: History) {
  const until = Date.now();
  const checked = until - (history==='stale' ? 3600000 : 5000);
  const freshness = history==='stale' ? 'stale' : 'fresh';
  const keep = (index:number) => history!=='empty' && (history!=='sparse' || index%4===0);
  const services=Array.from({length:10},(_,index)=>{
    const id='fixture-'+index;
    const recentChecks=Array.from({length:24},(_,i)=>({
      time:checked-(23-i)*60000, state:'operational', latency:20+index+i,
    })).filter((_,i)=>keep(23-i));
    const windows=[1,7,30,90].map(days=>{
      const buckets=Array.from({length:slots(days)},(_,slot)=>({
        slot,total:5,passing:5,latency:30+index+slot,state:'operational' as const,degraded:false,
      })).filter(b=>keep(b.slot));
      return {days,until,since:until-days*86400000,total:buckets.length*5,passing:buckets.length*5,buckets};
    });
    return {id,name:'Synthetic '+index,state:recentChecks.length?'operational':'pending',
      checkedAt:recentChecks.length?checked:undefined,freshness,recentChecks,windows};
  });
  const status:StatusSnapshot={title:'Lab',theme:'light',updatedAt:new Date(until).toISOString(),incidents:[],
    components:services.map(({id,name,state,checkedAt,freshness,windows})=>({id,name,state,checkedAt,freshness,windows,source:'monitor'}))};
  const radar:RadarItem[]=services.map(({id,name,state,checkedAt,recentChecks,windows})=>({
    name,slug:id,state,period:60,checked:checkedAt??null,samples:recentChecks,windows:windows.filter(w=>w.total),incidents:[],
  }));
  const monitors:Monitor[]=services.map(({id,name,state,checkedAt,freshness,recentChecks})=>({
    id,name,type:'http',target:'https://'+id+'.invalid',status:state,intervalSeconds:60,failureThreshold:2,
    paused:false,published:false,checkedAt,freshness,recentChecks,
  }));
  return {status,radar:{serverTime:until,items:radar},monitors:{items:monitors}};
}
