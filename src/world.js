import * as THREE from 'three'
import { createCoastalTextures } from './textures.js'

const ROAD_LINES = [-108, -54, 0, 54, 108]
const BLOCK_CENTERS = [-81, -27, 27, 81]

function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function box(scene, geometry, material, position, castShadow = false, receiveShadow = true) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.copy(position)
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  scene.add(mesh)
  return mesh
}

function addBuilding(scene, materials, windows, windowInstances, colliders, random, cx, cz, index) {
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(39, 0.38, 39),
    materials.sidewalk,
  )
  base.position.set(cx, 0.12, cz)
  base.receiveShadow = true
  scene.add(base)
  for (const side of [-1, 1]) {
    box(scene, new THREE.BoxGeometry(39, 0.25, 0.55), materials.curb, new THREE.Vector3(cx, 0.3, cz + side * 19.2))
    box(scene, new THREE.BoxGeometry(0.55, 0.25, 39), materials.curb, new THREE.Vector3(cx + side * 19.2, 0.3, cz))
  }

  const width = 17 + random() * 7
  const depth = 16 + random() * 8
  const height = 13 + Math.floor(random() * 6) * 4
  const color = materials.buildings[index % materials.buildings.length]
  const body = box(
    scene,
    new THREE.BoxGeometry(width, height, depth),
    color,
    new THREE.Vector3(cx + (random() - 0.5) * 4, height / 2 + 0.35, cz + (random() - 0.5) * 4),
    true,
  )
  const bx = body.position.x
  const bz = body.position.z
  colliders.push({
    minX: bx - width / 2 - 0.8, maxX: bx + width / 2 + 0.8,
    minZ: bz - depth / 2 - 0.8, maxZ: bz + depth / 2 + 0.8,
    minY: 0, maxY: height + 1, type: 'building',
  })

  const roof = box(scene, new THREE.BoxGeometry(width + 0.8, 0.5, depth + 0.8), materials.roof, new THREE.Vector3(bx, height + 0.6, bz), true)
  roof.castShadow = true
  const upperTier = box(
    scene,
    new THREE.BoxGeometry(width * 0.58, 2.2, depth * 0.58),
    color,
    new THREE.Vector3(bx, height + 1.8, bz),
    true,
  )
  upperTier.castShadow = true
  box(scene, new THREE.BoxGeometry(width * 0.62, 0.22, 0.14), materials.neon[index % 2], new THREE.Vector3(bx, height + 2.9, bz - depth * 0.3))
  box(scene, new THREE.BoxGeometry(0.14, 0.22, depth * 0.62), materials.neon[(index + 1) % 2], new THREE.Vector3(bx + width * 0.3, height + 2.9, bz))
  for (let unit = 0; unit < 2; unit += 1) {
    const rooftop = box(
      scene,
      new THREE.BoxGeometry(1.8, 0.8, 1.4),
      materials.rooftop,
      new THREE.Vector3(bx + (unit ? 1 : -1) * width * 0.22, height + 1.25, bz + depth * 0.18),
      true,
    )
    rooftop.castShadow = true
  }
  const floorCount = Math.max(2, Math.floor(height / 4))
  const columns = Math.max(2, Math.floor(width / 3.4))
  for (let floor = 0; floor < floorCount; floor += 1) {
    const y = 2.5 + floor * (height / floorCount)
    for (let column = 0; column < columns; column += 1) {
      const x = bx - width * 0.35 + column * ((width * 0.7) / Math.max(1, columns - 1))
      for (const side of [-1, 1]) {
        const z = bz + side * (depth / 2 + 0.035)
        const materialIndex = (index + floor + column) % windows.length
        windowInstances[materialIndex].push({
          position: new THREE.Vector3(x, y, z),
          scale: new THREE.Vector3(1, 1, 1),
          side: false,
        })
        const sideX = bx + side * (width / 2 + 0.035)
        if (column < Math.floor(depth / 3)) {
          windowInstances[(materialIndex + 1) % windows.length].push({
            position: new THREE.Vector3(sideX, y, bz - depth * 0.3 + column * 2.6),
            scale: new THREE.Vector3(0.09, 1.3, 1.15),
            side: true,
          })
        }
      }
    }
  }

  const awning = box(
    scene,
    new THREE.BoxGeometry(width * 0.72, 0.34, 1.3),
    materials.awnings[index % materials.awnings.length],
    new THREE.Vector3(bx, 2.1, bz - depth / 2 - 0.6),
    true,
  )
  awning.castShadow = true
  const signMaterial = materials.signs[index % materials.signs.length]
  const sign = box(scene, new THREE.BoxGeometry(width * 0.52, 1.2, 0.18), signMaterial, new THREE.Vector3(bx, 3.2, bz - depth / 2 - 0.82), true)
  sign.castShadow = true
}

