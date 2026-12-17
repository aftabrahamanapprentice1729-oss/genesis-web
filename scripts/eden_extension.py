"""Post-v0.1 standalone EDEN cores and one matched readout protocol."""
import argparse
from collections import deque
from copy import deepcopy
import csv
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
from statistics import mean
import sys

import numpy as np

from export_eden import encoded, compact_episode, pca
from local_engine.eden import SEEDS, action_stream, frame, matched_world

CANDIDATES = ('NEXUS', 'FRACTA', 'EQUINOX', 'EQUINOX-S', 'RATE-S', 'CHRONOS')
TRAIN_WORLDS = (48010, 48011, 48012, 48013)
BRAIN_SEEDS = (42, 44, 46)
PUBLIC_SEED = 46
WIDTH = 32
HORIZON = 300
TRINITY_PATH = 'experiments/EDEN-0007/results/standard-full/checkpoints/TRINITY_seed46_world47000.gcp'
TRINITY_HASH = '44c9838a583b6c4ae4048f804685010803ff64ee68e6b7e416fc11c7b094add7'


def unit(values):
    return values / max(1., np.linalg.norm(values))


def teacher(world):
    """Training-only shortest-path expert. The readout receives no map or coordinates."""
    visited = {world.position}
    queue = deque([(world.position, None)])
    while queue:
        (r, c), first = queue.popleft()
        for action, (dr, dc) in enumerate(world.DIRECTIONS):
            position = r + dr, c + dc
            if position in visited or world.blocked(position):
                continue
            move = action if first is None else first
            if position in world.food:
                return move
            visited.add(position)
            queue.append((position, move))
    for action, (dr, dc) in enumerate(world.DIRECTIONS):
        if not world.blocked((world.position[0] + dr, world.position[1] + dc)):
            return action
    raise ValueError('No legal move in training world')


def demonstrations():
    from src.architectures._physiology import DevelopmentalWorld

    runs = []
    for seed in TRAIN_WORLDS:
        world = DevelopmentalWorld(seed, juvenile_steps=0)
        samples = []
        while not world.done:
            action = teacher(world)
            samples.append((world.observe(), action))
            world.transition(action)
        assert len(samples) == HORIZON
        runs.append(samples)
    return runs


class Core:
    def __init__(self, name, seed):
        from src.architectures import (_backbone, _memory_encoding, chronos,
                                       equinox, equinox_s, fracta, nexus, rate_s)

        self.name = name
        self.code = _backbone.SensoryCode(seed)
        self.encoder = None
        self.memory = None
        self.matrix = None
        self.calibration = None
        self.previous_activity = np.zeros(64)
        self.gate = None
        if name == 'NEXUS':
            self.brain, _ = nexus.create(seed)
        elif name == 'FRACTA':
            self.brain, _ = fracta.create(seed)
        else:
            weights, _ = equinox.build_reference(seed)
            if name == 'EQUINOX':
                self.brain = equinox.Equinox(weights, seed)
            elif name == 'EQUINOX-S':
                self.brain, self.mask = equinox_s.EquinoxS(weights, seed)
                self.matrix = np.zeros((64, 64))
                self.gate = equinox_s.InternalGate()
                patterns = _memory_encoding.pattern_pool(seed + 30000, 256)
                self.calibration = _memory_encoding.calibrate(
                    weights, 'EQUINOX', seed, {'calibration': patterns})
            elif name == 'RATE-S':
                self.brain, self.memory = rate_s.RateS(weights, seed)
                self.encoder = rate_s.RateEncoder(weights, seed)
            elif name == 'CHRONOS':
                self.brain = chronos.Chronos(weights, seed)
            else:
                raise ValueError(name)
        self.initial = deepcopy(self.brain)

    def reset(self):
        self.brain = deepcopy(self.initial)
        self.previous_activity.fill(0.)
        if self.gate is not None:
            self.gate = type(self.gate)()

    def observe(self, observation, learning):
        from src.architectures import _memory_encoding as encoding, equinox_s

        pattern = self.code.encode(observation)
        current = encoding.sensory_current(pattern)
        if self.name in ('NEXUS', 'FRACTA'):
            counts = np.zeros(64)
            for _ in range(20):
                _, spikes, _ = self.brain.step(current, 1.)
                counts += spikes
            return np.r_[counts / 20., (self.brain.V + 70.) / 15.]
        if self.name == 'EQUINOX':
            return self.brain.interval(current[None])[0]
        if self.name == 'EQUINOX-S':
            feedback = equinox_s.STREAM_MEMORY_GAIN * np.tanh(self.matrix @ self.previous_activity)
            window = encoding.window(self.brain, np.clip(current + feedback, 0., .5)[None])
            activity = encoding.activity_code(window, self.calibration)[0]
            pattern = encoding.bipolar(activity)
            eligible, _ = self.gate.observe(pattern)
            if learning and eligible and equinox_s.novelty_score(self.matrix, pattern) > equinox_s.NOVELTY_THRESHOLD:
                equinox_s.update_memory(self.matrix, pattern, self.mask)
            self.previous_activity = activity
            return np.r_[self.brain.z.real.ravel(), self.brain.z.imag.ravel(), activity]
        if self.name == 'RATE-S':
            raw = self.brain.observe(pattern)['raw']
            cue = self.encoder.encode(raw)
            recalled = self.memory.recall(cue)
            if learning:
                self.memory.observe(cue)
            return np.r_[raw, recalled]
        return self.brain.observe(pattern)['state']


