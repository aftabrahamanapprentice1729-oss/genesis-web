import {expect,test} from '@playwright/test';

async function appearance(page,name){
  await page.getByRole('button',{name:'Theme settings'}).click();
  return page.getByRole('button',{name});
}

test('Ink reveals both themes from the chosen control and settles across navigation',async({page})=>{
  await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
  await page.goto('./');
  const dark=await appearance(page,/Obsidian/);
  const initial=await dark.evaluate(button=>{
    const box=button.getBoundingClientRect();
    button.click();
    return [box.left+box.width/2,box.top+box.height/2,
      ...document.documentElement.style.getPropertyValue('--ink-front').match(/[\d.]+/g).slice(0,2).map(Number)];
  });
  expect(Math.abs(initial[0]-initial[2])).toBeLessThan(3);
  expect(Math.abs(initial[1]-initial[3])).toBeLessThan(3);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.waitForFunction(start=>{
    const root=document.documentElement;
    const front=root.style.getPropertyValue('--ink-front');
    return root.classList.contains('ink-running') && front && Number(front.match(/-?[\d.]+/)[0])>start+80;
  },initial[0]);
  await expect(page.locator('html')).not.toHaveClass(/ink-running/);
  await (await appearance(page,/Porcelain/)).click();
  await expect(page.locator('html')).toHaveClass(/ink-running/);
  await (await appearance(page,/Obsidian/)).evaluate(button=>button.click());
  await page.evaluate(()=>{location.hash='/library';});
  await expect(page.getByRole('heading',{name:'Research Library',exact:true})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('html')).not.toHaveClass(/ink-running/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await (await appearance(page,/Porcelain/)).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(page.locator('html')).not.toHaveClass(/ink-running/);
});

test('Reduced motion switches without ink and the spatial exhibit fits mobile',async({page})=>{
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:840});
  await page.goto('./');
  await (await appearance(page,/Obsidian/)).click();
  await expect(page.locator('html')).not.toHaveClass(/ink-running/);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Follow the spark'}).click();
  await page.getByRole('button',{name:'Reveal the network'}).click();
  await expect(page.getByText('Interconnected activity',{exact:true})).toBeVisible();
  await expect(page.locator('.origin-webgl, .spatial-canvas').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test('Canvas ink fallback clears after revealing the destination',async({page})=>{
  await page.addInitScript(()=>{document.startViewTransition=undefined;});
  await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
  await page.goto('./');
  await (await appearance(page,/Obsidian/)).click();
  await expect(page.locator('.ink-fallback')).toHaveCount(1);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('.ink-fallback')).toHaveCount(0);
});

test('Challenge computes new routes for different goals and supports a different starting context',async({page})=>{
  await page.goto('./#/challenge');
  await expect(page.getByLabel('Your destination')).toHaveCount(0);
  await page.getByRole('button',{name:'Learn the routes'}).click();
  await page.getByRole('button',{name:'Compare possible routes'}).click();
  await expect(page.getByText(/Selected actions/)).toBeVisible();
  const first=await page.getByText(/Selected actions/).textContent();
  await page.getByRole('button',{name:'Run the chosen route'}).click();
  await expect(page.getByRole('heading',{name:'Actual outcome'})).toBeVisible();
  await page.getByLabel('Your destination').selectOption('2');
  await page.getByRole('button',{name:'Compare possible routes'}).click();
  await expect(page.getByText(/Selected actions/)).not.toHaveText(first);
  await page.getByText('Change the starting conditions',{exact:true}).click();
  await page.getByLabel('Start station').selectOption('3');
  await page.getByLabel('Earlier route signal').selectOption('1');
  await page.getByRole('button',{name:'Compare possible routes'}).click();
  await expect(page.getByRole('list',{name:'Prediction'}).getByRole('listitem').first()).toHaveText('Station 04');
  await page.getByRole('link',{name:'Explore the Science',exact:true}).click();
  await expect(page.getByRole('heading',{name:'The relay workbench'})).toBeVisible();
});

test('Atmosphere starts on consent, keeps one audio context across routes and persists mix',async({page})=>{
  await page.addInitScript(()=>{
    window.audioCounts={contexts:0,voices:0};
    const Native=window.AudioContext;
    window.AudioContext=class extends Native {
      constructor(){super();window.audioCounts.contexts++;}
      createOscillator(){window.audioCounts.voices++;return super.createOscillator();}
    };
  });
  await page.goto('./');
  await page.getByRole('button',{name:'Audio settings'}).click();
  expect(await page.evaluate(()=>window.audioCounts.contexts)).toBe(0);
  await page.getByLabel('Enable audio').check();
  await expect.poll(()=>page.evaluate(()=>window.audioCounts.voices)).toBeGreaterThan(2);
  await page.getByRole('slider',{name:'Ambient volume',exact:true}).fill('.2');
  await page.getByRole('slider',{name:'Interface sound volume',exact:true}).fill('.35');
  await page.getByRole('link',{name:'About',exact:true}).first().click();
  await expect(page.getByRole('heading',{name:'About the observatory'})).toBeVisible();
  expect(await page.evaluate(()=>window.audioCounts.contexts)).toBe(1);
  await page.reload();
  expect(await page.evaluate(()=>window.audioCounts.contexts)).toBe(0);
  await page.getByRole('button',{name:'Audio settings'}).click();
  await expect(page.getByRole('slider',{name:'Ambient volume',exact:true})).toHaveValue('0.2');
  await expect(page.getByRole('slider',{name:'Interface sound volume',exact:true})).toHaveValue('0.35');
  await page.getByLabel('Mute all').check();
});
