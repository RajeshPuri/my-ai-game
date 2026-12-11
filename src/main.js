import * as THREE from 'three'
import './style.css'
import { createWorld } from './world.js'
import { createPlayer, updatePlayer } from './humanoid.js'
import { createVehicle, updateVehicle } from './vehicle.js'
import { createChaseCamera } from './camera.js'
import { createInput } from './input.js'
import { createAiTraffic } from './aiTraffic.js'
import { createUI } from './ui.js'

const mount = document.querySelector('#game-canvas')
const scene = new THREE.Scene()
scene.background = new THREE.Color('#c66e91')
scene.fog = new THREE.Fog('#c98ca3', 150, 360)

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 1500)
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12
mount.appendChild(renderer.domElement)

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(900, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = normalize((modelMatrix * vec4(position, 1.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 skyDirection;
      void main() {
        float height = normalize(skyDirection).y;
        float horizon = 1.0 - smoothstep(-0.12, 0.48, height);
        vec3 upperSky = mix(vec3(0.27, 0.23, 0.53), vec3(0.40, 0.39, 0.68), smoothstep(0.25, 0.9, height));
        vec3 sunsetBand = mix(vec3(1.0, 0.43, 0.31), vec3(0.86, 0.43, 0.67), smoothstep(-0.1, 0.35, height));
        vec3 color = mix(upperSky, sunsetBand, horizon);
        vec3 sunDirection = normalize(vec3(-0.48, 0.16, -0.86));
        float sunGlow = pow(max(dot(normalize(skyDirection), sunDirection), 0.0), 48.0);
        color += vec3(0.32, 0.12, 0.07) * sunGlow;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  }),
)
skyDome.frustumCulled = false
scene.add(skyDome)
scene.add(new THREE.HemisphereLight('#dd8bb3', '#42a9aa', 1.9))
const sun = new THREE.DirectionalLight('#ffc09a', 3.4)
sun.position.set(-115, 145, -45)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.left = -150
sun.shadow.camera.right = 150
sun.shadow.camera.top = 150
sun.shadow.camera.bottom = -150
sun.shadow.bias = -0.00015
scene.add(sun)

const world = createWorld(scene)
const player = createPlayer(scene, new THREE.Vector3(-108, 0, -104))
const vehicles = [
  createVehicle(scene, new THREE.Vector3(-103, 0, -94), '#fa4e78', 0, 'supercar'),
  createVehicle(scene, new THREE.Vector3(-54, 0, -108), '#38c4bb', Math.PI / 2, 'convertible'),
  createVehicle(scene, new THREE.Vector3(0, 0, -108), '#f0d95e', Math.PI / 2, 'classic'),
  createVehicle(scene, new THREE.Vector3(54, 0, -108), '#a57bed', Math.PI / 2, 'supercar'),
  createVehicle(scene, new THREE.Vector3(108, 0, -108), '#ef8b67', Math.PI / 2, 'convertible'),
]
const chaseCamera = createChaseCamera(camera)
const input = createInput(renderer.domElement)
const ui = createUI(mount)
const traffic = createAiTraffic(scene, world)

let activeVehicle = null
let transition = null
let cash = 0
let checkpointIndex = 0
const checkpointSpots = [
  new THREE.Vector3(108, 0, -108),
  new THREE.Vector3(108, 0, -54),
  new THREE.Vector3(108, 0, 0),
  new THREE.Vector3(108, 0, 54),
  new THREE.Vector3(108, 0, 108),
]
const checkpoint = new THREE.Group()
const checkpointRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.4, 0.24, 8, 28),
  new THREE.MeshStandardMaterial({ color: '#ff57ce', emissive: '#fa2ac0', emissiveIntensity: 2.5, roughness: 0.28 }),
)
checkpointRing.rotation.x = Math.PI / 2
checkpoint.add(checkpointRing)
const checkpointCore = new THREE.Mesh(
  new THREE.CylinderGeometry(0.7, 0.7, 3.8, 8, 1, true),
  new THREE.MeshBasicMaterial({ color: '#4ff5ea', transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
)
checkpointCore.position.y = 1.8
checkpoint.add(checkpointCore)
scene.add(checkpoint)
const setCheckpoint = () => {
  checkpoint.position.copy(checkpointSpots[checkpointIndex % checkpointSpots.length])
}
setCheckpoint()

const clock = new THREE.Clock()
let elapsed = 0
const forward = new THREE.Vector3()
const right = new THREE.Vector3()
const desiredDirection = new THREE.Vector3()
const vehicleSize = new THREE.Vector3(2.2, 1.5, 4.35)

function resolveVehicleCollision(vehicle, previousPosition, hitProps = true) {
  const halfWidth = vehicleSize.x * 0.5
  const halfLength = vehicleSize.z * 0.5
  const candidates = hitProps ? [...world.buildingColliders, ...world.propColliders] : world.buildingColliders
  for (const obstacle of candidates) {
    if (circleBoxOverlap(vehicle.mesh.position.x, vehicle.mesh.position.z, halfWidth, halfLength, vehicle.mesh.rotation.y, obstacle)) {
      vehicle.mesh.position.copy(previousPosition)
      vehicle.speed *= obstacle.type === 'prop' ? -0.24 : -0.18
      vehicle.velocity.multiplyScalar(-0.2)
      return obstacle.type === 'prop' ? obstacle : null
    }
  }
  return null
}

function circleBoxOverlap(x, z, halfWidth, halfLength, yaw, box) {
  const dx = x - (box.minX + box.maxX) * 0.5
  const dz = z - (box.minZ + box.maxZ) * 0.5
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const localX = Math.abs(dx * c - dz * s)
  const localZ = Math.abs(dx * s + dz * c)
  return localX < halfWidth + (box.maxX - box.minX) * 0.5
    && localZ < halfLength + (box.maxZ - box.minZ) * 0.5
}

function vehiclesOverlap(first, second) {
  const firstYaw = first.mesh.rotation.y
  const secondYaw = second.mesh.rotation.y
  const firstHalfX = Math.abs(Math.cos(firstYaw)) * 1.1 + Math.abs(Math.sin(firstYaw)) * 2.175
  const firstHalfZ = Math.abs(Math.sin(firstYaw)) * 1.1 + Math.abs(Math.cos(firstYaw)) * 2.175
  const secondHalfX = Math.abs(Math.cos(secondYaw)) * 1.1 + Math.abs(Math.sin(secondYaw)) * 2.175
  const secondHalfZ = Math.abs(Math.sin(secondYaw)) * 1.1 + Math.abs(Math.cos(secondYaw)) * 2.175
  return Math.abs(first.mesh.position.x - second.mesh.position.x) < firstHalfX + secondHalfX
    && Math.abs(first.mesh.position.z - second.mesh.position.z) < firstHalfZ + secondHalfZ
}

function enterOrExitVehicle() {
  if (transition) return
  if (activeVehicle) {
    const side = new THREE.Vector3(1.7, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), activeVehicle.mesh.rotation.y)
    const exitPosition = activeVehicle.mesh.position.clone().add(side)
    if (world.isPositionBlocked(exitPosition.x, exitPosition.z, 0.7)) return
    activeVehicle = null
    player.position.copy(exitPosition)
    player.velocity.set(0, 0, 0)
    player.mesh.visible = true
    player.mesh.scale.setScalar(0)
    transition = { type: 'exit', elapsed: 0, start: exitPosition.clone(), target: exitPosition }
    return
  }
  let closest = null
  let distance = 4.2
  for (const vehicle of vehicles) {
    const candidateDistance = player.position.distanceTo(vehicle.mesh.position)
    if (candidateDistance < distance) {
      closest = vehicle
      distance = candidateDistance
    }
  }
  if (!closest) return
  const side = new THREE.Vector3(1.7, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), closest.mesh.rotation.y)
  const target = closest.mesh.position.clone().add(side)
  transition = { type: 'enter', elapsed: 0, vehicle: closest, start: player.position.clone(), target }
}

