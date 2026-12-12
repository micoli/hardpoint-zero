# Host-authoritative peer-to-peer play with prediction and lag compensation

As in Masquerader, there is no game server: the host's browser runs the match over Trystero and guests send their inputs. A shooter cannot wait a round trip to move or to know whether a shot hit, so each guest predicts its own movement and reconciles it with the host, other players are interpolated, and the host rewinds the world to the moment a guest fired before testing a hitscan shot. The simulation runs at 60 Hz in a Web Worker, snapshots are sent at 30 Hz, and a match is capped at 10 players because the host uploads every snapshot to every peer.

The host can cheat and sees everyone; we accept it for free static hosting. The successor of host migration is preferably a dead player or a spectator, since its client holds every position.

Unlike Masquerader, every guest receives the position of every player, so a modified client can see through walls. Sending only what each player can see or hear is left for later; the snapshot format must allow it.
