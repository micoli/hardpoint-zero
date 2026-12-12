import * as THREE from 'three'
import type { Vec3 } from '../shared/core/vec'

const TRACER_SECONDS = 0.07
const FLASH_SECONDS = 0.05
const PUFF_SECONDS = 0.35
const DECAL_COUNT = 80

interface Fading {
  object: THREE.Object3D
  age: number
  life: number
  grow?: number
}

// Short-lived marks of gunfire: tracers, muzzle flashes, dust and blood puffs, bullet holes.
export class Effects {
  readonly group = new THREE.Group()
  private readonly fading: Fading[] = []
  private readonly tracerGeometry = new THREE.BoxGeometry(0.018, 0.018, 1).translate(0, 0, -0.5)
  private readonly tracerMaterial = new THREE.MeshBasicMaterial({ color: 0xffe39a, transparent: true, opacity: 0.85 })
  private readonly flashMaterial = new THREE.SpriteMaterial({ color: 0xffd27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  private readonly dustMaterial = new THREE.SpriteMaterial({ color: 0xbcae92, transparent: true, depthWrite: false })
  private readonly bloodMaterial = new THREE.SpriteMaterial({ color: 0x9b1c1c, transparent: true, depthWrite: false })
  private readonly decalGeometry = new THREE.CircleGeometry(0.045, 6)
  private readonly decalMaterial = new THREE.MeshBasicMaterial({ color: 0x1a1714, polygonOffset: true, polygonOffsetFactor: -2 })
  private readonly decals: THREE.Mesh[] = []
  private nextDecal = 0

  tracer(from: THREE.Vector3, to: Vec3): void {
    const end = new THREE.Vector3(...to)
    const length = from.distanceTo(end)
    if (length < 0.5) return
    const mesh = new THREE.Mesh(this.tracerGeometry, this.tracerMaterial.clone())
    mesh.position.copy(from)
    mesh.lookAt(end)
    mesh.rotateY(Math.PI)
    mesh.scale.set(1, 1, length)
    this.add(mesh, TRACER_SECONDS)
  }

  flash(at: THREE.Vector3, size = 0.35): void {
    const sprite = new THREE.Sprite(this.flashMaterial.clone())
    sprite.position.copy(at)
    sprite.scale.setScalar(size)
    this.add(sprite, FLASH_SECONDS)
  }

  impact(at: Vec3, normal: Vec3 | null, blood: boolean): void {
    const puff = new THREE.Sprite((blood ? this.bloodMaterial : this.dustMaterial).clone())
    puff.position.set(...at)
    puff.scale.setScalar(0.12)
    this.add(puff, PUFF_SECONDS, 0.6)
    if (!normal || blood) return
    const decal = this.decals[this.nextDecal] ?? new THREE.Mesh(this.decalGeometry, this.decalMaterial)
    if (!this.decals[this.nextDecal]) {
      this.decals[this.nextDecal] = decal
      this.group.add(decal)
    }
    this.nextDecal = (this.nextDecal + 1) % DECAL_COUNT
    const n = new THREE.Vector3(...normal)
    decal.position.set(...at).addScaledVector(n, 0.005)
    decal.lookAt(decal.position.clone().add(n))
  }

  update(dt: number): void {
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const item = this.fading[i]!
      item.age += dt
      const left = 1 - item.age / item.life
      if (left <= 0) {
        item.object.removeFromParent()
        ;((item.object as THREE.Mesh).material as THREE.Material).dispose()
        this.fading.splice(i, 1)
        continue
      }
      const material = (item.object as THREE.Mesh).material as THREE.Material & { opacity: number }
      material.opacity = left
      if (item.grow) item.object.scale.multiplyScalar(1 + item.grow * dt * 4)
    }
  }

  dispose(): void {
    this.group.removeFromParent()
    this.tracerGeometry.dispose()
    this.decalGeometry.dispose()
  }

  private add(object: THREE.Object3D, life: number, grow?: number): void {
    this.group.add(object)
    this.fading.push({ object, age: 0, life, grow })
  }
}
