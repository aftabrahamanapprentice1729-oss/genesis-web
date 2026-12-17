import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
await mkdir('docs/screenshots/web-0002c',{recursive:true});
const browser=await chromium.launch();
for(const [name,path,width,theme] of [['equinox','architectures/EQUINOX',1440,'dark'],['equinox-mobile','architectures/EQUINOX',390,'light'],['eden','sideways/eden',1440,'light']]){
 const page=await browser.newPage({viewport:{width,height:950},colorScheme:theme,reducedMotion:'reduce'});
 await page.goto(`http://127.0.0.1:4173/genesis-web/#/${path}`);
 if(name==='eden'){await page.getByRole('button',{name:'Start',exact:true}).click();await page.getByText(/Chose (North|East|South|West)/).waitFor();}
 else {await page.getByRole('slider',{name:'External stimulus'}).fill('1');await page.waitForTimeout(1500);}
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:`docs/screenshots/web-0002c/${name}.png`});
 await page.close();
}
await browser.close();
