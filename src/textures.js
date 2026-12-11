import * as THREE from 'three'

function randomFrom(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function textureFrom(canvas, repeatX = 1, repeatY = 1) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.anisotropy = 4
  return texture
}

function noiseCanvas({ base, colors, seed, size = 256, speckleCount = 5000 }) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  const random = randomFrom(seed)
  context.fillStyle = base
  context.fillRect(0, 0, size, size)
  for (let index = 0; index < speckleCount; index += 1) {
    context.globalAlpha = 0.15 + random() * 0.32
    context.fillStyle = colors[Math.floor(random() * colors.length)]
    const x = Math.floor(random() * size)
    const y = Math.floor(random() * size)
    const width = 1 + Math.floor(random() * 3)
    context.fillRect(x, y, width, width)
  }
  context.globalAlpha = 1
  return canvas
}

function createCrosswalkTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')
  context.clearRect(0, 0, 256, 128)
  context.fillStyle = '#f6f0dc'
  for (let x = 8; x < 256; x += 32) context.fillRect(x, 7, 18, 114)
  return textureFrom(canvas)
}

function createWindowTexture(index) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  const glassColors = ['#b2d8d9', '#77aab4', '#e9bd7a', '#8db7bd']
  context.fillStyle = '#263d53'
  context.fillRect(0, 0, 128, 128)
  context.fillStyle = glassColors[index % glassColors.length]
  context.fillRect(10, 10, 108, 108)
  const reflection = context.createLinearGradient(0, 0, 128, 128)
  reflection.addColorStop(0, 'rgba(255,255,255,0.48)')
  reflection.addColorStop(0.35, 'rgba(255,255,255,0.04)')
  reflection.addColorStop(0.55, 'rgba(24,44,74,0.12)')
  reflection.addColorStop(1, 'rgba(24,44,74,0.42)')
  context.fillStyle = reflection
  context.fillRect(10, 10, 108, 108)
  context.fillStyle = '#243b52'
  context.fillRect(61, 8, 6, 112)
  context.fillRect(8, 61, 112, 6)
  context.strokeStyle = '#f5d9a0'
  context.lineWidth = 5
  context.strokeRect(7, 7, 114, 114)
  return textureFrom(canvas)
}

function createSignTexture(label, color) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const context = canvas.getContext('2d')
  context.fillStyle = '#28283c'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = color
  context.lineWidth = 8
  context.strokeRect(5, 5, canvas.width - 10, canvas.height - 10)
  context.fillStyle = color
  context.font = 'bold 68px Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(label, canvas.width / 2, canvas.height / 2 + 3)
  return textureFrom(canvas)
}

export function createCoastalTextures() {
  const asphalt = textureFrom(noiseCanvas({
    base: '#484c54',
    colors: ['#62646a', '#353a40', '#838079', '#55565b'],
    seed: 782,
    speckleCount: 9000,
  }), 28, 2)
  const sand = textureFrom(noiseCanvas({
    base: '#d9bf92',
    colors: ['#eddaa9', '#c4aa7a', '#e4cea1', '#bda477'],
    seed: 814,
    speckleCount: 7000,
  }), 8, 28)
  const windows = [0, 1, 2, 3].map(createWindowTexture)
  return {
    asphalt,
    sand,
    crosswalk: createCrosswalkTexture(),
    windows,
    hotelSign: createSignTexture('HOTEL', '#ff64ce'),
    cafeSign: createSignTexture('CAFE', '#51e7e1'),
  }
}
