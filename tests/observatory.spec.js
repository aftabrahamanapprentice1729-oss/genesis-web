import {expect,test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({page})=>{
  page.on('pageerror',error=>{throw error;});
});

test('Overview renders at four widths and restores theme, audio and keyboard search',async({page})=>{
  await page.goto('./');
  await expect(page.getByRole('heading',{name:'What does it take to think?'})).toBeVisible();
  await expect(page.getByText('One active point',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Try the Thinking Challenge'})).toBeVisible();
  for(const width of [1920,1366,768,390]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.getByRole('button',{name:'Navigation menu'}).click();
  await expect(page.getByRole('link',{name:'Architectures',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Navigation menu'}).click();
  await page.getByRole('button',{name:'Theme settings'}).click();
  await page.getByRole('button',{name:'Obsidian · dark'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Audio settings'}).click();
  await expect(page.getByLabel('Enable audio')).not.toBeChecked();
  await page.getByLabel('Enable audio').check();
  await page.getByLabel('Mute all').check();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Audio settings'}).click();
  await expect(page.getByLabel('Enable audio')).toBeChecked();
  await expect(page.getByLabel('Mute all')).toBeChecked();
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox',{name:'Search studies, models and recordings'}).fill('SYNTHESIS');
  await page.getByRole('link',{name:/COGNITION-0006.*SYNTHESIS/}).click();
  await expect(page.getByRole('heading',{name:'SYNTHESIS',exact:true})).toBeVisible();
});

test('A goal arrives after learning and alternate goals produce new plans',async({page})=>{
  await page.goto('./#/laboratory/think');
  await expect(page.getByRole('heading',{name:'The relay workbench'})).toBeVisible();
  await expect(page.getByLabel('Goal object')).toHaveCount(0);
  await page.getByRole('button',{name:'Learn transitions'}).click();
  await expect(page.getByRole('status').getByText('72 observed transitions fitted.')).toBeVisible();
  await page.getByRole('button',{name:'Present observations'}).click();
  await page.getByRole('button',{name:'Generate plans'}).click();
  const name='AEON · persistent hybrid branch';
  const select=page.getByLabel(name);
  await expect(select).toBeVisible();
  const initial=await select.inputValue();
  await page.getByRole('button',{name:'Execute selected branch'}).click();
  await expect(page.getByText(/Goal (reached|missed) · Actual object/)).toBeVisible();
  await page.getByLabel('Goal object').selectOption('2');
  await page.getByRole('button',{name:'Generate plans'}).click();
  await expect(select).not.toHaveValue(initial);
  await page.getByRole('button',{name:'Expert',exact:true}).click();
  await expect(page.getByText('Fresh-frame native representation')).toBeVisible();
  await page.getByRole('button',{name:'Reset session'}).click();
  await expect(page.getByLabel('Goal object')).toHaveCount(0);
});

test('Observe, Remember and single-neuron controls operate in production',async({page})=>{
  await page.goto('./#/laboratory/observe');
  await page.getByLabel('Observation channel').selectOption('erasure');
  for(let i=0;i<5;i++){
    await page.getByRole('button',{name:'Acquire an observation'}).click();
    await expect(page.getByText(new RegExp(`${i+1} / 5 observations`))).toBeVisible();
  }
  await expect(page.getByText(/confidence 25.0% · abstain/)).toBeVisible();
  await page.getByRole('button',{name:'Compare with actual answer'}).click();
  await expect(page.getByText(/actual symbol 2 · unanswered/)).toBeVisible();
  await page.goto('./#/laboratory/remember');
  await page.getByRole('button',{name:'Replay memory'}).click();
  await expect(page.getByText(/1 writes · final mode scores/)).toBeVisible();
  await page.getByRole('button',{name:'Step',exact:true}).click();
  await expect(page.getByText(/filler:4 .*update gate 0.0000/)).toBeVisible();
  await page.getByRole('button',{name:'Write association'}).click();
  await page.getByRole('button',{name:'Retrieve address'}).click();
  await expect(page.getByText('Retrieval returned mode 0')).toBeVisible();
  await page.goto('./#/sideways/lif');
  await expect(page.getByRole('img',{name:/Post-reset membrane voltage/})).toBeVisible();
  await page.getByRole('slider',{name:/Input current/}).fill('0.01');
  await page.getByRole('button',{name:'Compute trace'}).click();
  await expect(page.getByText('0 spikes',{exact:true})).toBeVisible();
});

test('Recorded deep links, benchmark controls, architecture and book routes work',async({page})=>{
  await page.goto('./#/laboratory/recordings/nexus-connectivity');
  await expect(page.getByRole('heading',{name:'Nexus Connectivity'})).toBeVisible();
  await page.getByLabel('Inspect recorded node').selectOption('20');
  await expect(page.getByRole('img',{name:'Incident recorded connections for node 20'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Nexus Connectivity'})).toBeVisible();
  await page.goto('./#/benchmark/THK');
  await page.getByLabel('Method or control').selectOption('relational');
  await expect(page.getByRole('table',{name:'Archived THK scores'}).getByRole('cell',{name:'relational',exact:true}).first()).toBeVisible();
  await page.goto('./#/architectures/TRINITY-S');
  await page.getByRole('button',{name:'Familiarity gate',exact:true}).click();
  await page.getByText('Mathematics and dimensions',{exact:true}).click();
  await expect(page.getByText('M is a separate signed associative matrix',{exact:false})).toBeVisible();
  await page.goto('./#/book/planning');
  await expect(page.locator('.katex math')).toBeVisible();
});

test('Worker failure reports an error without changing execution mode',async({page})=>{
  await page.route('**/lab.worker-*.js',route=>route.abort());
  await page.goto('./#/sideways/lif');
  await expect(page.getByRole('alert')).toContainText('browser worker could not complete');
  await expect(page.getByText('Browser computation',{exact:true})).toBeVisible();
});

test('Selected WCAG AA rules pass for overview and laboratory in both themes',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const colorScheme of ['light','dark']){
    await page.emulateMedia({colorScheme});
    for(const target of ['./','./#/laboratory/think']){
      await page.goto(target);
      await expect(page.getByRole('heading',{level:1})).toBeVisible();
      await page.evaluate(()=>document.fonts.ready);
      const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      expect(result.violations.map(item=>[item.id,item.nodes.map(node=>node.target)])).toEqual([]);
    }
  }
});

test('Local Python computes original frame encoding and EDEN responds',async({page})=>{
  test.skip(!process.env.GENESIS_TEST_LOCAL,'Set GENESIS_TEST_LOCAL=1 with the original service running and origin port 4173');
  await page.goto('./#/laboratory/think');
  await page.getByText('Model and training settings',{exact:true}).click();
  await page.getByLabel('Execution mode').selectOption('local');
  await page.getByRole('button',{name:'Learn transitions'}).click();
  await page.getByRole('button',{name:'Present observations'}).click();
  await page.getByRole('button',{name:'Generate plans'}).click();
  await expect(page.getByRole('heading',{name:'What the learned models predict'})).toBeVisible();
  await page.getByRole('button',{name:'Execute selected branch'}).click();
  await expect(page.getByText(/Goal (reached|missed) · Actual object/)).toBeVisible();
  await page.goto('./#/sideways/eden');
  await page.getByText('Manual EDEN control',{exact:true}).click();
  await page.getByRole('button',{name:'Initialize episode'}).click();
  await page.getByRole('button',{name:'North',exact:true}).click();
  await expect(page.getByText(/Step 1 \/ 30/)).toBeVisible();
});

test('Recorded replay and adaptation compare the archived arms',async({page})=>{
  await page.goto('./#/laboratory/dream');
  await expect(page.getByRole('table',{name:'Matched offline arms from the primary cohort'})).toBeVisible();
  await page.getByLabel('Recorded examples').selectOption('training');
  await expect(page.getByRole('table',{name:'Actual training transition'})).toBeVisible();
  await page.goto('./#/laboratory/initiative');
  await expect(page.getByRole('cell',{name:'Matched external schedule'})).toBeVisible();
  await page.getByLabel('Evaluation regime').selectOption('old');
  await page.getByLabel('Changed transition budget').selectOption('48');
  await expect(page.getByRole('group',{name:'Adaptation results for learned graph'}).getByText('100.0%').first()).toBeVisible();
});

test('Browser cancellation discards a pending calculation',async({page})=>{
  await page.route('**/lab.worker-*.js',async route=>{
    await new Promise(resolve=>setTimeout(resolve,1000));
    await route.continue().catch(()=>{});
  });
  await page.goto('./#/sideways/lif');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText('Calculation canceled.');
  await expect(page.getByRole('img',{name:/Post-reset membrane voltage/})).toHaveCount(0);
});

test('Local Dream, initiative and adaptation run native research protocols',async({page})=>{
  test.skip(!process.env.GENESIS_TEST_LOCAL,'Local original-engine check');
  await page.goto('./#/laboratory/dream');
  await page.getByText('Run the original Python protocol locally',{exact:true}).click();
  for(const [protocol,expected] of [['dream','dream'],['initiative','initiative'],['adaptation','adaptation']]){
    await page.getByLabel('Local protocol').selectOption(protocol);
    await page.getByRole('button',{name:'Run original protocol'}).click();
    await expect(page.getByText(new RegExp(`Completed ${expected} with seed 96301`))).toBeVisible();
  }
});
