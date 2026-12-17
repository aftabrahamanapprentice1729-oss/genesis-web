import {expect,test} from '@playwright/test';

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']},reducedMotion:'reduce'});

test('the homepage opens automatically and its challenge link stays available',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('./');
 await expect(page.getByText('One active point',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Try the Thinking Challenge'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Follow the spark/})).toHaveCount(0);
 await expect(page.locator('.origin-webgl')).toHaveAttribute('data-renderer','ready');
 await expect(page.getByText('Interconnected activity',{exact:true})).toBeVisible({timeout:12000});
});

for(const [name,units,edges] of [['ADAM',24,154],['CHRONOS',64,512],['EQUINOX',64,512],['EQUINOX-S',64,512],['RATE-S',64,4032]]){
 test(`${name} draws its own weights and computes a spark`,async({page})=>{
  const exceptions=[];
  page.on('pageerror',error=>exceptions.push(error.message));
  await page.goto(`./#/architectures/${name}`);
  const exhibit=page.getByRole('region',{name:`${name} neural core exhibit`});
  await expect(exhibit.getByText(new RegExp(`${units} units · ${edges}`))).toBeVisible();
  await expect(exhibit.locator('.neural-sphere')).toHaveAttribute('data-renderer','ready');
  await exhibit.getByRole('button',{name:'Send Spark'}).click();
  const sample=exhibit.getByTestId('spark-sample');
  await expect(sample).toContainText('Sample');
  if(name==='ADAM')await expect(sample).toHaveText(/· [1-9]\d* spikes/);
  if(name==='RATE-S')await expect(sample).toContainText('Associative readout');
  await exhibit.getByRole('button',{name:'Rotate core right'}).click();
  await exhibit.getByRole('button',{name:'Zoom core in'}).click();
  await exhibit.getByText('Inspect units, weights and source').click();
  await exhibit.getByLabel('Inspect neural unit').selectOption('2');
  await expect(exhibit.getByText(/Unit 3 ·/)).toBeVisible();
  if(name==='EQUINOX-S'){
   await exhibit.getByLabel('Core connections').selectOption('1');
   await expect(exhibit.getByText(/Associative feedback, incoming weights/)).toBeVisible();
  }
  await exhibit.getByRole('button',{name:'Step core'}).click();
  await exhibit.getByRole('button',{name:'Reset core'}).click();
  await expect(sample).toHaveText('Ready for input');
  expect(exceptions).toEqual([]);
 });
}

for(const name of ['AEON','TRINITY-S']){
 test(`${name} draws reconstructed subcores and scores two inputs`,async({page})=>{
  await page.goto(`./#/architectures/${name}`);
  const view=page.locator('.architecture-canvas');
  await expect(view).toHaveAttribute('data-renderer','ready');
  await page.getByRole('button',{name:'Send Spark'}).click();
  const result=page.getByTestId('integrated-spark-result');
  await expect(result).toBeVisible();
  const first=await result.textContent();
  await page.getByLabel('Integrated spark input').selectOption({index:1});
  await page.getByRole('button',{name:'Send Spark'}).click();
  await expect(result).not.toHaveText(first);
  await page.getByLabel('Inspect component').selectOption('chronos');
  await page.getByRole('button',{name:'Focus selected'}).click();
  await page.getByRole('button',{name:'2D diagram'}).click();
  await expect(page.locator('[data-component="chronos"]')).toBeVisible();
 });
}
