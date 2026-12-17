import {useState} from 'react';
import {Bars} from '../components/figures';
import {Download, Heading, ResourceState, Select, Table, useResource} from '../components/ui';
import {percent,route} from '../data/catalog';

const metrics = {
  MEM:['memory_learned_repeat','memory_learned_uniform'],
  PER:['perception_active_medium'],
  IMG:['imagination_native','imagination_persistent'],
  THK:['thinking_native','thinking_native_receding','thinking_persistent','thinking_persistent_receding','switch_native','switch_persistent'],
};

export default function Benchmark({parts}) {
  const data=useResource('data/BENCHMARK_SUMMARY.json');
  const [cohort,setCohort]=useState(0);
  const [method,setMethod]=useState('');
  const [variant,setVariant]=useState('');
  const [seed,setSeed]=useState('');
  const [page,setPage]=useState(0);
  const [tab,setTab]=useState('scores');
  const raw=useResource(`data/gcb-${cohort+1}.json`);
  if (!data.data) return <div className="page wrap"><ResourceState resource={data}/></div>;
  const b=data.data, category=Object.hasOwn(b.categories,parts[1])?parts[1]:'THK';
  const info=b.categories[category];
  const focus=metrics[category]??[];
  const individuals=b.individuals.filter(row=>focus.includes(row.metric)&&(!seed||`${row.candidate}|${row.brain_seed}`===seed));
  const summaries=b.architecture_summaries.filter(row=>focus.includes(row.metric));
  const cohortRows=raw.data?.[tab]?.filter(row=>row.category===category)??[];
  const methodOptions=[...new Set(cohortRows.map(row=>row.method))].sort();
  const variantOptions=[...new Set(cohortRows.filter(row=>!method||row.method===method).map(row=>row.variant))].sort();
  const rows=cohortRows.filter(row=>(!method||row.method===method)&&(!variant||row.variant===variant));
  const score = (candidate,metric) => b.architecture_summaries.find(row=>row.candidate===candidate&&row.metric===metric)?.mean;
  return <div className="page wrap">
    <Heading label="GENESIS Cognition Benchmark · v1.0" title="What the evidence shows">
      Eight task categories. Three separately initialized individuals per architecture. Conventional controls use the same clean workbench tasks.
    </Heading>
    <nav className="lab-tabs" aria-label="Benchmark category">{Object.entries(b.categories).map(([key,item])=><a key={key} aria-current={key===category?'page':undefined}
      href={route('benchmark',key)} onClick={()=>{setMethod('');setVariant('');setPage(0);setTab('scores');}}>{key} <span>{item.label}</span></a>)}</nav>
    <section className="instrument lab-instrument">
      <span className="mode">Frozen benchmark · recorded results</span><div className="instrument-title"><h2>{info.label}</h2><span className="classification">{info.classification}</span></div>
      <p>{info.limitation}</p>
      {category==='THK'&&<><Bars label="Native-only versus persistent open-loop goal success" values={['AEON','TRINITY-S','AEON-S2-K1'].flatMap(name=>[score(name,'thinking_native'),score(name,'thinking_persistent')])}
        names={['AEON','TRINITY-S','AEON-S2-K1'].flatMap(name=>[`${name} · native`,`${name} · persistent`])} format={percent}/>
        <p>Each persistent hybrid reached 18/18 unfamiliar goals, 48/48 held-out endpoints and 6/6 objective-switch pairs. Matched explicit history, reservoir and learned relational systems reached the same clean endpoint and goal ceilings.</p></>}
      {summaries.length>0&&<details open={category==='THK'}><summary>Architecture means and individual checkpoints</summary>
        <Table caption="Across independent brain individuals" columns={['Candidate','Metric','Brains','Mean','Sample SD (pp)','Failures']}
          rows={summaries.map(row=>({Candidate:row.candidate,Metric:row.metric,Brains:row.brain_individuals,Mean:percent(row.mean),'Sample SD (pp)':row.sample_sd==null?null:(row.sample_sd*100).toFixed(2),Failures:row.failures}))}/>
        <Select label="Brain individual" value={seed} onChange={setSeed}><option value="">All independent individuals</option>
          {[...new Map(b.individuals.map(row=>[`${row.candidate}|${row.brain_seed}`,row])).entries()].map(([id,row])=><option key={id} value={id}>{row.candidate} · seed {row.brain_seed}</option>)}</Select>
        <Table caption="Individual results and checkpoint fingerprints" columns={['Candidate','Brain seed','Metric','Successes','Cases','Accuracy','Task seeds','Δ relational','Checkpoint SHA-256']}
          rows={individuals.map(row=>({Candidate:row.candidate,'Brain seed':row.brain_seed,Metric:row.metric,Successes:row.successes,Cases:row.n,Accuracy:percent(row.accuracy),'Task seeds':row.task_seed_successes,'Δ relational':row.delta_relational,'Checkpoint SHA-256':row.checkpoint_sha256}))}/>
      </details>}
    </section>
    <section className="instrument lab-instrument">
      <h2>Cohort scorecards</h2>
      <div className="field-grid">
        <Select label="Cohort" value={cohort} onChange={value=>{setCohort(Number(value));setMethod('');setVariant('');setPage(0);}}>
          {b.cohorts.map((item,i)=><option key={item.run} value={i}>{i+1} · {item.run}</option>)}</Select>
        <Select label="Table" value={tab} onChange={value=>{setTab(value);setPage(0);setMethod('');setVariant('');}}><option value="scores">Full scorecard</option><option value="ablations">Primary ablations</option></Select>
        <Select label="Method or control" value={method} onChange={value=>{setMethod(value);setVariant('');setPage(0);}}><option value="">All methods</option>
          {methodOptions.map(value=><option key={value}>{value}</option>)}</Select>
        <Select label="Variant" value={variant} onChange={value=>{setVariant(value);setPage(0);}}><option value="">All variants</option>
          {variantOptions.map(value=><option key={value}>{value}</option>)}</Select>
      </div>
      {!raw.data?<ResourceState resource={raw}/>:<>
        <Table caption={`Archived ${category} ${tab}`} columns={['Method','Variant','Condition','Budget','n','Successes','Accuracy','Coverage','Task splits','Reads','Candidates','Feedback','Updates','Parameters','Memory bytes','Seconds']}
          rows={rows.slice(page*35,page*35+35).map(row=>({Method:row.method,Variant:row.variant,Condition:row.condition,Budget:row.budget,n:row.n,
            Successes:row.successes,Accuracy:percent(row.accuracy),Coverage:percent(row.coverage),'Task splits':row.task_splits,Reads:row.evidence_reads,
            Candidates:row.candidates,Feedback:row.feedback,Updates:row.updates,Parameters:row.parameters,'Memory bytes':row.memory_bytes,Seconds:row.seconds?.toPrecision(4)}))}/>
        <div className="actions">
          <button className="small secondary" disabled={!page} onClick={()=>setPage(page-1)}>Previous rows</button>
          <span>{rows.length?`${page*35+1}–${Math.min(rows.length,page*35+35)} of ${rows.length}`:'0 rows'}</span>
          <button className="small secondary" disabled={(page+1)*35>=rows.length} onClick={()=>setPage(page+1)}>Next rows</button>
          <Download path={`data/gcb-${cohort+1}.json`}>Raw cohort JSON</Download>
        </div>
      </>}
    </section>
    <details className="instrument lab-instrument"><summary>Methodology, resource costs and reproduction</summary>
      <p>{b.independence}</p><p>Task seeds {b.benchmark.evaluation_seeds.join(', ')}. Use differences paired within the same task and condition. Sample SD describes variation across three checkpoint individuals. Resource-only rows use logged-record counts.</p>
      <Table caption="Process-level cohort resource usage" rows={b.cohorts} columns={['run','elapsed_seconds','peak_rss_kib','logged_rows']}/>
      <p>Scientific definition <code>{b.definition_source.path}</code>. See the <a href={route('research','COGNITION-0006')}>SYNTHESIS study</a> and <code>REPRODUCIBILITY.md</code> in the research checkout for the frozen run paths.</p>
      <Download path="data/BENCHMARK_SUMMARY.json">Benchmark summary</Download>
    </details>
  </div>;
}
