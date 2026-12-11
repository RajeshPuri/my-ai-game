import * as THREE from 'three'
import { createHumanoid, updateHumanoid } from './humanoid.js'
import { createVehicle, updatePoliceVehicle } from './vehicle.js'

const sidewalkWalkers = [
  { x: -59.5, z: -82, axis: 'z' },
  { x: -48.5, z: -24, axis: 'z' },
  { x: -5.5, z: 31, axis: 'z' },
  { x: 5.5, z: 92, axis: 'z' },
  { x: 48.5, z: -48, axis: 'z' },
  { x: 59.5, z: 56, axis: 'z' },
  { x: 81, z: -48.5, axis: 'x' },
  { x: 28, z: 59.5, axis: 'x' },
]
const vacationColors = ['#ef8c81', '#56bfb5', '#e7ca72', '#8074a8', '#edae65', '#63a6b0', '#db8eac', '#d2d7be']

export function createAiTraffic(scene, world) {
  const pedestrians = sidewalkWalkers.map((walker, index) => {
    const person = createHumanoid(
      scene,
      new THREE.Vector3(walker.x, 0, walker.z),
      vacationColors[index],
      'pedestrian',
    )
    return {
      ...person,
      homeX: walker.x,
      homeZ: walker.z,
      walkAxis: walker.axis,
      phase: index * 1.7,
      alive: true,
      wantedCooldown: 0,
    }
  })
  const trafficCars = [
    { vehicle: createVehicle(scene, new THREE.Vector3(105, 0, -54), '#f2cc60', Math.PI / 2, 'classic'), axis: 'x', speed: 7.4, cooldown: 0 },
    { vehicle: createVehicle(scene, new THREE.Vector3(54, 0, 105), '#f28f86', 0, 'convertible'), axis: 'z', speed: 6.2, cooldown: 0 },
  ]
  const police = []
  let wanted = 0
  let escapeTime = 0
  let lastIncident = -Infinity

  function spawnPolice(count, target) {
    while (police.length < count) {
      const index = police.length
      const offsets = [new THREE.Vector3(30, 0, -35), new THREE.Vector3(-34, 0, 30)]
      const position = target.clone().add(offsets[index % offsets.length])
      position.x = THREE.MathUtils.clamp(Math.round(position.x / 54) * 54, -108, 108)
      position.z = THREE.MathUtils.clamp(Math.round(position.z / 54) * 54, -108, 108)
      police.push(createVehicle(scene, position, '#e8e9e6', 0, 'police'))
    }
    while (police.length > count) scene.remove(police.pop().mesh)
  }

  function raiseWanted(_reason) {
    const now = performance.now() / 1000
    if (now - lastIncident < 1.8) return
    lastIncident = now
    wanted = Math.min(3, wanted + 1)
    escapeTime = 0
  }

  function checkPedestrianHits(actor, onHit, driving = false) {
    for (const person of pedestrians) {
      if (!person.alive || person.wantedCooldown > 0) continue
      if (person.mesh.position.distanceTo(actor.mesh.position) >= (driving ? 2 : 1.05)) continue
      person.wantedCooldown = driving ? 100 : 2.5
      if (driving) {
        person.alive = false
        person.mesh.visible = false
      }
      onHit()
    }
  }

  function checkTrafficCollision(actor, onHit, driving = false) {
    let hit = false
    for (const traffic of trafficCars) {
      if (traffic.cooldown > 0) continue
      if (traffic.vehicle.mesh.position.distanceTo(actor.mesh.position) > (driving ? 3.2 : 2)) continue
      traffic.cooldown = 2.5
      onHit()
      hit = true
    }
    return hit
  }

  function update(dt, target) {
    for (const traffic of trafficCars) {
      traffic.cooldown = Math.max(0, traffic.cooldown - dt)
      const car = traffic.vehicle
      if (traffic.axis === 'x') {
        car.mesh.position.x -= traffic.speed * dt
        if (car.mesh.position.x < -132) car.mesh.position.x = 132
      } else {
        car.mesh.position.z -= traffic.speed * dt
        if (car.mesh.position.z < -132) car.mesh.position.z = 132
      }
      car.speed = traffic.speed
      for (const wheel of car.wheels) wheel.rotation.x += traffic.speed * dt
    }
    if (wanted > 0) spawnPolice(wanted >= 2 ? 2 : 1, target)
    for (const car of police) {
      const previous = car.mesh.position.clone()
      updatePoliceVehicle(car, target, dt)
      for (const obstacle of world.buildingColliders) {
        if (car.mesh.position.x > obstacle.minX - 1.1 && car.mesh.position.x < obstacle.maxX + 1.1
          && car.mesh.position.z > obstacle.minZ - 2.1 && car.mesh.position.z < obstacle.maxZ + 2.1) {
          car.mesh.position.copy(previous)
          car.speed *= 0.4
          break
        }
      }
    }

    for (const person of pedestrians) {
      if (!person.alive) continue
      person.wantedCooldown = Math.max(0, person.wantedCooldown - dt)
      person.phase += dt * 0.65
      const drift = Math.sin(person.phase) * 1.1
      if (person.walkAxis === 'x') person.position.x = person.homeX + drift
      else person.position.z = person.homeZ + drift
      person.mesh.position.x = person.position.x
      person.mesh.position.z = person.position.z
      const direction = Math.cos(person.phase) > 0 ? 1 : -1
      person.mesh.rotation.y = person.walkAxis === 'x'
        ? direction > 0 ? -Math.PI / 2 : Math.PI / 2
        : direction > 0 ? Math.PI : 0
      updateHumanoid(person, dt, 0.28)
    }

    if (wanted > 0) {
      const nearest = police.reduce((minimum, car) => Math.min(minimum, car.mesh.position.distanceTo(target)), Infinity)
      if (nearest > 50) escapeTime += dt
      else escapeTime = 0
      if (escapeTime >= 10) {
        wanted = Math.max(0, wanted - 1)
        escapeTime = 0
        if (wanted === 0) {
          for (const car of police) scene.remove(car.mesh)
          police.length = 0
        }
      }
    }
  }

  return {
    get wanted() { return wanted },
    get escapeProgress() { return wanted ? Math.min(1, escapeTime / 10) : 0 },
    pedestrians,
    police,
    trafficCars: trafficCars.map((traffic) => traffic.vehicle),
    raiseWanted,
    checkPedestrianHits,
    checkTrafficCollision,
    update,
  }
}
