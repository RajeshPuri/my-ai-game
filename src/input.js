export function createInput(canvas) {
  const held = new Set()
  const justPressed = new Set()
  let dragging = false
  let previousX = 0
  let previousY = 0
  let lookX = 0
  let lookY = 0

  const onKeyDown = (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault()
    if (!held.has(event.code)) justPressed.add(event.code)
    held.add(event.code)
  }
  const onKeyUp = (event) => held.delete(event.code)
  const onBlur = () => {
    held.clear()
    justPressed.clear()
  }
  const onPointerDown = (event) => {
    dragging = true
    previousX = event.clientX
    previousY = event.clientY
    canvas.setPointerCapture?.(event.pointerId)
  }
  const onPointerMove = (event) => {
    if (!dragging) return
    lookX += event.clientX - previousX
    lookY += event.clientY - previousY
    previousX = event.clientX
    previousY = event.clientY
  }
  const onPointerUp = () => { dragging = false }
  const onContextMenu = (event) => event.preventDefault()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('contextmenu', onContextMenu)

  return {
    down: (code) => held.has(code),
    pressed(code) {
      const pressed = justPressed.has(code)
      justPressed.delete(code)
      return pressed
    },
    consumeLookX() { const value = lookX; lookX = 0; return value },
    consumeLookY() { const value = lookY; lookY = 0; return value },
  }
}
