import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {runEden} from '../src/engines/eden.js';

const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const worlds = await json('../public/models/eden-worlds.json');
const cases = [...await json('./eden-parity.json'), ...await json('./eden-extension-parity.json')];
const models = new Map();
for (const {architecture} of cases) {
  if (!models.has(architecture)) models.set(architecture, await json(`../public/models/eden-${architecture.toLowerCase()}.json`));
}

for (const reference of cases) {
  const {architecture, seed, food} = reference;
  test(`EDEN Python parity · ${architecture} · world ${seed} · food ${food}`, () => {
    const episode = runEden(models.get(architecture), worlds[seed], food, true);
    const compact = episode.steps.map(e => [e.action,e.position,e.food,Math.round(e.energy * 10),
      e.observationBefore,e.observation,e.ate,e.done,e.alive,e.foodEaten,e.collisions]);
    for (const [i,values] of Object.entries(reference.values)) {
      assert.ok(episode.steps[i], `Missing action ${i}`);
      episode.steps[i].values.forEach((value,j) =>
        assert.ok(Math.abs(values[j] - value) < 1e-8, `Action ${i} value ${j}: ${value} vs ${values[j]}`));
    }
    assert.equal(episode.steps.length,reference.steps);
    assert.equal(episode.termination,reference.termination);
    assert.equal(createHash('sha256').update(JSON.stringify(compact)+'\n').digest('hex'), reference.sha256);
  });
}
