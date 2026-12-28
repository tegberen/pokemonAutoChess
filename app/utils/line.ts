// long enough to cross the whole board on a diagonal
const LINE_REACH = 12

export function getEndOfLineThrough(
  from: { x: number; y: number },
  target: { x: number; y: number }
) {
  const angle = Math.atan2(target.y - from.y, target.x - from.x)
  return {
    x: Math.round(from.x + LINE_REACH * Math.cos(angle)),
    y: Math.round(from.y + LINE_REACH * Math.sin(angle))
  }
}

// supercover line algorithm from https://www.redblobgames.com/grids/line-drawing.html
export function getCoordinatesOnLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number
) {
  const coordinates = [{ x: x0, y: y0 }]
  const dx = x1 - x0,
    dy = y1 - y0
  const nx = Math.abs(dx),
    ny = Math.abs(dy)
  const sign_x = Math.sign(dx),
    sign_y = Math.sign(dy)

  let x = x0,
    y = y0
  for (let ix = 0, iy = 0; ix < nx || iy < ny; ) {
    const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx
    if (decision === 0) {
      // next step is diagonal
      x += sign_x
      y += sign_y
      ix++
      iy++
    } else if (decision < 0) {
      // next step is horizontal
      x += sign_x
      ix++
    } else {
      // next step is vertical
      y += sign_y
      iy++
    }
    coordinates.push({ x, y })
  }

  return coordinates
}
