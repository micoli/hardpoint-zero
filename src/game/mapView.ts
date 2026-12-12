import * as THREE from 'three'
import { MATERIALS, type Block, type GameMap, type Material } from '../shared/map/map'
import { castShadows, loadModel } from './models'
import { textureOf } from './textures'

// Metres covered by one repeat of a texture.
const TILE = 2
// Raised sand is a shade darker than the flat ground, so that dunes read from afar.
const DUNE_TINT = '#e0c898'

const FACES: { normal: [number, number, number]; corners: [number, number, number][]; uv: (p: number[]) => [number, number] }[] = [
  { normal: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], uv: (p) => [-p[2]!, p[1]!] },
  { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], uv: (p) => [p[2]!, p[1]!] },
  { normal: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], uv: (p) => [p[0]!, -p[2]!] },
  { normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], uv: (p) => [p[0]!, p[2]!] },
  { normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], uv: (p) => [p[0]!, p[1]!] },
  { normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], uv: (p) => [-p[0]!, p[1]!] },
]

// One geometry per material, with texture coordinates in world space so that patterns line up across blocks.
const geometryOf = (blocks: readonly Block[]) => {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  blocks.forEach(({ min, max }) =>
    FACES.forEach(({ normal, corners, uv }) => {
      const first = positions.length / 3
      corners.forEach((corner) => {
        const point = corner.map((c, axis) => (c ? max[axis]! : min[axis]!))
        positions.push(...point)
        normals.push(...normal)
        const [u, v] = uv(point)
        uvs.push(u / TILE, v / TILE)
      })
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }),
  )
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

export class MapView {
  readonly group = new THREE.Group()
  private readonly disposables: { dispose: () => void }[] = []
  private disposed = false

  constructor(readonly map: GameMap) {
    MATERIALS.forEach((material: Material) => {
      // The sunken floor receives shadows but casts none; sand raised above it, such as dunes, does.
      const sunken = (block: Block) => block.min[1] < 0
      const casting = material === 'sand' ? map.blocks.filter((block) => block.material === material && !sunken(block)) : map.blocks.filter((block) => block.material === material)
      const flat = material === 'sand' ? map.blocks.filter((block) => block.material === material && sunken(block)) : []
      this.addMesh(casting, material, true, material === 'sand' ? DUNE_TINT : undefined)
      this.addMesh(flat, material, false)
    })
    map.props.forEach((spot) =>
      void loadModel(`props/${spot.model}`).then((gltf) => {
        if (this.disposed) return
        const prop = gltf.scene.clone()
        prop.position.set(...spot.at)
        prop.rotation.y = (spot.turns * Math.PI) / 2
        castShadows(prop)
        this.group.add(prop)
      }),
    )
  }

  private addMesh(blocks: readonly Block[], material: Material, castShadow: boolean, tint?: string): void {
    if (blocks.length === 0) return
    const geometry = geometryOf(blocks)
    const surface = new THREE.MeshStandardMaterial({ map: textureOf(material), roughness: material === 'metal' ? 0.55 : 0.92, metalness: material === 'metal' ? 0.3 : 0 })
    if (tint) surface.color.set(tint)
    const mesh = new THREE.Mesh(geometry, surface)
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    this.group.add(mesh)
    this.disposables.push(geometry, surface)
  }

  dispose(): void {
    this.disposed = true
    this.group.removeFromParent()
    this.disposables.forEach((item) => item.dispose())
  }
}
