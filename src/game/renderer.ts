import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GrenadeView, ObjectiveView, PlayerView, SmokeView } from '../shared/core/types'
import type { Vec3 } from '../shared/core/vec'
import { WEAPON_IDS, type WeaponId } from '../shared/core/weapons'
import type { GameMap } from '../shared/map/map'
import { Avatar } from './avatar'
import { Effects } from './effects'
import { MapView } from './mapView'
import { Objectives } from './objectives'
import { Projectiles } from './projectiles'
import { loadModel } from './models'
import type { Quality } from './preferences'
import { ViewModel, type ViewModelState } from './viewModel'

const CORPSE_SECONDS = 4
const SHADOW_RANGE = 34

export interface Frame {
  dt: number
  eye: Vec3
  yaw: number
  pitch: number
  fov: number
  others: { view: PlayerView; color: string }[]
  viewModel: ViewModelState | null
  grenades: GrenadeView[]
  smokes: SmokeView[]
  objective: ObjectiveView | null
  time: number
}

interface Assets {
  character: GLTF
  weapons: Record<WeaponId, GLTF>
  firstPerson: Record<WeaponId, GLTF>
  bomb: GLTF
  flag: GLTF
}

const loadAssets = async (): Promise<Assets> => {
  const [character, bomb, flag, ...models] = await Promise.all([
    loadModel('characters/soldier'),
    loadModel('objectives/bomb'),
    loadModel('objectives/flag'),
    ...WEAPON_IDS.map((id) => loadModel(`weapons/${id}`)),
    ...WEAPON_IDS.map((id) => loadModel(`weapons/fp-${id}`)),
  ])
  const byWeapon = (offset: number) => Object.fromEntries(WEAPON_IDS.map((id, i) => [id, models[offset + i]!])) as Record<WeaponId, GLTF>
  return { character, bomb, flag, weapons: byWeapon(0), firstPerson: byWeapon(WEAPON_IDS.length) }
}

export class GameRenderer {
  readonly camera = new THREE.PerspectiveCamera(90, 1, 0.05, 400)
  readonly effects = new Effects()
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly environment: THREE.Texture
  private readonly sun = new THREE.DirectionalLight(0xfff1d6, 2.2)
  private readonly sky = new THREE.HemisphereLight(0xcfe3f5, 0x8a7a5c, 1.4)
  private readonly avatars = new Map<string, Avatar>()
  private corpses: Avatar[] = []
  private readonly resizeObserver: ResizeObserver
  private mapView: MapView | null = null
  private assets: Assets | null = null
  private viewModel: ViewModel | null = null
  private projectiles: Projectiles | null = null
  private objectives: Objectives | null = null
  private selfColor = '#ffffff'
  private disposed = false

