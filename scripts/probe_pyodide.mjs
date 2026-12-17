/* Run in a scratch directory with pyodide@314.0.8 installed; pass the original checkout. */
import {loadPyodide} from 'pyodide';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]);
const start=performance.now();
const runtime=await loadPyodide();
const loaded=performance.now();
await runtime.loadPackage('numpy');
const numpy=performance.now();
for(const entry of readdirSync(resolve(root,'src'),{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!entry.name.endsWith('.py')) continue;
  const local=resolve(entry.parentPath,entry.name);
  const target='/genesis/'+local.slice(root.length+1);
  runtime.FS.mkdirTree(target.slice(0,target.lastIndexOf('/')));
  runtime.FS.writeFile(target,readFileSync(local));
}
const checkpoint='checkpoints/aeon/juvenile_seed46_world47000.gcp';
runtime.FS.writeFile('/trusted-aeon.gcp',readFileSync(resolve(root,checkpoint)));
try {
const result=runtime.runPython(`
import sys, platform, json
sys.path.insert(0,'/genesis')
import numpy as np
from src.neurons.lif import LIFNeuron
from src.cognition.synthesis import posterior
from src.cognition.composition import TransitionModel, initial_belief, imagine, select
cell=LIFNeuron()
trace=[cell.step(.2) for n in range(500)]
rows=[[0,0,0,1],[1,0,0,2],[0,1,1,3]]
plan=select(imagine(TransitionModel(rows,12),initial_belief([1,0],np.eye(12)[0]),3),3)
from src.checkpointing import load
try:
    load('/trusted-aeon.gcp', trusted=True)
    compatibility='accepted'
except ValueError as exc:
    compatibility=str(exc)
json.dumps(dict(checkpoint=compatibility, python=platform.python_version(), numpy=np.__version__, spikes=sum(s for v,s in trace),
    posterior=posterior([0,1,0],[.2,.2,.2]).tolist(), plan=plan.actions))
`);
console.log(JSON.stringify({startupMs:loaded-start,numpyMs:numpy-loaded,elapsedMs:performance.now()-start,
  maxRssKiB:process.resourceUsage().maxRSS,result:JSON.parse(result)}));

} catch (error) { console.error(error.message); process.exitCode=1; }
