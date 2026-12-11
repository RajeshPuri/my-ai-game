import * as THREE from 'three'

export function createChaseCamera(camera) {
  const state = {
    yaw: 0,
    pitch: 0.26,
    distance: 9.5,
    update(target, dt, speed, input) {
      this.yaw += input.consumeLookX() * 0.003
      this.pitch = THREE.MathUtils.clamp(this.pitch + input.consumeLookY() * 0.002, -0.02, 0.72)
      const desiredDistance = 9.5 + Math.min(speed * 0.09, 3.8)
      this.distance = THREE.MathUtils.damp(this.distance, desiredDistance, 3.2, dt)
      const targetPosition = target.mesh.position.clone()
      targetPosition.y += target.police ? 1.5 : 1.9
      const horizontal = Math.cos(this.pitch) * this.distance
      const destination = targetPosition.clone().add(new THREE.Vector3(
        Math.sin(this.yaw) * horizontal,
        Math.sin(this.pitch) * this.distance + 1.4,
        Math.cos(this.yaw) * horizontal,
      ))
      camera.position.lerp(destination, 1 - Math.exp(-5.5 * dt))
      camera.lookAt(targetPosition)
      camera.fov = THREE.MathUtils.damp(camera.fov, 58 + Math.min(speed * 0.45, 10), 3, dt)
      camera.updateProjectionMatrix()
    },
  }
  return state
}
