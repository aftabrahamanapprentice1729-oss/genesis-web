import {chromium} from '@playwright/test';
const root=process.env.GENESIS_CAPTURE_URL||'http://127.0.0.1:4173/genesis-web/';
const browser=await chromium.launch({headless:true});
const report=[];
for(const [name,hash,width,height] of [
  ['overview','',1366,900],['mobile overview','',390,850],['relay workbench','#/laboratory/think',1366,900],
]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  const failed=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{if(response.status()>=400)failed.push(response.url());});
  await page.addInitScript(()=>{
    window.genesisLcp=0;
    new PerformanceObserver(list=>{for(const item of list.getEntries()) window.genesisLcp=item.startTime;})
      .observe({type:'largest-contentful-paint',buffered:true});
  });
  await page.goto(root+hash,{waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  const initial=await page.evaluate(()=>{
    const nav=performance.getEntriesByType('navigation')[0];
    const assets=performance.getEntriesByType('resource');
    return {domContentLoadedMs:Math.round(nav.domContentLoadedEventEnd),lcpMs:Math.round(window.genesisLcp),
      transferredBytes:nav.transferSize+assets.reduce((total,row)=>total+row.transferSize,0),
      requests:assets.length+1,overflow:document.documentElement.scrollWidth-window.innerWidth};
  });
  const result={name,...initial,failed,errors};
  if(hash){
    await page.getByRole('button',{name:'Learn transitions'}).click();
    await page.getByRole('button',{name:'Present observations'}).click();
    await page.getByRole('slider',{name:'Maximum horizon'}).fill('8');
    await page.getByRole('button',{name:'Generate plans'}).click();
    const text=await page.getByText(/^Last computation/).innerText();
    result.worker=text.split(' · ')[0];
  }
  report.push(result);
  await page.close();
}
console.log(JSON.stringify(report,null,2));
await browser.close();
if(report.some(item=>item.failed.length||item.errors.length||item.overflow>1))process.exitCode=1;
