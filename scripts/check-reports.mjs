// Synthetic admin, no credentials and no external targets.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {createSite} from '../src/site.mjs';

async function listen(handler){
  const server=createServer(handler).listen(0,'127.0.0.1');
  await once(server,'listening');
  return {origin:'http://127.0.0.1:'+server.address().port,close(){server.closeAllConnections();server.close();}};
}
const calls=[];
let locked=false;
const example={slug:'example',title:'Usability review',summary:'First visits and navigation.',category:'UX',date:'2026-12-27'};
const entries=Array.from({length:5},(_,i)=>({
  title:'Navigation '+i, text:'Sample finding', priority:i?'P2':'P1', images:[{label:'Open screenshot',asset:'one'}]
}));
const upstream=await listen((req,res)=>{
  function send(data){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data));}
  const path=req.url;
  if(path==='/admin/overview')return send({handle:'Test',worker:true,now:Date.now(),until:Date.now()+60000,
    settings:{overdue:0},users:[],servers:[],monitors:[],workspaces:[],deliveries:[],audit:[]});
  if(path.startsWith('/admin/reports'))calls.push(path);
  if(path==='/admin/reports')return send({items:[example]});
  if(path==='/admin/reports/example'){
    if(locked)return res.writeHead(403,{'Content-Type':'application/json'}).end('{}');
    return send({title:example.title,document:{introduction:example.summary,sections:[{title:'Findings',entries}]}});
  }
  if(path==='/admin/reports/example/images/one')return res.writeHead(200,{'Content-Type':'image/png'})
    .end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
  return send({});
});
const site=await listen(createSite(upstream.origin,undefined,''));
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const theme of ['light','graphite'])for(const width of [320,1366]){
    calls.length=0;
    locked=false;
    const page=await browser.newPage({viewport:{width,height:900}});
    await page.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
    page.setDefaultTimeout(6000);
    await page.goto(site.origin+'/admin');
    await page.getByText('Needs attention',{exact:true}).waitFor();
    assert.deepEqual(calls,[]);
    await page.getByRole('link',{name:'Reports',exact:true}).press('Enter');
    const search=page.getByLabel('Search reports');
    await search.fill('zzz');
    await page.getByText('No matching reports.').waitFor();
    await search.clear();
    assert.deepEqual(calls,['/admin/reports']);
    await page.locator('.report-list a').press('Enter');
    await page.getByLabel('Priority',{exact:true}).selectOption('P1');
    await page.getByText('1 of 5').waitFor();
    await page.locator('.report-entry summary').press('Enter');
    assert.equal(calls.length,2);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.REPORT_PREVIEW_DIR)await page.screenshot({path:process.env.REPORT_PREVIEW_DIR+'/'+theme+width+'.png'});
    await page.getByRole('button',{name:'Open screenshot'}).press('Enter');
    await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth===1);
    assert.equal(calls.length,3);
    await page.getByLabel('Zoom screenshot').click();
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('link',{name:/All reports/}).click();
    locked=true;
    await page.locator('.report-list a').click();
    await page.getByText('Check access',{exact:true}).waitFor();
    assert.equal(await page.locator('.reports').count(),0);
    await page.close();
    console.log(theme,width,'passed');
  }
}finally{await browser.close();site.close();upstream.close();}
