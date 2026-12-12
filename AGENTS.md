# AGENTS.md

Hardpoint Zero: tactical first-person shooter in the browser, host-authoritative and peer-to-peer, no backend. See [README.md](README.md), [docs/spec.md](docs/spec.md) and the decisions in [docs/adr](docs/adr).

## Vocabulary

Use the terms of [GLOSSARY.md](GLOSSARY.md) and avoid the words it lists under `_Avoid_`. Add a term there when introducing a concept.

## Layout

- `src/shared`: pure game logic (world, movement, weapons, hitboxes, bots, simulation, maps as JSON). No DOM, Three.js or React, so it runs in Node.
- `src/net`: the game plugged into [@micoli/p2p-game](https://github.com/micoli/p2p-game) (sessions, transport, host migration, saved game, network overlay), plus prediction and interpolation.
- `src/game`: Three.js rendering, audio and input.
- `src/ui`: React screens and windows, one folder per feature.
- `src/i18n`: `en.ts` and `fr.ts`, kept in step.
- `tools/`: GLB viewer, the map editor (writes `src/shared/map/maps/*.json`, which every map must pass `validateMap` for) and the generator of the models in `public/models` (do not edit those by hand).

## Rules of the architecture

- The host holds the only authoritative `World`; guests send commands, predict their own player and render the others interpolated. No game rule in `src/ui` or `src/game`.
- The client and the host run the same `simulate` from `src/shared`, so prediction stays exact: keep it deterministic (no `Math.random`, no wall clock). The `World` draws from its seeded random, so a simulated match replays from its seed.
- Bots play through the same commands as players, on the host only.
- State a guest must see goes through the replication in `src/net`; keep host migration working.
- Telemetry never carries names, codes or chat.
- Original identity only: no name, map, model or sound from Counter-Strike or any other game (ADR 0003).

## Checks

Run `npm test` and `npm run build` before finishing a change, and `npm run sim` when touching bots, movement, weapons, maps or `src/shared/sim`. Tests sit next to the code as `*.test.ts`; a UI component gets a `*.stories.tsx` next to it. After changing `tools/models`, run `npm run models` and look at the result in the GLB viewer.

## Dev servers

Pitchfork daemons of [pitchfork.toml](pitchfork.toml), namespace `hz`: `dev`, `lan`, `glb-viewer`, `map-editor`, `storybook`. Start with `pitchfork start hz/<name>` or the pitchfork MCP server; [.claude/launch.json](.claude/launch.json) goes through `tools/pitchfork-preview.sh`. A server already running belongs to the user: reuse it, never stop it unless you started it.

## Conventions

- Code, comments and commits in English; comments only where the code cannot say it.
- Early returns; one React component per file.
- Every player-facing string goes through `src/i18n`, in both languages.
- Git hooks in `.githooks` are installed by `npm ci`; do not bypass them.
- Talk to the maintainer in French.
