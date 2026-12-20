import { Batch, type Point } from './geometry'
import { ground } from './slots'

const timber = '#57383a',
  slate = '#71667a',
  brass = '#c58b4c',
  ember = '#ffcb64'
export function village() {
  const b = new Batch(),
    light = new Batch()
  const rand = () => b.random()
  const choose = (palette: string[]) => palette[Math.floor(rand() * palette.length)]
  // Terraced oval with a cut basalt edge and a broken grassy rim.
  const rings: Point[][] = []
  for (let i = 0; i <= 30; i++) {
    const ring: Point[] = []
    for (let j = 0; j < 88; j++) {
      const angle = (j * Math.PI) / 44
      const radius = (i / 30) * (1 + 0.018 * Math.sin(angle * 9) + 0.013 * Math.sin(angle * 14))
      const x = 8.65 * radius * Math.cos(angle),
        z = 5.35 * radius * Math.sin(angle)
      ring.push([x, ground(x, z), z])
      if (i === 30) {
        const h = 1 + rand()
        b.column(
          [x * 0.973, ground(x, z) - h / 2 - 0.03, z * 0.973],
          0.43 + rand() * 0.17,
          h,
          choose(['#39354a', '#454458', '#303448']),
          0.9,
          6,
        )
      }
    }
    rings.push(ring)
    if (i)
      for (let j = 0; j < 88; j++) {
        const k = (j + 1) % 88,
          prev = rings[i - 1]
        const tint = choose(['#42534e', '#435951', '#3d514e', '#485b51', '#475751'])
        b.triangle(prev[j], ring[k], ring[j], tint)
        b.triangle(prev[j], prev[k], ring[k], tint)
      }
  }
  // Cobbled paths radiate from the central spring.
  for (const [x, z] of [
    [-6, -1],
    [-1.8, -2.6],
    [3.8, -2.3],
    [6.6, -1.6],
    [3.7, 2.9],
    [-2.3, 4.7],
    [-5, 2.7],
  ]) {
    const steps = Math.ceil(Math.hypot(x, z) * 3.8)
    for (let i = 1; i < steps; i++)
      for (const side of [-1, 0, 1]) {
        const t = i / steps,
          a = Math.atan2(x, z)
        const u = x * t + 0.23 * side * Math.cos(a) + rand() * 0.07,
          v = 0.65 + (z - 0.65) * t - 0.23 * side * Math.sin(a) + rand() * 0.07
        b.box(
          [u, ground(u, v) + 0.012, v],
          [0.21, 0.07, 0.23],
          choose(['#927960', '#837164', '#aea083', '#897770']),
          [0, a + rand() * 0.24, 0],
        )
      }
  }
  function fir(x: number, z: number, h: number) {
    const y = ground(x, z)
    b.column([x, y + h * 0.22, z], h * 0.047, h * 0.54, timber, 0.65)
    for (let j = 0; j < 4; j++)
      b.column(
        [x, y + h * (0.38 + j * 0.16), z],
        h * (0.225 - j * 0.036),
        h * 0.45,
        ['#143239', '#195050', '#24635b', '#38816d'][j],
        0,
        7,
        0.06 * Math.sin(x + j),
      )
  }
  for (let i = 0; i < 105; i++) {
    const a = rand() * Math.PI * 2,
      d = 0.82 + rand() * 0.14
    const x = Math.cos(a) * 8.5 * d,
      z = Math.sin(a) * 5.2 * d
    if ((z < -0.9 && (x < -3 || x > 1)) || x < -6.9) fir(x, z, 1 + rand() * 1.95)
    else if (z > 2.7 && Math.abs(x) > 3.5) fir(x, z, 0.45 + rand() * 0.83)
  }
  for (let i = 0; i < 18; i++) fir(-6.4 + rand() * 2.6, -1.4 - rand() * 1.5, 1.5 + rand() * 1.65)
  for (let i = 0; i < 330; i++) {
    const x = rand() * 16 - 8,
      z = rand() * 10 - 5
    const d = (x / 8.6) ** 2 + (z / 5.3) ** 2
    if (d > 0.98 || d < 0.48) continue
    const r = 0.055 + rand() ** 3 * 0.27
    b.stone([x, ground(x, z), z], [r, r * 0.95, r], choose(['#446751', '#677443', '#595966', '#334148']))
    if (i % 4 === 0) b.stone([x, ground(x, z) + r, z], [0.07, 0.08, 0.06], '#d88354')
  }

  function cottage(x: number, z: number, angle: number, roof: string) {
    const y = ground(x, z)
    function beam(
      u: number,
      h: number,
      v: number,
      w: number,
      t: number,
      d: number,
      c: string,
      roll = 0,
      glow = false,
    ) {
      const p: Point = [
        x + u * Math.cos(angle) + v * Math.sin(angle),
        y + h,
        z + v * Math.cos(angle) - u * Math.sin(angle),
      ]
      ;(glow ? light : b).box(p, [w, t, d], c, [0, angle, roll])
    }
    beam(0, 0.45, 0, 1.4, 1.24, 1.32, '#ba8b69')
    beam(0, 0.06, 0, 1.52, 0.34, 1.45, slate)
    for (const s of [-1, 1]) {
      beam(s * 0.66, 0.54, 0.65, 0.1, 1.13, 0.1, timber)
      beam(s * 0.42, 1.42, 0, 1.32, 0.15, 1.74, roof, s * -0.83)
      for (let i = 0; i < 5; i++)
        beam(s * (0.12 + 0.17 * i), 1.85 - i * 0.19, 0, 0.26, 0.06, 1.78, roof, -s * 0.7)
      beam(s * 0.42, 1.42, 0.88, 1.34, 0.1, 0.1, timber, -s * 0.83)
      beam(s * 0.46, 0.65, 0.68, 0.26, 0.36, 0.04, ember, 0, true)
      beam(s * 0.46, 0.65, 0.72, 0.04, 0.4, 0.04, timber)
      beam(s * 0.7, 0.66, 0.05, 0.04, 0.45, 0.35, ember, 0, true)
    }
    for (let i = 0; i < 8; i++) beam(0, 1.06 + i * 0.1, 0.67, 1.38 - i * 0.17, 0.11, 0.08, '#925237')
    beam(0, 1, 0.69, 1.52, 0.1, 0.1, timber)
    beam(0, 0.5, 0.7, 0.42, 0.81, 0.08, timber)
    beam(0, 1.35, 0.74, 0.23, 0.23, 0.04, ember, 0.785, true)
    beam(-0.47, 1.64, -0.34, 0.26, 0.98, 0.27, slate)
    beam(-0.47, 2.12, -0.34, 0.35, 0.12, 0.35, timber)
  }
  cottage(-2.28, -2.62, 0.48, '#933e3e')
  cottage(-0.64, -3.56, -0.37, '#475580')
  cottage(1.02, -2.56, -0.52, '#a64c36')
  cottage(-2.42, 2.26, 0.53, '#535073')
  cottage(5.6, 1.96, -0.64, '#914340')

  // Timber-framed adit, ore seams and rails.
  for (let i = 0; i < 16; i++) {
    const x = 2.45 + rand() * 2.72,
      z = -2 - rand() * 1.53
    b.stone(
      [x, ground(x, z), z],
      [0.88, 0.8 + rand() * 1.35, 0.88],
      choose(['#5b566b', '#47465d', '#797180']),
    )
  }
  const mine = ground(3.78, -1.36)
  b.box([3.78, mine + 0.48, -1.36], [1.32, 1.3, 0.38], '#151423')
  for (const s of [-1, 1]) {
    b.box([3.78 + s * 0.61, mine + 0.53, -1.11], [0.18, 1.52, 0.2], timber, [0, 0, s * 0.1])
    b.box([3.78 + s * 0.25, mine - 0.01, -0.56], [0.06, 0.08, 1.45], slate, [0.28, 0, 0])
    for (let j = 0; j < 3; j++)
      light.column(
        [3.78 + s * (0.82 + j * 0.15), mine + 0.54, -1.31],
        0.13,
        0.46 + j * 0.15,
        '#91caff',
        0,
        5,
        -s * 0.4,
      )
  }
  b.box([3.78, mine + 1.22, -1.1], [1.8, 0.24, 0.26], '#965330')
  // Observatory with an arcaded lantern and gilded needle.
  const tx = 6.24,
    tz = -1.92,
    ty = ground(tx, tz)
  b.column([tx, ty + 1.36, tz], 0.76, 3.14, '#817893', 0.68, 10)
  for (const h of [0.22, 1.48, 2.76, 3.52])
    b.column([tx, ty + h, tz], h === 1.48 ? 0.66 : 0.81, 0.16, '#454059')
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5
    b.column([tx + 0.61 * Math.sin(a), ty + 3.12, tz + 0.61 * Math.cos(a)], 0.064, 0.76, timber)
    if (!(i % 2))
      light.box([tx + 0.65 * Math.sin(a), ty + 1.98, tz + 0.65 * Math.cos(a)], [0.125, 0.43, 0.09], ember, [
        0,
        a,
        0,
      ])
  }
  light.column([tx, ty + 3.15, tz], 0.49, 0.64, '#fca349')
  b.column([tx, ty + 4.28, tz], 0.99, 1.62, '#413568', 0, 10)
  b.column([tx, ty + 5, tz], 0.11, 1, brass, 0)
  light.stone([tx, ty + 5.38, tz], [0.09, 0.09, 0.09], ember)

  // Striped canvas awnings and stacked fruit.
  for (const x of [1.68, 3.75]) {
    const z = x < 2 ? 1.56 : 1.76,
      y = ground(x, z)
    b.box([x, y + 0.21, z], [1.5, 0.55, 0.65], timber)
    for (const s of [-1, 1]) b.column([x + s * 0.68, y + 0.58, z], 0.047, 1.4, brass)
    for (let j = 0; j < 9; j++) {
      const u = x + (j - 4) * 0.18,
        c = j % 2 ? '#ffe1a0' : x < 2 ? '#bd3643' : '#447886'
      b.box([u, y + 1.18, z], [0.18, 0.07, 1.16], c, [0.28, 0, 0])
      b.box([u, y + 0.96, z + 0.54], [0.18, 0.19, 0.06], c)
      b.stone([u, y + 0.53, z + 0.2], [0.095, 0.1, 0.1], j % 2 ? '#e17632' : '#c4ac32')
    }
  }
  const wy = ground(0, 0.65)
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7
    b.box(
      [0.64 * Math.sin(a), wy + 0.21, 0.65 + 0.64 * Math.cos(a)],
      [0.284, 0.55, 0.22],
      i % 2 ? '#ada4a0' : '#827b87',
      [0, a, 0],
    )
  }
  light.column([0, wy + 0.39, 0.65], 0.55, 0.04, '#47b5bd')
  for (const s of [-1, 1]) b.column([s * 0.61, wy + 0.87, 0.65], 0.064, 1.12, timber)
  b.box([0, wy + 1.4, 0.65], [1.53, 0.12, 0.13], brass)
  b.column([0, wy + 1.12, 0.65], 0.022, 0.51, timber)
  b.column([0, wy + 0.86, 0.65], 0.15, 0.23, brass, 1.16)
  const lamps: Point[] = []
  for (const [x, z] of [
    [-5.2, 0.42],
    [-1.26, -0.38],
    [0.69, 2.48],
    [2.62, -1.04],
    [4.8, 1.52],
    [-1.44, 3.25],
    [-3.74, -1.65],
  ]) {
    const y = ground(x, z)
    b.column([x, y + 0.46, z], 0.048, 1.14, timber)
    light.column([x, y + 1.04, z], 0.115, 0.26, ember, 1, 4)
    b.column([x, y + 1.24, z], 0.21, 0.2, timber, 0, 4)
    lamps.push([x, y + 1.04, z])
  }
  // Flowering banks and a split-rail fence along the lower terrace.
  for (const start of [-4.2, 0.1]) {
    for (let i = 0; i < 5; i++) {
      const x = start + i * 0.47,
        z = 3.83 - 0.09 * Math.abs(x)
      b.box([x, ground(x, z) + 0.2, z], [0.085, 0.51, 0.085], timber)
      if (i < 4)
        for (const h of [0.16, 0.35])
          b.box([x + 0.235, ground(x + 0.235, z) + h, z], [0.5, 0.064, 0.061], '#925d45')
    }
  }
  for (let i = 0; i < 126; i++) {
    const x = rand() * 14 - 7,
      z = rand() * 8 - 4
    if ((x / 8.45) ** 2 + (z / 5) ** 2 > 0.95 || Math.abs(x) < 1 || Math.abs(z) < 0.65) continue
    const y = ground(x, z)
    for (let j = -1; j < 2; j++)
      b.column([x + j * 0.073, y + 0.09, z], 0.055, 0.22 + rand() * 0.17, '#72935b', 0, 4, -j * 0.33)
    if (i % 3 === 0) b.stone([x, y + 0.23, z], [0.09, 0.08, 0.09], i % 2 ? '#ffa848' : '#bf78c5')
  }
  for (const [x, z] of [
    [-6.1, 1.12],
    [-5.95, 1.23],
    [-3.6, 1.64],
    [-3.72, 1.77],
    [4.84, 2.53],
  ]) {
    const y = ground(x, z)
    b.column([x, y + 0.08, z], 0.042, 0.19, '#f5c491')
    b.column([x, y + 0.19, z], 0.136, 0.14, '#ef4d39', 0.2)
  }
  return { solid: b.geometry(), lit: light.geometry(), lamps }
}
