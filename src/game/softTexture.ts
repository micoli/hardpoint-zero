import * as THREE from 'three'

let texture: THREE.CanvasTexture | null = null

// A white disc fading to nothing at its edge, for clouds and flashes.
export const softTexture = (): THREE.CanvasTexture => {
  if (texture) return texture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.55)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  texture = new THREE.CanvasTexture(canvas)
  return texture
}