def fit(core, samples, seed):
    activations, labels = [], []
    for run in samples:
        core.reset()
        for observation, action in run:
            activations.append(unit(core.observe(observation, True)))
            labels.append(action)
    x = np.stack(activations)
    projection = np.linalg.qr(np.random.default_rng(seed+96000).normal(size=(x.shape[1], WIDTH)))[0]
    p = x @ projection
    center = p.mean(axis=0)
    scale = np.where(p.std(axis=0)>1e-8, p.std(axis=0), 1.)
    design = np.c_[np.clip((p-center)/scale, -8., 8.), np.ones(len(p))]
    penalty = .01 * len(p) * np.eye(WIDTH+1)
    penalty[-1,-1] = 0.
    weights = np.linalg.solve(design.T @ design + penalty, design.T @ np.eye(4)[labels])
    assert np.isfinite(weights).all() and np.linalg.norm(weights[:-1]) > 1e-6
    core.reset()
    return {'projection': projection, 'mean': center, 'std': scale, 'weights': weights}


def inference(core, readout, obs):
    features = unit(core.observe(obs, False)) @ readout['projection']
    x = np.r_[np.clip((features-readout['mean'])/readout['std'], -8., 8.), 1.]
    return x @ readout['weights']


def simulate(name, source, seed, food, get_values, world=None):
    from src.architectures.adam import policy

    if world is None:
        world = matched_world(seed)
    rng = action_stream(seed)
    world.FOOD_ENERGY = food
    initial = dict(frame(world), walls=[list(pos) for pos in sorted(world.walls)])
    events, ate = [], False
    for _ in range(HORIZON):
        if world.done:
            break
        before = world.observe()
        values = get_values(before, world.energy, ate)
        assert values.shape == (4,) and np.isfinite(values).all()
        action = int(rng.choice(4, p=policy(values, 'softmax')))
        transition = world.transition(action)
        ate = transition['ate']
        events.append(dict(frame(world), action=action, ate=ate,
                           observationBefore=before.tolist(), values=values.tolist()))

    reason = 'Energy exhausted' if not world.alive else 'Reached age limit' if world.done else 'Observation window ended'
    return dict(initial=initial, steps=events, termination=reason, architecture=name,
                checkpoint=source, seed=seed, food_energy=food)


