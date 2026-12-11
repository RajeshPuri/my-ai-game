import * as THREE from 'three'

function capsule(radius, length, material) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 2, 6), material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function addLimb(group, x, y, material, length, radius, lower = false) {
  const pivot = new THREE.Group()
  pivot.position.set(x, y, 0)
  const segment = capsule(radius, length, material)
  segment.position.y = -length * 0.48
  pivot.add(segment)
  if (lower) {
    const joint = new THREE.Group()
    joint.position.y = -length * 0.94
    const shin = capsule(radius * 0.9, length * 0.9, material)
    shin.position.y = -length * 0.42
    joint.add(shin)
    pivot.add(joint)
    pivot.userData.knee = joint
  }
  group.add(pivot)
  return pivot
}

export function createHumanoid(scene, position, shirtColor = '#f2a45c', style = 'pedestrian') {
  const mesh = new THREE.Group()
  const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.86, flatShading: true })
  const trousers = new THREE.MeshStandardMaterial({ color: style === 'player' ? '#354a60' : '#52515d', roughness: 0.9, flatShading: true })
  const skin = new THREE.MeshStandardMaterial({ color: '#d8a178', roughness: 0.9, flatShading: true })
  const hairMaterial = new THREE.MeshStandardMaterial({ color: style === 'player' ? '#30272f' : '#45332f', roughness: 1, flatShading: true })
  const shoeMaterial = new THREE.MeshStandardMaterial({ color: '#272c32', roughness: 0.9, flatShading: true })
  const glassesMaterial = new THREE.MeshStandardMaterial({ color: '#172d3a', metalness: 0.35, roughness: 0.24 })

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.55, 3, 6), shirt)
  torso.position.y = 1.25
  torso.castShadow = true
  const collar = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 3), new THREE.MeshStandardMaterial({ color: '#fff0d0', roughness: 0.9, flatShading: true }))
  collar.rotation.z = Math.PI
  collar.position.set(0, 1.58, -0.02)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.22, 6), skin)
  neck.position.y = 1.68
  const head = new THREE.Group()
  head.position.y = 1.93
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 7), skin)
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMaterial)
  hair.position.y = 0.09
  const sunglasses = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.08), glassesMaterial)
  sunglasses.position.set(0, 0.025, -0.21)
  head.add(face, hair, sunglasses)

  const armLeft = addLimb(mesh, -0.38, 1.51, shirt, 0.42, 0.105, true)
  const armRight = addLimb(mesh, 0.38, 1.51, shirt, 0.42, 0.105, true)
  const legLeft = addLimb(mesh, -0.17, 0.87, trousers, 0.42, 0.14, true)
  const legRight = addLimb(mesh, 0.17, 0.87, trousers, 0.42, 0.14, true)
  for (const leg of [legLeft, legRight]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.4), shoeMaterial)
    shoe.position.set(0, -0.43, -0.08)
    shoe.castShadow = true
    leg.userData.knee.add(shoe)
  }
  mesh.add(torso, collar, neck, head)
  mesh.position.set(position.x, position.y ?? 0, position.z)
  mesh.userData.animation = { armLeft, armRight, legLeft, legRight, torso, phase: Math.random() * Math.PI * 2 }
  scene.add(mesh)
  return {
    mesh,
    position: new THREE.Vector3(position.x, position.y ?? 0, position.z),
    velocity: new THREE.Vector3(),
    yaw: 0,
    grounded: true,
    animating: false,
  }
}

export function updateHumanoid(entity, dt, movement = 0) {
  const animation = entity.mesh.userData.animation
  animation.phase += dt * (movement > 0.1 ? 10 : 2.2)
  const swing = Math.sin(animation.phase) * Math.min(1, movement) * 0.65
  animation.armLeft.rotation.x = swing
  animation.armRight.rotation.x = -swing
  animation.legLeft.rotation.x = -swing
  animation.legRight.rotation.x = swing
  animation.torso.scale.y = 1 + Math.sin(animation.phase * 2) * (movement > 0.1 ? 0.012 : 0.018)
  entity.mesh.position.y = entity.position.y + (movement > 0.1 && entity.grounded ? Math.abs(Math.sin(animation.phase * 2)) * 0.035 : 0)
}

function resolveBuildingCollision(position, radius, colliders) {
  for (const box of colliders) {
    if (box.minY > 2.5) continue
    const overlapX = position.x + radius > box.minX && position.x - radius < box.maxX
    const overlapZ = position.z + radius > box.minZ && position.z - radius < box.maxZ
    if (!overlapX || !overlapZ) continue
    const separations = [
      { axis: 'x', distance: box.minX - (position.x + radius) },
      { axis: 'x', distance: box.maxX - (position.x - radius) },
      { axis: 'z', distance: box.minZ - (position.z + radius) },
      { axis: 'z', distance: box.maxZ - (position.z - radius) },
    ]
    const separation = separations.reduce((nearest, candidate) =>
      Math.abs(candidate.distance) < Math.abs(nearest.distance) ? candidate : nearest)
    position[separation.axis] += separation.distance
  }
}

export function createPlayer(scene, position) {
  return createHumanoid(scene, position, '#f2aa6a', 'player')
}

export function updatePlayer(player, direction, input, dt, world, vehicles) {
  const moving = direction.lengthSq() > 0
  if (moving) direction.normalize()
  const sprinting = input.down('ShiftLeft') || input.down('ShiftRight')
  const speed = sprinting ? 10.5 : 6.7
  const acceleration = player.grounded ? 13 : 5
  player.velocity.x = THREE.MathUtils.damp(player.velocity.x, moving ? direction.x * speed : 0, acceleration, dt)
  player.velocity.z = THREE.MathUtils.damp(player.velocity.z, moving ? direction.z * speed : 0, acceleration, dt)

  if (input.pressed('Space') && player.grounded) {
    player.velocity.y = 7.2
    player.grounded = false
  }
  player.velocity.y -= 19 * dt
  const previous = player.position.clone()
  player.position.addScaledVector(player.velocity, dt)
  if (player.position.y <= 0) {
    player.position.y = 0
    player.velocity.y = 0
    player.grounded = true
  }
  resolveBuildingCollision(player.position, 0.48, world.buildingColliders)
  for (const vehicle of vehicles) {
    const dx = player.position.x - vehicle.mesh.position.x
    const dz = player.position.z - vehicle.mesh.position.z
    const distance = Math.hypot(dx, dz)
    if (distance < 1.8) {
      if (distance > 0.001) {
        player.position.x = vehicle.mesh.position.x + dx / distance * 1.8
        player.position.z = vehicle.mesh.position.z + dz / distance * 1.8
      } else {
        player.position.x = previous.x
        player.position.z = previous.z
      }
    }
  }
  if (moving) {
    const targetYaw = Math.atan2(-direction.x, -direction.z)
    let difference = targetYaw - player.yaw
    difference = Math.atan2(Math.sin(difference), Math.cos(difference))
    player.yaw += difference * (1 - Math.exp(-12 * dt))
    player.mesh.rotation.y = player.yaw
  }
  player.mesh.position.x = player.position.x
  player.mesh.position.z = player.position.z
  updateHumanoid(player, dt, moving ? (sprinting ? 1 : 0.7) : 0)
}
