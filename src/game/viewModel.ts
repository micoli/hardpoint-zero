import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { WeaponId } from '../shared/core/weapons'
import { tint } from './models'

// Where the weapon sits relative to the eye: right of, below and ahead of it.
const REST = new THREE.Vector3(0.15, -0.19, -0.48)
const KICK_RECOVERY = 14
const BOB_RATE = 9

export interface ViewModelState {
  weapon: WeaponId
  // 0 to 1 through a reload or a draw, 0 when idle.
  reloading: number
  drawing: number
  speed: number
  onGround: boolean
  turn: [number, number]
  // Field of view in degrees while looking through a scope, which hides the weapon.
  scopedFov: number | null
}

// The player's own arms and weapon, drawn over the world in a scene of their own so they never sink into walls.
export class ViewModel {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.01, 10)
  private readonly holder = new THREE.Group()
  private readonly models = new Map<WeaponId, THREE.Object3D>()
  private readonly light = new THREE.PointLight(0xffc870, 0, 3)
  private kick = 0
  private bob = 0
  private sway = new THREE.Vector2()
  private flashFor = 0

  constructor(weapons: Record<WeaponId, GLTF>, color: string) {
    this.scene.add(new THREE.HemisphereLight(0xdfe9f3, 0x4a4036, 2.2), this.holder, this.camera)
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.6)
    sun.position.set(-1, 2, 1)
    this.scene.add(sun)
    this.holder.add(this.light)
    for (const [id, gltf] of Object.entries(weapons) as [WeaponId, GLTF][]) {
      const model = gltf.scene.clone()
      // Built facing +Z like every model; the eye looks down -Z.
      model.rotation.y = Math.PI
      tint(model, color)
      model.visible = false
      this.holder.add(model)
      this.models.set(id, model)
    }
  }

  setColor(color: string): void {
    this.models.forEach((model) => tint(model, color))
  }

  fire(): void {
    this.kick = 1
    this.flashFor = 0.05
  }

  update(state: ViewModelState, dt: number, visible: boolean): void {
    this.holder.visible = visible && state.scopedFov === null
    this.models.forEach((model, id) => (model.visible = id === state.weapon))
    this.kick = Math.max(0, this.kick - dt * KICK_RECOVERY * this.kick - dt)
    const moving = state.onGround ? Math.min(1, state.speed / 5.5) : 0
    this.bob += dt * BOB_RATE * (0.4 + moving)
    this.sway.x += (Math.max(-0.04, Math.min(0.04, -state.turn[0] * 0.6)) - this.sway.x) * Math.min(1, dt * 10)
    this.sway.y += (Math.max(-0.04, Math.min(0.04, -state.turn[1] * 0.6)) - this.sway.y) * Math.min(1, dt * 10)
    const dip = Math.sin(Math.PI * Math.max(state.reloading, state.drawing))
    this.holder.position.set(
      REST.x + Math.cos(this.bob) * 0.012 * moving + this.sway.x,
      REST.y - Math.abs(Math.sin(this.bob)) * 0.014 * moving - dip * 0.22 + this.sway.y,
      REST.z + this.kick * 0.05,
    )
    this.holder.rotation.set(this.kick * 0.09 - dip * 0.7, 0, dip * 0.3)
    this.flashFor = Math.max(0, this.flashFor - dt)
    this.light.intensity = this.flashFor > 0 ? 4 : 0
    this.light.position.set(0, 0.05, -0.55)
  }

  // Where the muzzle of the weapon in hand is, relative to the eye.
  muzzle(target: THREE.Vector3): THREE.Vector3 {
    const model = [...this.models.values()].find((candidate) => candidate.visible)
    const muzzle = model?.getObjectByName('muzzle')
    if (!muzzle) return target.set(REST.x, REST.y + 0.05, REST.z - 0.5)
    this.holder.updateMatrixWorld(true)
    return muzzle.getWorldPosition(target)
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
  }
}