def trinity_reference(root):
    from src.checkpointing import load

    p = root/TRINITY_PATH
    assert sha256(p.read_bytes()).hexdigest() == TRINITY_HASH
    checkpoint = load(p, trusted=True)
    spec = importlib.util.spec_from_file_location('eden_common_ground', root/'experiments/EDEN-0007/experiment.py')
    archive = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(archive)

    brain = deepcopy(checkpoint)
    organism = archive.Organism.__new__(archive.Organism)
    organism.brain = brain
    for key, value in brain.common_ground.items():
        setattr(organism, key, value)
    outcome = organism.advance(300, False, False, archive.trinity.RuntimeBudget(15))
    with (p.parents[1]/'life.csv').open() as stream:
        row = next(r for r in csv.DictReader(stream) if
                   (r['system'],r['seed'],r['world'],r['phase']) == ('TRINITY','46','47000','normal_frozen'))
    for key in ('age','food','collisions','end_energy','survived','weight_change'):
        assert abs(outcome[key]-float(row[key])) < 1e-8
    return checkpoint, archive


def trinity_run(checkpoint, archive, source, seed):
    brain = deepcopy(checkpoint)
    organism = archive.Organism.__new__(archive.Organism)
    organism.brain = brain
    for key, value in brain.common_ground.items():
        setattr(organism, key, value)
    organism.world = matched_world(seed)
    organism.recent_food = 0.

    def values(obs, energy, ate):
        organism.recent_food = float(ate)
        return organism.W @ organism.observe(obs, False)

    return simulate('TRINITY-S', source, seed, 18, values, world=organism.world)


def oscillator_data(brain, samples=1):
    from src.architectures import equinox
    return dict(real=brain.z.real.ravel(), imaginary=brain.z.imag.ravel(), mu=brain.mu,
                beta=brain.cfg['beta'], rotationReal=brain.rotation.real, rotationImaginary=brain.rotation.imag,
                connectivity=brain.Koo.real, orientationReal=brain.orientation.real,
                orientationImaginary=brain.orientation.imag, coupling=equinox.COUPLING,
                steps=brain.steps*samples, interval=brain.steps)


def chronos_data(c):
    return dict(state=c.x, connectivity=c.C, decay=c.decay, cos=c.cos, sin=c.sin,
                gain=c.gain, permutation=c.permutation)


def encoder_data(encoder):
    return dict(mean=encoder.mean, std=encoder.std, weights=encoder.W)


def rate_data(rate):
    return dict(state=rate.brain.r.ravel(), decay=rate.brain.decay)


def export_core(core, readout, source):
    model = dict(architecture=core.name, controller='extension-ridge', checkpoint=source,
                 sensors=core.code.indices, signs=core.code.signs, readout=readout)
    brain = core.brain
    if core.name in ('NEXUS','FRACTA'):
        model['lif'] = dict(synapses=brain.W, voltage=brain.V, current=brain.J, refractory=brain.remaining,
                            threshold=np.broadcast_to(brain.v_threshold, brain.V.shape), rest=brain.v_rest,
                            reset=brain.v_reset, membraneTime=brain.tau_m, synapticDecay=np.exp(-1/brain.tau_s),
                            resistance=brain.resistance, hold=brain.refractory_ms, dt=1, window=20)
    elif core.name in ('EQUINOX','EQUINOX-S'):
        model['equinox'] = oscillator_data(brain, 5 if core.name=='EQUINOX-S' else 1)
        if core.name=='EQUINOX-S':
            model.update(calibration={
                key:core.calibration[key] for key in ('scale','center','direction')},
                         memory=core.matrix)
    elif core.name=='RATE-S':
        model.update(rate=rate_data(brain), encoder=encoder_data(core.encoder), memory=core.memory.W)
    else:
        model['chronos'] = chronos_data(brain)
    return model


