import {expect,test} from '@playwright/test';

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']},reducedMotion:'reduce'});

async function webgl(page,selector){
 const viewport=page.locator(selector);
 await viewport.scrollIntoViewIfNeeded();
 await expect(viewport).toHaveAttribute('data-renderer','ready');
 await expect(viewport.locator('canvas')).toBeVisible();
 return viewport;
}

test('The homepage reveals the sculpture and EDEN renders its live world',async({page})=>{
 await page.goto('./');
 await webgl(page,'.origin-webgl');
 await page.getByRole('button',{name:'Follow the spark'}).click();
 await page.getByRole('button',{name:'Reveal the network'}).click();
 await expect(page.getByText('Interconnected activity',{exact:true})).toBeVisible();
 await page.goto('./#/sideways/eden');
 await webgl(page,'.eden-canvas');
 await page.getByRole('button',{name:'Rotate world right'}).click();
 await page.getByRole('button',{name:'Perception'}).click();
 await expect(page.getByRole('button',{name:'Perception'})).toHaveAttribute('aria-pressed','false');
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await expect(page.getByText(/Actions taken/)).not.toHaveText('Actions taken 0');
});

test('Both assembly viewers inspect real components and retain the 2D diagram',async({page})=>{
 for(const [name,component] of [['AEON','equinox'],['TRINITY-S','chronos']]){
  await page.goto(`./#/architectures/${name}`);
  await webgl(page,'.architecture-canvas.three-viewport');
  await page.getByLabel('Inspect component').selectOption(component);
  await page.getByRole('button',{name:'Separate layers'}).click();
  await expect(page.getByRole('button',{name:'Separate layers'})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await page.getByRole('button',{name:'2D diagram',exact:true}).click();
  await expect(page.locator(`[data-component="${component}"]`)).toBeVisible();
 }
});

test('The challenge draws computed alternatives and the observed route',async({page})=>{
 await page.goto('./#/challenge');
 await page.getByRole('button',{name:'Learn the routes'}).click();
 await page.getByRole('button',{name:'Compare possible routes'}).click();
 await webgl(page,'.branch-canvas');
 const selector=page.getByLabel('Inspect a predicted path');
 await expect.poll(()=>selector.locator('option').count()).toBeGreaterThan(1);
 await selector.selectOption({index:1});
 await page.getByRole('button',{name:'Follow this prediction'}).click();
 await page.getByRole('button',{name:'Run the chosen route'}).click();
 await expect(page.getByText('Observed outcome',{exact:true})).toBeVisible();
});

test('The three math labs render their actual state and offer a flat view',async({page})=>{
 for(const name of ['EQUINOX','CHRONOS','ADAM']){
  await page.goto(`./#/architectures/${name}`);
  await webgl(page,'.phase-canvas');
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await page.getByRole('button',{name:/Show 2D/}).click();
  await expect(page.locator('.phase-canvas')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/Show spatial/})).toBeVisible();
 }
});

test('EDEN and the homepage stay usable with WebGL disabled',async({page})=>{
 await page.addInitScript(()=>{
  const getContext=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...rest){
   return type.startsWith('webgl')?null:getContext.call(this,type,...rest);
  };
 });
 await page.goto('./');
 await expect(page.locator('.origin-webgl')).toHaveAttribute('data-renderer','fallback');
 await page.getByRole('button',{name:'Follow the spark'}).click();
 await page.goto('./#/sideways/eden');
 const viewport=page.locator('.eden-canvas');
 await viewport.scrollIntoViewIfNeeded();
 await expect(viewport).toHaveAttribute('data-renderer','fallback');
 await expect(page.getByRole('img',{name:/EDEN world/})).toBeVisible();
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await expect(page.getByText(/Actions taken/)).not.toHaveText('Actions taken 0');
});
