"""Export only bounded numeric GENESIS data from pinned local checkpoints."""
import argparse
import hashlib
import json
from pathlib import Path
import resource
import sys
from time import perf_counter

import numpy as np

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB))
from local_engine.research import Research


def head(value):
    return {key: getattr(value, key).tolist() for key in ("mean", "scale", "weights")}


def write(path, data):
    compact = json.dumps(data, allow_nan=False, separators=(",", ":"))
    temporary = path.with_suffix(".tmp")
    temporary.write_text(compact + "\n")
    temporary.replace(path)
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("research", type=Path)
    args = parser.parse_args()
    start = perf_counter()
    research = Research(args.research)
    vocab = research.frame_vocab()
    models = {}
    for name, memory in research.memory.items():
        frames = {key: {"tokens": tokens, "native": memory.feature(tokens).tolist(),
                        "encoded": memory.value(tokens).tolist(), "gateScore": memory.score_gate(tokens)}
                  for key, tokens in vocab.items()}
        if any(len(item["encoded"]) != memory.width for item in frames.values()):
            raise ValueError("Invalid exported frame width")
        models[name] = {"source": research.sources[name], "width": memory.width, "gateStyle": memory.gate_style,
                        "threshold": memory.threshold, "decay": memory.decay, "frames": frames,
                        "recall": head(memory.readout), "object": head(memory.object_decoder.object_head)}
    worlds, evaluator, fixtures = [], [], []
    for index, settings in enumerate(research.worlds):
        world, rows = research.experiences(index)
        worlds.append({"seed": settings["world_seed"], "trainingSeed": settings["training_seed"], "rows": rows})
        evaluator.append({"seed": settings["world_seed"], "routes": world.routes.tolist()})
        for name in models:
            for budget, delay, mode, source, goal, horizon, policy in (
                (72, 4, 0, 7, 11, 4, "persistent"),
                (24, 8, 1, 2, 5, 3, "slow_decay"),
                (0, 2, None, 1, 3, 2, "always_write"),
            ):
                frames = [f"cue:{mode}" if mode is not None else "erasure:0",
                          *[f"filler:{i % 2}" for i in range(delay)], f"object:{source}"]
                fixture = research.comparison(name, frames, rows[:budget], horizon, goal, policy)
                if index == 0:
                    fixtures.append({"name": name, "world": index, "budget": budget, "frames": frames, "goal": goal,
                                     "horizon": horizon, "arm": policy, "result": fixture,
                                      "actual": world.run(mode or 0, source, fixture["ridge"]["best"]),
                                     "corrective": {family: research.corrective(name, frames, world, rows[:budget],
                                         horizon, goal, policy, mode or 0, source, family)
                                         for family in ("ridge", "graph")}})
    from src.neurons.lif import LIFNeuron
    from src.cognition.synthesis import posterior
    lif = []
    for current in (0, .15, .20, .35):
        neuron = LIFNeuron()
        lif.append({"current": current, "samples": [neuron.step(current) for _ in range(500)]})
    perception = [{"views": views, "errors": errors, "p": posterior(views, errors).tolist()}
                  for views, errors in (([None] * 4, [.2] * 4), ([0, 1, 0], [.2] * 3), ([3, 0], [0., 1.]))]
    digest = write(WEB / "public/models/relay.json", {"schema": 1, "models": models, "worlds": worlds})
    eval_digest = write(WEB / "public/models/relay-evaluator.json", {"schema": 1, "worlds": evaluator})
    fixture_digest = write(WEB / "tests/parity-fixtures.json",
                           {"schema": 1, "relay": fixtures, "lif": lif, "perception": perception})
    print(f"AEON/TRINITY/S2 export: {perf_counter()-start:.2f} s, {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss} KiB peak RSS")
    print(json.dumps({"relay": digest, "evaluator": eval_digest, "fixture": fixture_digest}))
    if not np.isfinite(np.array(lif[0]["samples"])).all():
        raise ValueError("Nonfinite output")


if __name__ == "__main__":
    main()