def export_trinity(b, source):
    return dict(architecture='TRINITY-S', controller='trinity-archived', checkpoint=source,
                sensors=b.code.indices, signs=b.code.signs, presentations=5, gateDistance=.125,
                weights=b.common_ground['W'], memory=b.memory.W, rate=rate_data(b.rate),
                encoder=encoder_data(b.encoder), chronos=chronos_data(b.chronos),
                equinox=oscillator_data(b.equinox.brain, 5),
                features=dict(chronos=pca(b.pca_c), equinox=pca(b.pca_e),
                              mean=b.fusion.mean, std=b.fusion.std, projection=b.fusion.projection))


def parity_case(episode):
    steps = episode['steps']
    indices = {0,1,5,24,len(steps)-1}
    return dict(architecture=episode['architecture'], seed=episode['seed'], food=episode['food_energy'],
                steps=len(steps), termination=episode['termination'],
                sha256=sha256(encoded(compact_episode(episode)).encode()).hexdigest(),
                values={i:step['values'] for i,step in enumerate(steps) if i in indices})


def outcome(episode, brain_seed):
    last = episode['steps'][-1]
    return dict(architecture=episode['architecture'], brainSeed=brain_seed, worldSeed=episode['seed'],
                steps=len(episode['steps']), energy=last['energy'], food=last['foodEaten'],
                collisions=last['collisions'], termination=episode['termination'])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('research',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    root = args.research.resolve()
    sys.path.insert(0,str(root))
    args.output.mkdir(parents=True,exist_ok=True)
    models = {}
    rows, parity = [], []
    samples = demonstrations()
    print('Matched demonstration steps per brain seed:',sum(map(len,samples)),flush=True)
    b, archive = trinity_reference(root)
    source = dict(path=TRINITY_PATH, sha256=TRINITY_HASH, brainSeed=46, kind='Archived EDEN-0007 checkpoint')
    models['TRINITY-S'] = export_trinity(b, source)
    for seed in SEEDS:
        episode = trinity_run(b,archive,source,seed)
        rows.append(outcome(episode,46))
        parity.append(parity_case(episode))

    for name in CANDIDATES:
        for brain_seed in BRAIN_SEEDS:
            core = Core(name,brain_seed)
            readout = fit(core,samples,brain_seed)
            source = dict(path='docs/EDEN_EXTENSION.md',brainSeed=brain_seed,
                          sha256=sha256(encoded(readout).encode()).hexdigest(),kind='Post-v0.1 experimental readout')
            if brain_seed==PUBLIC_SEED:
                models[name] = export_core(deepcopy(core),readout,source)

            for seed in SEEDS:
                core.reset()
                before = (deepcopy(core.memory.W) if core.memory else
                          core.matrix.copy() if core.matrix is not None else None)
                episode = simulate(name,source,seed,18,lambda obs,energy,ate: inference(core,readout,obs))
                if before is not None:
                    np.testing.assert_array_equal(core.memory.W if core.memory else core.matrix,before)
                rows.append(outcome(episode,brain_seed))
                if brain_seed==PUBLIC_SEED:
                    parity.append(parity_case(episode))
            recent = rows[-len(SEEDS):]
            print(name,brain_seed,'held-out steps',round(mean(row['steps'] for row in recent),1),flush=True)

    for name,model in models.items():
        (args.output/f'eden-{name.lower()}.json').write_text(encoded(model))
    (args.output/'eden-extension-parity.json').write_text(encoded(parity))
    (args.output/'eden-extension-evidence.json').write_text(encoded({
      'protocol': {'trainingWorlds':TRAIN_WORLDS,'evaluationWorlds':SEEDS,'brainSeeds':BRAIN_SEEDS,
                   'demonstrations':sum(map(len,samples)),'publicBrainSeed':PUBLIC_SEED,'ageLimit':HORIZON},
      'runs':rows,
    }))


if __name__=='__main__':
    main()
