import * as THREE from 'three'
import type { Material } from '../shared/map/map'

const SIZE = 128

// Deterministic noise so that every machine paints the same walls.
const noise = (seed: number) => {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

const speckle = (g: CanvasRenderingContext2D, base: string, amount: number, spread: number, seed: number) => {
  g.fillStyle = base
  g.fillRect(0, 0, SIZE, SIZE)
  const random = noise(seed)
  for (let i = 0; i < amount; i++) {
    const shade = Math.floor((random() - 0.5) * spread)
    g.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`
    g.fillRect(Math.floor(random() * SIZE), Math.floor(random() * SIZE), 2, 2)
  }
}

const PAINTERS: Record<Material, (g: CanvasRenderingContext2D) => void> = {
  concrete: (g) => {
    speckle(g, '#9b9892', 2200, 50, 1)
    g.strokeStyle = 'rgba(0,0,0,0.18)'
    g.lineWidth = 2
    g.strokeRect(1, 1, SIZE - 2, SIZE - 2)
  },
  brick: (g) => {
    speckle(g, '#8e4a37', 900, 40, 2)
    g.fillStyle = '#c8b9a2'
    const rows = 8
    for (let row = 0; row < rows; row++) {
      const y = (row * SIZE) / rows
      g.fillRect(0, y, SIZE, 2)
      const shift = row % 2 === 0 ? 0 : SIZE / 4
      for (let x = shift; x < SIZE + SIZE / 2; x += SIZE / 2) g.fillRect(x % SIZE, y, 2, SIZE / rows)
    }
  },
  metal: (g) => {
    speckle(g, '#6f7f86', 600, 30, 3)
    for (let x = 0; x < SIZE; x += 16) {
      const gradient = g.createLinearGradient(x, 0, x + 16, 0)
      gradient.addColorStop(0, 'rgba(255,255,255,0.12)')
      gradient.addColorStop(0.5, 'rgba(0,0,0,0.15)')
      gradient.addColorStop(1, 'rgba(255,255,255,0.12)')
      g.fillStyle = gradient
      g.fillRect(x, 0, 16, SIZE)
    }
  },
  wood: (g) => {
    speckle(g, '#9a6a3c', 700, 40, 4)
    g.fillStyle = 'rgba(0,0,0,0.25)'
    for (let y = 0; y < SIZE; y += 32) g.fillRect(0, y, SIZE, 2)
  },
  sand: (g) => speckle(g, '#c9b38a', 3500, 45, 5),
  tile: (g) => {
    speckle(g, '#b7b4ab', 800, 25, 6)
    g.fillStyle = 'rgba(0,0,0,0.2)'
    for (let i = 0; i < SIZE; i += 32) {
      g.fillRect(i, 0, 2, SIZE)
      g.fillRect(0, i, SIZE, 2)
    }
  },
}

const cache = new Map<Material, THREE.Texture>()

export const textureOf = (material: Material): THREE.Texture => {
  const cached = cache.get(material)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  PAINTERS[material](canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  cache.set(material, texture)
  return texture
}
