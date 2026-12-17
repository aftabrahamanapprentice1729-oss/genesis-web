import {observeCoreInput} from '../engines/edenPolicy';

export const standaloneCores=new Set(['ADAM','CHRONOS','EQUINOX','EQUINOX-S','RATE-S']);
export const coreModelPath=name=>`models/eden-${name.toLowerCase()}.json`;
export const inputs={
  'Resources in four directions':[1,1,1,1,0,0,0,0,1],
  'East resource, north blocked':[0,1,0,0,1,0,0,0,1],
  'West resource, south blocked':[0,0,0,1,0,0,1,0,1],
};

export function coreDescriptors(model){
  const result={};
  if(model.adam)result.adam={name:'ADAM',kind:'spikes',count:model.adam.voltage.length,
    layers:[{name:'Synapses',matrix:model.adam.synapses}],initial:{values:model.adam.voltage}};
  if(model.chronos)result.chronos={name:'CHRONOS',kind:'time',count:model.chronos.state.length,
    layers:[{name:'Coupling',matrix:model.chronos.connectivity}],
    times:model.chronos.decay.map(row=>row.map(d=>-1/Math.log(d))),
    initial:{values:model.chronos.state.map(pair=>pair[0]),imaginary:model.chronos.state.map(pair=>pair[1])}};
  if(model.equinox)result.equinox={name:model.architecture==='EQUINOX-S'?'EQUINOX-S':'EQUINOX',
    kind:model.architecture==='EQUINOX-S'?'complex-memory':'complex',count:model.equinox.real.length,
    layers:[{name:'Coupling',matrix:model.equinox.connectivity},
      ...(model.architecture==='EQUINOX-S'?[{name:'Associative feedback',matrix:model.memory}]:[])],
    initial:{values:model.equinox.real,imaginary:model.equinox.imaginary}};
  if(model.rate)result.rate={name:'RATE',kind:'rate',count:model.rate.state.length,layers:[],initial:{values:model.rate.state}};
  if(model.rate&&model.memory)result.memory={...result.rate,name:'RATE-S63',kind:'memory',
    layers:[{name:'Associative memory',matrix:model.memory}]};
  return result;
}

export function observeSpark(model,input){
  const traces={adam:[],chronos:[],equinox:[],rate:[],memory:[]};
  const complex=(key,interval)=>(tick,re,im)=>{
    if(tick%interval===0)traces[key].push({tick,values:Array.from(re),imaginary:Array.from(im)});
  };
  const pendingSpikes=new Set();
  let spikeCount=0;
  const memoryInput=model.previousActivity;
  const output=observeCoreInput(model,inputs[input],{
    adam(tick,voltage,spikes){
      spikes.forEach((spike,index)=>{if(spike){pendingSpikes.add(index);spikeCount++;}});
      if(tick%2===0||tick===Math.round(model.adam.window/model.adam.dt)){
        traces.adam.push({tick,values:[...voltage],spikes:[...pendingSpikes],spikeCount});
        pendingSpikes.clear();
      }
    },
    chronos:complex('chronos',1),
    equinox:complex('equinox',model.equinox?.steps>40?4:1),
    rate(values,forwarded,accepted){
      traces.rate.push({values:[...values]});
      traces.memory.push({values:[...forwarded],mode:accepted?'Recall accepted':'Original cue forwarded'});
    },
    continuous(values){traces.memory.push({values:[...values],mode:'Continuous sensory response'});},
    recall(values){traces.memory.push({values:[...values],mode:'Associative readout'});},
    memory(values){
      const frame=traces.equinox.at(-1);
      if(frame)frame.association=[...values];
      for(const sample of traces.equinox)sample.memoryInput=memoryInput;
    },
  });
  return {traces,output};
}
