import { associate, compare, fitTransitions, lif, oscillator, posterior, receding, replayMemory, runEvaluator } from './core.js';
import {runEden} from './eden.js';

async function eden(modelUrl, world, seed, energy) {
  const response = await fetch(modelUrl);
  if (!response.ok) throw new Error('EDEN checkpoint data unavailable.');
  return {...runEden(await response.json(), world, energy), seed};
}

async function evaluate(url, world, mode, source, actions) {
  const routes = await evaluatorRoutes(url, world);
  return runEvaluator(routes, mode, source, actions);
}

async function feedback(url, world, model, matrices, memory, mode, source, horizon, goal, family) {
  const routes = await evaluatorRoutes(url, world);
  return receding(model, matrices, memory, routes, mode, source, horizon, goal, family);
}

async function evaluatorRoutes(url, world) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Evaluator data unavailable.');
  return (await response.json()).worlds[world].routes;
}

const operations = {associate, compare, eden, evaluate, feedback, fitTransitions, lif, oscillator, posterior, replayMemory};
self.onmessage = async ({data}) => {
  try {
    const started = performance.now();
    if (!Object.hasOwn(operations, data.operation)) throw new Error('Unsupported operation');
    const value = await operations[data.operation](...data.args);
    self.postMessage({value, elapsed: performance.now() - started});
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
