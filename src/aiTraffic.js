import * as THREE from 'three'
import { createHumanoid, updateHumanoid } from './humanoid.js'
import { createVehicle, updatePoliceVehicle } from './vehicle.js'

const vacationColors = ['#ef8c81', '#56bfb5', '#e7ca72', '#8074a8', '#edae65', '#63a6b0', '#db8eac', '#d2d7be']

function makeSidewalkLoop(centerX, centerZ) {
  const offset = 17
  return [
    new THREE.Vector3(centerX - offset, 0, centerZ - offset),
    new THREE.Vector3(centerX + offset, 0, centerZ - offset),
    new THREE.Vector3(centerX + offset, 0, centerZ + offset),
    new THREE.Vector3(centerX - offset, 0, centerZ + offset),
  ]
}

export function createAiTraffic(scene, world) {
  const sidewalkLoops = [
    makeSidewalkLoop(-81, -81),
    makeSidewalkLoop(-27, -27),
    makeSidewalkLoop(27, 27),
    makeSidewalkLoop(81, 81),
  ]
  const pedestrians = Array.from({ length: 8 }, (_, index) => {
    const route = sidewalkLoops[Math.floor(index / 2)]
    const waypoint = index % 2 ? 2 : 0
    const start = route[waypoint].clone()
    const person = createHumanoid(
      scene,
      start,
      vacationColors[index],
      'pedestrian',
    )
    return {
      ...person,
      route,
      waypoint: (waypoint + 1) % route.length,
      walkSpeed: 1.15 + (index % 3) * 0.15,
      alive: true,
      wantedCooldown: 0,
    }
  })
  const trafficCars = [
    {
      vehicle: createVehicle(scene, new THREE.Vector3(-112, 0, -112), '#f2cc60', -Math.PI / 2, 'classic'),
      route: [new THREE.Vector3(-112, 0, -112), new THREE.Vector3(112, 0, -112), new THREE.Vector3(112, 0, 112), new THREE.Vector3(-112, 0, 112)],
      waypoint: 1,
      cruiseSpeed: 8.2,
      cooldown: 0,
    },
    {
      vehicle: createVehicle(scene, new THREE.Vector3(104, 0, 60), '#f28f86', 0, 'convertible'),
      route: [new THREE.Vector3(-104, 0, 104), new THREE.Vector3(104, 0, 104), new THREE.Vector3(104, 0, -104), new THREE.Vector3(-104, 0, -104)],
      waypoint: 2,
      cruiseSpeed: 7.3,
      cooldown: 0,
    },
    {
      vehicle: createVehicle(scene, new THREE.Vector3(-58, 0, -20), '#61a4dc', 0, 'supercar'),
      route: [new THREE.Vector3(-58, 0, -58), new THREE.Vector3(58, 0, -58), new THREE.Vector3(58, 0, 58), new THREE.Vector3(-58, 0, 58)],
      waypoint: 0,
      cruiseSpeed: 9.1,
      cooldown: 0,
    },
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
      let destination = traffic.route[traffic.waypoint]
      let dx = destination.x - car.mesh.position.x
      let dz = destination.z - car.mesh.position.z
      let distance = Math.hypot(dx, dz)
      if (distance < 4) {
        traffic.waypoint = (traffic.waypoint + 1) % traffic.route.length
        destination = traffic.route[traffic.waypoint]
        dx = destination.x - car.mesh.position.x
        dz = destination.z - car.mesh.position.z
        distance = Math.hypot(dx, dz)
      }
      const desiredYaw = Math.atan2(-dx, -dz)
      const angle = Math.atan2(
        Math.sin(desiredYaw - car.mesh.rotation.y),
        Math.cos(desiredYaw - car.mesh.rotation.y),
      )
      car.mesh.rotation.y += THREE.MathUtils.clamp(angle, -1.7 * dt, 1.7 * dt)
      const targetSpeed = traffic.cruiseSpeed * (Math.abs(angle) > 0.55 ? 0.62 : 1)
      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, 2.4, dt)
      car.velocity.set(-Math.sin(car.mesh.rotation.y), 0, -Math.cos(car.mesh.rotation.y))
      car.mesh.position.addScaledVector(car.velocity, car.speed * dt)
      for (const wheel of car.wheels) wheel.rotation.x += car.speed * dt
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
      const destination = person.route[person.waypoint]
      const deltaX = destination.x - person.position.x
      const deltaZ = destination.z - person.position.z
      const distance = Math.hypot(deltaX, deltaZ)
      if (distance < 0.35) {
        person.waypoint = (person.waypoint + 1) % person.route.length
        continue
      }
      const step = Math.min(distance, person.walkSpeed * dt)
      person.position.x += (deltaX / distance) * step
      person.position.z += (deltaZ / distance) * step
      person.mesh.position.x = person.position.x
      person.mesh.position.z = person.position.z
      person.mesh.rotation.y = Math.atan2(-deltaX, -deltaZ)
      updateHumanoid(person, dt, 0.78)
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
