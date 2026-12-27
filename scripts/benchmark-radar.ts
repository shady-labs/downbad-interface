// Optional lab run on Node 24 and Chrome, from a disposable checkout:
// npm ci --ignore-scripts && npm run build
// npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1
// node scripts/benchmark-radar.ts
// No production API, credentials or external monitor requests. Compare builds on
// the same machine. The second frame is a rendering proxy, not a field INP score.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { cpus } from 'node:os';
import { createSite } from '../src/server/site.ts';
import type { RadarItem } from '../src/ui/shared/contracts.ts';
import { slots } from '../src/ui/pages/radar/radarHistory.ts';

const playwright: string = 'playwright'; // Optional, outside the app dependency tree.
const { chromium } = await import(playwright);
const until = Date.UTC(2026,10,1,7);
const items: RadarItem[] = Array.from({length:10}, (_,i)=>({
  name:'Synthetic '+i, slug:'synthetic-'+i, state:'operational', period:60, checked:until, incidents:[],
  samples:Array.from({length:24},(_,slot)=>({time:until-60000*(23-slot),state:'operational',latency:slot+13+i})),
  windows:[1,7,30,90].map(days=>({
    days, since:until-days*86400000, until, total:slots(days)*5, passing:slots(days)*5,
    buckets:Array.from({length:slots(days)},(_,slot)=>({
      slot, state:'operational' as const, total:5, passing:5, latency:slot+13+i,
    })),
  })),
}));

type Timing = {elapsed:number; longTasks:number};
async function measure({count,cycles}:{count:number;cycles:number}): Promise<Timing[]> {
  const frame = () => new Promise(resolve=>requestAnimationFrame(resolve));
  const tasks: PerformanceEntry[] = [];
  const observer = new PerformanceObserver(list=>tasks.push(...list.getEntries()));
  observer.observe({entryTypes:['longtask']});
  const times: Timing[] = [];
  for (let i=0; i<cycles; i++) {
    document.querySelector<HTMLButtonElement>('.time-picker button')!.click();
    await frame();
    await frame();
    if (document.querySelectorAll('.radar-chart svg g').length !== 24*count) throw Error('Live chart missing');
    const select = document.querySelector<HTMLSelectElement>('select[aria-label="More timeframes"]')!;
    const start = performance.now();
    select.value = '90';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await frame();
    await frame();
    const end = performance.now();
    if (document.querySelectorAll('.radar-chart svg g').length !== 90*count) throw Error('90d chart missing');
    await new Promise(resolve=>setTimeout(resolve,50));
    times.push({
      elapsed:Math.round(end-start),
      longTasks:tasks.filter(e=>e.startTime >= start-1 && e.startTime < end).length,
    });
  }
  observer.disconnect();
  return times;
}

const browser = await chromium.launch({channel:'chrome'});
const server = createSite('http://127.0.0.1:1',undefined,'').listen(0,'127.0.0.1');
async function session(url:string, rate:number, mobile:boolean): Promise<Timing[]> {
  const page = await browser.newPage({
    locale:mobile?'fr-FR':'en-US', timeZoneId:mobile?'Europe/Paris':'America/New_York',
    hasTouch:mobile, viewport:{width:mobile?390:1440,height:900},
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate});
  type Route = {fulfill(options:{json:unknown}): Promise<void>};
  await page.route('**/v1/radar',(route:Route)=>route.fulfill({json:{items,serverTime:until}}));
  await page.addInitScript((light:boolean)=>localStorage.setItem('overline.theme',light?'light':'graphite'),mobile);
  await page.goto(url+'/radar');
  const chart = page.locator('.radar-chart').first();
  await chart.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const times = await page.evaluate(measure,{count:items.length,cycles:mobile?1:4});
  await chart.scrollIntoViewIfNeeded();
  const tip = page.locator('.reading-tip');
  for (const [key,index] of [['Home',1],['End',90]] as const) {
    if (mobile) await chart.tap({position:{x:index===1?1:(await chart.boundingBox()).width-1,y:5}});
    else await chart.press(key);
    await tip.waitFor();
    assert.equal(await chart.getAttribute('aria-valuenow'),String(index));
    const expected = await page.evaluate(({until,index}:{until:number;index:number})=>{
      const format = (t:number)=>new Date(t).toLocaleString(undefined,{
        month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',
      });
      const start = until-(91-index)*86400000;
      return format(start)+' – '+format(start+86400000);
    },{until,index});
    assert.equal(await tip.locator('strong').textContent(),expected);
    assert.ok((await chart.getAttribute('aria-valuetext')).includes(expected));
    const box = await tip.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=page.viewportSize().width);
  }
  await chart.press('Escape');
  await tip.waitFor({state:'hidden'});
  await page.close();
  return times;
}

try {
  await once(server,'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'http://127.0.0.1:'+address.port;
  console.log({chrome:browser.version(),node:process.version,cpu:cpus()[0]?.model,platform:process.platform});
  for (const rate of [4,1]) {
    const times: Timing[] = [];
    for (let i=0; i<3; i++) times.push(...await session(url,rate,false));
    const sorted = times.map(t=>t.elapsed).sort((a,b)=>a-b);
    const medianMs = (sorted[5]!+sorted[6]!)/2;
    console.log({rate,times,medianMs,longTasks:times.reduce((sum,t)=>sum+t.longTasks,0)});
    if (rate===4 && medianMs>=60) console.warn('Review radar 90d latency against the 60 ms lab budget');
  }
  console.log('Light touch smoke',await session(url,1,true));
} finally {
  await browser.close();
  server.close();
}
