import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'

export type Point = [number, number, number]
const cube = new BoxGeometry().toNonIndexed()
const rock = new DodecahedronGeometry(1)
const columns = new Map<string, BufferGeometry>()

// Bake transformed triangles into one vertex-coloured draw per material.
export class Batch {
  private vertices: number[] = []
  private colors: number[] = []
  private v = new Vector3()
  private color = new Color()
  private seed = 497
  random() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }
  triangle(a: Point, b: Point, c: Point, tint: string) {
    this.vertices.push(...a, ...b, ...c)
    const { r, g, b: blue } = this.color.set(tint)
    for (let j = 0; j < 3; j++) this.colors.push(r, g, blue)
  }
  private add(shape: BufferGeometry, center: Point, size: Point, tint: string, rotation: Point) {
    const matrix = new Matrix4().compose(
      new Vector3(...center),
      new Quaternion().setFromEuler(new Euler(...rotation, 'YXZ')),
      new Vector3(...size),
    )
    const pos = shape.getAttribute('position')
    const { r, g, b } = this.color.set(tint)
    for (let j = 0; j < pos.count; j++) {
      const v = this.v.fromBufferAttribute(pos, j).applyMatrix4(matrix)
      this.vertices.push(v.x, v.y, v.z)
      this.colors.push(r, g, b)
    }
  }
  box(center: Point, size: Point, tint: string, rotation: Point = [0, 0, 0]) {
    this.add(cube, center, size, tint, rotation)
  }
  stone(center: Point, size: Point, tint: string, tilt = 0) {
    this.add(rock, center, size, tint, [0, this.random() * 6, tilt])
  }
  column(center: Point, r: number, h: number, tint: string, top = 1, n = 8, tilt = 0) {
    const key = top + '-' + n
    if (!columns.has(key)) columns.set(key, new CylinderGeometry(top, 1, 1, n).toNonIndexed())
    this.add(columns.get(key)!, center, [r, h, r], tint, [0, 0, tilt])
  }
  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    return g
  }
}
