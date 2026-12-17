import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {associate,compare,lif,oscillator,posterior,receding,runEvaluator} from '../src/engines/core.js';

const load=path=>JSON.parse(readFileSync(new URL(`../${path}`,import.meta.url)));
const fixture=load('tests/parity-fixtures.json');
const relay=load('public/models/relay.json');
const evaluators=load('public/models/relay-evaluator.json');

function close(actual,expected,location='value') {
  if (Array.isArray(expected)) {
    assert.equal(actual.length,expected.length,location);
    expected.forEach((value,i)=>close(actual[i],value,`${location}[${i}]`));
  } else {
    assert.ok(Math.abs(actual-expected) <= 2e-12+2e-10*Math.abs(expected),`${location} ${actual} vs ${expected}`);
  }
}

for(const item of fixture.relay) {
  test(`${item.name}: Python relay parity ${item.arm}, ${item.budget} transitions`,()=>{
    const actual=compare(relay.models[item.name],relay.worlds[item.world].rows.slice(0,item.budget),
      item.frames,item.horizon,item.goal,item.arm);
    const expected=item.result;
    assert.equal(actual.memory.writes,expected.memory.writes);
    close(actual.memory.cue,expected.memory.cue);
    close(actual.memory.object,expected.memory.object);
    actual.memory.frames.forEach((frame,i)=>{
      const other=expected.memory.frames[i];
      assert.deepEqual(frame.tokens,other.tokens);
      assert.equal(frame.gate,other.gate);
      close(frame.gateScore,other.gateScore);
      if (other.value === null) assert.equal(frame.value,null);
      else close(frame.value,other.value);
      close(frame.native,other.native);
    });
    for(const family of ['ridge','graph']){
      close(actual[family].matrices,expected[family].matrices);
      assert.deepEqual(actual[family].best,expected[family].best);
      actual[family].branches.forEach((branch,i)=>{
        const other=expected[family].branches[i];
        assert.deepEqual(branch.actions,other.actions);
        assert.deepEqual(branch.symbols,other.symbols);
        close(branch.distributions,other.distributions);
        close(branch.score,other.score);
      });
    }
    const mode=item.frames[0].startsWith('cue:')?Number(item.frames[0].at(-1)):0;
    const source=Number(item.frames.at(-1).split(':')[1]);
    const routes=evaluators.worlds[item.world].routes;
    assert.deepEqual(runEvaluator(routes,mode,source,actual.ridge.best),item.actual);
    for(const family of ['ridge','graph']) assert.deepEqual(
      receding(relay.models[item.name],actual[family].matrices,actual.memory,routes,mode,source,item.horizon,item.goal,family),
      item.corrective[family]);

  });
}
test('Scientific kernels preserve operation result and bounds',()=>{
  for(const {current,samples} of fixture.lif) {
    const result=lif(current,samples.length);
    close(result.map(item=>item.voltage),samples.map(item=>item[0]));
    assert.deepEqual(result.map(item=>item.spike),samples.map(item=>item[1]));
  }
  for(const {views,errors,p} of fixture.perception) close(posterior(views,errors),p);
  assert.throws(()=>lif(.8),RangeError);
  assert.throws(()=>posterior(Array(6).fill(0),Array(6).fill(.2)),RangeError);
  assert.throws(()=>oscillator(.3,1.01),RangeError);
  assert.equal(associate([[0,0],[1,1],[2,1],[3,1],[4,0]],0).value,null);
  assert.equal(associate([[0,0],[0,1]],0).value,1);
});

test('Goals change genuine outcomes, observation memory forks and horizon is bounded',()=>{
  const rows=relay.worlds[0].rows;
  const model=relay.models.AEON;
  const frames=['cue:0','filler:0','object:7'];
  const different=new Set();
  const baseline=JSON.stringify(model);
  for(let goal=0;goal<12;goal++){
    const result=compare(model,rows,frames,4,goal,'persistent');
    assert.equal(result.ridge.branches.length,30);
    different.add(result.ridge.best.join(''));
  }
  assert.ok(different.size>4);
  assert.equal(JSON.stringify(model),baseline);
  assert.throws(()=>compare(model,rows,frames,9,0,'persistent'),RangeError);
});

test('All 36 recordings preserve their envelope and frozen benchmark scope',()=>{
  const catalog=load('public/data/TRACE_INDEX.json');
  assert.equal(catalog.datasets.length,36);
  for(const item of catalog.datasets){
    const payload=load(`public/${item.file}`);
    assert.equal(payload.schema_version,'1.0');
    if (item.kind==='scorecard') assert.equal(payload.run,item.run??payload.run);
    else {
      if(payload.id) assert.equal(payload.id,item.id);
      if(payload.source) assert.deepEqual(payload.source,item.source);
    }
  }
  const benchmark=load('public/data/BENCHMARK_SUMMARY.json');
  assert.equal(Object.keys(benchmark.categories).length,8);
  for(const [metric,n] of [['thinking_persistent',18],['imagination_persistent',48],['switch_persistent',6]]) {
    const individuals=benchmark.individuals.filter(item=>item.metric===metric);
    assert.equal(new Set(individuals.map(item=>item.checkpoint_sha256)).size,9);
    for(const row of individuals){assert.equal(row.n,n);assert.equal(row.successes,n);assert.equal(row.delta_relational,0);}
  }
});
