# EDEN standalone coverage · post-v0.1

The EDEN selector retains the five original frozen policies. The archived TRINITY-S policy is a sixth existing survival agent, distinct from the RELEASE-0001 symbol predictor. Its EDEN-0007 checkpoint contains the native serial TRINITY core and a learned Expected SARSA common readout. The original Python replay restored the seed-46, world-47000 checkpoint and matched the archived frozen run: 300 steps, 35 food pickups, 39 collisions and 96.6 remaining energy, with zero readout weight change. The browser can run that policy on the shared fresh adult worlds.

NEXUS, FRACTA, EQUINOX, EQUINOX-S, RATE-S and CHRONOS use new experimental movement readouts. NEXUS and FRACTA step their native refractory spiking networks and read spike counts and voltage. EQUINOX steps its original complex oscillator. EQUINOX-S adds its native novelty gate, masked Storkey memory and causal feedback. RATE-S exposes its native rate dynamics and associative recall. CHRONOS exposes its two-channel multiscale rotation. Each experiment uses that architecture's observation window and takes one world action per observation. No experimental readout receives raw body observations, action history or teacher coordinates.

One set of four training worlds yields 1,200 moves from a map-aware shortest-path teacher. The six architectures see the same nine sensory values and action labels in the same order. A frozen 32-coordinate projection and a ridge fit learn four action scores from native activity. The teacher is used for those labels only. During held-out execution, a temperature-0.10 softmax samples movement from each agent's learned scores. Neural dynamics remain active while learning is disabled. The experiments evaluate the resulting frozen readout and architecture together.

Brain seeds 42, 44 and 46 each use the four training worlds and six disjoint evaluation worlds. Every evaluation starts with 60 energy, no juvenile support and at most 300 steps. Brain seed 46 was selected for the public export before evaluating the readouts. Archived TRINITY-S uses its original training history and action readout, so its rows are excluded from the matched training comparison.

| Experimental core | Held-out runs | Mean steps | Reached 300 steps |
|---|---:|---:|---:|
| NEXUS | 18 | 283.1 | 13 |
| FRACTA | 18 | 269.7 | 11 |
| EQUINOX | 18 | 213.6 | 6 |
| EQUINOX-S | 18 | 182.2 | 4 |
| RATE-S | 18 | 183.3 | 0 |
| CHRONOS | 18 | 204.3 | 6 |

These are descriptive results on a finite set of seeds. The fitting protocol uses imitation and provides no evidence of autonomous learning. Policy, dynamics and feature representations may all contribute to performance differences. RATE-S consumed resources in evaluation, and every run ended before the 300-step limit. The [per-run data](../public/models/eden-extension-evidence.json) preserves both failures and successes.

The frozen research repository is used as a read-only source. Reproduce the extension from the website checkout with the original research environment beside it. This outputs numerical models and reference cases to a separate directory:

```sh
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 \
  ../Genesis/.venv/bin/python scripts/eden_extension.py ../Genesis /tmp/genesis-eden-extension
node --test tests/eden.test.mjs
```

The browser parity suite checks all six exported worlds for each extension policy, sampled action values, and a digest of the full sequence of actions, positions, resources, energy, observations, collisions and termination.
