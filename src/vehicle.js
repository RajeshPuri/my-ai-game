import * as THREE from 'three'

const wheelPositions = [
  [-0.98, 0.42, -1.28], [0.98, 0.42, -1.28],
  [-0.98, 0.42, 1.28], [0.98, 0.42, 1.28],
]

export function createVehicle(scene, position, color, yaw = 0, style = 'classic') {
  const police = style === 'police'
  const mesh = new THREE.Group()
  const paint = new THREE.MeshPhysicalMaterial({
    color: police ? '#f0eee3' : color,
    roughness: 0.26,
    metalness: 0.32,
    clearcoat: 0.94,
    clearcoatRoughness: 0.15,
    flatShading: true,
  })
  const dark = new THREE.MeshStandardMaterial({ color: '#202e39', roughness: 0.38, metalness: 0.22, flatShading: true })
  const glass = new THREE.MeshPhysicalMaterial({ color: '#315b6d', roughness: 0.16, metalness: 0.18, clearcoat: 0.75 })
  const headlightMaterial = new THREE.MeshStandardMaterial({ color: '#fff2ce', emissive: '#ffcb75', emissiveIntensity: 2 })
  const tailMaterial = new THREE.MeshStandardMaterial({ color: '#f35372', emissive: '#f11d5b', emissiveIntensity: 1.3 })
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 4.35), paint)
  body.position.y = 0.68
  body.castShadow = true
  mesh.add(body)

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.03, style === 'supercar' ? 0.2 : 0.28, 1.35), paint)
  hood.position.set(0, 0.99, -1.43)
  mesh.add(hood)
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 0.85), paint)
  rearDeck.position.set(0, 0.98, 1.55)
  mesh.add(rearDeck)

  if (style === 'convertible') {
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.52, 0.09), glass)
    windshield.position.set(0, 1.17, -0.5)
    windshield.rotation.x = -0.2
    const rearScreen = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.09), glass)
    rearScreen.position.set(0, 1.13, 0.78)
    rearScreen.rotation.x = 0.28
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.35, 0.82), dark)
    seat.position.set(0, 1.02, 0.2)
    mesh.add(windshield, rearScreen, seat)
  } else {
    const cabinSize = style === 'supercar' ? [1.58, 0.64, 1.8] : [1.7, 0.78, 2.08]
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(...cabinSize), glass)
    cabin.position.set(0, style === 'supercar' ? 1.2 : 1.31, 0.05)
    cabin.castShadow = true
    mesh.add(cabin)
  }

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.2, 0.18), dark)
  bumper.position.set(0, 0.46, -2.2)
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.2, 0.035), dark)
  grille.position.set(0, 0.69, -2.205)
  mesh.add(bumper, grille)
  if (style === 'supercar') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.32), paint)
    spoiler.position.set(0, 1.32, 1.92)
    const supports = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.12), dark)
    supports.position.set(0, 1.15, 1.92)
    mesh.add(spoiler, supports)
  }
  if (police) {
    const sideStripe = new THREE.MeshStandardMaterial({ color: '#174a7a', emissive: '#062b54', emissiveIntensity: 0.2, flatShading: true })
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 1.5), sideStripe)
      stripe.position.set(side * 1.12, 0.76, 0.25)
      mesh.add(stripe)
    }
  }

  const wheels = []
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: '#22252b', roughness: 0.94 })
  const rimMaterial = new THREE.MeshStandardMaterial({ color: '#c4b8a4', roughness: 0.38, metalness: 0.72, flatShading: true })
  for (const [x, y, z] of wheelPositions) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), wheelMaterial)
    wheel.rotation.z = Math.PI / 2
    wheel.position.set(x, y, z)
    wheel.castShadow = true
    mesh.add(wheel)
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.31, 8), rimMaterial)
    rim.rotation.z = Math.PI / 2
    rim.position.copy(wheel.position)
    mesh.add(rim)
    wheels.push(wheel)
  }

  for (const side of [-1, 1]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.11), headlightMaterial)
    headlight.position.set(side * 0.68, 0.78, -2.19)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.1), tailMaterial)
    tail.position.set(side * 0.7, 0.75, 2.19)
    mesh.add(headlight, tail)
  }

  let siren = null
  if (police) {
    const lightbar = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.36), dark)
    lightbar.position.set(0, 1.82, 0.1)
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff354f' }))
    const blue = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#45b9ff' }))
    red.position.set(-0.38, 1.91, 0.1)
    blue.position.set(0.38, 1.91, 0.1)
    mesh.add(lightbar, red, blue)
    siren = { red, blue }
  }

  mesh.position.copy(position)
  mesh.rotation.y = yaw
  mesh.traverse((part) => {
    if (part.isMesh) part.receiveShadow = true
  })
  scene.add(mesh)
  return { mesh, wheels, velocity: new THREE.Vector3(), speed: 0, steering: 0, police, siren, impactCooldown: 0, style }
}

