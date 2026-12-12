import * as THREE from 'three'
import { BUTTONS, clampPitch, type Cmd } from '../shared/core/cmd'
import { trace, type Target } from '../shared/core/hitboxes'
import { eyeOf, RUN_SPEED, STEP_SECONDS } from '../shared/core/movement'
import type { GameEvent, Item, PlayerView, Snapshot } from '../shared/core/types'
import { direction, distance, type Vec3 } from '../shared/core/vec'
import { ownedSlots, spreadOf, WEAPONS, weaponOf, type Shot } from '../shared/core/weapons'
import { seedOf } from '../shared/core/world'
import { USE_RANGE } from '../shared/core/bomb'
import { mapOf, solidsOf, type GameMap } from '../shared/map/map'
import { HostClock } from '../net/hostClock'
import { Interpolator } from '../net/interpolation'
import { Predictor } from '../net/prediction'
import type { Session } from '../net/session'
import * as sound from './audio'
import { HudStore, type KillEntry } from './hudStore'
import { chooseSlot, Controls, type InputFrame } from './input/controls'
import { createTouchState } from './input/touchState'
import { getPreferences, subscribePreferences } from './preferences'
import { GameRenderer } from './renderer'
import type { ViewModelState } from './viewModel'

const MAX_STEPS_PER_FRAME = 5
const LATCHED = BUTTONS.fire | BUTTONS.jump | BUTTONS.reload
const SEND_EVERY_SECONDS = 1 / 30
const CORRECTION_DECAY = 12
const EYE_SMOOTHING = 14
const STRIDE = 2.4
const KILL_FEED_SIZE = 5
const KILL_FEED_SECONDS = 6
const DAMAGE_MARK_SECONDS = 1.2
const ASSIST_ANGLE = 0.07
const ASSIST_RANGE = 50
const ASSIST_FACTOR = 0.45
const PING_EVERY_SECONDS = 2
const RECOIL_RESET = 0.35
const HOSTAGE_COLOR = '#e9dfb8'
const VIEW_PUNCH = 0.6

const NEUTRAL: InputFrame = { move: [0, 0], buttons: 0, slot: -1, cycle: 0, turn: [0, 0], scoreboard: false, buy: false }

// One player's view of the match: their predicted self, the others drawn in the past, their input sent to the host.
export class ClientGame {
  readonly hud = new HudStore()
  readonly touch = createTouchState()
  private readonly renderer: GameRenderer
  private readonly controls: Controls
  private readonly interpolator = new Interpolator()
  private readonly clock = new HostClock()
  private readonly cleanup: (() => void)[] = []
  private predictor: Predictor | null = null
  private snapshot: Snapshot | null = null
  private map: GameMap | null = null
  private colors = new Map<string, string>()
  private yaw = 0
  private pitch = 0
  private seq = 0
  private accumulator = 0
  private outbox: Cmd[] = []
  private sentAt = 0
  private lastFrame: number | null = null
  private correction = new THREE.Vector3()
  private eyeHeight = 1.62
  private deathEye: Vec3 | null = null
  private strides = new Map<string, { at: Vec3; travelled: number }>()
  private killFeed: (KillEntry & { at: number })[] = []
  private damage: { id: number; angle: number; at: number }[] = []
  private hits = 0
  private frames = 0
  private fpsSince = 0
  private pingSince = 0
  private active = true
  private latched = 0
  private pendingSlot = -1
  private ended = false
  private beepIn = 0

  constructor(
    container: HTMLElement,
    private readonly session: Session,
  ) {
    this.renderer = new GameRenderer(container, getPreferences().quality)
    this.controls = new Controls(this.renderer.canvas, this.touch, (locked) => this.hud.set({ locked }))
    this.cleanup.push(session.subscribe(({ snapshot }) => snapshot && this.receive(snapshot)))
    this.cleanup.push(
      subscribePreferences(() => {
        this.renderer.setQuality(getPreferences().quality)
        sound.applyVolume()
      }),
    )
    this.renderer.loop((time) => this.frame(time))
  }

  lock(): void {
    this.controls.lock()
  }

  unlock(): void {
    this.controls.unlock()
  }

  setActive(active: boolean): void {
    this.active = active
  }

