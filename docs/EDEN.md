# Public EDEN

The worker evaluates each lifetime from the selected world and checkpoint, then presents the computed steps at the playback speed. It ports the nine-sensor observation, two-cell visibility, boundaries, collisions, metabolism, food consumption, regrowth, death and age limit from `EdenLife`. The numerical port maintains ADAM's refractory spiking state, and maintains the AEON variants' RATE, CHRONOS and EQUINOX states, serial or parallel encoding, associative recall, residual values and forecasts. The original temperature-0.10 softmax samples an action with a separate NumPy-compatible PCG64 stream. Stored parameters stay frozen during inference.

The original Python runtime generated six initial layouts and RNG states. Matched runs transplant the checkpoints to an adult comparison world with 60 initial energy, six resources and a 300-step limit. They use the same environment and action RNG seeds. The AEON-family models retain their neural state and observe the new world once before acting. ADAM starts with fresh LIF state using the archived EDEN-0005C juvenile softmax weights (brain seed 42, training world 45000). The AEON-family demonstration checkpoints used brain seed 46 and world 47000 with 600 juvenile steps and architecture-specific sensory routing. The original checkpoint continuation is in the recording selector. The browser receives numerical data only.

The coverage is limited to individual fixed checkpoints and curated seeds. TRINITY-S has a frozen next-symbol predictor rather than an EDEN controller. Standalone NEXUS, FRACTA, EQUINOX, EQUINOX-S, RATE-S and CHRONOS are available in their own architecture exhibits. They lack validated EDEN action policies.

The parity test compares complete trajectories on three seed/food conditions per policy, including observations, actions, resource states, energy, collisions and termination. It also compares sampled action values to a tolerance of 1e-8. Before exporting ADAM, the export script checks an archived EDEN-0005C adult probe against Python using its saved weights. Six separately labeled recordings preserve genuine Python decisions. The export uses only frozen inference and creates no new checkpoint.

```sh
# From the website repository, with the frozen research checkout alongside it.
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 \
  ../Genesis/.venv/bin/python scripts/export_eden.py ../Genesis
node --test tests/eden.test.mjs
pnpm build
pnpm test:browser tests/live-simulations.spec.js
```
