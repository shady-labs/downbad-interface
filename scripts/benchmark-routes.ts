// Disposable local lab only. See docs/observability/route-budgets.md.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {cpus} from 'node:os';
import express from 'express';
import {createSite} from '../src/server/site.ts';
import {fixtures,histories,type History} from './route-fixtures.ts';

const playwright:string=process.env.PLAYWRIGHT_MODULE || 'playwright';
const {chromium}=await import(playwright);
const cases=[
  {path:'/radar',ready:'.radar-chart',input:'.time-picker button:nth-child(2)'},
  {path:'/status/lab',ready:'.component .history',input:'.time-picker button:first-child'},
  {path:'/app#monitors',ready:'#open-fixture-0',input:'#new-monitor'},
];
const account={slug:'lab',name:'Lab'};
let seed=fixtures('full');
const api=express()
  .get('/v1/radar',(_req,res)=>res.json(seed.radar))
  .get(['/status/lab','/status/lab/data'],(_req,res)=>res.json(seed.status))
  .get('/app/auth/session',(_req,res)=>res.json({user:{name:'Lab'},workspace:account,workspaces:[account]}))
  .get('/app/api/monitors',(_req,res)=>res.json(seed.monitors))
  .get('/app/api/developers/activity',(_req,res)=>res.json({plans:[],items:[]}))
  .get('/app/api/workspace',(_req,res)=>res.json({monitorLimit:50}))
  .get(['/app/api/servers','/app/api/links'],(_req,res)=>res.json({items:[]}));

async function listen(app:express.Express) {
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  assert(address && typeof address==='object');
  return {origin:'http://127.0.0.1:'+address.port,server};
}

type Metrics={lcp:number;cls:number;longTasks:number;taskMs:number;inputMs:number};
declare global {interface Window {lab:Metrics}}
function observe() {
  const data=window.lab={lcp:0,cls:0,longTasks:0,taskMs:0,inputMs:0};
  let start=0,last=0,score=0;
  for(const type of ['longtask','largest-contentful-paint','layout-shift']) {
    new PerformanceObserver(entries=>{
      for(const entry of entries.getEntries()){
        if(type==='longtask'){data.longTasks++;data.taskMs+=entry.duration;}
        if(type==='largest-contentful-paint')data.lcp=Math.round(entry.startTime);
        if(type==='layout-shift'){
          const shift=entry as PerformanceEntry & {hadRecentInput:boolean;value:number};
          if(shift.hadRecentInput)continue;
          if(shift.startTime-last>1000 || shift.startTime-start>5000){score=0;start=shift.startTime;}
          last=shift.startTime;
          score+=shift.value;
          data.cls=Math.max(data.cls,score);
        }
      }
    }).observe({type,buffered:true});
  }
  addEventListener('click',e=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    data.inputMs=Math.round(performance.now()-e.timeStamp);
  })),{capture:true,once:true});
}

function snapshot(){
  const resources=performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const assets=resources.filter(r=>new URL(r.name).pathname.startsWith('/assets/'));
  return {...window.lab,cls:+window.lab.cls.toFixed(4),
    fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime??0),
    requests:resources.length+1,assets:assets.length,transfers:assets.filter(a=>a.transferSize>0).length,
    bytes:assets.reduce((n,a)=>n+a.transferSize,0)};
}

const browser=await chromium.launch({channel:'chrome',args:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
]});
const backend=await listen(api);
const web=await listen(createSite(backend.origin,undefined,''));
const errors:string[]=[];

async function run(route:typeof cases[number],history:History,cpu:number,width:number,session:number){
  seed=fixtures(history);
  const page=await browser.newPage({viewport:{width,height:900},locale:'en-US',timeZoneId:'UTC',hasTouch:width<600});
  page.setDefaultTimeout(5000);
  page.on('pageerror',(err:Error)=>errors.push(err.message));
  page.on('response',(response:{status():number;url():string})=>{
    const u=new URL(response.url());
    if(u.origin!==web.origin || response.status()>=400)errors.push(response.status()+' '+u.pathname);
  });
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
  await page.addInitScript(observe);
  try {
    for(const cache of ['cold','warm']){
      // The workspace uses hash navigation. Reset its document while retaining the HTTP cache.
      if(cache==='warm')await page.goto('about:blank');
      await page.goto(web.origin+route.path);
      await page.locator(route.ready).first().waitFor();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(150);
      const metrics=await page.evaluate(snapshot);
      assert(metrics.fcp && metrics.lcp && metrics.assets,route.path+' missing paint or assets');
      const heap=(await cdp.send('Runtime.getHeapUsage')).usedSize;
      const input=page.locator(route.input).first();
      if(width<600)await input.tap();
      else await input.click();
      await page.waitForFunction(()=>window.lab.inputMs>0);
      if(route.input==='#new-monitor')await page.waitForURL('**#monitors?new=1');
      else await page.locator(route.input+'[aria-pressed=true]').first().waitFor();
      const inputMs=await page.evaluate(()=>window.lab.inputMs);
      assert.deepEqual(errors,[]);
      if(session)console.log(JSON.stringify({path:route.path,history,width,cpu,session,cache,...metrics,heap,inputMs}));
    }
  } finally {await page.context().close();}
}

try {
  console.error(process.version,browser.version(),cpus()[0]?.model);
  const smoke=process.argv.includes('--smoke');
  for(const route of cases){
    if(!smoke)await run(route,'full',1,1440,0);
    for(const history of histories){
      const timed=!smoke && (history==='full' || process.argv.includes('--matrix'));
      for(const width of timed?[1440,390]:[1440]){
        for(let session=1;session<=(timed?3:1);session++){
          for(const cpu of timed?[1,4]:[1])await run(route,history,cpu,width,session);
        }
      }
    }
  }
} finally {
  await browser.close();
  web.server.close();
  backend.server.close();
}
