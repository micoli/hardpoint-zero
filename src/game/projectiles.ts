import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { SMOKE_RADIUS, SMOKE_SECONDS } from '../shared/core/grenades'
import type { GrenadeView, SmokeView } from '../shared/core/types'
import type { WeaponId } from '../shared/core/weapons'
import { softTexture } from './softTexture'

const PUFFS = 14
const RISE_SECONDS = 1.2
const FADE_SECONDS = 3
const OPACITY = 0.82

// Pseudo-random in [0, 1) from a puff's number, so a cloud keeps its shape from one frame to the next.
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

const cloud = (id: number): THREE.Group => {
  const group = new THREE.Group()
  for (let i = 0; i < PUFFS; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0xc9ccd0, transparent: true, depthWrite: false }))
    const angle = hash(id * 31 + i) * Math.PI * 2
    const radius = Math.sqrt(hash(id * 17 + i * 3)) * SMOKE_RADIUS * 0.6
    sprite.position.set(Math.cos(angle) * radius, 0.6 + hash(id * 7 + i) * 2.4, Math.sin(angle) * radius)
    sprite.scale.setScalar(2.6 + hash(id + i * 5) * 1.6)
    group.add(sprite)
  }
  return group
}

// Grenades in the air and the clouds they leave, drawn from what the host reports each snapshot.
export class Projectiles {
  readonly group = new THREE.Group()
  private readonly grenades = new Map<number, THREE.Object3D>()
  private readonly clouds = new Map<number, THREE.Group>()

  constructor(private readonly models: Record<WeaponId, GLTF>) {}

  update(grenades: readonly GrenadeView[], smokes: readonly SmokeView[], dt: number): void {
    this.syncGrenades(grenades, dt)
    this.syncSmokes(smokes)
  }

  dispose(): void {
    this.group.removeFromParent()
    this.clouds.forEach((group) => group.children.forEach((sprite) => (sprite as THREE.Sprite).material.dispose()))
  }

  private syncGrenades(grenades: readonly GrenadeView[], dt: number): void {
    const seen = new Set<number>()
    for (const view of grenades) {
      seen.add(view.id)
      let model = this.grenades.get(view.id)
      if (!model) {
        model = this.models[view.weapon].scene.clone()
        model.scale.setScalar(1.6)
        this.grenades.set(view.id, model)
        this.group.add(model)
      }
      model.position.lerp(new THREE.Vector3(...view.pos), model.userData.placed ? Math.min(1, dt * 24) : 1)
      model.userData.placed = true
      model.rotation.x += dt * 9
    }
    this.grenades.forEach((model, id) => {
      if (seen.has(id)) return
      model.removeFromParent()
      this.grenades.delete(id)
    })
  }

  private syncSmokes(smokes: readonly SmokeView[]): void {
    const seen = new Set<number>()
    for (const view of smokes) {
      seen.add(view.id)
      let group = this.clouds.get(view.id)
      if (!group) {
        group = cloud(view.id)
        group.position.set(...view.pos)
        this.clouds.set(view.id, group)
        this.group.add(group)
      }
      const rise = Math.min(1, view.age / RISE_SECONDS)
      const fade = Math.min(1, (SMOKE_SECONDS - view.age) / FADE_SECONDS)
      group.scale.setScalar(0.4 + 0.6 * rise)
      group.children.forEach((sprite) => ((sprite as THREE.Sprite).material.opacity = OPACITY * rise * fade))
    }
    this.clouds.forEach((group, id) => {
      if (seen.has(id)) return
      group.removeFromParent()
      group.children.forEach((sprite) => (sprite as THREE.Sprite).material.dispose())
      this.clouds.delete(id)
    })
  }
}
