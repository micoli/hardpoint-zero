# Hardpoint Zero: specification

Team-based first-person shooter in the browser, host-authoritative and peer-to-peer, deployed on GitHub Pages. Terms are those of [GLOSSARY.md](../GLOSSARY.md); decisions are in [docs/adr](adr).

## Platforms and controls

- Desktop and mobile. Three input profiles: mouse, trackpad, touch (touch chosen by default on a touch screen without keyboard); each keeps its own sensitivity and bindings.
- Every action, mouse buttons included, can be bound to a key. Fire on `J` as well as click in every profile. Trackpad defaults: scope on `K`, scope and crouch toggled rather than held, light smoothing and an adjustable acceleration curve.
- Touch: left virtual stick to move, right half of the screen to aim, buttons to fire, jump, crouch, reload, switch weapon and use. No gyroscope.
- Aim assist for touch and trackpad, on by default, the host can turn it off. Mixed matches.

## Network

- Host simulates at 60 Hz in a Web Worker, snapshots at 30 Hz, at most 10 players including bots.
- Guests predict their own movement and reconcile; others are interpolated; the host rewinds for hitscan.
- Every guest receives every position (visibility filtering later).
- Host migration to a successor, preferably a spectator.
- Invite links `/game/CODE` with QR code.

## Teams and modes

- Vanguard attacks, Syndicate defends, in every mode. Deathmatch is free-for-all.
- **Bomb defusal**: Vanguard carries the bomb to one of two bomb sites; plant 3 s, explosion after 40 s, defuse 10 s (5 s with a kit); round 1:55; the bomb drops when its carrier dies.
- **Hostage rescue**: Syndicate guards 2 to 4 hostages; a hostage follows the Vanguard player who used it; Vanguard wins by rescuing one, Syndicate on time or by wiping Vanguard out; killing a hostage costs money.
- **Capture the flag**: capture requires one's own flag at base; a dropped flag is taken back on touch or returns after 20 s; respawn after 5 s; 3 captures or 10 min.
- **Deathmatch**: free-for-all, immediate respawn far from enemies, 30 kills or 10 min.
- Round-based modes: first to 8 rounds of 15 (host setting), sides swapped at half time, 800 starting money, win and loss bonuses, buy menu in the buy zone. Other modes: loadout chosen at each respawn.
- The dead watch living teammates until the round ends; players arriving during a round wait as spectators; in capture the flag and deathmatch they join at once.

## Combat

- 100 health, head, torso, arm and leg multipliers, vest and helmet.
- Friendly fire off by default, host setting.
- 12 weapons: knife, 3 pistols, 2 submachine guns, 1 shotgun, 3 rifles, 1 sniper rifle, 1 machine gun; invented names; fixed recoil pattern plus randomness; spread grows with movement; shots go through thin decor only.
- Grenades: explosive, blinding, smoke (blocks bots' sight too), one of each.
- Movement: walk (silent), run, crouch, jump, fall damage, air speed capped (no bunny hopping), no ladders.

## Interface

- Lobby: map vote, then the host picks a mode among those the map supports; skins tab; host settings (mode, rounds, timers, starting money, friendly fire, aim assist, bots and their difficulty, team auto-balance).
- Burger menu, key bindings, language, invite, voice, as in Masquerader.
- Player settings kept on the device: input profile, sensitivities, field of view, invert Y, crosshair, volumes, language, graphics quality, FPS and ping display.
- HUD: health, armor, ammo, money, timer, score, kill feed, damage direction, radar (teammates, bomb, objectives, enemies spotted by the team); scoreboard on Tab.
- Text chat (all and team), radio wheel of 8 messages, voice chat within the team, the dead talk among themselves.
- First-person arms and weapon with fire, reload and switch animations.

## Content

- 3 maps, each supporting at least 2 modes, the 4 modes covered.
- 3 skins per team and 3 neutral ones for deathmatch, all unlocked.
- Low-poly palette style; every model generated in TypeScript; sounds synthesised and spatialised, no audio file.

## Bots

- Fill the match up to the number the host sets and give their place up to a player who joins a full match; never become host.
- Navigate a grid computed from the map's blocks (a standing body fits, steps climbed, drops of up to 2.6 m), with A*.
- See within a field of view and through no wall; react, aim with an error that settles while tracking, control recoil and tap at range according to difficulty (easy, normal, hard); turn towards whoever shoots them.
- `npm run sim` plays whole matches between bots in CI and checks that each ends, that bots find and fight each other, that none falls to its death and that none stays stuck.

## Map editor

- Separate app, `npm run map-editor`; maps are committed JSON.
- On save: every spawn reaches every objective, each declared mode has its entities, no entity inside a block (blocking); spawns more than 15 % unequal in distance to the objectives (warning).

## Performance

- 60 FPS on a mid-range laptop with integrated graphics, 30 FPS on a mid-range 2023 phone; shadows in high quality only.

## Milestones

1. Vertical slice: deathmatch on one map, 2 weapons, movement, prediction and lag compensation, lobby, burger menu, settings, key bindings, CI and Pages deployment.
2. Bots.
3. Full arsenal and economy (done): 12 weapons in 6 slots (primary, secondary, knife, one grenade each of explosive, blinding and smoke), a sniper scope, vest and helmet, buy menu (`B`) near the spawn for 20 s after a respawn, optional economy (kill rewards, loadout reset on death) or free loadout kept between lives. Bots buy and throw grenades.
4. Bomb defusal (done): two teams on team spawns, rounds with swapped sides after the first half, the bomb carried, dropped, planted on a site (`F`, 3 s), exploding after 40 s or defused (10 s, 5 s with a kit, 400 bought by the defenders), win and loss bonuses with the economy, bots that carry, plant, guard and defuse, `validateMap` for the map editor.
5. Map editor (done): `npm run map-editor`, a top-down editor on port 5194 that reads and writes the maps folder in place (blocks, props, spawns by team, bomb sites, hostages, flags, declared modes), undo, validation on save; every JSON file of the folder is a map.
6. Hostage rescue (done): two to four hostages guarded by the Syndicate, freed by holding the use key (1 s), following the trail of the Vanguard player who freed them, rescued in a rescue zone (round win), shot for a money penalty; bots free, lead and guard hostages.
7. Capture the flag (done): a flag per team on its base, taken by touch, dropped where its carrier dies, returned by a touch of its team or after 20 s, captured at the carrier's own base while their flag is home; respawn after 5 s, 3 captures or the clock; bots capture, chase and defend.
8. Skins and content (done): three maps (Saltworks with the four modes, Foundry with deathmatch, bomb and flag, Kelp Yard with deathmatch, hostage and flag), three skins per team and three neutral ones for deathmatch, picked in the lobby, all unlocked.
