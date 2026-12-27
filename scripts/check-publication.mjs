// Synthetic browser fixtures. Keep every write inside Playwright.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createSite} from '../src/site.mjs';

const site=createServer(createSite('http://127.0.0.1:1',undefined,'')).listen(0,'127.0.0.1');
await once(site,'listening');
const origin='http://127.0.0.1:'+site.address().port;
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const [theme,width] of [['light',390],['graphite',1366],['light',1366],['graphite',390]]){
    const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    p.setDefaultTimeout(6000);
    const errors=[],writes=[];
    p.on('pageerror',e=>errors.push(e.name));
    const workspace={slug:'orbit',name:'Orbit'};
    let mode='normal';
    const monitor={id:'m1',name:'Public API',type:'http',target:'https://example.org/',published:false};
    const page={title:'Orbit',description:'Service health',path:'/status/orbit',enabled:false,theme:theme==='light'?'graphite':'light'};
    const incidents=[{id:'i',state:'resolved',title:'File upload delays',impact:'minor',updates:[
      {state:'investigating',time:1000,message:'Early investigation'},
      {state:'resolved',time:2000,message:'Resolved safely'}
    ]}];
    await p.addInitScript(t=>localStorage.setItem('overline.theme',t),theme);
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.origin!==origin)return r.abort();
      const path=url.pathname.replace('/app/api','');
      const json=data=>r.fulfill({json:data});
      if(req.method()!=='GET'){
        writes.push([path,req.method(),req.postDataJSON()]);
        if(path==='/status-page')Object.assign(page,req.postDataJSON());
        if(path==='/monitors/m1')Object.assign(monitor,req.postDataJSON());
        return json({ok:true});
      }
      if(path==='/app/auth/session')return json({user:{name:'Alex'},workspace,workspaces:[workspace]});
      if(path==='/status-page')return json(page);
      if(path==='/monitors'){
        if(mode==='error')return r.fulfill({status:503,json:{error:'Try again'}});
        return json({items:mode==='empty'?[]:mode==='duplicate'?
          [{...monitor,id:'other',target:'https://example.org:8443/test?token=private'},monitor]:[monitor]});
      }
      if(path==='/monitors/m1/analytics')return json({until:Date.now(),total:10,passing:9,buckets:[{slot:89,passing:9,total:10}]});
      if(path==='/incidents')return json({items:incidents});
      if(path==='/status-page/components')return json({items:[],monitors:monitor.published?[{id:monitor.id,name:monitor.name,state:'operational'}]:[]});
      if(url.pathname.startsWith('/app/api/'))return json({items:[]});
      return r.continue();
    });
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.goto(origin+'/app#status');
    if(width===390){
      mode='error';
      await button('Add service').click();
      await button('Retry').click();
      await p.getByText(/Couldn’t check/).waitFor();
      assert.equal(await button('Add manual service').count(),0);
      mode='empty';
      await button('Retry').click();
      await button('Add manual service').waitFor();
      await button('← Back to Status Pages').click();
      mode='duplicate';
    }
    await button('Add service').click();
    if(mode==='duplicate'){
      await button('Public API · example.org · http').click();
      await p.getByLabel(/I want a separate listing/).check();
    }else await button('Public API · http').click();
    const audience=p.getByText(/Only this workspace can see/);
    assert.ok((await audience.boundingBox()).y<(await button('Add to status page').boundingBox()).y);
    await button('Add to status page').click();
    assert.equal(writes.length,0);
    await p.getByLabel(/Share this monitor/).check();
    await button('Add to status page').click();
    await p.getByRole('link',{name:'View monitor'}).waitFor();
    assert.deepEqual(writes,[['/monitors/m1','PATCH',{published:true}]]);
    await button('Page settings').click();
    await p.locator('[name=title]').fill('Orbit status');
    await button('Preview changes').click();
    await p.getByRole('heading',{name:'Orbit status'}).waitFor();
    await button('← Back to settings').click();
    assert.equal(await p.locator('[name=title]').inputValue(),'Orbit status');
    assert.equal(writes.length,1);
    if(width===390){
      await button('Preview changes').click();
      await button('Save and review').click();
    }else{
      await button('Save settings').click();
      await p.getByRole('heading',{name:'Orbit status'}).waitFor();
      await button('Page settings').click();
      await button('Review publication').press('Enter');
    }
    await button('Publish page').waitFor();
    assert.equal(writes[1][2].enabled,undefined);
    await p.getByText('Early investigation').waitFor();
    await p.getByText('Resolved safely').waitFor();
    await p.getByText(/9 of 10 checks passed/).waitFor();
    assert.ok(await p.getByLabel(/Anyone with the link/).evaluate(el=>el.compareDocumentPosition(document.querySelector('.history')) & Node.DOCUMENT_POSITION_PRECEDING));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+'/publish-'+theme+'-'+width+'.png',fullPage:true});
    await button('Publish page').press('Enter');
    assert.equal(writes.length,2);
    await p.getByLabel(/Anyone with the link/).check();
    incidents[0].updates.push({state:'resolved',time:3000,message:'Later clarification'});
    await button('Publish page').press('Enter');
    await p.getByText(/The page changed/).waitFor();
    assert.equal(writes.length,2);
    assert.equal(await p.getByLabel(/Anyone with the link/).count(),0);
    await button('Review latest').click();
    await p.getByLabel(/Anyone with the link/).waitFor();
    assert.ok(!await p.getByLabel(/Anyone with the link/).isChecked());
    await p.getByText('Later clarification').waitFor();
    await p.getByLabel(/Anyone with the link/).check();
    await button('Publish page').press('Enter');
    await p.getByRole('link',{name:'Open status page'}).waitFor();
    assert.deepEqual(writes[2],['/status-page','PATCH',{enabled:true}]);
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Publication passed',theme,width);
  }
}finally{await browser.close();site.closeAllConnections();site.close();}
