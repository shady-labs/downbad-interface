// Optional release artwork export. Run with Playwright and Chrome when the
// source logo or loader changes. Keep published versions for old messages.
import {readFile, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const assets = new URL('../src/ui/assets/', import.meta.url);
const data = async (name, mime) => 'data:image/'+mime+';base64,'+(await readFile(new URL(name,assets))).toString('base64');
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage();
  const files = await page.evaluate(async ([logo, sprite]) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const size = (w,h) => {
      canvas.width = w*2;
      canvas.height = h*2;
      ctx.scale(2,2);
      ctx.imageSmoothingEnabled = false;
    };
    const rect = (x,y,w,h,color) => {
      ctx.fillStyle=color;
      ctx.fillRect(x,y,w,h);
    };
    const image = async src => {
      const img = new Image();
      img.src=src;
      await img.decode();
      return img;
    };
    size(44,44);
    rect(4,0,36,44,'#faf8ed');
    rect(0,4,44,36,'#faf8ed');
    ctx.drawImage(await image(logo),2,2,40,40);
    const mark = canvas.toDataURL();
    size(288,112);
    const gold='#ffd737', lilac='#b69af4';
    for(let x=8;x<288;x+=12)for(let y=8;y<112;y+=12)
      rect(x,y,2,2,x<44?'#23262b':'#313139');
    const star=(x,y,color)=>{
      rect(x-4,y,10,2,color);
      rect(x,y-4,2,10,color);
    };
    star(32,65,lilac);
    star(128,20,'#faf8ed');
    star(228,34,gold);
    star(268,14,lilac);
    // A stepped skyline using the dashboard's stacked blocks.
    const heights=[1,1,3,2,4,3,2,2,1,1,3,5,4,3,5,7,6,9];
    for(const [i,height] of heights.entries()){
      const x=37+i*14;
      for(let j=0;j<height;j++){
        const y=106-j*8;
        rect(x,y,12,6,j===height-1 && [4,11,15,17].includes(i)?lilac:
          ['#343044','#51416b','#715298'][(i+3)%3]);
      }
    }
    // Same graphite frame as reduced-motion mode in the app.
    ctx.drawImage(await image(sprite),650,44,130,44,56,19,130,44);
    return [mark,canvas.toDataURL()];
  },[await data('down-bad.svg','svg+xml'),await data('pixel-bot.png','png')]);
  for (const [i,name] of ['email-logo-v1','email-bot-v1'].entries()) {
    await writeFile(new URL(name+'.png', assets), Buffer.from(files[i].split(',')[1],'base64'));
  }
} finally { await browser.close(); }
