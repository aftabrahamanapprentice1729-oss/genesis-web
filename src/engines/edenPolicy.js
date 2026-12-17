// Inference port for the frozen ADAM and AEON developmental policies.
const dot = (left, right) => left.reduce((sum, value, index) => sum + value * right[index], 0);
const norm = values => Math.sqrt(dot(values, values));
const normalized = (values, minimum) => values.map(value => value / minimum);
const rows = (matrix, values) => matrix.map(row => dot(row, values));
const project = (values, matrix) => {
  const result = new Float64Array(matrix[0].length);
  for (let i = 0; i < matrix.length; i++) {
    const row = matrix[i];
    for (let j = 0; j < row.length; j++) result[j] += values[i] * row[j];
  }
  return Array.from(result);
};
const clip = (value, low, high) => Math.min(high, Math.max(low, value));
const bipolar = value => value >= 0 ? 1 : -1;

function adamFeatures(state, observation, energy, ate) {
  const fraction = clip(energy / 100, 0, 1);
  const input = rows(state.input, [...observation, 0, 0, 0]).map(value => .05 + .35 * value);
  const counts = new Float64Array(input.length);
  const spikes = new Float64Array(input.length);
  for (let tick = 0; tick < state.window / state.dt; tick++) {
    for (let i = 0; i < input.length; i++) {
      const active = state.refractory[i] <= 1e-10;
      const drive = input[i] + state.current[i];
      state.voltage[i] = active
        ? state.voltage[i] + state.dt * (-(state.voltage[i] - state.rest) + state.resistance * drive) / state.membraneTime
        : state.reset;
      const fired = active && state.voltage[i] >= state.threshold[i];
      spikes[i] = Number(fired);
      state.refractory[i] = fired ? state.hold : Math.max(0, state.refractory[i] - state.dt);
      if (fired) {
        state.voltage[i] = state.reset;
        counts[i]++;
      }
    }
    state.current = state.current.map((value, i) => value * state.synapticDecay + dot(state.synapses[i], spikes));
  }
  const rates = counts.map(count => clip(count * 1000 / state.window / 200, 0, 1));
  const direct = normalized(observation, Math.max(norm(observation), 1e-12));
  const recurrent = normalized(rates, Math.max(norm(rates), 1e-12));
  return [...direct, ...recurrent.map(value => .5 * value), .5 * fraction, .5 * Number(fraction < .30), .5 * Number(ate)];
}

function chronos(state, pattern) {
  const direct = pattern.map(value => value / Math.SQRT2);
  const permuted = state.permutation.map(i => direct[i]);
  let x = state.state.map(pair => pair[0]), y = state.state.map(pair => pair[1]);
  const nextX = new Float64Array(x.length), nextY = new Float64Array(y.length);
  for (let tick = 0; tick < 20; tick++) {
    const tanhX = x.map(Math.tanh), tanhY = y.map(Math.tanh);
    for (let i = 0; i < x.length; i++) {
      const [dx, dy] = state.decay[i];
      const a = dx * x[i] + (1 - dx) * (direct[i] + state.gain * dot(state.connectivity[i], tanhX));
      const b = dy * y[i] + (1 - dy) * (permuted[i] + state.gain * dot(state.connectivity[i], tanhY));
      nextX[i] = a * state.cos[i] - b * state.sin[i];
      nextY[i] = a * state.sin[i] + b * state.cos[i];
    }
    x = nextX.slice();
    y = nextY.slice();
  }
  state.state = Array.from(x, (value, i) => [value, y[i]]);
  return state.state.flat();
}

function sensoryCurrent(value) {
  return (.08 + .36) / 2 + (.36 - .08) / 2 * value;
}

