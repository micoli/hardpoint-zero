import { Document, NodeIO, TextureInfo, type Material, type Node as GltfNode } from '@gltf-transform/core'
import { move, weld, type Part, type Vec3 } from './mesh.ts'
import type { Palette } from './palette.ts'

export type Quat = [number, number, number, number]

export interface ModelNode {
  name: string
  // Where the node turns around, in model space.
  pivot: Vec3
  parent?: string
  // Rest rotation, in glTF space (Y up).
  rotation?: Quat
}

export interface Track {
  node: string
  path: 'rotation' | 'translation'
  times: number[]
  // Quaternions for rotations; offsets from the rest position, in model space, for translations.
  values: number[][]
}

export interface Clip {
  name: string
  tracks: Track[]
}

export interface Model {
  parts: Part[]
  nodes?: ModelNode[]
  clips?: Clip[]
}

const newellNormal = (points: readonly Vec3[]): Vec3 => {
  const sum = [0, 0, 0]
  points.forEach(([x, y, z], i) => {
    const [nx, ny, nz] = points[(i + 1) % points.length]!
    sum[0]! += (y - ny) * (z + nz)
    sum[1]! += (z - nz) * (x + nx)
    sum[2]! += (x - nx) * (y + ny)
  })
  const length = Math.hypot(sum[0]!, sum[1]!, sum[2]!) || 1
  return [sum[0]! / length, sum[1]! / length, sum[2]! / length]
}

// The models are built Z up with the front on -Y; glTF is Y up with the front on +Z.
export const toYUp = ([x, y, z]: Vec3): [number, number, number] => [x, z, -y]

// Flat shading: every face gets the face normal and the UV of its palette cell.
const flatten = (parts: readonly Part[], palette: Palette<string>) => {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const known = new Map<string, number>()
  const vertex = (position: Vec3, normal: Vec3, uv: readonly [number, number]) => {
    const key = [...position, ...normal, ...uv].map((value) => Math.round(value * 1e5) + 0).join()
    const found = known.get(key)
    if (found !== undefined) return found
    positions.push(...position)
    normals.push(...normal)
    uvs.push(...uv)
    known.set(key, positions.length / 3 - 1)
    return positions.length / 3 - 1
  }
  parts.map(weld).forEach(({ vertices, faces, color }) => {
    const uv = palette.uv(color)
    faces.forEach((face) => {
      const points = face.map((i) => vertices[i]!)
      const normal = toYUp(newellNormal(points))
      const corners = points.map((point) => vertex(toYUp(point), normal, uv))
      for (let i = 1; i < corners.length - 1; i++) indices.push(corners[0]!, corners[i]!, corners[i + 1]!)
    })
  })
  return { positions, normals, uvs, indices }
}

const nearest = (material: Material) =>
  [material.getBaseColorTextureInfo(), material.getMetallicRoughnessTextureInfo(), material.getEmissiveTextureInfo()].forEach((info) =>
    info?.setMagFilter(TextureInfo.MagFilter.NEAREST!).setMinFilter(TextureInfo.MinFilter.NEAREST_MIPMAP_NEAREST!),
  )

// Parts painted with the team swatch get a material of their own, named "team", that the game tints per player.
export const writeGlb = async (path: string, name: string, model: Model, palette: Palette<string>, team: number) => {
  const document = new Document()
  const buffer = document.createBuffer()
  const textures = palette.textures()
  const texture = (suffix: string, png: Uint8Array) => document.createTexture(`${name}_${suffix}`).setImage(png).setMimeType('image/png')
  const baseColor = texture('BaseColor', textures.baseColor)
  const metallicRoughness = texture('MetallicRoughness', textures.metallicRoughness)
  const emissive = textures.emissive && texture('Emission', textures.emissive)
  const material = (materialName: string) => {
    const created = document.createMaterial(materialName).setBaseColorTexture(baseColor).setMetallicRoughnessTexture(metallicRoughness)
    if (emissive) created.setEmissiveTexture(emissive).setEmissiveFactor([1, 1, 1])
    nearest(created)
    return created
  }
  const plain = material(`M_${name}`)
  const tinted = model.parts.some((part) => part.color === team) ? material('team') : null

  const accessor = (type: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR', array: Float32Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>) =>
    document.createAccessor().setType(type).setArray(array).setBuffer(buffer)
  let triangles = 0
  const mesh = (meshName: string, parts: readonly Part[]) => {
    const created = document.createMesh(meshName)
    for (const [group, groupMaterial] of [
      [parts.filter((part) => part.color !== team), plain],
      [parts.filter((part) => part.color === team), tinted],
    ] as const) {
      const { positions, normals, uvs, indices } = flatten(group, palette)
      if (indices.length === 0 || !groupMaterial) continue
      triangles += indices.length / 3
      created.addPrimitive(
        document
          .createPrimitive()
          .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
          .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals)))
          .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(uvs)))
          .setIndices(accessor('SCALAR', positions.length / 3 > 0xffff ? new Uint32Array(indices) : new Uint16Array(indices)))
          .setMaterial(groupMaterial),
      )
    }
    return created.listPrimitives().length > 0 ? created : null
  }

  const root = document.createNode(name)
  const rootMesh = mesh(name, model.parts.filter((part) => !part.node))
  if (rootMesh) root.setMesh(rootMesh)
  const nodes = new Map<string, { node: GltfNode; def: { pivot: Vec3 } }>([['', { node: root, def: { pivot: [0, 0, 0] } }]])
  for (const def of model.nodes ?? []) {
    const parent = nodes.get(def.parent ?? '')
    if (!parent) throw new Error(`${name}: node ${def.name} comes before its parent ${def.parent}`)
    const [px, py, pz] = def.pivot
    const [qx, qy, qz] = parent.def.pivot
    const node = document.createNode(def.name).setTranslation(toYUp([px - qx, py - qy, pz - qz]))
    if (def.rotation) node.setRotation(def.rotation)
    const parts = model.parts.filter((part) => part.node === def.name).map((part) => move(part, -px, -py, -pz))
    const nodeMesh = mesh(def.name, parts)
    if (nodeMesh) node.setMesh(nodeMesh)
    parent.node.addChild(node)
    nodes.set(def.name, { node, def })
  }

  for (const clip of model.clips ?? []) {
    const animation = document.createAnimation(clip.name)
    for (const track of clip.tracks) {
      const target = nodes.get(track.node)
      if (!target) throw new Error(`${name}: clip ${clip.name} animates unknown node ${track.node}`)
      const rest = target.node.getTranslation()
      const values =
        track.path === 'rotation'
          ? track.values.flat()
          : track.values.flatMap((offset) => toYUp(offset as unknown as Vec3).map((v, i) => v + rest[i]!))
      const sampler = document
        .createAnimationSampler()
        .setInput(accessor('SCALAR', new Float32Array(track.times)))
        .setOutput(accessor(track.path === 'rotation' ? 'VEC4' : 'VEC3', new Float32Array(values)))
        .setInterpolation('LINEAR')
      animation.addSampler(sampler).addChannel(document.createAnimationChannel().setTargetNode(target.node).setTargetPath(track.path).setSampler(sampler))
    }
  }

  document.createScene('Scene').addChild(root)
  await new NodeIO().write(path, document)
  return triangles
}
