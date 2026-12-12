import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { PlayerView } from '../shared/core/types'
import type { WeaponId } from '../shared/core/weapons'
import { castShadows, tint } from './models'

const FADE = 0.15
const PITCH_AXIS = new THREE.Vector3(1, 0, 0)
// The weapon's front (+Z) follows the arm, which hangs down (-Y) at rest.
const WEAPON_GRIP = new THREE.Quaternion().setFromAxisAngle(PITCH_AXIS, Math.PI / 2)

const UP_AXIS = new THREE.Vector3(0, 1, 0)
// How much of the way from the travel direction to the aim the head and the arms turn.
const HEAD_AIM_SHARE = 0.3
const ARMS_AIM_SHARE = 0.35
const FACING_RATE = 12

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

type Clip = 'idle' | 'run' | 'walk' | 'crouch' | 'crouch-walk' | 'death'

const clipFor = (view: PlayerView): Clip => {
  if (view.crouched) return view.speed > 0.4 ? 'crouch-walk' : 'crouch'
  if (view.speed > 3.2) return 'run'
  return view.speed > 0.4 ? 'walk' : 'idle'
}

// Another player as everyone sees them: their character, their colour, their weapon, aiming where they look.
export class Avatar {
  readonly group = new THREE.Group()
  private readonly mixer: THREE.AnimationMixer
  private readonly actions = new Map<string, THREE.AnimationAction>()
  private readonly armRest: [THREE.Object3D, THREE.Quaternion][] = []
  private readonly head: THREE.Object3D | undefined
  private readonly torso: THREE.Object3D[]
  private clock = Math.random() * 10
  private facing: number | null = null
  private previous: [number, number] | null = null
  private readonly weapons = new Map<WeaponId, THREE.Object3D>()
  private current: Clip | null = null
  dead = false
  deadFor = 0

  constructor(character: GLTF, weapons: Record<WeaponId, GLTF>, color: string) {
    const body = character.scene.clone()
    tint(body, color)
    castShadows(body)
    this.group.add(body)
    this.mixer = new THREE.AnimationMixer(body)
    character.animations.forEach((clip) => this.actions.set(clip.name, this.mixer.clipAction(clip)))
    for (const name of ['arm_r', 'arm_l']) {
      const arm = body.getObjectByName(name)
      if (arm) this.armRest.push([arm, arm.quaternion.clone()])
    }
    this.head = body.getObjectByName('head')
    this.torso = ['hips', 'spine'].flatMap((name) => body.getObjectByName(name) ?? [])
    const hand = body.getObjectByName('hand_r')
    for (const [id, gltf] of Object.entries(weapons) as [WeaponId, GLTF][]) {
      const weapon = gltf.scene.clone()
      weapon.quaternion.copy(WEAPON_GRIP)
      castShadows(weapon)
      weapon.visible = false
      hand?.add(weapon)
      this.weapons.set(id, weapon)
    }
  }

  update(view: PlayerView, dt: number): void {
    this.group.position.set(...view.pos)
    const { offset, backwards } = this.travelOffset(view)
    const target = view.yaw + offset
    this.facing = this.facing === null ? target : this.facing + wrap(target - this.facing) * (1 - Math.exp(-FACING_RATE * dt))
    this.group.rotation.y = this.facing + Math.PI
    this.play(clipFor(view))
    const action = this.actions.get(this.current ?? 'idle')
    if (action && this.current !== 'idle' && this.current !== 'crouch') {
      const rate = Math.max(0.6, Math.min(1.4, view.speed / (view.crouched ? 2 : 5.5)))
      action.timeScale = backwards ? -rate : rate
    }
    this.mixer.update(dt)
    this.clock += dt
    // The legs, the head and the arms follow the travel direction; the arms and head only lean towards the aim.
    const steady = new THREE.Quaternion()
    this.torso.forEach((part) => steady.premultiply(part.quaternion.clone().invert()))
    const towardsAim = wrap(view.yaw - this.facing)
    const turn = (share: number) => new THREE.Quaternion().setFromAxisAngle(UP_AXIS, towardsAim * share)
    const sway = Math.sin(this.clock * 1.7) * 0.012
    const aim = new THREE.Quaternion().setFromAxisAngle(PITCH_AXIS, -view.pitch + sway)
    this.armRest.forEach(([arm, rest]) => arm.quaternion.copy(steady).multiply(turn(ARMS_AIM_SHARE)).multiply(aim).multiply(rest))
    this.head?.quaternion
      .copy(steady)
      .multiply(turn(HEAD_AIM_SHARE))
      .multiply(new THREE.Quaternion().setFromAxisAngle(PITCH_AXIS, -view.pitch * 0.6))
    this.weapons.forEach((weapon, id) => (weapon.visible = id === view.weapon))
  }

  // Angle between the aim and where the player is heading; going backwards the legs keep facing the aim and run in reverse.
  private travelOffset(view: PlayerView): { offset: number; backwards: boolean } {
    const last = this.previous
    this.previous = [view.pos[0], view.pos[2]]
    if (!last || view.speed <= 0.4) return { offset: 0, backwards: false }
    const dx = view.pos[0] - last[0]
    const dz = view.pos[2] - last[1]
    if (Math.hypot(dx, dz) < 1e-4) return { offset: 0, backwards: false }
    const relative = wrap(Math.atan2(-dx, -dz) - view.yaw)
    if (Math.abs(relative) <= Math.PI / 2) return { offset: relative, backwards: false }
    return { offset: wrap(relative - Math.sign(relative) * Math.PI), backwards: true }
  }

  die(): void {
    if (this.dead) return
    this.dead = true
    this.deadFor = 0
    this.play('death', true)
  }

  // A corpse stays where it fell until it is cleared away.
  linger(dt: number): void {
    this.deadFor += dt
    this.mixer.update(dt)
  }

  muzzle(target: THREE.Vector3): THREE.Vector3 {
    const weapon = [...this.weapons.values()].find((candidate) => candidate.visible)
    const muzzle = weapon?.getObjectByName('muzzle')
    if (muzzle) return muzzle.getWorldPosition(target)
    return this.group.getWorldPosition(target).setY(this.group.position.y + 1.4)
  }

  dispose(): void {
    this.mixer.stopAllAction()
    this.group.removeFromParent()
  }

  private play(clip: Clip, once = false): void {
    if (this.current === clip) return
    const next = this.actions.get(clip)
    if (!next) return
    const previous = this.current ? this.actions.get(this.current) : undefined
    next.reset()
    if (once) {
      next.setLoop(THREE.LoopOnce, 1)
      next.clampWhenFinished = true
    }
    next.play()
    if (previous) next.crossFadeFrom(previous, FADE, false)
    this.current = clip
  }
}
