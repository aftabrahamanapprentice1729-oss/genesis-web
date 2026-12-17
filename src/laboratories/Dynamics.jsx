import {useEffect,useMemo,useState} from 'react';
import {useEngine} from '../engines/useEngine';
import {Download, Slider, Table} from '../components/ui';
import {Plot} from '../components/figures';
import {RunButton, Timeline} from '../motion';
import {playSound, readAudio} from '../audio';

export default function Dynamics({type='lif',compact=false}) {
  const isLif = type === 'lif';
  const [result,setResult] = useState([]);
  const [index,setIndex] = useState(0);
  const [current,setCurrent] = useState(.23);
  const [refractory,setRefractory] = useState(0);
  const [frequency,setFrequency] = useState(.075);
  const [decay,setDecay] = useState(.982);
  const [applied,setApplied] = useState(null);
  const engine = useEngine();
  const compute = async (settings={current,refractory,frequency,decay}) => {
    const next = await engine.run(type,isLif?[settings.current,600,settings.refractory]:[settings.frequency,settings.decay,120]);
    if (next) {setResult(next);setIndex(0);setApplied(settings);}
  };
  useEffect(() => {compute();},[type]);
  const coordinates = useMemo(() => result.map(row => isLif?[row.time,row.voltage]:[row.real,row.imag]),[result,isLif]);
  const spikes = useMemo(() => result.filter(row=>row.spike).map(row=>[row.time,-55]),[result]);
  const row = result[Math.min(index*(isLif?5:1),result.length-1)];
  const changed = applied && (isLif ? current!==applied.current || refractory!==applied.refractory : frequency!==applied.frequency || decay!==applied.decay);
  return <section className={`instrument dynamics ${compact?'compact':''}`}>
    <header className="instrument-title"><div><span className="mode">Browser computation</span><h3>{isLif?'A single spiking neuron':'A rotating temporal state'}</h3></div>
      {isLif && <strong className="reading">{spikes.length} <small>spikes</small></strong>}</header>
    <Plot label={isLif?'Post-reset membrane voltage. Gold markers show threshold events.':'Real and imaginary coordinates of one damped rotation.'}
      xLabel={isLif?'Time (ms)':'Real coordinate'} yLabel={isLif?'Voltage (mV)':'Imaginary coordinate'}
      series={[{name:type,points:coordinates}]} cursor={isLif?row?.time:undefined} reference={isLif?-55:undefined}
      dots={isLif?spikes:row?[[row.real,row.imag]]:[]}/>
    <div className="field-grid">
      {isLif ? <><Slider label="Input current" min={0} max={.5} step={.01} value={current} onChange={setCurrent}>{current.toFixed(2)} nA</Slider>
        {!compact&&<Slider label="Refractory hold (extension)" min={0} max={5} value={refractory} onChange={setRefractory}>{refractory} ms</Slider>}</>
        : <><Slider label="Frequency" min={.01} max={.4} step={.005} value={frequency} onChange={setFrequency}>{frequency.toFixed(3)} cycles/step</Slider>
        <Slider label="Retention per step" min={.8} max={1} step={.002} value={decay} onChange={setDecay}>{decay.toFixed(3)}</Slider></>}
    </div>
    <div className="actions"><RunButton run={()=>compute()} busy={engine.busy} label="Compute trace"/>
      {engine.busy && <button onClick={()=>engine.cancel('Calculation canceled.')}>Cancel</button>}
      {!compact&&<Download data={result.length ? {mode:'browser',mechanism:type,settings:applied,samples:result}:null}/>}
      {changed&&<span className="muted">Apply settings to compute a new trace.</span>}
    </div>
    {engine.error&&<p role="alert">{engine.error}</p>}
    {!compact&&result.length>0&&<>
      <Timeline length={Math.ceil(result.length/(isLif?5:1))} index={index} setIndex={setIndex} sound={i=>{
        if (isLif && result.slice(i*5,i*5+5).some(sample=>sample.spike)) playSound(readAudio(),'spike');
        if (!isLif) playSound(readAudio(),'oscillator',applied.frequency);
      }}/>
      {row&&<p className="mono">{isLif?`${row.time.toFixed(1)} ms · ${row.voltage.toFixed(4)} mV · spike ${row.spike}`:
        `step ${row.time} · real ${row.real.toFixed(5)} · imaginary ${row.imag.toFixed(5)} · amplitude ${row.amplitude.toFixed(5)}`}</p>}
      <details><summary>Source, numerical steps and sample table</summary>
        <p>{isLif?'The LIF port uses forward Euler at 0.1 ms, rest/reset −70 mV, threshold −55 mV, R = 100 and τ = 20 ms. The optional refractory hold is an educational extension. Source: src/neurons/lif.py.':
          'Educational isolated recurrence z[t+1] = ρ exp(i 2πf) z[t]. It demonstrates the rotation mechanism in the Genesis Book.'}</p>
        <p>Scientific audio maps measured spike events or user-selected oscillator frequency to procedural tones.</p>
        <Table rows={result.slice(0,15)} columns={Object.keys(result[0])} caption="First 15 computed samples"/>
      </details>
    </>}
  </section>;
}