  constructor(
    private readonly container: HTMLElement,
    quality: Quality,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance' })
    this.renderer.autoClear = false
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.className = 'game-canvas'
    container.appendChild(this.renderer.domElement)
    this.camera.rotation.order = 'YXZ'
    this.sun.position.set(18, 30, 12)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -SHADOW_RANGE, right: SHADOW_RANGE, top: SHADOW_RANGE, bottom: -SHADOW_RANGE, near: 1, far: 90 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0005
    this.sun.shadow.normalBias = 0.04
    this.scene.add(this.sky, this.sun, this.sun.target, this.effects.group, this.camera)
    // Metal parts reflect this; without it they render black.
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.environment
    this.scene.environmentIntensity = 0.5
    this.setQuality(quality)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
    void loadAssets().then((assets) => {
      if (this.disposed) return
      this.assets = assets
      this.projectiles = new Projectiles(assets.weapons)
      this.scene.add(this.projectiles.group)
      this.objectives = new Objectives(assets.bomb, assets.flag)
      if (this.mapView) this.objectives.setMap(this.mapView.map)
      this.scene.add(this.objectives.group)
      this.viewModel = new ViewModel(assets.firstPerson, this.selfColor)
      this.viewModel.scene.environment = this.environment
      this.viewModel.scene.environmentIntensity = 0.6
      this.resize()
    })
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  setMap(map: GameMap): void {
    if (this.mapView?.map === map) return
    this.mapView?.dispose()
    this.mapView = new MapView(map)
    this.objectives?.setMap(map)
    this.scene.add(this.mapView.group)
    this.scene.background = new THREE.Color(map.sky)
    this.scene.fog = new THREE.Fog(map.sky, 45, 160)
    this.avatars.forEach((avatar) => avatar.dispose())
    this.avatars.clear()
    this.corpses.forEach((corpse) => corpse.dispose())
    this.corpses = []
  }

  setQuality(quality: Quality): void {
    const ratio = window.devicePixelRatio || 1
    this.renderer.setPixelRatio(quality === 'low' ? Math.min(ratio, 1) * 0.75 : quality === 'medium' ? Math.min(ratio, 1.5) : Math.min(ratio, 2))
    this.renderer.shadowMap.enabled = quality === 'high'
    this.sun.castShadow = quality === 'high'
    this.resize()
  }

  setSelfColor(color: string): void {
    if (color === this.selfColor) return
    this.selfColor = color
    this.viewModel?.setColor(color)
  }

  muzzle(target: THREE.Vector3): THREE.Vector3 {
    if (!this.viewModel) return target.copy(this.camera.position)
    this.viewModel.muzzle(target)
    return this.camera.localToWorld(target)
  }

  avatarMuzzle(id: string, target: THREE.Vector3): THREE.Vector3 | null {
    const avatar = this.avatars.get(id)
    if (!avatar || avatar.dead) return null
    return avatar.muzzle(target)
  }

  fire(): void {
    this.viewModel?.fire()
  }

  render(frame: Frame): void {
    this.camera.position.set(...frame.eye)
    this.camera.rotation.set(frame.pitch, frame.yaw, 0)
    if (this.camera.fov !== frame.fov) {
      this.camera.fov = frame.fov
      this.camera.updateProjectionMatrix()
    }
    this.syncAvatars(frame)
    this.projectiles?.update(frame.grenades, frame.smokes, frame.dt)
    this.objectives?.update(frame.objective, frame.time)
    this.effects.update(frame.dt)
    this.camera.updateMatrixWorld()
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    if (!this.viewModel) return
    this.viewModel.update(frame.viewModel ?? { weapon: 'rifle', reloading: 0, drawing: 0, speed: 0, onGround: true, turn: [0, 0], scopedFov: null }, frame.dt, frame.viewModel !== null)
    if (!frame.viewModel) return
    this.renderer.clearDepth()
    this.renderer.render(this.viewModel.scene, this.viewModel.camera)
  }

  dispose(): void {
    this.disposed = true
    this.resizeObserver.disconnect()
    this.renderer.setAnimationLoop(null)
    this.avatars.forEach((avatar) => avatar.dispose())
    this.corpses.forEach((corpse) => corpse.dispose())
    this.mapView?.dispose()
    this.effects.dispose()
    this.projectiles?.dispose()
    this.objectives?.dispose()
    this.environment.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }

  loop(callback: ((time: number) => void) | null): void {
    this.renderer.setAnimationLoop(callback)
  }

  private syncAvatars({ others, dt }: Frame): void {
    const assets = this.assets
    if (!assets) return
    const seen = new Set<string>()
    others.forEach(({ view, color }) => {
      seen.add(view.id)
      let avatar = this.avatars.get(view.id)
      if (avatar?.dead) {
        this.corpses.push(avatar)
        avatar = undefined
      }
      if (!avatar) {
        avatar = new Avatar(assets.character, assets.weapons, color)
        this.avatars.set(view.id, avatar)
        this.scene.add(avatar.group)
      }
      avatar.update(view, dt)
    })
    this.avatars.forEach((avatar, id) => {
      if (seen.has(id)) return
      avatar.die()
      this.corpses.push(avatar)
      this.avatars.delete(id)
    })
    this.corpses = this.corpses.filter((corpse) => {
      corpse.linger(dt)
      if (corpse.deadFor < CORPSE_SECONDS) return true
      corpse.dispose()
      return false
    })
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.renderer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.viewModel?.resize(width / height)
  }
}
