import type { Life } from './life'

export function petNames(canvas: HTMLCanvasElement, life: Life) {
  const label = document.createElement('span')
  label.className = 'pet-name'
  label.hidden = true
  canvas.parentElement!.append(label)
  let hovered: { x: number; y: number } | undefined
  let tapped: ReturnType<Life['petAt']>
  let timeout = 0

  function update() {
    const pet = hovered ? life.petAt(hovered.x, hovered.y) : tapped
    label.hidden = !pet
    if (!pet) return
    if (label.textContent !== pet.name) label.textContent = pet.name
    const top = pet.y - pet.s * (2.15 + pet.hop - 0.68 * pet.rest)
    label.style.transform = `translate(${pet.x}px, ${top}px) translate(-50%, -100%)`
  }
  function point(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      if (event.type !== 'pointerdown') return
      hovered = undefined
      tapped = life.petAt(event.offsetX, event.offsetY)
      clearTimeout(timeout)
      timeout = window.setTimeout(() => {
        tapped = undefined
        update()
      }, 2200)
    } else {
      tapped = undefined
      hovered = { x: event.offsetX, y: event.offsetY }
    }
    update()
  }
  function leave() {
    hovered = undefined
    update()
  }
  canvas.addEventListener('pointermove', point)
  canvas.addEventListener('pointerdown', point)
  canvas.addEventListener('pointerleave', leave)
  return {
    update,
    dispose() {
      clearTimeout(timeout)
      canvas.removeEventListener('pointermove', point)
      canvas.removeEventListener('pointerdown', point)
      canvas.removeEventListener('pointerleave', leave)
      label.remove()
    },
  }
}
