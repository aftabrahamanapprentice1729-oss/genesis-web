export const asset = path => `${import.meta.env.BASE_URL}${path}`;

export async function loadFile(path, signal) {
  const response = await fetch(asset(path), {signal});
  if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status})`);
  return response.json();
}

export const labs = [
  {id:'think', name:'Think', description:'Learn a relay world, define a new goal and compare plans from an AEON hybrid and a learned relational control.', tone:'experience', data:['synthesis-workbench','noesis','thought','logos-aeon','logos-trinity','logos-aeon-s2-k1']},
  {id:'observe', name:'Observe', description:'Gather observations and see how erasure, corruption and repeat evidence affect a four-symbol belief.', tone:'time', data:['synthesis-perception','serial-perception','rate-reconstruction']},
  {id:'remember', name:'Remember', description:'Inspect the cue gate, test interference and follow values across a delay.', tone:'memory', data:['mnem-clean','mnem-missing','mnem-binding','synthesis-memory']},
  {id:'imagine', name:'Imagine', description:'Explore competing, independent futures from the learned transition model before committing an action.', tone:'imagination', data:['noesis','sophia','thought','synthesis-workbench']},
  {id:'dream', name:'Dream', description:'Compare generated experience, offline updates and matched real replay. Generated updates failed the improvement criterion.', tone:'imagination', data:['synthesis-dream','noesis-offline','dream-episodes','oneiros']},
  {id:'initiative', name:'Initiative & adaptation', description:'Inspect the internal trigger, matched external schedule, uncertainty-driven selection and context-bank evidence.', tone:'experience', data:['synthesis-initiative','synthesis-secondary-ablation','gcb-1']},
  {id:'recordings', name:'Recordings', description:'Inspect all 36 exports, from individual voltage samples to grouped benchmark scorecards.', tone:'time', data:[]},
];

export const sections = [
  ['','Overview'],['architectures','Architectures'],['laboratory','Laboratory'],['benchmark','Benchmark'],
  ['research','Research'],['sideways','Sideways'],['book','Genesis Book'],['about','About'],
];

export const route = (...parts) => '#/' + parts.filter(Boolean).map(encodeURIComponent).join('/');
export const titleCase = text => text.replace(/(?:^|[-_ ])\w/g, match => match.replace(/[-_]/g, ' ').toUpperCase());
export const percent = value => value == null ? '—' : `${(100 * value).toFixed(1)}%`;
