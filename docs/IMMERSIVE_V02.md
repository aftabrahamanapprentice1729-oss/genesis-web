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
