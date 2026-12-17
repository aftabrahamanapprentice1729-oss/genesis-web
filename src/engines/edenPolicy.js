// Inference port for EDEN's frozen policies and standalone readout extension.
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

function lifWindow(state, input, observe) {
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
    observe?.(tick + 1, state.voltage, spikes);
  }
  return counts;
}

function adamFeatures(state, observation, energy, ate, observe) {
  const fraction = clip(energy / 100, 0, 1);
  const input = rows(state.input, [...observation, 0, 0, 0]).map(value => .05 + .35 * value);
  const rates = lifWindow(state, input, observe).map(count => clip(count * 1000 / state.window / 200, 0, 1));
  const direct = normalized(observation, Math.max(norm(observation), 1e-12));
  const recurrent = normalized(rates, Math.max(norm(rates), 1e-12));
  return [...direct, ...recurrent.map(value => .5 * value), .5 * fraction, .5 * Number(fraction < .30), .5 * Number(ate)];
}

function chronos(state, pattern, observe) {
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
    observe?.(tick + 1, x, y);
  }
  state.state = Array.from(x, (value, i) => [value, y[i]]);
  return state.state.flat();
}

function sensoryCurrent(value) {
  return (.08 + .36) / 2 + (.36 - .08) / 2 * value;
}

function equinox(state, current, collect = false, observe) {
  const drive = current.map(value => .035 * value / .28);
  let re = Float64Array.from(state.real), im = Float64Array.from(state.imaginary);
  let nextRe = new Float64Array(re.length), nextIm = new Float64Array(im.length);
  const average = collect ? new Float64Array(2 * re.length) : null;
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
    observe?.(tick + 1, re, im);
    if (average && (tick + 1) % state.interval === 0) {
      for (let i = 0; i < re.length; i++) {
        average[i] += re[i];
        average[i + re.length] += im[i];
      }
    }
  }
  state.real = re;
  state.imaginary = im;
  return average ? average.map(value => value / (state.steps / state.interval)) : [...re, ...im];
}

function rateWindow(rate, pattern, observe) {
  const drive = pattern.map(value => (1 - rate.decay) * sensoryCurrent(value));
  for (let tick = 0; tick < 5; tick++) {
    rate.state = rate.state.map((value, i) => rate.decay * value + drive[i]);
    observe?.(rate.state);
  }
  return rate.state;
}

function encodeRate(state, encoder) {
  const input = state.map((value, i) => (value - encoder.mean[i]) / encoder.std[i]);
  return project([...input, 1], encoder.weights).map(bipolar);
}

function recall(memory, cue, observe) {
  let recalled = cue;
  for (let tick = 0; tick < 4; tick++) {
    recalled = rows(memory, recalled).map((value, i) => bipolar(value + .35 * cue[i]));
    observe?.(recalled);
  }
  return recalled;
}

function rateCode(model, pattern, watch) {
  const votes = new Int8Array(pattern.length);
  for (let presentation = 0; presentation < model.presentations; presentation++) {
    encodeRate(rateWindow(model.rate, pattern), model.encoder).forEach((value, i) => { votes[i] += value; });
  }
  const cue = Array.from(votes, bipolar);
  if (!model.memory) return cue;
  const recalled = recall(model.memory, cue);
  const field = rows(model.memory, recalled);
  const alignment = dot(field, recalled) / Math.max(norm(field) * norm(recalled), 1e-12);
  const distance = recalled.filter((value, i) => value !== cue[i]).length / cue.length;
  const limit = model.gateDistance ?? (model.features.bridge ? .125 : .30);
  const accepted = alignment >= .8 && distance <= limit;
  const forwarded = accepted ? recalled : cue;
  watch?.(model.rate.state, forwarded, accepted);
  return forwarded;
}

const standardize = (values, model, limit) => values.map((value, i) =>
  clip((value - model.mean[i]) / model.std[i], -limit, limit));

function reducePca(values, model) {
  return project(standardize(values, model, 8), model.matrix)
    .map((value, i) => clip(value / model.scale[i], -6, 6));
}

const sensoryPattern = (model, observation) =>
  model.sensors.map((sensor, i) => (2 * observation[sensor] - 1) * model.signs[i]);

