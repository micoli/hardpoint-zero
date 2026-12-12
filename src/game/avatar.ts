import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { PlayerView } from '../shared/core/types'
import type { WeaponId } from '../shared/core/weapons'
import { castShadows, tint } from './models'

const FADE = 0.15
const PITCH_AXIS = new THREE.Vector3(1, 0, 0)
// The weapon's front (+Z) follows the arm, which hangs down (-Y) at rest.
const WEAPON_GRIP = new THREE.Quaternion().setFromAxisAngle(PITCH_AXIS, Math.PI / 2)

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
    this.group.rotation.y = view.yaw + Math.PI
    this.play(clipFor(view))
    const action = this.actions.get(this.current ?? 'idle')
    if (action && this.current !== 'idle' && this.current !== 'crouch') action.timeScale = Math.max(0.6, Math.min(1.4, view.speed / (view.crouched ? 2 : 5.5)))
    this.mixer.update(dt)
    const aim = new THREE.Quaternion().setFromAxisAngle(PITCH_AXIS, -view.pitch)
    this.armRest.forEach(([arm, rest]) => arm.quaternion.copy(aim).multiply(rest))
    this.head?.quaternion.setFromAxisAngle(PITCH_AXIS, -view.pitch * 0.6)
    this.weapons.forEach((weapon, id) => (weapon.visible = id === view.weapon))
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
