# Hardpoint Zero

Team-based first-person shooter in the browser: two teams fight over objectives across several maps and game modes.

## Language

### People

**Player**:
A participant in a match, human or bot.

**Bot**:
A player driven by the game itself.
_Avoid_: AI, NPC

**Host**:
The player whose machine runs the match that all others join.
_Avoid_: Server

**Successor**:
The human player chosen to become the host if the host disappears, preferably a dead player or a spectator.
_Avoid_: Backup host, heir

**Host migration**:
The successor taking over as host, resuming the match where it stood.
_Avoid_: Failover

**Team**:
One of the two sides of a match, Vanguard or Syndicate; players of a deathmatch have none.
_Avoid_: Faction, side, clan

**Vanguard**:
The attacking team: it plants the bomb and rescues the hostages.
_Avoid_: Attackers, T

**Syndicate**:
The defending team: it defuses the bomb and guards the hostages.
_Avoid_: Defenders, CT

**Spectator**:
A player watching without playing, either dead until the round ends or arrived during a round.
_Avoid_: Ghost, observer

### Play

**Match**:
One game from start to final score, on one map and in one game mode.
_Avoid_: Game, session

**Round**:
A slice of a match that ends when an objective is met or a team is wiped out, after which everyone respawns with the money they earned.

**Game mode**:
The rules deciding how a match is won: bomb defusal, hostage rescue, capture the flag or deathmatch.
_Avoid_: Game type, ruleset

**Money**:
What a player earns during a round-based match and spends in the buy menu.
_Avoid_: Cash, credits, gold

**Map editor**:
The separate tool that draws maps and writes them as JSON files of the game; it refuses to save a map whose objectives cannot be reached or stand inside a block.
_Avoid_: Level editor, builder

**Bomb**:
The charge Vanguard carries, plants on a bomb site and Syndicate defuses.
_Avoid_: C4, explosive

**Bomb site**:
An area of the map where the bomb can be planted.
_Avoid_: Target, objective

**Round**:
One attempt at an objective in a round-based mode, ending when a team wins it; the dead wait for the next one, and sides swap once as many rounds have been played as it takes to win the match.
_Avoid_: Game, set

**Defuse kit**:
Gear that halves the time Syndicate takes to defuse the bomb.
_Avoid_: Pliers

**Hostage**:
A captive guarded by Syndicate that follows the Vanguard player who leads it to a rescue zone; not a player.
_Avoid_: NPC, prisoner

**Rescue zone**:
An area of the map where Vanguard brings a hostage to win the round.
_Avoid_: Extraction, exit

**Rescue zone**:
The area of the map where a hostage counts as rescued.

**Flag**:
The banner each team keeps at its base in capture the flag, carried by the enemy to score.

**Capture**:
Bringing the enemy flag to one's own base while one's own flag is there.

**Respawn**:
Coming back into play after death, during a match without rounds.

**Spawn**:
A point of the map where players appear.
_Avoid_: Start, spawn point

**Buy zone**:
The area around a player's spawn where the buy menu opens, for a short time after each respawn.

**Economy**:
The option under which weapons cost money, earned by kills; without it the loadout is free and kept between lives.

**Weapon**:
What a player fires or strikes with: knife, pistol, submachine gun, shotgun, rifle, sniper rifle or machine gun.
_Avoid_: Gun, item

**Grenade**:
A thrown charge: explosive, blinding or smoke.
_Avoid_: Utility, nade

**Armor**:
The vest, and optional helmet, that reduce damage taken.
_Avoid_: Kevlar, shield

**Aim assist**:
The slowdown of aiming over an enemy given to touch and trackpad players.
_Avoid_: Auto-aim

**Input profile**:
The way a player controls the game, mouse, trackpad or touch, each with its own sensitivity and key bindings.
_Avoid_: Control scheme, device

**Radio message**:
One of the eight ready-made calls a player sends to their team.
_Avoid_: Callout, quick chat

**Radar**:
The small map of the surroundings showing teammates, objectives and enemies spotted by the team.
_Avoid_: Minimap

**Skin**:
The look a player picks for their character, with no effect on play.
_Avoid_: Outfit, costume

### World

**Map**:
The place where a match is played: its blocks, decor and entities.
_Avoid_: Level, arena, building

**Block**:
A solid piece of map geometry, axis-aligned, that players collide with.
_Avoid_: Brush, wall, tile
