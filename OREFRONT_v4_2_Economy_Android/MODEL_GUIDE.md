# Replacing OREFRONT procedural models with glTF

Three.js model factories live in `web/models3d.js`. Gameplay and LAN authority live in `GameCore.java` and `LanRoom.java`; do not edit those files for art changes.

## 1. Entry points

- `createHQ(owner)` — all factions' command centers
- `createBuilding(type, owner)` — exact types: `MINE`, `REFINERY`, `GENERATOR`, `BARRACKS`, `FACTORY`, `AIRFIELD`, `TURRET`
- `createUnit(type, owner)` — exact types: `SOLDIER`, `TANK`, `AIRCRAFT`, `HERO`
- `createFlag(owner)` — territory/resource capture marker

Each returns a `THREE.Group` centered on the tile at ground y=0. A tile is 1×1 world unit; footprints should usually be under 0.95 units horizontally. Aircraft are positioned above ground by the renderer.

## 2. Low-poly art guidelines

Use <100 KB per model when practical, low material count, texture atlases, PBR base color/roughness, and no real-time reflections. Export a `.glb` from Blender with scale normalized; keep facing direction +Z and pivot on the floor.

## 3. Lazy-loading GLB models with fallback

`models3d.js` is imported into the bundled renderer. A factory must synchronously return a group because rendering uses it immediately. You can return a procedural placeholder and asynchronously attach the GLB after loading. Example pattern (illustrative):

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const loader = new GLTFLoader();
const cache = new Map();

export function addOptionalGlb(group, filename) {
  loader.load(`assets/models/${filename}`, gltf => {
    const model = gltf.scene;
    model.scale.setScalar(0.65); // tune each asset
    group.add(model); // remove/hide the fallback meshes AFTER successful load
  }, undefined, err => console.warn('Keeping procedural fallback', err));
  return group;
}
```

Place assets at `web/assets/models/NAME.glb`; update `package.json` build:web command to copy the folder to `app/src/main/assets/www/assets/models`. Do not fetch models from the internet during gameplay.

## 4. Required animations and sync

The renderer controls animation on the returned group via `group.userData.rotor` (radar/generator), `group.userData.barrel` (turret) and `group.userData.anim='smoke'`. Keep those hooks or implement equivalent hooks in `BattleRenderer._frame`.

For gameplay positioning, selection, damage and ownership, read only `SnapshotCodec` data. Never create a second simulation in Three.js. Building placement colors are visual hints; `GameCore.build()` makes the real final decision.