function addStreetlights(scene, materials, placements) {
  const poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 5.2, 6), materials.lamp, placements.length)
  const armMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.09, 0.09), materials.lamp, placements.length)
  const headMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.18, 0.34), materials.light, placements.length)
  const matrix = new THREE.Matrix4()
  const rotation = new THREE.Quaternion()
  const scale = new THREE.Vector3(1, 1, 1)
  const yAxis = new THREE.Vector3(0, 1, 0)
  for (let index = 0; index < placements.length; index += 1) {
    const { x, z, yaw } = placements[index]
    rotation.setFromAxisAngle(yAxis, yaw)
    matrix.compose(new THREE.Vector3(x, 2.6, z), rotation, scale)
    poleMesh.setMatrixAt(index, matrix)
    const armPosition = new THREE.Vector3(0.48, 5.08, 0).applyAxisAngle(yAxis, yaw).add(new THREE.Vector3(x, 0, z))
    matrix.compose(armPosition, rotation, scale)
    armMesh.setMatrixAt(index, matrix)
    const headPosition = new THREE.Vector3(1, 4.98, 0).applyAxisAngle(yAxis, yaw).add(new THREE.Vector3(x, 0, z))
    matrix.compose(headPosition, rotation, scale)
    headMesh.setMatrixAt(index, matrix)
  }
  poleMesh.castShadow = true
  scene.add(poleMesh, armMesh, headMesh)
}

function addTree(scene, materials, colliders, x, z) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 2.3, 5), materials.trunk)
  trunk.position.set(x, 1.25, z)
  trunk.castShadow = true
  scene.add(trunk)
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.8, 6), materials.leaves)
  crown.position.set(x, 3.8, z)
  crown.castShadow = true
  scene.add(crown)
  colliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.65, maxZ: z + 0.65, minY: 0, maxY: 5.7, type: 'prop' })
}

