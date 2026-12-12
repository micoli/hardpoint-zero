# Hardpoint Zero

*One point, two sides, zero rest.*

Open-source tactical first-person shooter in the browser. No game server: the host's browser runs the game and the others connect peer-to-peer with a code, a link or a QR code. It plays with a mouse, a trackpad or a touch screen.

Work in progress: free-for-all deathmatch and round-based bomb defusal and hostage rescue on Saltworks with twelve weapons, three grenades, armor and an optional economy, client prediction, lag compensation and host migration, up to 10 players or bots at three difficulties. Capture the flag and skins come next (the map editor is in `tools/map-editor`); see [docs/spec.md](docs/spec.md).

## Controls

`W` `A` `S` `D` (`Z` `Q` `S` `D` on AZERTY) to move, the mouse to aim, left click or `J` to fire, `R` to reload, `Space` to jump, `C` to crouch, `Shift` to walk, `1` `2`, `Q` `E` or the wheel to change weapon, `Tab` for the scores. With the trackpad profile, crouch and walk toggle. On touch screens, the left thumb moves and the right one aims. Every key except `Escape` can be changed in the menu, under Key bindings, separately for each input profile; the choice is kept on the device.

## Playing on phones

`npm run lan` serves the game over HTTPS on the local network, reloading on every change; accept the self-signed certificate on the phone.

## Development

Requires Node.js 24 or later.

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm test
```

`npm run sim` plays deathmatches between bots at each difficulty and fails when one never ends, when bots do not fight, when a bot falls to its death or stays stuck; the [Bot simulation](.github/workflows/simulation.yml) workflow runs it on every pull request. `SIM_SEED=4 SIM_DIFFICULTY=hard npm run sim` replays a single match and prints its scores.

`npm run storybook` opens [Storybook](https://storybook.js.org) with the interface screens and windows on their own: the HUD elements, the lobby, the settings and key bindings dialogs, the end screen and the touch controls. A new component gets a `*.stories.tsx` file next to it.

On local addresses (`localhost`, `127.0.0.1`…), `?debug=1` to `?debug=4` shows 1 to 4 players side by side, each in its own session; the digits choose who gets the keyboard.

The servers can also run as [pitchfork](https://pitchfork.jdx.dev) daemons (see [`pitchfork.toml`](pitchfork.toml)):

| Service | URL | Started by |
|---|---|---|
| Game | http://localhost:5180/ | `pitchfork start hz/dev` |
| Game on the local network | https://localhost:4183/ | `pitchfork start hz/lan` |
| GLB viewer | http://localhost:5192/ | `pitchfork start hz/glb-viewer` |
| Map editor | http://localhost:5194/ | `pitchfork start hz/map-editor` (or `npm run map-editor`) |
| Storybook | http://localhost:6016/ | `pitchfork start hz/storybook` |

## Models

Every model is generated in TypeScript: props, weapons, first-person arms and the soldier with its animations are described in [tools/models/models](tools/models/models), on the shared palette and primitives of [tools/models/kit.ts](tools/models/kit.ts). `npm run models` rebuilds them into `public/models`; `npm run glb-viewer` shows them.

Maps are JSON files in [src/shared/map/maps](src/shared/map/maps): axis-aligned blocks, props and spawns.

## License

MIT
