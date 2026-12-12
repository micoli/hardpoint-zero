# Maps are axis-aligned blocks in JSON, with collisions written by hand

A map is a JSON file of axis-aligned blocks, ramps and stairs, plus decor props and entities (spawns, bomb sites, hostages, flags, buy zones). Collisions, movement and hitscan run against those boxes in plain TypeScript in `src/shared`, with no physics engine, so the host, the guests' prediction and the bot simulation in Node share the exact same code and stay deterministic.

## Considered Options

- Free-form GLTF meshes with Rapier: any shape, but a WASM engine to load, prediction harder to keep in step, and no headless simulation without extra work.