function addPalm(scene, materials, colliders, x, z, index) {
  const lean = 1.3 + (index % 3) * 0.35
  const points = [
    new THREE.Vector3(x, 0, z),
    new THREE.Vector3(x + lean * 0.12, 1.6, z),
    new THREE.Vector3(x + lean * 0.5, 3.8, z),
    new THREE.Vector3(x + lean, 6.4, z),
  ]
  const trunk = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.3, 5, false),
    materials.trunk,
  )
  trunk.castShadow = true
  scene.add(trunk)

  const crown = points.at(-1)
  const leafPositions = [[], []]
  const leafIndices = [[], []]
  for (let frond = 0; frond < 9; frond += 1) {
    const angle = (frond / 9) * Math.PI * 2 + index * 0.3
    const outward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle))
    const side = new THREE.Vector3(outward.z, 0, -outward.x)
    const vertices = []
    const sections = [
      [0, 0, 0.08],
      [1.05, 0.05, 0.22],
      [2.25, -0.45, 0.28],
      [3.3, -1.35, 0],
    ]
    for (const [distance, height, width] of sections) {
      const center = crown.clone().addScaledVector(outward, distance).add(new THREE.Vector3(0, height, 0))
      vertices.push(...center.clone().addScaledVector(side, width).toArray())
      vertices.push(...center.clone().addScaledVector(side, -width).toArray())
    }
    const indices = []
    for (let section = 0; section < sections.length - 1; section += 1) {
      const current = section * 2
      indices.push(current, current + 1, current + 2, current + 1, current + 3, current + 2)
    }
    const colorIndex = frond % 2
    const baseIndex = leafPositions[colorIndex].length / 3
    leafPositions[colorIndex].push(...vertices)
    leafIndices[colorIndex].push(...indices.map((vertex) => vertex + baseIndex))
  }
  for (let colorIndex = 0; colorIndex < leafPositions.length; colorIndex += 1) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(leafPositions[colorIndex], 3))
    geometry.setIndex(leafIndices[colorIndex])
    geometry.computeVertexNormals()
    const leaf = new THREE.Mesh(geometry, colorIndex ? materials.leaves : materials.leavesLight)
    leaf.castShadow = true
    scene.add(leaf)
  }
  colliders.push({ minX: x - 0.8, maxX: x + lean + 0.8, minZ: z - 0.8, maxZ: z + 0.8, minY: 0, maxY: 7, type: 'prop' })
}