  dispose(): void {
    this.cleanup.forEach((remove) => remove())
    this.controls.dispose()
    this.renderer.dispose()
  }

  private get selfId(): string | null {
    return this.snapshot?.selfId ?? null
  }

  private receive(snapshot: Snapshot): void {
    const now = performance.now() / 1000
    this.clock.observe(snapshot.time, now)
    const map = mapOf(snapshot.settings.map)
    if (map !== this.map || snapshot.selfId !== this.snapshot?.selfId) {
      this.map = map
      this.renderer.setMap(map)
      this.predictor = new Predictor(map, seedOf(snapshot.selfId))
      this.interpolator.clear()
    }
    this.interpolator.push(snapshot.time, snapshot.players)
    this.colors = new Map(snapshot.roster.map((entry) => [entry.id, entry.color]))
    this.renderer.setSelfColor(this.colors.get(snapshot.selfId) ?? '#ffffff')
    this.snapshot = snapshot
    snapshot.events.forEach((event) => this.handle(event, now))
    const self = snapshot.self
    const before = this.predictor!.sim !== null
    const { offset } = this.predictor!.reconcile(self?.alive ? self.sim : null, snapshot.ack)
    if (before && Math.hypot(...offset) < 2) this.correction.add(new THREE.Vector3(...offset))
    else this.correction.set(0, 0, 0)
    if (self?.alive) this.deathEye = null
    if (snapshot.phase === 'ended' && !this.ended) this.controls.unlock()
    this.ended = snapshot.phase === 'ended'
    this.hud.set({
      alive: self?.alive ?? false,
      health: self?.health ?? 0,
      respawnIn: Math.ceil(self?.respawnIn ?? 0),
      protectedFor: self?.protectedFor ?? 0,
      money: self?.money ?? 0,
      armor: self?.armor ?? 0,
      helmet: self?.helmet ?? false,
      blind: self?.blind ?? 0,
      canBuy: self?.canBuy ?? false,
      economy: snapshot.settings.economy,
      team: self?.team ?? null,
      roundBased: snapshot.round !== null,
      carrying: self?.carrying ?? false,
      defuser: self?.defuser ?? false,
      canDefuse: snapshot.settings.mode === 'bomb' && self?.team === 'syndicate' && !self.defuser,
      progress: self?.progress ?? 0,
      ...(self?.canBuy ? {} : { buying: false }),
    })
  }

  private handle(event: GameEvent, now: number): void {
    const self = this.selfId
    const listener = this.renderer.camera.position.toArray() as Vec3
    if (event.kind === 'spawn' && event.player === self) {
      this.yaw = event.yaw
      this.pitch = 0
      this.correction.set(0, 0, 0)
      this.hud.set({ killedBy: null })
      return
    }
    if (event.kind === 'shot') {
      if (event.by === self) return
      const muzzle = this.renderer.avatarMuzzle(event.by, new THREE.Vector3()) ?? new THREE.Vector3(...event.from)
      this.renderer.effects.flash(muzzle, 0.45)
      this.renderer.effects.tracer(muzzle, event.to)
      this.renderer.effects.impact(event.to, event.normal, event.victim !== null)
      sound.gunshot(event.weapon, event.from, listener)
      return
    }
    if (event.kind === 'throw') {
      if (event.by !== self) sound.throwSwish(null, listener)
      return
    }
    if (event.kind === 'blast') {
      this.renderer.effects.blast(event.weapon, new THREE.Vector3(...event.pos))
      sound.blast(event.weapon, event.pos, listener)
      return
    }
    if (event.kind === 'bomb') {
      if (event.action === 'plant' || event.action === 'defuse') sound.objectiveCue(event.pos, listener)
      if (event.action === 'explode') {
        this.renderer.effects.blast('frag', new THREE.Vector3(...event.pos))
        sound.bombBang(event.pos, listener)
      }
      return
    }
    if (event.kind === 'hostage') {
      if (event.action === 'killed') sound.hurt()
      else sound.objectiveCue(event.pos, listener)
      return
    }
    if (event.kind === 'flag') {
      const mine = event.team !== this.snapshot?.self?.team
      if (event.action === 'captured') sound.roundChime(mine)
      else sound.objectiveCue(event.pos, listener)
      return
    }
    if (event.kind === 'round') {
      sound.roundChime(event.winner === this.snapshot?.self?.team)
      return
    }
    if (event.kind === 'hit') {
      if (event.target === self && event.by !== self) {
        const [dx, , dz] = [event.from[0] - listener[0], 0, event.from[2] - listener[2]]
        const angle = Math.atan2(-dx, -dz) - this.yaw
        this.damage = [...this.damage, { id: event.id, angle: -angle, at: now }]
        sound.hurt()
      }
      if (event.by === self && event.target !== self) {
        this.hits++
        this.hud.set({ hit: { id: this.hits, head: event.zone === 'head', kill: false } })
        sound.hitConfirm(event.zone === 'head')
      }
      return
    }
    if (event.kind === 'kill') {
      this.killFeed = [...this.killFeed, { id: event.id, killer: event.killer, victim: event.victim, weapon: event.weapon, head: event.zone === 'head', at: now }].slice(-KILL_FEED_SIZE)
      if (event.killer === self && event.victim !== self) {
        this.hits++
        this.hud.set({ hit: { id: this.hits, head: event.zone === 'head', kill: true } })
        sound.killConfirm()
      }
      if (event.victim === self) this.hud.set({ killedBy: event.killer })
    }
  }

