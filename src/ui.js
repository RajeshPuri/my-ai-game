function roundRect(context, x, y, width, height, radius) {
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
}

export function createUI(container) {
  const hud = document.createElement('div')
  hud.className = 'hud'
  hud.innerHTML = `
    <div class="hud-brand"><span class="brand-mark">NC</span><div><strong>NEON COAST</strong><small>OCEAN DRIVE • 1986</small></div></div>
    <div class="radar-frame"><canvas id="radar" width="144" height="144" aria-label="City radar"></canvas></div>
    <div class="hud-top-right">
      <div class="cash-box"><small>$ CASH</small><strong id="cash">$00000</strong></div>
      <div class="wanted-box"><small>WANTED</small><div id="stars" aria-label="No wanted level">☆☆☆</div></div>
    </div>
    <div class="mission"><span class="mission-pulse"></span><div><small>NEON RUN</small><strong>CHECKPOINT</strong><span id="mission-distance">Find the glowing marker</span></div><span id="mission-arrow">↑</span></div>
    <div class="speed-box"><span id="mode-label">ON FOOT</span><strong id="speed">0</strong><small>MPH</small></div>
    <div class="escape-box" id="escape-box"><small>SHAKE THE COPS</small><div class="escape-track"><i id="escape-progress"></i></div></div>
    <div class="prompt" id="prompt"></div>
    <div class="toast" id="toast"></div>
    <div class="hint"><kbd>WASD</kbd> MOVE <kbd>SHIFT</kbd> RUN <kbd>SPACE</kbd> JUMP / DRIFT <kbd>E</kbd> ENTER / EXIT <kbd>R</kbd> RESET <span>DRAG TO LOOK</span></div>
  `
  container.appendChild(hud)
  const radar = hud.querySelector('#radar')
  const radarContext = radar.getContext('2d')
  const cash = hud.querySelector('#cash')
  const stars = hud.querySelector('#stars')
  const mission = hud.querySelector('#mission-distance')
  const arrow = hud.querySelector('#mission-arrow')
  const mode = hud.querySelector('#mode-label')
  const speed = hud.querySelector('#speed')
  const prompt = hud.querySelector('#prompt')
  const toast = hud.querySelector('#toast')
  const escapeBox = hud.querySelector('#escape-box')
  const escapeProgress = hud.querySelector('#escape-progress')
  let toastTimer = 0

  function drawRadar(position, checkpoint, vehicles, cameraYaw, activeVehicle, police) {
    const context = radarContext
    const width = radar.width
    const height = radar.height
    const scale = (width - 20) / 300
    const project = (x, z) => [10 + (x + 150) * scale, 10 + (150 - z) * scale]
    context.clearRect(0, 0, width, height)
    roundRect(context, 0, 0, width, height, 12)
    context.fillStyle = 'rgba(20, 27, 45, 0.88)'
    context.fill()
    context.save()
    context.beginPath()
    context.arc(width / 2, height / 2, width / 2 - 5, 0, Math.PI * 2)
    context.clip()
    context.fillStyle = '#147c91'
    const [waterX] = project(157, 0)
    context.fillRect(waterX, 0, width - waterX, height)
    context.fillStyle = '#dcc28f'
    const [beachX] = project(115, 0)
    context.fillRect(beachX, 0, waterX - beachX, height)
    const [boardwalkX] = project(143, 0)
    context.fillStyle = '#8b634b'
    context.fillRect(boardwalkX - 1, 0, 3, height)
    context.strokeStyle = '#85858c'
    context.lineWidth = Math.max(2, 14 * scale)
    for (const road of [-108, -54, 0, 54, 108]) {
      const [x] = project(road, 0)
      const [, z] = project(0, road)
      context.beginPath()
      context.moveTo(x, 6)
      context.lineTo(x, height - 6)
      context.stroke()
      context.beginPath()
      context.moveTo(6, z)
      context.lineTo(width - 6, z)
      context.stroke()
    }
    context.fillStyle = '#ff56cb'
    const [targetX, targetY] = project(checkpoint.x, checkpoint.z)
    context.beginPath()
    context.arc(targetX, targetY, 4, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#ffc65e'
    for (const car of vehicles) {
      if (car === activeVehicle || Math.hypot(car.mesh.position.x - position.x, car.mesh.position.z - position.z) > 85) continue
      const [carX, carY] = project(car.mesh.position.x, car.mesh.position.z)
      context.fillRect(carX - 2, carY - 2, 4, 4)
    }
    context.fillStyle = '#ff4b80'
    for (const car of police) {
      const [policeX, policeY] = project(car.mesh.position.x, car.mesh.position.z)
      context.fillRect(policeX - 2.5, policeY - 2.5, 5, 5)
    }
    const [playerX, playerY] = project(position.x, position.z)
    context.save()
    context.translate(playerX, playerY)
    context.rotate(-cameraYaw)
    context.fillStyle = '#62fff0'
    context.beginPath()
    context.moveTo(0, -7)
    context.lineTo(5, 5)
    context.lineTo(0, 3)
    context.lineTo(-5, 5)
    context.closePath()
    context.fill()
    context.restore()
    context.restore()
    context.strokeStyle = 'rgba(105, 255, 242, 0.75)'
    context.lineWidth = 2
    context.beginPath()
    context.arc(width / 2, height / 2, width / 2 - 5, 0, Math.PI * 2)
    context.stroke()
  }

  return {
    update({ cash: amount, vehicle, nearVehicle, wanted, escape, position, checkpoint, speed: velocity, cameraYaw, vehicles, police }) {
      cash.textContent = `$${String(amount).padStart(5, '0')}`
      stars.textContent = `${'★'.repeat(wanted)}${'☆'.repeat(3 - wanted)}`
      stars.classList.toggle('active', wanted > 0)
      stars.setAttribute('aria-label', `${wanted} wanted stars`)
      mode.textContent = vehicle ? 'IN VEHICLE' : 'ON FOOT'
      speed.textContent = String(Math.round(vehicle ? velocity * 2.2 : 0)).padStart(2, '0')
      const dx = checkpoint.x - position.x
      const dz = checkpoint.z - position.z
      mission.textContent = `${Math.round(Math.hypot(dx, dz))}M TO BEACON`
      arrow.style.transform = `rotate(${Math.atan2(dx, -dz) - cameraYaw}rad)`
      escapeBox.classList.toggle('visible', wanted > 0)
      escapeProgress.style.width = `${escape * 100}%`
      if (vehicle) {
        prompt.textContent = 'E  EXIT RIDE'
        prompt.classList.add('visible')
      } else if (nearVehicle) {
        prompt.textContent = 'E  GET IN'
        prompt.classList.add('visible')
      } else {
        prompt.classList.remove('visible')
      }
      drawRadar(position, checkpoint, vehicles, cameraYaw, vehicle, police)
    },
    notify(message) {
      toast.textContent = message
      toast.classList.add('visible')
      window.clearTimeout(toastTimer)
      toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 1800)
    },
  }
}
