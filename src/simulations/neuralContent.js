export const labContent = {
  ADAM:{
    question:'Can you make a neuron fire?',
    intro:'Raise excitation until the first cell spikes. Then add inhibition and see if the same drive still reaches threshold.',
    scope:'Educational membrane circuit · three illustrative cells',
    evidence:'adam-neural-snapshot', mechanism:'spike',
    controls:[
      ['drive','Excitatory drive',.0,.4,.01,.20,'nA','Increases the current entering the selected cell.'],
      ['inhibition','Inhibitory drive',0,.35,.01,0,'nA','Subtracts current from the same cell.'],
    ],
  },
  CHRONOS:{
    question:'How long does a signal leave a trace?',
    intro:'Send the same pulse into four rotating states. Watch which trace remains after the input goes quiet.',
    scope:'Educational CHRONOS · isolated two-channel rotation',
    evidence:'chronos-state',mechanism:'time',
    controls:[
      ['frequency','Rotation frequency',4,24,1,10,'Hz','Turns each state by this many revolutions per second of model time.'],
      ['input','Sustained drive',0,1,.05,0,'','Keeps the first channel driven after a pulse ends.'],
    ],
  },
  'RATE-S':{
    question:'Can a network fill in missing bits?',
    intro:'Store a pattern, hide part of it, then give the network time to recover the missing cells.',
    scope:'Educational RATE-S · leaky rate and learned feedback',
    evidence:'rate-s63-memory',mechanism:'context',
  },
  'EQUINOX-S':{
    question:'Can rotating states help recall a pattern?',
    intro:'Store a pattern and remove some of its input. Toggle recall to see how learned feedback drives the oscillators behind the missing cells.',
    scope:'Educational EQUINOX-S · rotating states and learned feedback',
    evidence:'equinox-s63-memory',mechanism:'context',
  },
};
for(const name of ['NEXUS','FRACTA']){
  labContent[name]={
    question:'How far does one input travel?',
    intro:'Pick a node in the plotted network, then send a pulse. Follow the cells that reach spike threshold and compare what happens with a different starting node.',
    scope:'Archived 64-node topology · live refractory LIF',
    evidence:name==='NEXUS'?'nexus-connectivity':'fracta-connectivity',mechanism:'recurrent',
    controls:[
      ['drive','Sustained drive',0,.4,.01,0,'nA','Supplies continuous current to the selected node.'],
      ['inhibition','Inhibitory drive',0,.45,.01,0,'nA','Subtracts current from the selected node.'],
    ],
  };
}