  private frame(time: number): void {
    const now = time / 1000
    const dt = this.lastFrame === null ? 0 : Math.min(0.1, now - this.lastFrame)
    this.lastFrame = now
    const preferences = getPreferences()
    const playing = this.active && !this.ended && (preferences.profile === 'touch' || this.controls.locked)
    const input = playing ? this.controls.sample(dt) : (this.controls.sample(dt), NEUTRAL)
    if (input.buy && playing) this.toggleBuying()
    this.look(input)
    this.step(input, dt)
    this.flush(now)
    this.draw(dt, now, input)
    this.measure(dt, now)
  }

  toggleBuying(): void {
    if (this.hud.get().buying) return this.closeBuying()
    if (!this.hud.get().canBuy) return
    this.hud.set({ buying: true })
    this.controls.unlock()
  }

  closeBuying(): void {
    this.hud.set({ buying: false })
    this.controls.lock()
  }

  buy(item: Item): void {
    this.session.act({ kind: 'buy', item })
  }

  private look(input: InputFrame): void {
    const assist = this.assisting() ? ASSIST_FACTOR : 1
    this.yaw -= input.turn[0] * assist
    this.pitch = clampPitch(this.pitch + input.turn[1] * assist)
  }

  private assisting(): boolean {
    const profile = getPreferences().profile
    if (!this.snapshot?.settings.aimAssist || profile === 'mouse') return false
    const eye = this.renderer.camera.position
    const forward = direction(this.yaw, this.pitch)
    return this.others(this.renderTime()).some((view) => {
      const chest = new THREE.Vector3(view.pos[0], view.pos[1] + (view.crouched ? 0.8 : 1.3), view.pos[2]).sub(eye)
      const range = chest.length()
      if (range > ASSIST_RANGE || range < 0.5) return false
      return chest.normalize().angleTo(new THREE.Vector3(...forward)) < ASSIST_ANGLE
    })
  }

  private renderTime(): number {
    return this.clock.now(performance.now() / 1000) - this.session.interpolationDelay
  }

  private step(input: InputFrame, dt: number): void {
    const predictor = this.predictor
    if (!predictor || !this.snapshot) return
    this.accumulator = Math.min(this.accumulator + dt, STEP_SECONDS * MAX_STEPS_PER_FRAME)
    const chosen = chooseSlot(input, predictor.sim?.arms.slot ?? 0, predictor.sim ? ownedSlots(predictor.sim.arms) : [true, true])
    let slot = chosen >= 0 ? chosen : this.pendingSlot
    this.pendingSlot = this.accumulator >= STEP_SECONDS ? -1 : slot
    // A frame shorter than a step runs none: its taps wait for the next step instead of vanishing.
    const buttons = input.buttons | this.latched
    this.latched = this.accumulator >= STEP_SECONDS ? 0 : buttons & LATCHED
    while (this.accumulator >= STEP_SECONDS) {
      this.accumulator -= STEP_SECONDS
      const before = predictor.sim
      const cmd: Cmd = { seq: ++this.seq, move: input.move, yaw: this.yaw, pitch: this.pitch, buttons, slot, view: this.renderTime() }
      slot = -1
      const shots = predictor.push(cmd)
      shots.forEach((shot) => this.fired(shot))
      const after = predictor.sim
      if (before && after) this.cues(before.arms.reload, after.arms.reload, input, before.arms.ammo[before.arms.slot]!)
      this.outbox.push(cmd)
    }
  }

