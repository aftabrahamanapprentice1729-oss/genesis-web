# GENESIS immersive v0.2

Development branch: `codex/immersive-v02`. The public release has its own branch and asset approval. The new manifest remains a publication candidate.

## Exhibits

- **Homepage:** A WebGL sculpture connects six spline branches around a single active point. The three visitor-controlled stages reveal the connections and the complete sculpture. Pointer movement changes the camera angle. The geometry is conceptual and uses no measured neural activity.
- **EDEN:** An isometric miniature maps the validated episode frames directly to terrain, resources and the rover. Perception uses the nine observations and clips sight lines at known obstacles. Energy, orientation and motion follow the episode frames. The diagram fallback uses the same frame.

## Rendering and licensing

Three.js WebGLRenderer is the only 3D stack. All scene artwork is generated locally from original procedural geometry. Three.js is distributed under its [MIT notice](../public/licenses/three.txt). No external models, imagery, shaders or paid rendering services are used.

Scenes initialize when visible, stop drawing offscreen or in hidden tabs, and adapt canvas density to the viewport and frame cost. Reduced motion snaps to requested states. Existing 2D views cover WebGL failure. Renderers own and dispose of their geometry, materials, textures and WebGL contexts.

## Resume locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Spatial science

- **AEON and TRINITY-S:** The spatial view uses the existing component graph and guided stage timeline. Pick a module, focus the camera, or separate the layers. The animated signal explains the architecture. Measured archive values and browser input remain in the existing inspectors.
- **Thinking Challenge and relay workbench:** Branches are generated from the planner's predicted states and action prefixes. The selected trajectory can be replayed, with a separately styled track for the observed result. The scene displays up to 34 branches at once. The selector and workbench retain all computed alternatives.
- **EQUINOX, CHRONOS and ADAM:** Complex coordinates, trails, membrane voltage and spike markers come from the existing educational laboratory state. Spatial and 2D views share the same inputs, controls and readouts. The EQUINOX phase view scales both populations together as the signal grows.

## Local validation

```sh
pnpm build
pnpm test
pnpm test:browser tests/immersive.spec.js tests/cores.spec.js tests/discovery.spec.js tests/live-simulations.spec.js tests/neural-labs.spec.js tests/observatory.spec.js
node scripts/verify_public.mjs
```

WebGL behavior is reproducible in Chromium with SwiftShader. Confirm physical GPU frame times on representative devices during visual review. Native Python browser tests are opt-in. The public EDEN tests use the browser workers. The v0.1 deployment and its release approval are independent of this development branch.

## Spherical neural cores

The individual exhibits use the existing validated EDEN browser exports. ADAM uses the frozen 24-unit survival checkpoint. CHRONOS, EQUINOX, EQUINOX-S and RATE-S use the existing 64-unit post-v0.1 exports and their original numerical kernels. The spherical positions are a deterministic embedding of unit indices. Every inner connection comes from a nonzero signed weight. The outer glass and rings give depth and orientation.

Send Spark supplies one of three supported EDEN observation vectors with no world update, learning or new weights. ADAM displays spike events aggregated over two native steps. CHRONOS renders its real and imaginary temporal components separately. The oscillator cores show complex phase and amplitude. EQUINOX-S separates oscillator coupling and associative feedback, and RATE-S separates sensory activation and associative retrieval. The input windows and measured values are unchanged by playback speed.

The integrated spheres use their own AEON and archived TRINITY EDEN checkpoint parameters, with the original SVG component graph for the explanatory spline sequence. Checkpoint states and scores are computed. The illustrated pathway timing is pedagogical. The original 2D symbol architecture, measured observations and browser-input modes remain available. Selecting a vessel focuses its internal core without launching an additional renderer.
