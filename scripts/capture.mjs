import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const root=process.env.GENESIS_CAPTURE_URL||'http://127.0.0.1:5173/';
await mkdir('docs/screenshots',{recursive:true});
const browser=await chromium.launch({headless:true});
for(const [name,path,width,height,colorScheme] of [
  ['overview-porcelain','',1366,900,'light'],['overview-mobile','',390,950,'light'],
  ['workbench-obsidian','#/laboratory/think',1366,1050,'dark'],['benchmark-tablet','#/benchmark/THK',768,1024,'light'],
  ['genesis-book','#/book/planning',1366,900,'light'],
]){
  const page=await browser.newPage({viewport:{width,height},colorScheme,reducedMotion:'reduce'});
  await page.goto(root+path,{waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  if (name==='workbench-obsidian'){
    await page.getByRole('button',{name:'Learn transitions'}).click();
    await page.getByRole('button',{name:'Present observations'}).click();
    await page.getByRole('button',{name:'Generate plans'}).click();
    await page.getByRole('heading',{name:'What the learned models predict'}).waitFor();
    await page.getByRole('button',{name:'Execute selected branch'}).click();
    await page.getByText(/Goal (reached|missed) · Actual object/).waitFor();
  }
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`docs/screenshots/${name}.png`,fullPage:name==='workbench-obsidian'});
  await page.close();
}
const cover=await browser.newPage({viewport:{width:1200,height:630},colorScheme:'light',reducedMotion:'reduce'});
await cover.goto(root,{waitUntil:'networkidle'});
await cover.evaluate(()=>document.fonts.ready);
await cover.addStyleTag({content:`
  .site-header,.evidence-strip,.editorial,.chapter-list,.explore-band,.site-footer,.hero-actions,.hero-figure figcaption{display:none!important}
  .hero{width:1090px;height:630px;max-width:none;display:grid;grid-template-columns:1fr .93fr;padding:0;gap:49px}
  .hero h1{font-size:104px}.hero-figure{max-width:490px}
`});
await cover.screenshot({path:'public/assets/social.png'});
const icon=await browser.newPage({viewport:{width:192,height:192}});
await icon.setContent(`<body style="margin:0;background:#1d3548;display:grid;place-items:center;height:192px"><svg width="133" viewBox="0 0 64 64"><g fill="none" stroke="#d6e4e7" stroke-width="2.5"><path d="M32 7 54 19.5v25L32 57 10 44.5v-25ZM32 7v50M10 19.5l44 25m0-25-44 25"/><circle cx="32" cy="32" r="6" fill="#f3e4b7"/></g></svg></body>`);
await icon.screenshot({path:'public/assets/icon.png'});
await browser.close();
