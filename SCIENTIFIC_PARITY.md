# Numerical validation and runtime scope

## Tested browser mechanisms

The relay lab isolates native framed observations, downstream memory, learned transitions, search and evaluation.

- The browser uses 31 fresh-frame observations from each pinned AEON, TRINITY-S and AEON-S2-K1 checkpoint. These are two mode cues, twelve objects, sixteen distractor frames and one erasure. The export includes native vectors, bounded encoded values, gate scores and numeric readout parameters. Original frame encoding runs during the offline export or in the loopback Python engine.
- Browser tasks change training exposure, world seed, observed frames, goal, memory policy and horizon. The worker fits the ridge model and the pooled count control from observed edges. Search follows the original nonempty binary prefix order. The evaluator routes are loaded by a separate operation when a visitor executes a path. Feedback mode follows the original condition-after-observation operation.
- There are nine paired reference cases across three checkpoint architectures, including no training examples, erase, closed-gate persistence, soft decay and overwrite, complete and sparse training. Comparisons include frame values, gates, both readouts, fitted matrices, every tested path distribution and goal score, modal successors, selected actions, executed outcomes, corrective reads and counts. Numerical comparisons use absolute tolerance `2e-12` and relative tolerance `2e-10`. Categorical outputs, ties and event counts agree exactly in the fixtures.
- LIF matches original forward-Euler voltage, threshold and reset through 500 steps each at 0, 0.15, 0.20 and 0.35 nA. Spike indicators agree exactly. The extra refractory hold and isolated complex rotation are educational. They have independent parameter bounds and do not carry architecture parity labels.
- Bayesian evidence matches the original kernel for erasure, conflicting readings and extreme likelihoods. The adjustable seed drives a browser demonstration channel. Benchmark measurements remain the archived results.
- The associative sandbox restricts keys to one-hot addresses and values to mode IDs. It exposes the finite FIFO and cosine behavior with this alphabet.
- The planner runs at most 510 prefixes per open-loop search. Worker tasks have a ten-second client timeout and terminate on cancel or route disposal. Original-engine calls are time-bounded at the client and input-bounded at the one-process server. Client cancellation closes a request and discards its result. A Python computation already in flight finishes without mutating a visitor session or an archived checkpoint.

## WebAssembly feasibility

Pyodide 314.0.8 ran the original LIF, Bayesian evidence and composition modules inside Node’s WebAssembly runtime. The pinned AEON checkpoint was rejected by the original compatibility check. It pins Python 3.14.10 and NumPy 2.5.5. The tested WebAssembly build supplied Python 3.14.2 and NumPy 2.4.6.

The warmed-package probe took 1.76 s for the WebAssembly runtime, 0.34 s for NumPy and 2.74 s end to end. Process high-water RSS was 299,172 KiB. This is a Node probe, with the package download cached, and differs from browser cold-start or per-component memory. The WASM file alone is approximately 9.2 MiB and its standard library ZIP approximately 2.5 MiB. The production browser implementation uses an isolated JavaScript worker and numeric exports. No GCP or pickle binary is shipped.

The reproducer `scripts/probe_pyodide.mjs` runs from a scratch Node project with `pyodide@314.0.8` installed on a trusted local checkout. It does not change the checkpoint version or its compatibility check.
