import {expect,test} from '@playwright/test';

test('AEON has parallel lanes, sends a visible moving signal, and steps or resets',async({page})=>{
  await page.goto('./#/architectures/AEON');
  await expect(page.getByRole('heading',{name:'AEON',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'2D diagram',exact:true}).click();
  await expect(page.getByRole('button',{name:'Original ADAM',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Send a signal'}).click();
  const pulse=page.locator('[data-pulse="2"]');
  await expect(pulse).toHaveAttribute('visibility','visible',{timeout:3500});
  const x=await pulse.getAttribute('cx');
  await expect.poll(()=>pulse.getAttribute('cx')).not.toBe(x);
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  const held=await pulse.getAttribute('cx');
  await page.waitForTimeout(160);
  expect(await pulse.getAttribute('cx')).toBe(held);
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(page.locator('[data-component="chronos"]')).toHaveClass(/active/);
  await expect(page.locator('[data-component="equinox"]')).toHaveClass(/active/);
  await page.getByLabel('Playback speed').selectOption('2');
  await page.getByRole('button',{name:'Reset',exact:true}).click();
  await expect(page.locator('.core-unit.active')).toHaveCount(0);
});

test('TRINITY gates the input before CHRONOS, exposes math and reads native archive values',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('./#/architectures/TRINITY-S');
  await page.getByRole('button',{name:'2D diagram',exact:true}).click();
  await expect(page.getByRole('button',{name:'Familiarity gate',exact:true})).toBeVisible();
  const step=page.getByRole('button',{name:'Step',exact:true});
  for(let i=0;i<5;i++)await step.click();
  await expect(page.locator('[data-component="gate"]')).toHaveClass(/active/);
  await expect(page.locator('[data-component="chronos"]')).not.toHaveClass(/active/);
  await step.click();
  await expect(page.locator('[data-component="chronos"]')).toHaveClass(/active/);
  await expect(page.locator('[data-pulse][visibility="visible"]')).toHaveCount(0);
  await page.getByRole('button',{name:'CHRONOS',exact:true}).focus();
  await page.keyboard.press('Enter');
  await page.getByText('Mathematics and dimensions',{exact:true}).click();
  await expect(page.locator('.core-inspector .katex math')).toBeVisible();
  await page.getByRole('button',{name:'Measured activity',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Phase by unit (radians)'})).toBeVisible();
  await expect(page.getByText(/endpoint 1 of/)).toBeVisible();
  await step.click();
  await expect(page.getByText(/endpoint 2 of/)).toBeVisible();
});

test('Architecture browser input calls the existing worker and preserves advanced and recorded links',async({page})=>{
  await page.goto('./#/architectures/AEON');
  await page.getByRole('button',{name:'Browser input',exact:true}).click();
  await page.getByLabel('Supported input frame').selectOption('object:1');
  await page.getByRole('button',{name:'Process input frame'}).click();
  await expect(page.getByRole('heading',{name:'Checkpoint-derived native representation'})).toBeVisible();
  await expect(page.getByText(/Object readout 1/)).toBeVisible();
  await page.getByLabel('Supported input frame').selectOption('object:0');
  await page.getByRole('button',{name:'Process input frame'}).click();
  await expect(page.getByText(/Object readout 0/)).toBeVisible();
  await page.getByRole('link',{name:'Open laboratory',exact:true}).click();
  await expect(page.getByRole('heading',{name:'The relay workbench'})).toBeVisible();
});

test('Mobile architecture remains viewport-contained and opens the actual connectivity exhibit',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('./#/architectures/AEON');
  await page.getByLabel('Inspect component').selectOption('equinox');
  await expect(page.getByRole('heading',{name:'EQUINOX',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.goto('./#/architectures/NEXUS');
  await page.getByText('Research evidence',{exact:true}).click();
  await expect(page.getByLabel('Inspect recorded node')).toBeVisible();
});
