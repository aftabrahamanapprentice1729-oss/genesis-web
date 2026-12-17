import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

const root=process.env.GENESIS_CAPTURE_URL||'http://127.0.0.1:5173/';
const output='docs/screenshots/web-0002a';
await mkdir(output,{recursive:true});
const browser=await chromium.launch();
for(const [name,width,height,theme] of [
  ['journey-porcelain',1440,1000,'light'],['journey-obsidian',1440,1000,'dark'],
  ['journey-mobile',390,930,'light'],['challenge-mobile',390,950,'dark'],
]){
  const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce'});
  await page.goto(root+(name.startsWith('challenge')?'#/challenge':''));
  await page.evaluate(()=>document.fonts.ready);
  if(name.startsWith('challenge')){
    await page.getByRole('button',{name:'Learn the routes'}).click();
    await page.getByRole('button',{name:'Compare possible routes'}).click();
    await page.getByRole('button',{name:'Run the chosen route'}).click();
    await page.getByRole('heading',{name:'Actual outcome'}).waitFor();
  } else {
    await page.getByRole('button',{name:'Follow the spark'}).click();
    await page.getByRole('button',{name:'Reveal the network'}).click();
    await page.locator('canvas').waitFor();
  }
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`${output}/${name}.png`,fullPage:name.startsWith('challenge')});
  await page.close();
}
const ink=await browser.newPage({viewport:{width:1440,height:900},colorScheme:'light'});
await ink.goto(root);
await ink.evaluate(()=>document.fonts.ready);
await ink.getByRole('button',{name:'Theme settings'}).click();
await ink.getByRole('button',{name:/Obsidian/}).evaluate(button=>button.click());
await ink.waitForFunction(()=>{
  const clip=document.documentElement.style.getPropertyValue('--ink-front');
  return clip&&Number(clip.match(/-?[\d.]+/)[0])>1950;
});
await ink.screenshot({path:`${output}/ink-in-motion.png`});
await browser.close();