export function createWorld(scene) {
  const random = seeded(49217)
  const textures = createCoastalTextures()
  const materials = {
    asphalt: new THREE.MeshStandardMaterial({ color: '#ffffff', map: textures.asphalt, roughness: 0.96, flatShading: true }),
    sidewalk: new THREE.MeshStandardMaterial({ color: '#b7b2a1', roughness: 0.9, flatShading: true }),
    curb: new THREE.MeshStandardMaterial({ color: '#ded3c0', roughness: 0.9, flatShading: true }),
    roadLine: new THREE.MeshStandardMaterial({ color: '#e8d39b', roughness: 0.85 }),
    crosswalk: new THREE.MeshBasicMaterial({ color: '#ffffff', map: textures.crosswalk, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }),
    buildings: ['#e99892', '#83d3c4', '#e9d8b8', '#ad9dcc'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, flatShading: true })),
    roof: new THREE.MeshStandardMaterial({ color: '#726d65', roughness: 1, flatShading: true }),
    rooftop: new THREE.MeshStandardMaterial({ color: '#888b87', roughness: 0.9, flatShading: true }),
    awnings: ['#ef8b92', '#63d2c2', '#f0d7a8', '#b69cda'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true })),
    lamp: new THREE.MeshStandardMaterial({ color: '#51575a', metalness: 0.4, roughness: 0.55 }),
    light: new THREE.MeshStandardMaterial({ color: '#ffe6ad', emissive: '#ffcb73', emissiveIntensity: 1.5 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#806043', roughness: 1, flatShading: true }),
    leaves: new THREE.MeshStandardMaterial({ color: '#63866a', roughness: 1, flatShading: true, side: THREE.DoubleSide }),
    leavesLight: new THREE.MeshStandardMaterial({ color: '#82a66b', roughness: 1, flatShading: true, side: THREE.DoubleSide }),
    neon: ['#ff4cbe', '#43f3e8'].map((color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4 })),
    signs: [textures.hotelSign, textures.cafeSign].map((map) => new THREE.MeshBasicMaterial({ map, toneMapped: false })),
    boundary: new THREE.MeshStandardMaterial({ color: '#5e7f79', roughness: 0.88, flatShading: true }),
  }
  const windows = textures.windows.map((map, index) => new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map,
    emissive: index === 2 ? '#f0a74a' : '#69c5df',
    emissiveIntensity: index === 2 ? 0.55 : 0.24,
    roughness: 0.3,
    metalness: 0.14,
  }))

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 360), new THREE.MeshStandardMaterial({ color: '#728766', roughness: 1, flatShading: true }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.12
  ground.receiveShadow = true
  scene.add(ground)
  const buildingColliders = []
  const propColliders = []

  const beach = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 290),
    new THREE.MeshStandardMaterial({ color: '#f0d39f', map: textures.sand, roughness: 0.96, flatShading: true }),
  )
  beach.rotation.x = -Math.PI / 2
  beach.position.set(136, -0.015, 0)
  beach.receiveShadow = true
  scene.add(beach)

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(202, 290),
    new THREE.MeshStandardMaterial({ color: '#42bfc1', roughness: 0.32, metalness: 0.08, emissive: '#087d91', emissiveIntensity: 0.14 }),
  )
  ocean.rotation.x = -Math.PI / 2
  ocean.position.set(259, -0.13, 0)
  scene.add(ocean)
  const shoreline = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 290), new THREE.MeshBasicMaterial({ color: '#a0fff0', transparent: true, opacity: 0.6 }))
  shoreline.position.set(157.2, 0.03, 0)
  scene.add(shoreline)

  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.28, 290), new THREE.MeshStandardMaterial({ color: '#8b634b', roughness: 0.86, flatShading: true }))
  boardwalk.position.set(143, 0.06, 0)
  boardwalk.receiveShadow = true
  scene.add(boardwalk)
  const plankGeometry = new THREE.BoxGeometry(5.4, 0.07, 1.8)
  const plankMaterial = new THREE.MeshStandardMaterial({ color: '#9e7554', roughness: 0.92, flatShading: true })
  const plankCount = 160
  const planks = new THREE.InstancedMesh(plankGeometry, plankMaterial, plankCount)
  const plankMatrix = new THREE.Matrix4()
  for (let plank = 0; plank < plankCount; plank += 1) {
    plankMatrix.makeTranslation(143, 0.23, -143 + plank * 1.8)
    planks.setMatrixAt(plank, plankMatrix)
  }
  scene.add(planks)
  for (let palm = 0; palm < 8; palm += 1) {
    addPalm(scene, materials, propColliders, 119 + (palm % 2) * 7, -132 + palm * 38, palm)
  }

  const asphaltGeometry = new THREE.BoxGeometry(280, 0.12, 14)
  const horizontalDashPositions = []
  const verticalDashPositions = []
  for (const line of ROAD_LINES) {
    box(scene, asphaltGeometry, materials.asphalt, new THREE.Vector3(0, -0.04, line), false)
    const verticalRoad = box(scene, asphaltGeometry, materials.asphalt, new THREE.Vector3(line, -0.035, 0), false)
    verticalRoad.rotation.y = Math.PI / 2
    for (let offset = -160; offset <= 160; offset += 10) {
      if (ROAD_LINES.some((crossing) => Math.abs(offset - crossing) < 9)) continue
      horizontalDashPositions.push(new THREE.Vector3(offset, 0.035, line + 2.2))
      verticalDashPositions.push(new THREE.Vector3(line + 2.2, 0.035, offset))
    }
  }

  const dashGeometry = new THREE.BoxGeometry(4.4, 0.025, 0.16)
  const horizontalDashes = new THREE.InstancedMesh(dashGeometry, materials.roadLine, horizontalDashPositions.length)
  const verticalDashes = new THREE.InstancedMesh(dashGeometry, materials.roadLine, verticalDashPositions.length)
  const instanceMatrix = new THREE.Matrix4()
  horizontalDashPositions.forEach((position, index) => {
    instanceMatrix.makeTranslation(position.x, position.y, position.z)
    horizontalDashes.setMatrixAt(index, instanceMatrix)
  })
  verticalDashPositions.forEach((position, index) => {
    instanceMatrix.makeRotationY(Math.PI / 2).setPosition(position)
    verticalDashes.setMatrixAt(index, instanceMatrix)
  })
  scene.add(horizontalDashes, verticalDashes)
  const crosswalkPositions = []
  for (const streetX of ROAD_LINES) {
    for (const streetZ of ROAD_LINES) {
      for (const offset of [-9, 9]) {
        crosswalkPositions.push({ x: streetX + offset, z: streetZ, horizontal: true })
        crosswalkPositions.push({ x: streetX, z: streetZ + offset, horizontal: false })
      }
    }
  }
  const crosswalkHorizontal = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 0.025, 14), materials.crosswalk, crosswalkPositions.filter((line) => line.horizontal).length)
  const crosswalkVertical = new THREE.InstancedMesh(new THREE.BoxGeometry(14, 0.025, 4), materials.crosswalk, crosswalkPositions.filter((line) => !line.horizontal).length)
  let horizontalIndex = 0
  let verticalIndex = 0
  for (const line of crosswalkPositions) {
    instanceMatrix.makeTranslation(line.x, 0.045, line.z)
    if (line.horizontal) crosswalkHorizontal.setMatrixAt(horizontalIndex++, instanceMatrix)
    else crosswalkVertical.setMatrixAt(verticalIndex++, instanceMatrix)
  }
  scene.add(crosswalkHorizontal, crosswalkVertical)

  const windowInstances = windows.map(() => [])
  let blockIndex = 0
  for (const cz of BLOCK_CENTERS) {
    for (const cx of BLOCK_CENTERS) {
      addBuilding(scene, materials, windows, windowInstances, buildingColliders, random, cx, cz, blockIndex)
      if (blockIndex % 2 === 0) {
        addTree(scene, materials, propColliders, cx - 15, cz + 14)
        addTree(scene, materials, propColliders, cx + 15, cz - 14)
      }
      blockIndex += 1
    }
  }
  const windowGeometry = new THREE.BoxGeometry(1.05, 1.35, 0.09)
  const windowSideGeometry = new THREE.BoxGeometry(0.09, 1.3, 1.15)
  for (let materialIndex = 0; materialIndex < windows.length; materialIndex += 1) {
    for (const side of [false, true]) {
      const placements = windowInstances[materialIndex].filter((instance) => instance.side === side)
      if (placements.length === 0) continue
      const mesh = new THREE.InstancedMesh(side ? windowSideGeometry : windowGeometry, windows[materialIndex], placements.length)
      placements.forEach((instance, index) => {
        instanceMatrix.compose(instance.position, new THREE.Quaternion(), instance.scale)
        mesh.setMatrixAt(index, instanceMatrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      scene.add(mesh)
    }
  }

  const streetlights = []
  for (const lane of ROAD_LINES) {
    for (const along of [-81, -27, 27, 81]) {
      streetlights.push({ x: lane + 5.5, z: along, yaw: Math.PI / 2 })
      streetlights.push({ x: along, z: lane - 5.5, yaw: 0 })
    }
  }
  addStreetlights(scene, materials, streetlights)
  const perimeterWalls = [
    { position: [-145, 1.8, 0], size: [1, 3.6, 290] },
    { position: [8, 1.8, -145], size: [306, 3.6, 1] },
    { position: [8, 1.8, 145], size: [306, 3.6, 1] },
    { position: [158, 0.35, 0], size: [1, 0.7, 290] },
  ]
  for (const wall of perimeterWalls) {
    const [x, y, z] = wall.position
    const [width, height, depth] = wall.size
    box(scene, new THREE.BoxGeometry(width, height, depth), materials.boundary, new THREE.Vector3(x, y, z), true)
    buildingColliders.push({
      minX: x - width / 2, maxX: x + width / 2,
      minZ: z - depth / 2, maxZ: z + depth / 2,
      minY: 0, maxY: height, type: 'wall',
    })
  }

  function isPositionBlocked(x, z, radius = 0.7) {
    return buildingColliders.some((box) => x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ)
  }

  return { buildingColliders, propColliders, isPositionBlocked }
}
