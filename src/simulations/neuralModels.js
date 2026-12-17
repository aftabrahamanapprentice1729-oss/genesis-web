import {oscillatorStep} from './oscillator.js';

const dot = (weights, values) => weights.reduce((sum, weight, i) => sum + weight * values[i], 0);

export function spikingModel(weights, nodes, dt = .1) {
  const n = nodes.length;
  const decay = Math.exp(-dt / 20);
  return {
    kind:'spikes', nodes, weights, dt,
    reset:() => ({voltage:Array(n).fill(-70), spikes:Array(n).fill(0), current:Array(n).fill(0),
      hold:Array(n).fill(0), count:0, time:0, pulses:[]}),
    step(state,{drive, inhibition}, target, burst) {
      const voltage = state.voltage.map((v,i) => {
        if (state.hold[i] > 0) return -70;
        const input = i === target ? drive + (burst ? .65 : 0) - inhibition : 0;
        return v + dt/20 * (-(v + 70) + 100 * (input + state.current[i]));
      });
      const spikes = voltage.map(v => Number(v >= -55));
      const time = state.time + dt;
      return {
        voltage:voltage.map((v,i) => spikes[i] ? -70 : v), spikes,
        hold:state.hold.map((v,i) => spikes[i] ? 5 : Math.max(0,v-dt)),
        current:weights.map((row,i) => decay*state.current[i] + dot(row,spikes)),
        count:state.count + spikes.reduce((a,b)=>a+b,0), time,
        pulses:state.pulses.filter(p => time-p.time < 14).concat(spikes.flatMap((value,i)=>value?[{i,time}]:[])),
      };
    },
  };
}

export const adam = spikingModel([[0,.06,-.18],[.12,0,0],[.15,.05,0]], [[.2,.56],[.74,.27],[.74,.76]]);

export function archivedNetwork(data) {
  const {real,imag}=data.positions;
  const normalize = (values,value) => (value-Math.min(...values))/(Math.max(...values)-Math.min(...values)||1);
  const nodes=real.map((v,i)=>[.12+.76*normalize(real,v),.15+.69*normalize(imag,imag[i])]);
  // Slow-synapse charge multiplier from _multiscale.py.
  const dt = 1;
  const scale = -Math.expm1(-dt/20) / -Math.expm1(-dt/10);
  return spikingModel(data.weights.map(row=>row.map(value=>value*scale)),nodes,dt);
}

const scales = [10,32,100,320];
export const chronos = {
  kind:'temporal', scales, dt:1,
  reset:()=>({values:scales.map(()=>({x:0,y:0})),time:0}),
  step(state,{frequency,input},target,burst) {
    const theta=2*Math.PI*frequency/1000;
    const cos=Math.cos(theta), sin=Math.sin(theta);
    const values=state.values.map(({x,y},i)=>{
      const d=Math.exp(-1/scales[i]);
      const drive=(input+(burst?1:0))/Math.sqrt(2);
      const real=d*x+(1-d)*drive, imag=d*y;
      return {x:real*cos-imag*sin,y:real*sin+imag*cos};
    });
    return {values,time:state.time+1};
  },
};

// Two deliberately different eight-by-eight patterns. The lab stores whichever
// one the visitor chooses using the same masked Storkey update as the study.
export function pattern(name) {
  return Array.from({length:64},(_,i)=>{
    const row=i>>3, col=i%8;
    return (name==='cross' ? row===col||row+col===7 : col===1||col===6||row===1||row===6)?1:-1;
  });
}
export const isHidden = (i,occlusion) => ((i*29+13)%64) < occlusion;
export function storePattern(matrix, code) {
  const fields=matrix.map(row=>dot(row,code));
  return matrix.map((row,i)=>row.map((value,j)=>{
    if(i===j)return 0;
    const hi=fields[i]-value*code[j];
    const hj=fields[j]-matrix[j][i]*code[i];
    return Math.max(-2,Math.min(2,value+(code[i]*code[j]-code[i]*hj-hi*code[j])/63));
  }));
}
export function associativeModel(complex) {
  return {
    kind:complex?'complex-memory':'rate-memory',dt:1,
    reset:()=>({matrix:Array.from({length:64},()=>Array(64).fill(0)),rates:Array(64).fill(0),
      values:Array.from({length:64},()=>({x:0,y:0})),stored:0,time:0}),
    step(state,{cue,occlusion,feedback,frequency},target,burst) {
      const code=pattern(cue);
      const drives=state.matrix.map((row,i)=>isHidden(i,occlusion)
        ? feedback*Math.tanh(dot(row,state.rates)) : code[i]);
      const d=Math.exp(-1/20);
      if(!complex)return {...state,time:state.time+1,rates:state.rates.map((v,i)=>d*v+(1-d)*drives[i])};
      const values=oscillatorStep(state.values,{frequency,growth:-.0085,coupling:.012,stimulus:0,drives});
      // The steady response to a small real drive is proportional to
      // exp(iθ)/(1 - (1 + μ) exp(iθ)). Project onto that reference direction.
      const theta=2*Math.PI*frequency/1000;
      const axisX=Math.cos(theta)-(1-.0085), axisY=Math.sin(theta);
      const norm=Math.hypot(axisX,axisY);
      const rates=values.map(z=>Math.tanh((z.x*axisX+z.y*axisY)/norm));
      return {...state,time:state.time+1,values,rates};
    },
  };
}
