import {edenActionValues, softmaxAction} from './edenPolicy.js';

const SIZE = 7;
const DIRECTIONS = [[-1,0],[0,1],[1,0],[0,-1]];
const MASK64 = (1n << 64n) - 1n;
const MASK128 = (1n << 128n) - 1n;
const PCG_MULTIPLIER = 47026247687942121848144207491837523525n;

// NumPy PCG64 (XSL RR). Layouts include the state after EdenLife's
// without-replacement placement, including NumPy's buffered uint32.
function pcg64(snapshot) {
  let state = BigInt(snapshot.state), buffered = snapshot.hasUint32, upper = snapshot.uinteger;
  const increment = BigInt(snapshot.inc);
  const next64 = () => {
    state = (state * PCG_MULTIPLIER + increment) & MASK128;
    const value = ((state >> 64n) ^ state) & MASK64;
    const rotation = state >> 122n;
    return ((value >> rotation) | (value << ((-rotation) & 63n))) & MASK64;
  };
  const next32 = () => {
    if (buffered) {
      buffered = false;
      return upper;
    }
    const value = next64();
    upper = Number(value >> 32n);
    buffered = true;
    return Number(value & 0xffffffffn);
  };
  return {
    random: () => Number(next64() >> 11n) / 2 ** 53,
    integer(bound) {
      if (bound === 1) return 0;
      const threshold = 2 ** 32 % bound;
      let product;
      do { product = next32() * bound; } while (product % 2 ** 32 < threshold);
      return Math.floor(product / 2 ** 32);
    },
  };
}

const cellId = ([r,c]) => r * SIZE + c;
const cellPosition = id => [Math.floor(id / SIZE), id % SIZE];

function createWorld(initial, foodEnergy) {
  const world = {...initial, foodEnergy, rng:pcg64(initial.rng),
    food:new Set(initial.food.map(cellId)), walls:new Set(initial.walls.map(cellId))};
  return world;
}

function blocked(world, r, c) {
  return r < 0 || c < 0 || r >= SIZE || c >= SIZE || world.walls.has(cellId([r,c]));
}

function observe(world) {
  const result = Array(9).fill(0);
  const [r,c] = world.position;
  for (const [action, [dr,dc]] of DIRECTIONS.entries()) {
    result[4 + action] = Number(blocked(world, r + dr, c + dc));
    for (const distance of [1,2]) {
      const y = r + dr * distance, x = c + dc * distance;
      if (blocked(world,y,x)) break;
      if (world.food.has(cellId([y,x]))) {
        result[action] = 1;
        break;
      }
    }
  }
  result[8] = 1;
  return result;
}

function step(world, action) {
  const [r,c] = world.position, [dr,dc] = DIRECTIONS[action];
  const next = [r + dr, c + dc];
  let ate = false;
  world.age++;
  world.energy -= 1;
  if (blocked(world,...next)) {
    world.collisions++;
    world.energy -= .2;
  } else {
    world.position = next;
    ate = world.food.delete(cellId(next));
    if (ate) {
      world.foodEaten++;
      world.energy += world.foodEnergy;
    }
  }
  world.energy = Math.max(0, Math.min(100, world.energy));
  world.alive = world.energy > 0;
  world.done = !world.alive || world.age >= world.maxAge;
  if (!world.done && world.food.size < 6 && world.rng.random() < .15) {
    const available = Array.from({length:SIZE * SIZE}, (_, id) => id).filter(id =>
      id !== cellId(world.position) && !world.walls.has(id) && !world.food.has(id));
    if (available.length) world.food.add(available[world.rng.integer(available.length)]);
  }
  return ate;
}

function frame(world, observation) {
  return {
    position:world.position, food:[...world.food].sort((a,b) => a-b).map(cellPosition),
    energy:world.energy, age:world.age, alive:world.alive, done:world.done,
    foodEaten:world.foodEaten, collisions:world.collisions, observation,
  };
}

// Run against the selected seed and checkpoint data, with no network access.
// Random draws sample the policy distribution and the world's resource process.
export function runEden(model, initial, foodEnergy, inspect = false) {
  const policy = structuredClone(model);
  const world = createWorld(initial, foodEnergy);
  const random = pcg64(initial.actionRng);
  let observation = observe(world), ate = false;
  const first = {...frame(world, observation), walls:initial.walls};
  const steps = [];
  while (!world.done) {
    const observationBefore = observation;
    const values = edenActionValues(policy, observation, world.energy, ate);
    const action = softmaxAction(values, random.random());
    ate = step(world, action);
    observation = observe(world);
    const next = {...frame(world, observation), observationBefore, action, ate};
    if (inspect) next.values = values;
    steps.push(next);
  }
  return {initial:first, steps, checkpoint:model.checkpoint, architecture:model.architecture,
    food_energy:foodEnergy, learning:false,
    termination:world.alive ? 'Reached age limit' : 'Energy exhausted'};
}
