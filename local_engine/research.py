"""Adapters for the frozen, trusted local GENESIS checkout."""
from collections import defaultdict
import hashlib
import io
import json
from pathlib import Path
import sys

import numpy as np

NAMES = {"AEON": "AEON", "TRINITY-S": "TRINITY", "AEON-S2-K1": "AEON-S2-K1"}


class Research:
    def __init__(self, root):
        self.root = root.resolve(strict=True)
        for relative in ("experiments/COGNITION-0005", "experiments/COGNITION-0004", "."):
            sys.path.insert(0, str(self.root / relative))
        from memory_protocol import EventMemory
        import noesis_world as world
        from sensors import Decoder, NativeEncoder
        from src.checkpointing import load
        from src.cognition.composition import SymbolReadout
        from src.cognition.logos import Logos, PATHS

        self.preview = json.loads((self.root / "experiments/COGNITION-0006/preview.json").read_text())
        config = json.loads((self.root / "experiments/COGNITION-0005/config.json").read_text())
        self.definition = json.loads((self.root / "benchmarks/gcb1/definition.json").read_text())
        self.worlds = self.definition["workbenches"]
        self.memory = {}
        self.parents = {}
        self.sources = {}
        self.world = world
        for name, internal in NAMES.items():
            pin = config["trusted_checkpoints"][internal]
            path = self.root / PATHS[internal]
            serialized = path.read_bytes()
            digest = hashlib.sha256(serialized).hexdigest()
            if digest != pin["sha256"]:
                raise ValueError(f"{name}: trusted checkpoint fingerprint mismatch")
            parent = load(io.BytesIO(serialized), trusted=True)
            engine = Logos(internal, parent, config["sensory_permutation_seed"])
            if engine.parent.seed != pin["brain_seed"]:
                raise ValueError(f"{name}: checkpoint seed mismatch")
            encoder = NativeEncoder(engine)
            decoder = Decoder(encoder)
            objects = [decoder.features((world.event(world.OBJECT, i),)) for i in range(world.OBJECTS)]
            decoder.object_head = SymbolReadout(objects, list(range(world.OBJECTS)), world.OBJECTS)
            memory = EventMemory(encoder, decoder, config["slow_decay"])
            memory.gate_validation()
            self.memory[name] = memory
            self.parents[name] = parent
            self.sources[name] = {"path": PATHS[internal], "sha256": digest, "brainSeed": pin["brain_seed"]}

    def frame_vocab(self):
        world = self.world
        return {
            **{f"cue:{i}": world.event(world.CUE, i) for i in range(2)},
            **{f"object:{i}": world.event(world.OBJECT, i) for i in range(world.OBJECTS)},
            **{f"filler:{i}": world.event(world.INTERVENING, i) for i in range(16)},
            "erasure:0": world.event(world.ERASED),
        }

    def memories(self, name, frames, arm):
        work = self.memory[name]
        vocabulary = self.frame_vocab()
        events = tuple(vocabulary[key] for key in frames)
        cue, state, log = work.replay(events, arm, trace=True)
        return {
            "cue": cue.tolist(),
            "writes": state.writes,
            "object": work.object_decoder.object_scores(events[-1]).tolist(),
            "frames": [{"id": key, "tokens": item["observation"], "gateScore": item["gate_score"],
                        "gate": item["gate"], "value": item["memory_after"],
                        "native": work.feature(vocabulary[key]).tolist()}
                       for key, item in zip(frames, log, strict=True)],
        }

    def experiences(self, index):
        item = self.worlds[index]
        world = self.world.Workbench(item["world_seed"])
        episodes = self.world.experiences(world, item["training_seed"])
        return world, [row for episode in episodes for row in episode.rows()]

    def comparison(self, name, frames, rows, horizon, goal, arm):
        from src.cognition.composition import TransitionModel, imagine, initial_belief, select

        memory = self.memories(name, frames, arm)
        names = ("ridge", "graph")
        cue = next((int(x[-1]) for x in frames if x.startswith("cue:")), None)
        source = int(frames[-1].split(":")[1])
        beliefs = (
            initial_belief(memory["cue"], memory["object"]),
            initial_belief([.5, .5] if cue is None else np.eye(2)[cue], np.eye(12)[source]),
        )
        result = {"memory": memory}
        for family, belief in zip(names, beliefs, strict=True):
            model = TransitionModel(rows, 12, family)
            futures = imagine(model, belief, horizon)
            selected = select(futures, goal)
            result[family] = {
                "matrices": model.matrices.tolist(),
                "best": list(selected.actions),
                "branches": [{"actions": f.actions, "symbols": f.symbols, "score": f.goal_score(goal),
                              "distributions": [p.tolist() for p in f.distributions]}
                             for f in futures],
            }
        return result

    def corrective(self, name, frames, world, rows, horizon, goal, arm, mode, source, family):
        from experiment import adaptive
        from memory_protocol import MemoryDecoder
        from sensors import Decoder
        from src.cognition.composition import TransitionModel, initial_belief

        vocabulary = self.frame_vocab()
        observed = tuple(vocabulary[key] for key in frames)
        decoder = Decoder(None) if family == "graph" else MemoryDecoder(self.memory[name], arm)
        cue, obj = decoder.decode(observed)
        belief = initial_belief(cue, obj)
        model = TransitionModel(rows, 12, family)

        def acquire(action):
            nonlocal source
            source = world.transition(mode, source, action)
            return self.world.event(self.world.OBJECT, source)

        actions, predicted, actual, _, considered, _, _ = adaptive(model, belief, decoder, goal, horizon, acquire)
        return {"actions": actions, "predicted": predicted, "actual": actual, "considered": considered,
                "observations": len(actions)}

    def rerun(self, protocol, seed):
        from benchmarks.gcb1 import suite

        config = {**self.definition, "evaluation_seeds": [seed]}
        demo = {"dream": [], "initiative": []}
        if protocol == "dream":
            records = suite.offline(config, demo)
        elif protocol == "initiative":
            records = suite.initiative(config, demo)
        else:
            records = suite.adaptation(config)
        groups = defaultdict(lambda: [0, 0])
        for row in records:
            key = row["method"], row["variant"], row["condition"], row.get("budget")
            groups[key][0] += int(row["success"])
            groups[key][1] += 1
        results = [{"method": method, "variant": variant, "condition": condition,
                    "budget": budget, "correct": correct, "cases": cases}
                   for (method, variant, condition, budget), (correct, cases) in groups.items()]
        return {"seed": seed, "protocol": protocol, "scores": results, "traces": demo[protocol] if protocol in demo else []}

    def autonomous_eden(self, steps, food_energy):
        from copy import deepcopy
        from src.architectures._context import RuntimeBudget

        brain = deepcopy(self.parents["AEON"])
        world = brain.world
        world.FOOD_ENERGY = food_energy
        events = []
        original = world.transition

        def transition(action):
            before = world.observe().tolist()
            result = original(action)
            events.append({"action": int(action), "position": list(world.position),
                           "food": [list(item) for item in sorted(world.food)],
                           "energy": float(world.energy), "age": int(world.age),
                           "alive": bool(world.alive), "done": bool(world.done),
                           "observation": before, "ate": bool(result["ate"]),
                           "collisions": int(world.collisions)})
            return result

        initial = {"position": list(world.position), "food": [list(item) for item in sorted(world.food)],
                   "walls": [list(item) for item in sorted(world.walls)], "energy": float(world.energy),
                   "age": int(world.age), "alive": bool(world.alive), "done": bool(world.done),
                   "observation": world.observe().tolist()}
        world.transition = transition
        brain.advance(steps, False, RuntimeBudget(8))
        return {"initial": initial, "steps": events, "checkpoint": self.sources["AEON"],
                "food_energy": food_energy, "learning": False}
