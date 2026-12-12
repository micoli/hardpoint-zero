# Network, lobby, menu, key bindings and CI copied from Masquerader, not shared

Hardpoint Zero starts from the transport, host session, Web Worker ticker, host migration, lobby, burger menu, key bindings, i18n, Sentry and GitHub Pages pipeline of Masquerader, copied and adapted rather than extracted into a shared package. Only the transport and the ticker are truly generic; the messages, snapshots and lobby settings belong to each game, and a shared package would tie two hobby projects to each other's release pace. A package is worth extracting only if a third game comes along.