function updateTransition(dt) {
  if (!transition) return
  transition.elapsed = Math.min(0.24, transition.elapsed + dt)
  const progress = transition.elapsed / 0.24
  if (transition.type === 'enter') {
    player.position.lerpVectors(transition.start, transition.target, progress)
    player.mesh.scale.setScalar(1 - progress)
  } else {
    player.mesh.scale.setScalar(progress)
  }
  player.mesh.position.copy(player.position)
  if (progress < 1) return
  if (transition.type === 'enter') {
    activeVehicle = transition.vehicle
    player.mesh.visible = false
  } else {
    player.mesh.scale.setScalar(1)
  }
  transition = null
}

function updateCheckpoint(dt) {
  checkpoint.rotation.y += dt * 0.75
  const pulse = 1 + Math.sin(elapsed * 3.2) * 0.08
  checkpoint.scale.setScalar(pulse)
  const position = activeVehicle ? activeVehicle.mesh.position : player.position
  if (position.distanceTo(checkpoint.position) < 3.3) {
    cash += 250
    checkpointIndex += 1
    setCheckpoint()
    ui.notify('CHECKPOINT CLEARED  +$250')
  }
}

function update(dt) {
  elapsed += dt
  if (input.pressed('KeyE') && !transition) enterOrExitVehicle()
  updateTransition(dt)

  if (input.pressed('KeyR')) {
    transition = null
    player.mesh.visible = !activeVehicle
    player.mesh.scale.setScalar(1)
    if (activeVehicle) {
      activeVehicle.mesh.position.set(-103, 0, -94)
      activeVehicle.mesh.rotation.y = 0
      activeVehicle.speed = 0
      activeVehicle.velocity.set(0, 0, 0)
      player.position.set(-108, 0, -104)
    } else {
      player.position.set(-108, 0, -104)
    }
    player.velocity.set(0, 0, 0)
  }

  if (activeVehicle) {
    const previousPosition = activeVehicle.mesh.position.clone()
    updateVehicle(activeVehicle, input, dt)
    const hit = resolveVehicleCollision(activeVehicle, previousPosition)
    if (hit) traffic.raiseWanted('property')
    for (const other of vehicles) {
      if (other === activeVehicle) continue
      if (vehiclesOverlap(activeVehicle, other)) {
        activeVehicle.mesh.position.copy(previousPosition)
        activeVehicle.speed *= -0.2
        activeVehicle.velocity.multiplyScalar(-0.2)
        traffic.raiseWanted('traffic')
        break
      }
    }
    if (traffic.checkTrafficCollision(activeVehicle, () => traffic.raiseWanted('traffic'), true)) {
      activeVehicle.mesh.position.copy(previousPosition)
      activeVehicle.speed *= -0.2
      activeVehicle.velocity.multiplyScalar(-0.2)
    }
    traffic.checkPedestrianHits(activeVehicle, () => traffic.raiseWanted('pedestrian'), true)
    player.position.copy(activeVehicle.mesh.position)
  } else if (!transition) {
    desiredDirection.set(0, 0, 0)
    forward.set(-Math.sin(chaseCamera.yaw), 0, -Math.cos(chaseCamera.yaw))
    right.set(-forward.z, 0, forward.x)
    if (input.down('KeyW') || input.down('ArrowUp')) desiredDirection.add(forward)
    if (input.down('KeyS') || input.down('ArrowDown')) desiredDirection.sub(forward)
    if (input.down('KeyD') || input.down('ArrowRight')) desiredDirection.add(right)
    if (input.down('KeyA') || input.down('ArrowLeft')) desiredDirection.sub(right)
    updatePlayer(player, desiredDirection, input, dt, world, vehicles)
    traffic.checkPedestrianHits({ mesh: { position: player.position } }, () => traffic.raiseWanted('pedestrian'))
    traffic.checkTrafficCollision({ mesh: { position: player.position } }, () => traffic.raiseWanted('traffic'))
  }

  traffic.update(dt, activeVehicle?.mesh.position ?? player.position)
  updateCheckpoint(dt)
  const target = activeVehicle ?? player
  const speed = activeVehicle ? Math.abs(activeVehicle.speed) : player.velocity.length()
  chaseCamera.update(target, dt, speed, input)
  const nearVehicle = !activeVehicle && vehicles.some((vehicle) => player.position.distanceTo(vehicle.mesh.position) < 4.2)
  ui.update({
    cash,
    vehicle: activeVehicle,
    nearVehicle,
    wanted: traffic.wanted,
    escape: traffic.escapeProgress,
    position: activeVehicle?.mesh.position ?? player.position,
    checkpoint: checkpoint.position,
    speed,
    cameraYaw: chaseCamera.yaw,
    vehicles: [...vehicles, ...traffic.trafficCars],
    police: traffic.police,
  })
}

function frame() {
  requestAnimationFrame(frame)
  const dt = Math.min(clock.getDelta(), 0.05)
  update(dt)
  renderer.render(scene, camera)
}

function resize() {
  const width = Math.max(1, mount.clientWidth)
  const height = Math.max(1, mount.clientHeight)
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

window.addEventListener('resize', resize)
resize()
frame()
