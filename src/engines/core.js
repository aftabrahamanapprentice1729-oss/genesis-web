export const argmax = values => values.reduce((best, value, index) => value > values[best] ? index : best, 0);
const vector = (n, fn = () => 0) => Array.from({length: n}, (_, i) => fn(i));
const sum = values => values.reduce((total, value) => total + value, 0);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const normalize = values => {
  const nonnegative = values.map(value => Math.max(0, value));
  const total = sum(nonnegative);
  return nonnegative.map(value => total ? value / total : 1 / values.length);
};

export function integer(value, low, high) {
  if (!Number.isInteger(value) || value < low || value > high) {
    throw new RangeError(`Expected integer in [${low}, ${high}]`);
  }
  return value;
}

export function lif(current, steps = 800, refractory = 0) {
  integer(steps, 1, 4000);
  integer(refractory, 0, 5);
  if (!Number.isFinite(current) || current < 0 || current > .5) throw new RangeError('Current outside [0, 0.5]');
  let voltage = -70;
  let time = 0;
  let remaining = 0;
  return vector(steps, () => {
    time += .1;
    if (remaining) {
      remaining--;
      return {time, voltage, spike: 0};
    }
    voltage += .1 * (-(voltage + 70) + 100 * current) / 20;
    const spike = Number(voltage >= -55);
    if (spike) {
      voltage = -70;
      remaining = refractory * 10;
    }
    return {time, voltage, spike};
  });
}

export function oscillator(frequency, decay, steps = 160) {
  integer(steps, 1, 1000);
  if (![frequency, decay].every(Number.isFinite) || frequency < .01 || frequency > .4 || decay < .8 || decay > 1) {
    throw new RangeError('Oscillator settings outside supported bounds');
  }
  let x = 1;
  let y = 0;
  const phase = 2 * Math.PI * frequency;
  const cos = Math.cos(phase) * decay;
  const sin = Math.sin(phase) * decay;
  return vector(steps, time => {
    const point = {time, real: x, imag: y, amplitude: Math.hypot(x, y)};
    [x, y] = [cos * x - sin * y, sin * x + cos * y];
    return point;
  });
}

export function posterior(views, errors) {
  if (views.length !== errors.length || views.length > 5) throw new RangeError('Evidence budget is five observations');
  const log = vector(4);
  views.forEach((observed, i) => {
    if (observed === null) return;
    integer(observed, 0, 3);
    const error = errors[i];
    if (!Number.isFinite(error) || error < 0 || error > 1) throw new RangeError('Invalid channel error');
    for (let k = 0; k < 4; k++) log[k] += Math.log(Math.max(k === observed ? 1 - error : error / 3, 1e-12));
  });
  return normalize(log.map(value => Math.exp(value - Math.max(...log))));
}

export function readout(head, x) {
  const standardized = x.map((value, i) => clamp((value - head.mean[i]) / head.scale[i], -8, 8));
  const bias = head.weights.at(-1);
  return normalize(bias.map((value, j) =>
    Math.max(1e-6, value + sum(standardized.map((coordinate, i) => coordinate * head.weights[i][j])))));
}

export function replayMemory(model, frames, arm) {
  if (!['persistent', 'always_write', 'slow_decay'].includes(arm) || frames.length > 24 || !frames.length) {
    throw new RangeError('Unsupported memory replay');
  }
  let value = vector(model.width);
  let writes = 0;
  const samples = frames.map(id => {
    if (!Object.hasOwn(model.frames, id)) throw new RangeError('Unsupported frame');
    const frame = model.frames[id];
    const gate = arm === 'persistent' ? Number(frame.gateScore >= model.threshold) :
      arm === 'always_write' ? 1 : 1 - model.decay;
    value = value.map((old, i) => (1 - gate) * old + gate * clamp(frame.encoded[i], -1, 1));
    writes += Number(gate > 0);
    return {id, tokens: frame.tokens, gateScore: frame.gateScore, gate, value: writes ? value : null, native: frame.native};
  });
  return {frames: samples, writes, cue: writes ? readout(model.recall, value) : [.5, .5],
    object: frames.at(-1).startsWith('object:') ? readout(model.object, samples.at(-1).native) : vector(12, () => 1 / 12)};
}

export function associate(events, query) {
  integer(query, 0, 11);
  if (events.length > 24) throw new RangeError('Too many events');
  const slots = new Map();
  for (const [key, value] of events) {
    integer(key, 0, 11);
    integer(value, 0, 1);
    slots.delete(key);
    if (slots.size === 4) slots.delete(slots.keys().next().value);
    slots.set(key, value);
  }
  const newest = [...slots].reverse();
  return {slots: newest, similarities: newest.map(([key]) => Number(key === query)), value: slots.get(query) ?? null};
}

const design = (mode, source) => {
  const row = vector(37);
  row[source] = row[12 + mode * 12 + source] = row[36] = 1;
  return row;
};

function solve(left, right) {
  const n = left.length;
  const matrix = left.map((row, i) => [...row, ...right[i]]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(matrix[r][i]) > Math.abs(matrix[pivot][i])) pivot = r;
    [matrix[i], matrix[pivot]] = [matrix[pivot], matrix[i]];
    const denominator = matrix[i][i];
    if (Math.abs(denominator) < 1e-12) throw new Error('Singular ridge fit');
    for (let j = i; j < matrix[i].length; j++) matrix[i][j] /= denominator;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const scale = matrix[r][i];
      for (let j = i; j < matrix[r].length; j++) matrix[r][j] -= scale * matrix[i][j];
    }
  }
  return matrix.map(row => row.slice(n));
}

