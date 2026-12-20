import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import type { VillageObject } from '../ui/components/VillageMap'
import type { RecipeId } from '../shared'
import { Batch } from './geometry'
import { slots } from './slots'

export function model(id: RecipeId) {
  const body = new Batch(),
    lit = new Batch()
  switch (id) {
    case 'golden_tree':
    case 'tree_of_time': {
      const gold = id === 'golden_tree'
      body.column([0, 0.55, 0], 0.19, 1.36, '#844532', 0.5)
      for (let i = 0; i < 7; i++) {
        const x = 0.45 * Math.cos(i * 2.4),
          z = 0.38 * Math.sin(i * 2.4),
          y = 1.17 + i * 0.096
        body.column([x * 0.5, y - 0.44, z * 0.5], 0.078, 0.85, '#844532', 0.47, 6, -x * 1.3)
        if (gold) {
          body.stone([x, y, z], [0.47, 0.52, 0.47], i % 2 ? '#ffb51b' : '#ffd447')
          lit.stone([x * 1.85, y - 0.31, z * 1.93], [0.108, 0.128, 0.108], '#ff822a')
        } else lit.stone([x, y, z], [0.08, 0.12, 0.08], '#eca1ff')
      }
      if (!gold) {
        for (const s of [-1, 1]) {
          body.column([s * 0.36, 1.15, 0], 0.13, 1.03, '#ad796c', 0.5, 6, -s * 0.95)
          body.column([s * 0.71, 1.62, 0], 0.071, 0.53, '#cd979a', 0.2, 6, s * 0.34)
        }
        for (let i = 0; i < 12; i++)
          lit.box(
            [0.63 * Math.sin((i * Math.PI) / 6), 1.45 + 0.63 * Math.cos((i * Math.PI) / 6), 0.18],
            [0.045, 0.14, 0.04],
            '#fed88a',
            [0, 0, (-i * Math.PI) / 6],
          )
      }
      break
    }
    case 'gold_eater':
      body.stone([0, 0.42, 0], [0.55, 0.53, 0.54], '#752953')
      body.stone([0, 0.34, 0.4], [0.38, 0.19, 0.21], '#230f29')
      for (const s of [-1, 1]) {
        body.column([s * 0.32, 0.89, 0], 0.16, 0.56, '#f9c789', 0, 6, -s * 0.39)
        body.stone([s * 0.35, 0.13, 0.21], [0.21, 0.19, 0.26], '#38182f')
        lit.box([s * 0.19, 0.58, 0.429], [0.2, 0.085, 0.08], '#ff7735', [0, 0, s * 0.35])
        lit.column([s * 0.17, 0.36, 0.58], 0.066, 0.18, '#fff3b5', 0, 5, Math.PI)
      }
      break
    case 'infinite_crystal':
      for (let i = -2; i <= 2; i++) {
        const h = 1.9 - Math.abs(i) * 0.47
        body.column([i * 0.24, h * 0.39, 0], 0.23, h * 0.83, '#26c3ff', 0.83, 5, -i * 0.26)
        lit.column([i * 0.33, h * 0.8, 0], 0.216, 0.49, '#a5faff', 0, 5, -i * 0.26)
      }
      break
    case 'sacred_well':
      lit.column([0, 0.51, 0], 0.54, 0.05, '#82ffef')
      for (let i = 0; i < 9; i++)
        lit.stone([0.45 * Math.sin(i), 0.77 + i * 0.13, 0.46 * Math.cos(i)], [0.05, 0.145, 0.05], '#baffe9')
      break
    case 'cursed_market':
      for (let i = 0; i < 6; i++)
        lit.column(
          [0.6 * Math.sin(i), 0.51, 0.55 * Math.cos(i)],
          0.085,
          1.4,
          '#ed2840',
          0,
          5,
          0.2 * Math.sin(i),
        )
      for (let i = 0; i < 15; i++)
        lit.column([0.75 * Math.sin(i), 0.9 + i * 0.06, 0.6 * Math.cos(i)], 0.127, 0.055, '#ffcf38', 1, 9, i)
      break
    case 'generic':
      lit.column([0, 1.6, 0], 0.21, 0.44, '#fff0ac', 0, 5)
      lit.column([0, 1.16, 0], 0.21, 0.44, '#ffbf49', 0, 5, Math.PI)
  }
  return { solid: body.geometry(), lit: lit.geometry() }
}

function Figure({ id }: { id: RecipeId }) {
  const ref = useRef<Group>(null!)
  const g = useMemo(() => model(id), [id])
  useEffect(
    () => () => {
      g.solid.dispose()
      g.lit.dispose()
    },
    [g],
  )
  const rings: Partial<Record<RecipeId, string>> = {
    tree_of_time: '#dc85ff',
    cursed_market: '#ff284b',
    sacred_well: '#62ffda',
    generic: '#ffdc82',
  }
  const ring = rings[id]
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (id === 'gold_eater') {
      ref.current.scale.y = 1 + 0.095 * Math.sin(t * 3)
      ref.current.rotation.y = 0.32 * Math.sin(t * 1.7)
    } else if (ring) ref.current.rotation.y = t * 0.73
  })
  return (
    <group ref={ref}>
      <mesh castShadow geometry={g.solid}>
        <meshStandardMaterial vertexColors flatShading />
      </mesh>
      <mesh geometry={g.lit}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {ring &&
        [0, 1].map((i) => (
          <mesh key={i} position={[0, 0.86 + i * 0.48, 0]} rotation={[1.21 + i * 0.74, 0, 0.35]}>
            <torusGeometry args={[0.84 - i * 0.16, 0.029, 5, 44]} />
            <meshBasicMaterial color={ring} />
          </mesh>
        ))}
    </group>
  )
}

export function Rumors({ objects }: { objects: VillageObject[] }) {
  return objects.map(({ slotId, quantity, recipeId, state }) => {
    const offset = state === 'effect' && objects.some((o) => o.slotId === slotId && o.state !== 'effect')
    return (
      <group key={slotId + recipeId} position={slots[slotId]}>
        {Array.from({ length: quantity }, (_, i) => (
          <group
            key={i}
            position={[(i - (quantity - 1) / 2) * 0.91, offset ? 1.55 : 0, 0]}
            scale={quantity > 1 ? 0.84 : 1}
          >
            <Figure id={recipeId} />
          </group>
        ))}
      </group>
    )
  })
}
