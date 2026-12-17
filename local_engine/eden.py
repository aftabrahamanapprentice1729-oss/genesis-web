"""Frozen EDEN inference from trusted research checkpoints, without learning."""
from hashlib import sha256
import json
from pathlib import Path

import numpy as np

SEEDS = (47000, 47001, 47002, 47003, 42, 46000)
ADAM_SOURCE = 'experiments/EDEN-0005C/results/softmax_42_45000.npz'
ADAM_HASH = 'c11f5d6f8cb853fee7dbea795bafc9deda93a3f3a282d731db930f1a66ca9386'
ARCHITECTURES = ('AEON', 'AEON-S', 'AEON-S2-K1', 'AEON-S2-K5', 'ADAM')


def load_agent(root, name):
    from src.architectures.adam import Trial
    from src.checkpointing import load

    if name not in ARCHITECTURES:
        raise ValueError('No validated EDEN action policy for this architecture')
    if name == 'ADAM':
        path, digest, seed = ADAM_SOURCE, ADAM_HASH, 42
    else:
        manifest = json.loads((root / 'RELEASE_MANIFEST.json').read_text())
        pin = next(row for row in manifest['checkpoints'] if row['architecture'] == name)
        path, digest, seed = pin['path'], pin['sha256'], pin['brain_seed']
    full_path = root / path
    if sha256(full_path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'{name}: EDEN checkpoint fingerprint mismatch')
    if name == 'ADAM':
        with np.load(full_path, allow_pickle=False) as checkpoint:
            brain = Trial(seed, 46000, 0, initial_weights=checkpoint['juvenile_weights'])
    else:
        brain = load(full_path, trusted=True)
        if brain.seed != seed or brain.world.age != 600 or not brain.neural or not brain.use_prediction:
            raise ValueError(f'{name}: unexpected developmental checkpoint state')
    return brain, {'path': path, 'sha256': digest, 'brainSeed': seed}


def matched_world(seed):
    from src.architectures._physiology import DevelopmentalWorld

    if seed not in SEEDS:
        raise ValueError('Choose an exported EDEN comparison seed')
    return DevelopmentalWorld(seed, juvenile_steps=0)


def action_stream(seed):
    return np.random.default_rng(1000000 + seed)


def prepare_agent(brain, name, seed, food_energy):
    world = matched_world(seed)
    world.FOOD_ENERGY = food_energy
    trial = brain if name == 'ADAM' else brain.trial
    trial.world = world
    trial.rng = action_stream(seed)
    trial.adam.recent_food = 0.0
    if name == 'ADAM':
        trial.adam.agent.reset_episode()
    trial.observation = world.observe()
    trial.x = trial.adam.features(trial.observation, world.energy)
    if name != 'ADAM':
        brain.previous_action = None
        brain.observe(False)


def frame(world):
    return {'position': list(world.position), 'food': [list(cell) for cell in sorted(world.food)],
            'energy': float(world.energy), 'age': int(world.age), 'alive': bool(world.alive),
            'done': bool(world.done), 'observation': world.observe().tolist(),
            'foodEaten': int(world.food_eaten), 'collisions': int(world.collisions)}


def run_agent(brain, name, source, seed, steps, *, inspect=False):
    from src.architectures._context import RuntimeBudget

    world = brain.world
    first = {**frame(world), 'walls': [list(cell) for cell in sorted(world.walls)]}
    events = []
    transition = world.transition

    def capture(action):
        before = world.observe().tolist()
        values = None
        if inspect:
            values = (brain.weights @ brain.x if name == 'ADAM'
                      else brain.values(brain.action_features())).tolist()
        result = transition(action)
        after = {**frame(world), 'action': int(action), 'ate': bool(result['ate']),
                 'observationBefore': before}
        if inspect:
            after['values'] = values
        events.append(after)
        return result

    world.transition = capture
    try:
        if name == 'ADAM':
            brain.advance(steps, 'softmax', False)
        else:
            brain.advance(steps, False, RuntimeBudget(8))
    finally:
        world.transition = transition
    reason = 'Energy exhausted' if not world.alive else 'Reached age limit' if world.done else 'Observation window ended'
    return {'initial': first, 'steps': events, 'checkpoint': source, 'seed': seed,
            'architecture': name, 'food_energy': world.FOOD_ENERGY, 'learning': False,
            'termination': reason}
