import {chromium} from '@playwright/test';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const base=process.env.GENESIS_CAPTURE_URL||'http://127.0.0.1:5173/';
const target='docs/screenshots/web-0002b';
await mkdir(target,{recursive:true});
const browser=await chromium.launch();
for(const [name,id,theme,width] of [
  ['architecture-library','','light',1440],['aeon-obsidian','AEON','dark',1440],
  ['trinity-porcelain','TRINITY-S','light',1440],['aeon-mobile','AEON','light',390],
  ['aeon-flow','AEON','dark',1440],['trinity-inspection','TRINITY-S','dark',1440],
]){
  const page=await browser.newPage({viewport:{width,height:width===390?920:1080},colorScheme:theme});
  await page.goto(`${base}#/architectures${id?'/'+id:''}`);
  await page.locator('.core-svg').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  if(name==='aeon-flow'){
    await page.getByRole('button',{name:'Send a signal'}).click();
    await page.locator('[data-pulse="3"][visibility="visible"]').waitFor();
    await page.waitForTimeout(150);
    await page.getByRole('button',{name:'Pause',exact:true}).click();
  }else if(name==='trinity-inspection'){
    await page.getByRole('button',{name:'Measured activity',exact:true}).click();
    await page.getByLabel('Inspect component').selectOption('chronos');
    await page.getByText('Mathematics and dimensions',{exact:true}).click();
    await page.getByRole('heading',{name:'Phase by unit (radians)'}).waitFor();
    await page.addStyleTag({content:'.site-header{position:static}'});
    await page.locator('.core-inspector').scrollIntoViewIfNeeded();
  }
  if(name==='trinity-inspection')await page.locator('.core-inspector').screenshot({path:`${target}/${name}.png`});
  else {await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${target}/${name}.png`});}
  await page.close();
}
const videoDir=await mkdtemp(join(tmpdir(),'genesis-core-video-'));
const context=await browser.newContext({viewport:{width:1365,height:1024},colorScheme:'dark',recordVideo:{dir:videoDir,size:{width:960,height:720}}});
try {
  const page=await context.newPage();
  await page.goto(`${base}#/architectures/AEON`);
  await page.getByRole('button',{name:'Send a signal'}).click();
  await page.locator('[data-component="fusion"].active').waitFor();
  await page.locator('[data-component="output"].active').waitFor();
  const video=page.video();
  await context.close();
  await video.saveAs(`${target}/aeon-signal.webm`);
} finally {
  await context.close();
  await rm(videoDir,{recursive:true,force:true});
  await browser.close();
}