  private cues(reloadBefore: number, reloadAfter: number, input: InputFrame, ammo: number): void {
    if (reloadAfter > 0 && reloadBefore === 0) sound.reloadClick()
    if (input.buttons & BUTTONS.fire && ammo === 0 && reloadAfter === 0) sound.dryFire()
  }

  private flush(now: number): void {
    if (this.outbox.length === 0 || now - this.sentAt < SEND_EVERY_SECONDS) return
    this.session.sendInput(this.outbox)
    this.outbox = []
    this.sentAt = now
  }

  // The player's own shot shows at once, where their machine predicts it lands.
  private fired(shot: Shot): void {
    const sim = this.predictor?.sim
    if (!sim || !this.map || !this.selfId) return
    const eye = eyeOf(sim.body)
    const targets: Target[] = this.others(this.renderTime()).map(({ id, pos, crouched }) => ({ id, pos, crouched }))
    const result = trace(eye, direction(shot.yaw, shot.pitch), WEAPONS[shot.weapon].range, solidsOf(this.map), targets, this.selfId)
    const muzzle = this.renderer.muzzle(new THREE.Vector3())
    this.renderer.fire()
    this.renderer.effects.tracer(muzzle, result.end)
    this.renderer.effects.impact(result.end, result.normal, result.victim !== null)
    sound.gunshot(shot.weapon, null, eye)
  }

  private others(time: number): PlayerView[] {
    return this.interpolator.sample(time).filter((view) => view.id !== this.selfId)
  }

  private draw(dt: number, now: number, input: InputFrame): void {
    const sim = this.predictor?.sim ?? null
    const others = this.others(this.renderTime())
    this.correction.multiplyScalar(Math.exp(-CORRECTION_DECAY * dt))
    let eye: Vec3
    let viewModel: ViewModelState | null = null
    let [yaw, pitch] = [this.yaw, this.pitch]
    if (sim) {
      const targetHeight = sim.body.crouched ? 1.05 : 1.62
      this.eyeHeight += (targetHeight - this.eyeHeight) * Math.min(1, dt * EYE_SMOOTHING)
      eye = [sim.body.pos[0] + this.correction.x, sim.body.pos[1] + this.eyeHeight + this.correction.y, sim.body.pos[2] + this.correction.z]
      const arms = sim.arms
      const weapon = weaponOf(arms)
      const kick = weapon.recoil[Math.max(0, Math.min(arms.burst - 1, weapon.recoil.length - 1))]!
      const settle = arms.burst > 0 ? Math.max(0, 1 - arms.idle / RECOIL_RESET) : 0
      pitch += kick[0] * VIEW_PUNCH * settle
      yaw += kick[1] * VIEW_PUNCH * settle
      const speed = Math.hypot(sim.body.vel[0], sim.body.vel[2])
      viewModel = {
        weapon: weapon.id,
        reloading: arms.reload > 0 ? 1 - arms.reload / weapon.reloadSeconds : 0,
        drawing: arms.draw > 0 ? arms.draw / weapon.drawSeconds : 0,
        speed,
        onGround: sim.body.onGround,
        turn: input.turn,
        scopedFov: arms.scoped && weapon.scope ? (weapon.scope.fov * 180) / Math.PI : null,
      }
      this.footsteps(this.selfId ?? '', sim.body.pos, speed, null)
      this.deathEye = eye
      const spread = spreadOf(weapon, { speed: speed / RUN_SPEED, airborne: !sim.body.onGround, crouched: sim.body.crouched })
      const scoped = arms.scoped && weapon.scope !== null
      this.hud.set({
        scoped,
        scopeFov: weapon.scope?.fov ?? 0,
        loadout: arms.loadout,
        slot: arms.slot,
        weapon: weapon.id,
        ammo: arms.ammo[arms.slot]!,
        reserve: arms.reserve[arms.slot]!,
        reloading: arms.reload > 0,
        spread: Math.round(4 + spread * 400),
      })
    } else {
      const fallen = this.deathEye ?? [0, 2, 0]
      eye = [fallen[0], Math.max(fallen[1] - 1.2, (fallen[1] - 1.62) + 0.35), fallen[2]]
      pitch = Math.min(pitch, 0.2)
    }
    others.forEach((view) => this.footsteps(view.id, view.pos, view.speed, view.pos))
    const listener = eye
    const scopedFov = (viewModel as ViewModelState | null)?.scopedFov ?? null
    sound.listen(listener, direction(yaw, pitch))
    this.renderer.render({
      dt,
      eye,
      yaw,
      pitch,
      fov: scopedFov ?? getPreferences().fov,
      others: others.map((view) => ({ view, color: view.hostage ? HOSTAGE_COLOR : (this.colors.get(view.id) ?? '#ffffff') })),
      viewModel,
      grenades: this.snapshot?.grenades ?? [],
      smokes: this.snapshot?.smokes ?? [],
      objective: this.snapshot?.objective ?? null,
      time: now,
    })
    this.objectiveCues(sim?.body.pos ?? null, eye, dt)
    this.killFeed = this.killFeed.filter((entry) => now - entry.at < KILL_FEED_SECONDS)
    this.damage = this.damage.filter((mark) => now - mark.at < DAMAGE_MARK_SECONDS)
    this.hud.set({
      killFeed: this.killFeed.length === this.hud.get().killFeed.length && this.killFeed.every((entry, i) => entry.id === this.hud.get().killFeed[i]?.id) ? this.hud.get().killFeed : this.killFeed,
      damage: this.damage.length === this.hud.get().damage.length ? this.hud.get().damage : this.damage,
      scoreboard: input.scoreboard || this.ended,
    })
  }

