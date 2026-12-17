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
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await expect(page.getByText(/Chose (North|East|South|West)/)).toBeVisible({timeout:10000});
 const age=await page.getByText(/Age \d+ ·/).textContent();
 await expect.poll(()=>page.getByText(/Age \d+ ·/).textContent()).not.toBe(age);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const paused=await page.getByText(/Age \d+ ·/).textContent();
 await page.waitForTimeout(800);
 expect(await page.getByText(/Age \d+ ·/).textContent()).toBe(paused);
});
