import {test,expect} from '@playwright/test';

test('EQUINOX live controls change the simulated state',async({page})=>{
 await page.goto('./#/architectures/EQUINOX');
 await expect(page.getByRole('heading',{name:'Can a signal keep its rhythm?'})).toBeVisible();
 const reading=page.locator('.osc-reading strong');
 const before=await reading.textContent();
 await expect.poll(()=>reading.textContent()).not.toBe(before);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const stopped=await reading.textContent();
 await page.waitForTimeout(150);
 expect(await reading.textContent()).toBe(stopped);
 await page.getByRole('slider',{name:'External stimulus'}).fill('1');
 await page.getByRole('button',{name:'Step',exact:true}).click();
 await expect(reading).not.toHaveText(stopped);
 await page.getByLabel('Show uncoupled comparison').check();
 await page.getByRole('button',{name:'Reset',exact:true}).click();
 await expect(page.getByText('amplitude · step 0')).toBeVisible();
});

test('AEON acts autonomously in the original local world',async({page})=>{
 test.skip(!process.env.GENESIS_TEST_AUTONOMOUS,'Requires local engine on port 8766');
 await page.goto('./#/sideways/eden');
 await page.getByLabel('Execution mode').selectOption('native');
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await expect(page.getByText(/Chose (North|East|South|West)/)).toBeVisible({timeout:10000});
 const actions=page.getByText(/Actions taken/);
 const count=await actions.textContent();
 await expect.poll(()=>actions.textContent()).not.toBe(count);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const paused=await actions.textContent();
 await page.waitForTimeout(800);
 expect(await actions.textContent()).toBe(paused);
});

test('Public EDEN computes two policies on the same seed with every local engine blocked',async({page})=>{
 const localRequests=[];
 await page.route(/^http:\/\/(?:127\.0\.0\.1|localhost):876[56]\//,route=>{
  localRequests.push(route.request().url());
  return route.abort();
 });
 await page.goto('./#/sideways/eden');
 const world=page.getByRole('img',{name:/EDEN world/});
 const models=page.getByLabel('EDEN architecture');
 const start=page.getByRole('button',{name:'Start',exact:true});
 const end=page.getByRole('button',{name:'Show final result'});
 const actions=page.getByText(/Actions taken/);
 await expect(world).toBeVisible();
 await expect(actions).toHaveText('Actions taken 0');
 await expect(models.locator('option').filter({hasText:'TRINITY-S'})).toBeEnabled();
 await start.click();
 await expect(page.getByText(/Chose (North|East|South|West)/)).toBeVisible({timeout:10000});
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const count=await actions.textContent();
 await page.waitForTimeout(350);
 await expect(actions).toHaveText(count);
 await page.getByRole('button',{name:'Resume',exact:true}).click();
 await expect(actions).not.toHaveText(count);
 await end.click();
 const comparison=page.getByRole('table',{name:'EDEN survival comparison'});
 const aeon=await comparison.getByRole('row',{name:/^AEON /}).getByRole('cell').allTextContents();
 await models.selectOption('ADAM');
 await expect(actions).toHaveText('Actions taken 0');
 const requested=page.waitForResponse(response=>response.url().endsWith('/models/eden-adam.json'));
 await start.click();
 expect((await requested).ok()).toBeTruthy();
 await end.click({timeout:10000});
 const adam=await comparison.getByRole('row',{name:/^ADAM /}).getByRole('cell').allTextContents();
 expect(adam.slice(1)).not.toEqual(aeon.slice(1));
 await page.getByRole('button',{name:'Reset',exact:true}).click();
 await expect(actions).toHaveText('Actions taken 0');
 await page.getByLabel('World seed').selectOption('47001');
 await expect(comparison).toHaveCount(0);
 expect(localRequests).toEqual([]);
});

test('EDEN runs archived TRINITY and all six experimental readouts',async({page})=>{
 test.setTimeout(60_000);
 await page.goto('./#/sideways/eden');
 const models=page.getByLabel('EDEN architecture');
 const start=page.getByRole('button',{name:'Start',exact:true});
 for(const [model,label] of [
  ['TRINITY-S','Archived EDEN-0007 policy'],
  ...['NEXUS','FRACTA','EQUINOX','EQUINOX-S','RATE-S','CHRONOS']
    .map(name=>[name,'Post-v0.1 experimental readout']),
 ]){
  await models.selectOption(model);
  await expect(page.getByText(label,{exact:true})).toBeVisible();
  const requested=page.waitForResponse(response=>response.url().endsWith(`/models/eden-${model.toLowerCase()}.json`));
  await start.click();
  expect((await requested).ok()).toBeTruthy();
  await page.getByRole('button',{name:'Show final result'}).click({timeout:10000});
  await expect(page.getByRole('row',{name:new RegExp(`^${model} `)})).toBeVisible();
 }
});

test('EDEN recorded mode plays genuine saved Python frames separately',async({page})=>{
 await page.goto('./#/sideways/eden');
 await page.getByLabel('Execution mode').selectOption('recorded');
 await page.getByLabel('Recorded session').selectOption('continuation');
 await expect(page.getByRole('img',{name:/EDEN world/})).toBeVisible();
 await expect(page.getByText('These decisions were computed by Python and saved for playback.')).toBeVisible();
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await page.getByRole('button',{name:'Show final result'}).click();
 await expect(page.getByText('Observation window ended',{exact:true})).toBeVisible();
});
