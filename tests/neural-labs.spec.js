import {expect,test} from '@playwright/test';

for(const name of ['ADAM','NEXUS','FRACTA']){
  test(`${name} responds to a pulse and inhibition`,async({page})=>{
    await page.goto(`./#/architectures/${name}`);
    await page.getByRole('button',{name:'Pause',exact:true}).click();
    await page.getByRole('button',{name:'Reset',exact:true}).click();
    if(name!=='ADAM')await page.getByText('Stimulus settings',{exact:true}).click();
    await page.getByRole('slider',{name:'Inhibitory drive'}).fill('0');
    await page.getByRole('button',{name:'Send pulse'}).click();
    await page.getByRole('button',{name:'Resume',exact:true}).click();
    await expect.poll(async()=>Number(await page.locator('.live-reading strong').textContent())).toBeGreaterThan(0);
    await page.getByRole('button',{name:'Reset',exact:true}).click();
    await page.getByRole('slider',{name:'Inhibitory drive'}).fill('0.35');
    await page.getByRole('button',{name:'Send pulse'}).click();
    await expect(page.getByTestId('neural-observation')).not.toContainText('at -70.0 mV');
    const inhibited=await page.getByTestId('neural-observation').textContent();
    await page.getByRole('button',{name:'Reset',exact:true}).click();
    await page.getByRole('slider',{name:'Inhibitory drive'}).fill('0');
    await page.getByRole('button',{name:'Send pulse'}).click();
    await expect(page.getByTestId('neural-observation')).not.toHaveText(inhibited);
    if(name!=='ADAM')await expect(page.locator('.live-node')).toHaveCount(64);
  });
}

test('CHRONOS integrates input into rotating timescales',async({page})=>{
  await page.goto('./#/architectures/CHRONOS');
  await page.getByRole('button',{name:'Reset',exact:true}).click();
  const observation=page.getByTestId('neural-observation');
  await expect(observation).toContainText('0.000, 0.000, 0.000, 0.000');
  await page.getByRole('slider',{name:'Sustained drive'}).fill('1');
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(observation).not.toContainText('0.000, 0.000, 0.000, 0.000');
  await expect(page.getByRole('img',{name:'Four rotating temporal states'})).toBeVisible();
});

for(const name of ['RATE-S','EQUINOX-S']){
  test(`${name} fills hidden cells after learning a pattern`,async({page})=>{
    await page.goto(`./#/architectures/${name}`);
    await page.getByRole('button',{name:'Reset',exact:true}).click();
    await expect(page.locator('.live-reading strong')).toHaveText('0 / 24');
    await page.getByRole('button',{name:'Store pattern'}).click();
    await page.getByRole('button',{name:'Resume',exact:true}).click();
    await expect(page.locator('.live-reading strong')).toHaveText(/^[1-9]\d* \/ 24$/);
    await page.getByLabel('Cue pattern').selectOption('frame');
    await page.getByRole('slider',{name:'Hidden cells'}).fill('32');
    await expect(page.locator('.live-reading strong')).toHaveText(/\/ 32$/);
  });
}

test('AEON and TRINITY diagrams open the selected numerical mechanism',async({page})=>{
  for(const [core,node,laboratory] of [['AEON','adam','ADAM'],['TRINITY-S','chronos','CHRONOS'],['TRINITY-S','memory','RATE-S']]){
    await page.goto(`./#/architectures/${core}`);
    await page.getByLabel('Inspect component').selectOption(node);
    await page.getByRole('link',{name:'Experiment with this mechanism'}).click();
    await expect(page).toHaveURL(new RegExp(`architectures/${laboratory}$`));
    await expect(page.locator('.live-scene')).toBeVisible();
  }
  await page.goto('./#/architectures/NEXUS');
  await page.getByRole('button',{name:'Recurrent current'}).click();
  await page.getByRole('button',{name:'Return to the NEXUS simulation'}).click();
  await expect(page.locator('.neural-live')).toBeFocused();
  await page.getByRole('link',{name:'Try the FRACTA simulation'}).click();
  await expect(page).toHaveURL(/architectures\/FRACTA$/);
  await expect(page.locator('.live-node')).toHaveCount(64);
});
