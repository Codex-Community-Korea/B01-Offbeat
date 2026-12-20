import type { SlotId } from '../shared'

export function ground(x: number, z: number) {
  return (
    0.14 * Math.sin(x * 1.3 + z) * Math.cos(z) +
    0.72 * Math.exp(-((x - 4) ** 2 + (z + 2) ** 2) / 8) +
    0.43 * Math.exp(-((x + 5) ** 2 + (z + 2) ** 2) / 6)
  )
}
const point = (x: number, z: number): [number, number, number] => [x, ground(x, z), z]
export const slots = {
  forest_1: point(-6.4, 0.25),
  forest_2: point(-4.6, 2.1),
  forest_3: point(-3.8, -0.6),
  mine_1: point(3, -0.45),
  mine_2: point(4.94, -0.42),
  well_1: point(0, 0.65),
  market_1: point(2.7, 2.4),
  tower_1: point(6.15, -0.15),
} satisfies Record<SlotId, [number, number, number]>