function equinox(state, pattern) {
  const drive = pattern.map(value => .035 * sensoryCurrent(value) / .28);
  let re = Float64Array.from(state.real), im = Float64Array.from(state.imaginary);
  let nextRe = new Float64Array(re.length), nextIm = new Float64Array(im.length);
  for (let tick = 0; tick < state.steps; tick++) {
    for (let i = 0; i < re.length; i++) {
      const row = state.connectivity[i];
      let sumRe = 0, sumIm = 0;
      for (let j = 0; j < re.length; j++) {
        sumRe += row[j] * re[j];
        sumIm += row[j] * im[j];
      }
      const damping = state.mu[i] - state.beta * (re[i] ** 2 + im[i] ** 2);
      const a = re[i] + (damping * re[i] + state.coupling * sumRe + drive[i] * state.orientationReal[i]);
      const b = im[i] + (damping * im[i] + state.coupling * sumIm + drive[i] * state.orientationImaginary[i]);
      nextRe[i] = a * state.rotationReal[i] - b * state.rotationImaginary[i];
      nextIm[i] = a * state.rotationImaginary[i] + b * state.rotationReal[i];
    }
    [re, nextRe] = [nextRe, re];
    [im, nextIm] = [nextIm, im];
  }
  state.real = re;
  state.imaginary = im;
  return [...re, ...im];
}

function rateCode(model, pattern) {
  const drive = pattern.map(value => (1 - model.rate.decay) * sensoryCurrent(value));
  const votes = new Int8Array(pattern.length);
  const encoder = model.encoder;
  for (let presentation = 0; presentation < model.presentations; presentation++) {
    for (let tick = 0; tick < 5; tick++) {
      model.rate.state = model.rate.state.map((value, i) => model.rate.decay * value + drive[i]);
    }
    const input = model.rate.state.map((value, i) => (value - encoder.mean[i]) / encoder.std[i]);
    project([...input, 1], encoder.weights).forEach((value, i) => { votes[i] += bipolar(value); });
  }
  const cue = Array.from(votes, bipolar);
  if (!model.memory) return cue;
  let recalled = cue;
  for (let tick = 0; tick < 4; tick++) {
    recalled = rows(model.memory, recalled).map((value, i) => bipolar(value + .35 * cue[i]));
  }
  const field = rows(model.memory, recalled);
  const alignment = dot(field, recalled) / Math.max(norm(field) * norm(recalled), 1e-12);
  const distance = recalled.filter((value, i) => value !== cue[i]).length / cue.length;
  return alignment >= .8 && distance <= (model.features.bridge ? .125 : .30) ? recalled : cue;
}

const standardize = (values, model, limit) => values.map((value, i) =>
  clip((value - model.mean[i]) / model.std[i], -limit, limit));

function reducePca(values, model) {
  return project(standardize(values, model, 8), model.matrix)
    .map((value, i) => clip(value / model.scale[i], -6, 6));
}

function residualFeatures(model, observation) {
  const pattern = model.sensors.map((sensor, i) => (2 * observation[sensor] - 1) * model.signs[i]);
  const code = rateCode(model, pattern);
  const stimulus = model.architecture === 'AEON' ? pattern : code;
  const c = chronos(model.chronos, stimulus);
  const e = equinox(model.equinox, stimulus);
  const f = model.features;
  const compressed = [...reducePca(c, f.chronos), ...reducePca(e, f.equinox)];
  const expanded = [...compressed];
  for (let i = 0; i < compressed.length; i++) {
    for (let j = i; j < compressed.length; j++) expanded.push(compressed[i] * compressed[j]);
  }
  const projected = project(standardize(expanded, f, f.bridge ? 8 : 6), f.projection);
  const z = f.bridge
    ? project(projected, f.bridge).map(Math.tanh)
    : [...normalized(projected.map(Math.tanh), Math.sqrt(48)),
      ...normalized(project(code, f.rateProjection).map(Math.tanh), 4)];
  return normalized(z, Math.max(1, norm(z)));
}

export function edenActionValues(model, observation, energy, ate) {
  const x = adamFeatures(model.adam, observation, energy, ate);
  const base = rows(model.adam.weights, x);
  if (!model.residual) return base;
  const z = residualFeatures(model, observation);
  const input = [...x, ...z, 1];
  return base.map((value, action) => {
    const forecast = project(input, model.forecast[action]).map((item, i) =>
      clip(item, i === 9 ? -1 : 0, 1) / Math.sqrt(10));
    return value + model.influence * dot(model.residual[action], [...z, ...forecast]);
  });
}

export function softmaxAction(values, draw) {
  const max = Math.max(...values);
  const weights = values.map(value => Math.exp((value - max) / .1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cdf = 0;
  for (let action = 0; action < weights.length - 1; action++) {
    cdf += weights[action];
    if (draw < cdf / total) return action;
  }
  return weights.length - 1;
}
