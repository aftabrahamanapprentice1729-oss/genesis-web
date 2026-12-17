"""Export only bounded numeric GENESIS data from pinned local checkpoints."""
import argparse
import hashlib
import json
import re
from pathlib import Path
import resource
import sys
from time import perf_counter

import numpy as np

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB))
from local_engine.research import NAMES, Research


def head(value):
    return {key: getattr(value, key).tolist() for key in ("mean", "scale", "weights")}


def write(path, data):
    compact = json.dumps(data, allow_nan=False, separators=(",", ":"))
    temporary = path.with_suffix(".tmp")
    temporary.write_text(compact + "\n")
    temporary.replace(path)
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate_models(models, vocabulary):
    widths = {"AEON": 64, "TRINITY-S": 128, "AEON-S2-K1": 128}
    if set(models) != set(NAMES):
        raise ValueError("Exported architecture inventory differs")
    for name, model in models.items():
        width = widths[name]
        source = model["source"]
        if (model["width"] != width or not re.fullmatch("[0-9a-f]{64}", source["sha256"])
            or type(source["brainSeed"]) is not int or source["brainSeed"] < 0
            or not source["path"].startswith("checkpoints/")
            or model["gateStyle"] not in ("frame_first", "frame_endpoint")
            or not 0 <= model["threshold"] <= 1 or not 0 <= model["decay"] <= 1
            or set(model["frames"]) != set(vocabulary)):
            raise ValueError(f"Invalid metadata for {name}")
        for key, frame in model["frames"].items():
            if frame["tokens"] != vocabulary[key] or not 0 <= frame["gateScore"] <= 1:
                raise ValueError(f"Invalid tokens or gate for {name}/{key}")
            for field in ("native", "encoded"):
                vector = np.asarray(frame[field])
                if vector.shape != (width,) or not np.isfinite(vector).all():
                    raise ValueError(f"Invalid {field} state for {name}/{key}")
                if field == "encoded" and np.any(np.abs(vector) > 1):
                    raise ValueError(f"Encoded state out of bounds for {name}/{key}")
        for field, classes in (("recall", 2), ("object", 12)):
            decoder = model[field]
            for key, shape in (("mean", (width,)), ("scale", (width,)), ("weights", (width+1, classes))):
                vector = np.asarray(decoder[key])
                if vector.shape != shape or not np.isfinite(vector).all() or (key=="scale" and np.any(vector<=0)):
                    raise ValueError(f"Invalid {field} readout for {name}")


def validate_worlds(worlds, evaluator):
    if len(worlds) != 2 or len(evaluator) != len(worlds):
        raise ValueError("Unexpected relay world count")
    for observed, actual in zip(worlds, evaluator, strict=True):
        rows = np.asarray(observed["rows"])
        routes = np.asarray(actual["routes"])
        if (type(observed["seed"]) is not int or type(observed["trainingSeed"]) is not int
            or observed["seed"] != actual["seed"] or rows.shape != (72, 4)
            or rows.dtype.kind not in "iu" or np.any(rows < 0) or np.any(rows >= [2, 12, 2, 12])
            or routes.shape != (2, 2, 12) or not np.array_equal(np.sort(routes, axis=-1),
                np.broadcast_to(np.arange(12), routes.shape))):
            raise ValueError("Invalid bounded relay arrays")
        for mode, source, action, target in rows:
            if routes[mode, action, source] != target:
                raise ValueError("Observed edge differs from the evaluator")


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
    validate_models(models, vocab)
    validate_worlds(worlds, evaluator)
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