export function updateVehicle(vehicle, input, dt) {
  const accelerating = input.down('KeyW') || input.down('ArrowUp')
  const braking = input.down('KeyS') || input.down('ArrowDown')
  const steer = Number(input.down('KeyD') || input.down('ArrowRight')) - Number(input.down('KeyA') || input.down('ArrowLeft'))
  const throttle = Number(accelerating) - Number(braking)
  vehicle.speed += throttle * (vehicle.speed < 0 && accelerating || vehicle.speed > 0 && braking ? 18 : 10) * dt
  vehicle.speed *= Math.exp(-(throttle === 0 ? 1.55 : 0.35) * dt)
  vehicle.speed = THREE.MathUtils.clamp(vehicle.speed, -7, 22)
  const steeringAuthority = Math.min(1, Math.abs(vehicle.speed) / 4)
  vehicle.steering = THREE.MathUtils.damp(vehicle.steering, steer, 8, dt)
  vehicle.mesh.rotation.y += vehicle.steering * steeringAuthority * Math.sign(vehicle.speed || 1) * 1.55 * dt

  const direction = new THREE.Vector3(-Math.sin(vehicle.mesh.rotation.y), 0, -Math.cos(vehicle.mesh.rotation.y))
  const lateral = new THREE.Vector3(-direction.z, 0, direction.x)
  vehicle.velocity.addScaledVector(direction, vehicle.speed * 2.1 * dt)
  const forwardSpeed = vehicle.velocity.dot(direction)
  const sideSpeed = vehicle.velocity.dot(lateral)
  const lateralGrip = input.down('Space') ? 1.1 : 4.8
  vehicle.velocity.addScaledVector(lateral, -sideSpeed * Math.min(1, lateralGrip * dt))
  vehicle.velocity.addScaledVector(direction, (vehicle.speed * 2.1 - forwardSpeed) * Math.min(1, 2.5 * dt))
  vehicle.mesh.position.addScaledVector(vehicle.velocity, dt)
  vehicle.mesh.position.y = 0
  vehicle.mesh.rotation.z = THREE.MathUtils.damp(vehicle.mesh.rotation.z, -vehicle.steering * Math.min(0.12, Math.abs(vehicle.speed) * 0.006), 5, dt)
  vehicle.mesh.rotation.x = THREE.MathUtils.damp(vehicle.mesh.rotation.x, braking ? 0.035 : accelerating ? -0.025 : 0, 5, dt)
  for (const wheel of vehicle.wheels) wheel.rotation.x += vehicle.speed * dt
}

export function updatePoliceVehicle(vehicle, target, dt) {
  const dx = target.x - vehicle.mesh.position.x
  const dz = target.z - vehicle.mesh.position.z
  const targetYaw = Math.atan2(-dx, -dz)
  let angle = targetYaw - vehicle.mesh.rotation.y
  angle = Math.atan2(Math.sin(angle), Math.cos(angle))
  vehicle.mesh.rotation.y += THREE.MathUtils.clamp(angle, -2.2 * dt, 2.2 * dt)
  const distance = Math.hypot(dx, dz)
  vehicle.speed = THREE.MathUtils.damp(vehicle.speed, distance > 7 ? 10 : 4, 1.6, dt)
  vehicle.velocity.set(-Math.sin(vehicle.mesh.rotation.y) * vehicle.speed, 0, -Math.cos(vehicle.mesh.rotation.y) * vehicle.speed)
  vehicle.mesh.position.addScaledVector(vehicle.velocity, dt)
  vehicle.mesh.rotation.z = THREE.MathUtils.damp(vehicle.mesh.rotation.z, -angle * 0.035, 4, dt)
  if (vehicle.siren) {
    const flash = Math.sin(performance.now() * 0.018) > 0
    vehicle.siren.red.material.color.set(flash ? '#ff304f' : '#571b38')
    vehicle.siren.blue.material.color.set(flash ? '#183753' : '#45b9ff')
  }
}