function fusionFeatures(f, c, e, clipLimit) {
  const compressed = [...reducePca(c, f.chronos), ...reducePca(e, f.equinox)];
  const expanded = [...compressed];
  for (let i = 0; i < compressed.length; i++) {
    for (let j = i; j < compressed.length; j++) expanded.push(compressed[i] * compressed[j]);
  }
  return project(standardize(expanded, f, clipLimit), f.projection);
}

function residualFeatures(model, observation, watch) {
  const pattern = sensoryPattern(model, observation);
  const code = rateCode(model, pattern, watch?.rate);
  const stimulus = model.architecture === 'AEON' ? pattern : code;
  const c = chronos(model.chronos, stimulus, watch?.chronos);
  const e = equinox(model.equinox, stimulus.map(sensoryCurrent), false, watch?.equinox);
  const f = model.features;
  const projected = fusionFeatures(f, c, e, f.bridge ? 8 : 6);
  const z = f.bridge
    ? project(projected, f.bridge).map(Math.tanh)
    : [...normalized(projected.map(Math.tanh), Math.sqrt(48)),
      ...normalized(project(code, f.rateProjection).map(Math.tanh), 4)];
  return normalized(z, Math.max(1, norm(z)));
}

function trinityActionValues(model, observation, energy, ate, watch) {
  const forwarded = rateCode(model, sensoryPattern(model, observation), watch?.rate);
  const c = chronos(model.chronos, forwarded, watch?.chronos);
  const e = equinox(model.equinox, forwarded.map(sensoryCurrent), false, watch?.equinox);
  const fused = fusionFeatures(model.features, c, e, 8);
  const body = [...normalized(observation, Math.max(norm(observation), 1e-12)),
    .5 * energy / 100, .5 * Number(energy < 30), .5 * Number(ate)];
  const features = normalized(fused, Math.max(1, norm(fused))).map(value => .5 * value);
  const padding = Array(model.weights[0].length - body.length - features.length).fill(0);
  return rows(model.weights, [...body, ...features, ...padding]);
}

function standaloneFeatures(model, pattern, watch) {
  if (model.lif) {
    const counts = lifWindow(model.lif, pattern.map(sensoryCurrent));
    return [...counts.map(count => count / 20), ...model.lif.voltage.map(v => (v + 70) / 15)];
  }
  if (model.chronos) return chronos(model.chronos, pattern, watch?.chronos);
  if (model.rate) {
    const raw = rateWindow(model.rate, pattern, watch?.continuous);
    return [...raw, ...recall(model.memory, encodeRate(raw, model.encoder), watch?.recall)];
  }
  if (model.architecture === 'EQUINOX') return equinox(model.equinox, pattern.map(sensoryCurrent), false, watch?.equinox);
  const prior = model.previousActivity ?? Array(pattern.length).fill(0);
  const current = rows(model.memory, prior).map((value, i) =>
    clip(sensoryCurrent(pattern[i]) + .025 * Math.tanh(value), 0, .50));
  const average = equinox(model.equinox, current, true, watch?.equinox);
  const {scale, center, direction} = model.calibration;
  model.previousActivity = pattern.map((_, i) =>
    clip((average[i] / scale[i][0] - center[i][0]) * direction[i][0] +
         (average[i + pattern.length] / scale[i][1] - center[i][1]) * direction[i][1], -1, 1));
  watch?.memory?.(model.previousActivity);
  return [...model.equinox.real, ...model.equinox.imaginary, ...model.previousActivity];
}

function extensionActionValues(model, observation) {
  const raw = standaloneFeatures(model, sensoryPattern(model, observation));
  const readout = model.readout;
  const p = project(normalized(raw, Math.max(1, norm(raw))), readout.projection);
  return project([...standardize(p, readout, 8), 1], readout.weights);
}

export function edenActionValues(model, observation, energy, ate, watch) {
  if (model.controller === 'trinity-archived') return trinityActionValues(model, observation, energy, ate, watch);
  if (model.controller === 'extension-ridge') return extensionActionValues(model, observation);
  const x = adamFeatures(model.adam, observation, energy, ate, watch?.adam);
  const base = rows(model.adam.weights, x);
  if (!model.residual) return base;
  const z = residualFeatures(model, observation, watch);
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

// The exhibit observes the existing inference path. It never trains or advances EDEN.
export function observeCoreInput(model, observation, watch) {
  if (model.controller === 'extension-ridge') {
    return standaloneFeatures(model, sensoryPattern(model, observation), watch);
  }
  return edenActionValues(model, observation, 100, false, watch);
}