export function fitTransitions(rows, family) {
  if (rows.length > 72 || !['ridge', 'graph'].includes(family)) throw new RangeError('Unsupported transition fit');
  for (const [mode, source, action, target] of rows) {
    integer(mode, 0, 1); integer(source, 0, 11); integer(action, 0, 1); integer(target, 0, 11);
  }
  if (family === 'graph') {
    const counts = vector(2, () => vector(2, () => vector(12, () => vector(12))));
    for (const [m, s, a, t] of rows) counts[m][a][s][t]++;
    return counts.map(modes => modes.map((sources, a) => sources.map((values, s) =>
      normalize(sum(values) ? values : counts[0][a][s].map((v, t) => v + counts[1][a][s][t])))));
  }
  const weights = vector(2, action => {
    const examples = rows.filter(row => row[2] === action);
    if (!examples.length) return null;
    const gram = vector(37, i => vector(37, j => i === j && i < 36 ? .005 : 0));
    const response = vector(37, () => vector(12));
    for (const [m, s, _, target] of examples) {
      const active = [s, 12 + m * 12 + s, 36];
      for (const i of active) {
        for (const j of active) gram[i][j] += 1 / examples.length;
        response[i][target] += 1 / examples.length;
      }
    }
    return solve(gram, response);
  });
  return vector(2, mode => vector(2, action => vector(12, source => {
    if (!weights[action]) return vector(12, () => 1 / 12);
    const features = design(mode, source);
    return normalize(vector(12, target => sum(features.map((x, i) => x * weights[action][i][target]))));
  })));
}

const initialBelief = (cue, object) => cue.map(p => object.map(q => p * q));

function advance(matrices, belief, action) {
  return belief.map((values, m) => vector(12, j =>
    sum(values.map((value, i) => value * matrices[m][action][i][j]))));
}

export function branches(matrices, cue, object, horizon, goal) {
  return search(matrices, initialBelief(cue, object), horizon, goal);
}

function search(matrices, initial, horizon, goal) {
  integer(horizon, 1, 8);
  integer(goal, 0, 11);
  let previous = [{belief: initial, actions: [], distributions: [], symbols: []}];
  const results = [];
  let best;
  for (let depth = 1; depth <= horizon; depth++) {
    const next = [];
    for (const parent of previous) {
      for (const action of [0, 1]) {
        const belief = advance(matrices, parent.belief, action);
        const distribution = vector(12, j => belief[0][j] + belief[1][j]);
        const branch = {actions: [...parent.actions, action], symbols: [...parent.symbols, argmax(distribution)],
          distributions: [...parent.distributions, distribution], score: distribution[goal]};
        results.push(branch);
        next.push({...branch, belief});
        if (!best || branch.score > best.score) best = branch;
      }
    }
    previous = next;
  }
  return {branches: results, best: best.actions};
}

export function runEvaluator(routes, mode, source, actions) {
  integer(mode, 0, 1);
  integer(source, 0, 11);
  if (!actions.length || actions.length > 8) throw new RangeError('Evaluator budget exceeded');
  return actions.map(action => {
    integer(action, 0, 1);
    source = integer(routes[mode][action][source], 0, 11);
    return source;
  });
}

export function compare(model, rows, frames, horizon, goal, arm) {
  if (!frames.at(-1)?.startsWith('object:')) throw new Error('Supply a current object');
  const memory = replayMemory(model, frames, arm);
  const cue = frames.find(frame => frame.startsWith('cue:'))?.at(-1);
  const source = Number(frames.at(-1).split(':')[1]);
  const ridge = fitTransitions(rows, 'ridge');
  const graph = fitTransitions(rows, 'graph');
  return {
    memory,
    ridge: {matrices: ridge, ...branches(ridge, memory.cue, memory.object, horizon, goal)},
    graph: {matrices: graph, ...branches(graph, cue === undefined ? [.5, .5] : vector(2, i => Number(i === Number(cue))),
      vector(12, i => Number(i === source)), horizon, goal)},
  };
}

export function receding(model, matrices, memory, routes, mode, source, horizon, goal, family) {
  integer(horizon, 1, 8);
  let current = source;
  const explicit = family === 'graph';
  const oneHot = object => vector(12, i => Number(i === object));
  const observedCue = memory.frames.find(frame => frame.id.startsWith('cue:'))?.id.at(-1);
  const graphCue = observedCue === undefined ? [.5, .5] : [Number(observedCue === '0'), Number(observedCue === '1')];
  let belief = initialBelief(explicit ? graphCue : memory.cue, explicit ? oneHot(source) : memory.object);
  const actual = [];
  const actions = [];
  const predicted = [];
  let considered = 0;
  for(let remaining = horizon; remaining > 0; remaining--) {
    const options = search(matrices, belief, remaining, goal);
    const best = options.branches.find(branch => branch.actions.join('') === options.best.join(''));
    const action = best.actions[0];
    const after = advance(matrices, belief, action);
    current = runEvaluator(routes, mode, current, [action])[0];
    const evidence = explicit ? oneHot(current) : readout(model.object, model.frames[`object:${current}`].native);
    const weighted = after.map(values => values.map((value, index) => value * evidence[index]));
    const mass = sum(weighted.map(sum));
    belief = mass > 1e-9 ? weighted.map(values => values.map(value => value / mass))
      : initialBelief(normalize(after.map(sum)), normalize(evidence));
    actual.push(current);
    actions.push(action);
    predicted.push(best.symbols[0]);
    considered += options.branches.length;
    if (argmax(evidence) === goal) break;
  }
  return {actual, actions, predicted, considered, observations: actions.length};
}
