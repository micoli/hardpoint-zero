import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const SUN_OFFSET = new THREE.Vector3(-20, 40, 10)
const ISO_PITCH = Math.atan(1 / Math.SQRT2)
const START_YAW = Math.PI / 4
const GAP = 1.5
const GROUND_COLOR = 0x7a4e33
// The lights of the game, and the dimmed ones of what is out of sight.
const LIT = { sun: 1.6, ambient: 1.1, background: 0x0b0714 }
const SHADOWED = { sun: 0.3, ambient: 0.2, background: 0x050309 }

export interface ShownModel {
  object: THREE.Object3D
  label: string
  clips: readonly THREE.AnimationClip[]
}

export class ViewerScene {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -500, 500)
  private readonly renderer: THREE.WebGLRenderer
  private readonly controls: OrbitControls
  private readonly scene = new THREE.Scene()
  private readonly sun = new THREE.DirectionalLight(0xfff1d6)
  private readonly ambient = new THREE.AmbientLight(0xffffff)
  private readonly ground: THREE.Mesh
  private readonly models = new THREE.Group()
  private readonly clock = new THREE.Clock()
  private mixers: { mixer: THREE.AnimationMixer; clips: readonly THREE.AnimationClip[] }[] = []
  private clipName = ''
  private grid = new THREE.GridHelper(1, 1)
  private showGrid = true
  private night = false
  private radius = 4
  private readonly centre = new THREE.Vector3()

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.scene.background = new THREE.Color()
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.03
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: GROUND_COLOR }))
    this.ground.rotation.x = -Math.PI / 2
    this.ground.position.y = -0.001
    this.ground.receiveShadow = true
    this.scene.add(this.sun, this.sun.target, this.ambient, this.ground, this.models, this.grid)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = false
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02
    this.controls.zoomToCursor = false
    canvas.addEventListener('dblclick', () => this.frame())
    this.controls.addEventListener('end', () => this.pivotOnGround())
    this.applyLighting()
    this.renderer.setAnimationLoop(() => this.draw())
  }

  dispose() {
    this.renderer.setAnimationLoop(null)
    this.controls.dispose()
    this.renderer.dispose()
  }

  // Models sit on a square-ish grid of equal cells, each as wide as the biggest model.
  show(items: ShownModel[]) {
    this.models.clear()
    this.mixers = items.filter(({ clips }) => clips.length > 0).map(({ object, clips }) => ({ mixer: new THREE.AnimationMixer(object), clips }))
    const boxes = items.map(({ object }) => {
      object.position.set(0, 0, 0)
      object.updateMatrixWorld(true)
      return new THREE.Box3().setFromObject(object)
    })
    const cell = Math.max(1, ...boxes.map((box) => Math.max(box.max.x - box.min.x, box.max.z - box.min.z))) + GAP
    const columns = Math.ceil(Math.sqrt(items.length))
    const rows = Math.ceil(items.length / columns)
    items.forEach(({ object }, index) => {
      const box = boxes[index]!
      const column = index % columns
      const row = Math.floor(index / columns)
      object.position.set(
        (column - (columns - 1) / 2) * cell - (box.min.x + box.max.x) / 2,
        0,
        (row - (rows - 1) / 2) * cell - (box.min.z + box.max.z) / 2,
      )
      object.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.castShadow = true
        mesh.receiveShadow = true
      })
      this.models.add(object)
    })
    this.rebuildGround()
    this.playClip(this.clipName)
  }

  // An empty name shows the rest pose.
  playClip(name: string) {
    this.clipName = name
    for (const { mixer, clips } of this.mixers) {
      mixer.stopAllAction()
      const clip = clips.find((candidate) => candidate.name === name)
      if (clip) mixer.clipAction(clip).reset().play()
    }
  }

  setShadows(enabled: boolean) {
    this.sun.castShadow = enabled
    this.applyLighting()
  }

  setNight(enabled: boolean) {
    this.night = enabled
    this.applyLighting()
  }

  setGrid(enabled: boolean) {
    this.showGrid = enabled
    this.grid.visible = enabled
  }

  // After a pan the view turns around the ground at the centre of the screen, which is the middle of the floor in view.
  private pivotOnGround() {
    const direction = this.camera.getWorldDirection(new THREE.Vector3())
    if (direction.y > -1e-3) return
    const distance = -this.camera.position.y / direction.y
    this.controls.target.copy(this.camera.position).addScaledVector(direction, distance)
    this.controls.update()
  }

  frame() {
    this.controls.target.set(this.centre.x, Math.min(1, this.radius / 4), this.centre.z)
    const distance = 100
    this.camera.position.set(
      Math.sin(START_YAW) * Math.cos(ISO_PITCH) * distance + this.centre.x,
      Math.sin(ISO_PITCH) * distance + this.controls.target.y,
      Math.cos(START_YAW) * Math.cos(ISO_PITCH) * distance + this.centre.z,
    )
    this.camera.zoom = 1
    this.controls.update()
    this.resize()
  }

  private rebuildGround() {
    const box = new THREE.Box3().setFromObject(this.models)
    const size = box.getSize(new THREE.Vector3())
    this.radius = Math.max(2, Math.hypot(size.x, size.y, size.z) / 2)
    if (!box.isEmpty()) box.getCenter(this.centre)
    const side = Math.ceil(Math.max(size.x, size.z) + 6)
    this.ground.scale.set(Math.max(side, size.x + 6), Math.max(side, size.z + 6), 1)
    this.scene.remove(this.grid)
    this.grid.dispose()
    this.grid = new THREE.GridHelper(side, side, 0x3a2416, 0x5a3a26)
    this.grid.position.y = 0.002
    this.grid.visible = this.showGrid
    this.scene.add(this.grid)
    const reach = this.radius + 4
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 120 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.position.copy(SUN_OFFSET)
  }

  private applyLighting() {
    const lighting = this.night ? SHADOWED : LIT
    this.sun.intensity = lighting.sun
    this.ambient.intensity = lighting.ambient
    ;(this.scene.background as THREE.Color).setHex(lighting.background)
  }

  private resize() {
    const width = this.canvas.clientWidth || 1
    const height = this.canvas.clientHeight || 1
    const half = this.radius * 1.4
    const aspect = width / height
    this.camera.left = -half * Math.max(1, aspect)
    this.camera.right = half * Math.max(1, aspect)
    this.camera.top = half / Math.min(1, aspect)
    this.camera.bottom = -half / Math.min(1, aspect)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  private draw() {
    const { clientWidth, clientHeight } = this.canvas
    if (this.canvas.width !== Math.round(clientWidth * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(clientHeight * this.renderer.getPixelRatio())) this.resize()
    const delta = this.clock.getDelta()
    for (const { mixer } of this.mixers) mixer.update(delta)
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }
}
