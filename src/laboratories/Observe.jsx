import {useState} from 'react';
import {argmax} from '../engines/core';
import {useEngine} from '../engines/useEngine';
import {Bars} from '../components/figures';
import {Download, Select, Slider, Table} from '../components/ui';
import {percent} from '../data/catalog';

export default function Observe() {
  const [target,setTarget] = useState(2);
  const [condition,setCondition] = useState('noise');
  const [error,setError] = useState(.25);
  const [seed,setSeed] = useState(31);
  const [history,setHistory] = useState([]);
  const [reveal,setReveal] = useState(false);
  const engine = useEngine();
  const change = setter=>value=>{engine.cancel();setHistory([]);setReveal(false);setter(value);};
  const latest=history.at(-1);
  const confidence=latest?Math.max(...latest.belief):.25;
  async function acquire() {
    let random=seed;
    for(let i=0;i<=history.length;i++) random=(Math.imul(1664525,random)+1013904223)>>>0;
    const u=random/2**32;
    const incorrect=[0,1,2,3].filter(value=>value!==target);
    const symbol = condition==='erasure'?null:condition==='distractor'?(target+1)%4:u<error?incorrect[Math.floor(u/error*3)]:target;
    const belief=await engine.run('posterior',[[...history.map(item=>item.symbol),symbol],Array(history.length+1).fill(error)]);
    if (belief) setHistory([...history,{symbol,belief}]);
  }
  return <section className="instrument lab-instrument"><span className="mode">Browser computation · Bayesian evidence</span><h2>When is there enough evidence?</h2>
    <p>Each acquisition adds a separate observation to the belief. The decoder assumes a symmetric four-class channel and independent errors. A systematic distractor deliberately violates that assumption.</p>
    <div className="field-grid">
      <Select label="Input symbol" value={target} onChange={value=>change(setTarget)(Number(value))}>{[0,1,2,3].map(i=><option key={i} value={i}>Symbol {i}</option>)}</Select>
      <Select label="Observation channel" value={condition} onChange={change(setCondition)}><option value="noise">Symmetric corruption</option><option value="erasure">Complete erasure</option><option value="distractor">Systematic distractor</option></Select>
      <Slider label="Assumed error rate" min={0} max={.75} step={.01} value={error} onChange={change(setError)}>{percent(error)}</Slider>
      <Slider label="Observation seed" min={1} max={128} value={seed} onChange={change(setSeed)}/>
    </div>
    <div className="actions"><button className="primary" onClick={acquire} disabled={engine.busy||history.length>=5||confidence>=.85}>Acquire an observation</button>
      <button className="secondary" disabled={!history.length} onClick={()=>setReveal(!reveal)}>{reveal?'Hide actual answer':'Compare with actual answer'}</button>
      <button className="secondary" onClick={()=>{engine.cancel();setHistory([]);setReveal(false);}}>Reset observations</button>
      <Download data={history.length?{mode:'browser',condition,error,seed,history,...(reveal?{target}:{})}:null}/></div>
    {engine.error&&<p role="alert">{engine.error}</p>}
    <div className="result-section">
      <p role="status">{history.length} / 5 observations · confidence {percent(confidence)} · {confidence<.75?'abstain':`estimate symbol ${argmax(latest.belief)}`}
        {reveal&&` · actual symbol ${target} · ${confidence<.75?'unanswered':argmax(latest.belief)===target?'correct':'incorrect'}`}</p>
      <Bars label="Estimated belief over four symbols" names={['Symbol 0','Symbol 1','Symbol 2','Symbol 3']} values={latest?.belief??[.25,.25,.25,.25]} format={percent}/>
      <Table caption="Evidence in acquisition order" columns={['Read','Observation','Confidence']} rows={history.map((item,i)=>({Read:i+1,Observation:item.symbol??'Erasure',Confidence:percent(Math.max(...item.belief))}))}/>
      <details><summary>Model, thresholds and what the reading means</summary>
        <p>Source <code>src/cognition/synthesis.py</code>. Zero likelihoods are floored at 10⁻¹². An erasure leaves the prior unchanged. Acquisition stops after five readings or at 85% confidence. Coverage requires 75% confidence. The seeded channel generator is exploratory.</p>
      </details>
    </div>
  </section>;
}