  // The planted bomb beeps faster as it nears the explosion; the hint says what the use key would do where the player stands.
  private objectiveCues(pos: Vec3 | null, listener: Vec3, dt: number): void {
    const objective = this.snapshot?.objective
    const self = this.snapshot?.self
    if (objective?.kind === 'hostage') {
      const free = pos !== null && objective.hostages.some((hostage) => hostage.state === 'free' && distance(hostage.pos, pos) <= USE_RANGE) && self?.team === 'vanguard'
      return void this.hud.set({ hint: free ? 'rescue' : null })
    }
    if (objective?.kind !== 'bomb') return void this.hud.set({ hint: null })
    if (objective.state === 'planted') {
      this.beepIn -= dt
      if (this.beepIn <= 0) {
        this.beepIn = Math.max(0.12, 1 - (1 - objective.fuse / 40) * 0.9)
        sound.bombBeep(objective.pos, listener)
      }
    }
    const site = pos ? this.map?.sites?.find(({ at, radius }) => Math.hypot(at[0] - pos[0], at[2] - pos[2]) <= radius) : undefined
    const plant = self?.carrying === true && site !== undefined
    const defuse = objective.state === 'planted' && self?.team === 'syndicate' && pos !== null && distance(pos, objective.pos) <= USE_RANGE
    this.hud.set({ hint: plant ? 'plant' : defuse ? 'defuse' : null })
  }

  // Running is heard; walking and crouching are silent.
  private footsteps(id: string, pos: Vec3, speed: number, at: Vec3 | null): void {
    const stride = this.strides.get(id)
    if (!stride || distance(stride.at, pos) > 3) return void this.strides.set(id, { at: pos, travelled: 0 })
    stride.travelled += distance(stride.at, pos)
    stride.at = pos
    if (stride.travelled < STRIDE) return
    stride.travelled = 0
    if (speed > 3.2) sound.footstep(at, this.renderer.camera.position.toArray() as Vec3, at ? 1 : 0.6)
  }

  private measure(dt: number, now: number): void {
    this.frames++
    this.fpsSince += dt
    if (this.fpsSince >= 1) {
      this.hud.set({ fps: Math.round(this.frames / this.fpsSince) })
      this.frames = 0
      this.fpsSince = 0
    }
    if (now - this.pingSince < PING_EVERY_SECONDS) return
    this.pingSince = now
    void this.session.latency?.().then((ping) => this.hud.set({ ping: ping === null ? null : Math.round(ping) }))
  }
}
