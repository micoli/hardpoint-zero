import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { PlayerView } from '../shared/core/types'
import type { WeaponId } from '../shared/core/weapons'
import { reachWith } from './armIk'
import { castShadows, tint } from './models'

const FADE = 0.15
const PITCH_AXIS = new THREE.Vector3(1, 0, 0)
// Where the weapon floats in front of the soldier (right is -X, front is +Z), so the rear hand sits by the chest.
const HELD_TWO_HANDS = new THREE.Vector3(0.08, 1.27, 0.12)
const HELD_ONE_HAND = new THREE.Vector3(-0.22, 1.12, 0.3)
// How far ahead of the chest the front hand holds a short weapon, so a pistol is not pressed against the body.
const FRONT_HAND_REACH = 0.38
// A glove sits a little under the point it holds.
const GLOVE_DROP = 0.035
const POLE_RIGHT = new THREE.Vector3(-0.6, -1, -0.2)
const POLE_LEFT = new THREE.Vector3(0.6, -1, -0.2)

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
  private readonly holder = new THREE.Object3D()
  private readonly arms: Record<'right' | 'left', { arm: THREE.Object3D; forearm: THREE.Object3D } | undefined>
  private readonly hips: THREE.Object3D | undefined
  private readonly hipsRest = new THREE.Vector3()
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
    const limb = (side: 'r' | 'l') => {
      const arm = body.getObjectByName(`arm_${side}`)
      const forearm = body.getObjectByName(`forearm_${side}`)
      return arm && forearm ? { arm, forearm } : undefined
    }
    this.arms = { right: limb('r'), left: limb('l') }
    this.head = body.getObjectByName('head')
    this.hips = body.getObjectByName('hips')
    this.hipsRest.copy(this.hips?.position ?? this.hipsRest)
    this.torso = ['hips', 'spine'].flatMap((name) => body.getObjectByName(name) ?? [])
    this.group.add(this.holder)
    for (const [id, gltf] of Object.entries(weapons) as [WeaponId, GLTF][]) {
      const weapon = gltf.scene.clone()
      castShadows(weapon)
      weapon.visible = false
      this.holder.add(weapon)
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
    this.head?.quaternion
      .copy(steady)
      .multiply(turn(HEAD_AIM_SHARE))
      .multiply(new THREE.Quaternion().setFromAxisAngle(PITCH_AXIS, -view.pitch * 0.6))
    const held = view.hostage ? undefined : view.weapon
    this.weapons.forEach((weapon, id) => (weapon.visible = id === held))
    this.holdWeapon(held ? this.weapons.get(held) : undefined, turn(ARMS_AIM_SHARE).multiply(aim))
  }

  // The weapon follows the aim and the body's bounce; the hands are bent to reach its grips.
  private holdWeapon(weapon: THREE.Object3D | undefined, aim: THREE.Quaternion): void {
    const { right, left } = this.arms
    const rear = weapon?.getObjectByName('grip')
    const front = weapon?.getObjectByName('support')
    const twoHanded = Boolean(front)
    this.holder.position.copy(twoHanded ? HELD_TWO_HANDS : HELD_ONE_HAND)
    if (front) this.holder.position.z = Math.max(HELD_TWO_HANDS.z, FRONT_HAND_REACH - front.position.z)
    if (this.hips) this.holder.position.add(this.hips.position).sub(this.hipsRest)
    this.holder.quaternion.copy(aim)
    this.group.updateMatrixWorld(true)
    const groupRotation = this.group.getWorldQuaternion(new THREE.Quaternion())
    const glove = (anchor: THREE.Object3D) => anchor.getWorldPosition(new THREE.Vector3()).addScaledVector(UP_AXIS, -GLOVE_DROP)
    const pole = (direction: THREE.Vector3) => direction.clone().applyQuaternion(groupRotation)
    if (!weapon || !rear) return this.relaxArms()
    if (right && front) reachWith(right.arm, right.forearm, glove(front), pole(POLE_RIGHT))
    if (!front && right) reachWith(right.arm, right.forearm, glove(rear), pole(POLE_RIGHT))
    if (front && left) reachWith(left.arm, left.forearm, glove(rear), pole(POLE_LEFT))
    if (!front) this.relaxArm(left)
  }

  private relaxArms(): void {
    this.relaxArm(this.arms.right)
    this.relaxArm(this.arms.left)
  }

  private relaxArm(limb: { arm: THREE.Object3D; forearm: THREE.Object3D } | undefined): void {
    if (!limb) return
    limb.arm.quaternion.setFromAxisAngle(PITCH_AXIS, -0.15)
    limb.forearm.quaternion.setFromAxisAngle(PITCH_AXIS, -0.5)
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
    const hand = this.group.getObjectByName('hand_r')
    this.weapons.forEach((weapon) => weapon.visible && hand?.attach(weapon))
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
