"""Export only approved numerical EDEN inputs and Python reference cases."""
import argparse
from copy import deepcopy
import csv
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB))
from local_engine.eden import (ARCHITECTURES, SEEDS, action_stream, frame, load_agent,
                               matched_world, prepare_agent, run_agent)


def rng_state(rng):
    state = rng.bit_generator.state
    assert state['bit_generator'] == 'PCG64'
    return {**{k: str(v) for k, v in state['state'].items()},
            'hasUint32': state['has_uint32'], 'uinteger': state['uinteger']}


def adam_model(trial):
    a = trial.adam.agent.brain
    n = a.network
    return {'input': a.input_weights, 'weights': trial.weights, 'synapses': n.W,
            'voltage': n.V, 'current': n.J, 'refractory': n.remaining,
            'threshold': n.v_threshold, 'rest': n.v_rest, 'reset': n.v_reset,
            'membraneTime': n.tau_m, 'synapticDecay': np.exp(-a.dt/n.tau_s),
            'resistance': n.resistance, 'hold': n.refractory_ms,
            'dt': a.dt, 'window': a.decision_ms}


def pca(model):
    return {'mean': model.mean, 'std': model.std, 'matrix': model.V, 'scale': model.scale}


def model_export(brain, name, checkpoint):
    model = {'architecture': name, 'checkpoint': checkpoint,
             'adam': adam_model(brain if name == 'ADAM' else brain.trial)}
    if name == 'ADAM':
        return model
    c, e, r = brain.brain.chronos, brain.brain.equinox.brain, brain.brain.rate.brain
    from src.architectures import equinox, _memory_encoding as encoding
    assert c.rotation and e.name == 'PHASE_mean' and not len(e.l) and len(e.o) == 64
    assert not e.cfg['cross'] and e.dt == 1 and c.x.shape == (64, 2)
    f, enc = brain.feature_map, brain.encoder
    model.update({
        'residual': brain.V, 'forecast': brain.world_model.W, 'influence': brain.influence,
        'sensors': brain.code.indices, 'signs': brain.code.signs, 'presentations': getattr(brain, 'k', 1),
        'memory': brain.memory.W if brain.use_memory and brain.memory.writes else None,
        'encoder': {'mean': enc.mean, 'std': enc.std, 'weights': enc.W},
        'chronos': {'state': c.x, 'connectivity': c.C, 'decay': c.decay, 'cos': c.cos,
                    'sin': c.sin, 'gain': c.gain, 'permutation': c.permutation},
        'equinox': {'real': e.z.real.ravel(), 'imaginary': e.z.imag.ravel(), 'mu': e.mu,
                    'beta': e.cfg['beta'], 'rotationReal': e.rotation.real,
                    'rotationImaginary': e.rotation.imag, 'connectivity': e.Koo.real,
                    'orientationReal': e.orientation.real, 'orientationImaginary': e.orientation.imag,
                    'coupling': equinox.COUPLING, 'steps': e.steps * encoding.INTERVALS},
        'rate': {'state': r.r.ravel(), 'decay': r.decay},
        'features': {'chronos': pca(f.pca_c), 'equinox': pca(f.pca_e)},
    })
    if name.startswith('AEON-S2'):
        model['features'].update(mean=f.fusion.mean, std=f.fusion.std,
                                 projection=f.fusion.projection, bridge=f.bridge)
    else:
        model['features'].update(mean=f.mean, std=f.std, projection=f.projection,
                                 rateProjection=f.rate_projection)
    return model


def encoded(obj):
    return json.dumps(obj, allow_nan=False, separators=(',', ':'),
                      default=lambda value: value.tolist()) + '\n'


def compact_episode(episode):
    # A digest over the full environment trajectory. Value scores are checked separately.
    return [[e['action'], e['position'], e['food'], round(e['energy'] * 10), e['observationBefore'],
             e['observation'], e['ate'], e['done'], e['alive'], e['foodEaten'], e['collisions']]
            for e in episode['steps']]


def verify_adam_archive(root, brain):
    path = root / 'experiments/EDEN-0005C/results/lifetimes.csv'
    with path.open() as stream:
        row = next(row for row in csv.DictReader(stream)
                   if (row['condition'], row['seed'], row['world_seed']) ==
                   ('softmax_juvenile_softmax', '42', '46000'))
    outcome = deepcopy(brain).advance(300, 'softmax', False)
    for key in ('age', 'survived', 'food', 'collisions', 'start_energy', 'end_energy'):
        np.testing.assert_allclose(outcome[key], float(row[key]), atol=1e-12, rtol=0)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('research', type=Path)
    args = parser.parse_args()
    root = args.research.resolve()
    sys.path.insert(0, str(root))
    dest = WEB / 'public/models'
    cases, recordings = [], {}
    world_data = {}
    for seed in SEEDS:
        world = matched_world(seed)
        world_data[seed] = {**frame(world), 'walls': [list(cell) for cell in sorted(world.walls)],
                            'maxAge': world.max_age, 'rng': rng_state(world.rng),
                            'actionRng': rng_state(action_stream(seed))}
    (dest / 'eden-worlds.json').write_text(encoded(world_data))
    for name in ARCHITECTURES:
        original, checkpoint = load_agent(root, name)
        if name == 'ADAM':
            verify_adam_archive(root, original)
            original.adam.agent.reset_episode()
        if name == 'AEON':
            recordings['continuation'] = run_agent(deepcopy(original), name, checkpoint, 47000, 80)
        (dest / f'eden-{name.lower()}.json').write_text(encoded(model_export(original, name, checkpoint)))
        for seed, energy in ((47000, 18), (47001, 12), (42, 24)):
            brain = deepcopy(original)
            prepare_agent(brain, name, seed, energy)
            episode = run_agent(brain, name, checkpoint, seed, 300, inspect=True)
            counts = compact_episode(episode)
            indices = {0, 1, 5, 24, len(counts) - 1}
            cases.append({'architecture': name, 'seed': seed, 'food': energy, 'steps': len(counts),
                          'termination': episode['termination'],
                          'sha256': sha256(encoded(counts).encode()).hexdigest(),
                          'values': {i: e['values'] for i, e in enumerate(episode['steps']) if i in indices}})
            if seed == 47000:
                for e in episode['steps']:
                    del e['values']
                recordings[name] = episode
    (dest / 'eden-recordings.json').write_text(encoded(recordings))
    (WEB / 'tests/eden-parity.json').write_text(encoded(cases))
    print(f'Exported {len(cases)} Python reference trajectories and {len(recordings)} recordings')


if __name__ == '__main__':
    main()
