import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, CanvasTexture, Group, OrthographicCamera } from 'three'
import { cards, cardIds } from '../shared'
import type { VillageMapProps } from '../ui/components/VillageMap'
import { recipes } from '../ui/components/labels'
import { village } from './world'
import { Rumors } from './Rumors'

function Camera({ angle, zoom, fail }: { angle: number; zoom: number; fail: () => void }) {
  const { camera, size, gl } = useThree()
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', fail)
    return () => canvas.removeEventListener('webglcontextlost', fail)
  }, [gl, fail])
  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return
    camera.position.set(20 * Math.sin(angle), 16.9, 20 * Math.cos(angle))
    camera.lookAt(0, 1.03, 0)
    camera.zoom = Math.min(size.width / 18.4, size.height / 10.45) * zoom
    camera.updateProjectionMatrix()
  }, [camera, size, angle, zoom])
  return null
}

function lanternGlow() {
  const image = document.createElement('canvas')
  image.width = image.height = 64
  const ctx = image.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#ffead5')
  gradient.addColorStop(0.24, '#ff903977')
  gradient.addColorStop(1, '#ef602000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new CanvasTexture(image)
}

function World() {
  const { solid, lit, lamps } = useMemo(village, [])
  const glow = useMemo(lanternGlow, [])
  useEffect(
    () => () => {
      solid.dispose()
      lit.dispose()
      glow.dispose()
    },
    [solid, lit, glow],
  )
  const smoke = useRef<Group>(null!)
  const motes = useRef<Group>(null!)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    smoke.current.children.forEach((p, i) => {
      const phase = (t * 0.31 + i / 7) % 1
      p.position.set(-2.85 + phase * 0.6, 2.38 + phase * 1.58, -2.75)
      p.scale.setScalar(0.09 + 0.23 * phase)
      p.rotation.y = t * 0.23 + i
    })
    motes.current.children.forEach((m, i) => {
      m.position.y = 0.97 + 0.69 * Math.sin(i * 3 + t * 0.67)
      m.position.x = 7 * Math.sin(i * 13) + 0.25 * Math.cos(i + t)
      m.scale.setScalar(0.55 + 0.44 * Math.sin(i + t * 1.8))
    })
  })
  return (
    <>
      <color attach="background" args={['#142239']} />
      <fog attach="fog" args={['#52527b', 25, 40]} />
      <hemisphereLight args={['#bed4ff', '#816d86', 1.51]} />
      <directionalLight
        castShadow
        position={[-6, 10, 3]}
        intensity={2.1}
        color="#ffe4bf"
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.025}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <directionalLight position={[3, 4, -6]} color="#87cfff" intensity={2} />
      <mesh geometry={solid} receiveShadow castShadow>
        <meshStandardMaterial vertexColors flatShading />
      </mesh>
      <mesh geometry={lit}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {lamps.map((p, i) => (
        <pointLight key={i} position={p} color="#ff922b" intensity={8} distance={2.7} />
      ))}
      {lamps.map((p, i) => (
        <sprite key={'lamp' + i} position={p} scale={[1.4, 1.4, 1]}>
          <spriteMaterial map={glow} blending={AdditiveBlending} transparent depthWrite={false} />
        </sprite>
      ))}
      <group ref={smoke}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i}>
            <dodecahedronGeometry />
            <meshBasicMaterial color="#a8a1c4" transparent opacity={0.14} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={motes}>
        {Array.from({ length: 48 }, (_, i) => (
          <mesh key={i} position={[0, 0, 4 * Math.sin(i * 5)]}>
            <octahedronGeometry args={[0.042]} />
            <meshBasicMaterial blending={AdditiveBlending} color="#ffe48d" />
          </mesh>
        ))}
      </group>
    </>
  )
}

let supported: boolean | undefined
function supportsWebGL() {
  if (supported === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2')
    supported = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return supported
}

const limitAngle = (a: number) => Math.max(-0.55, Math.min(0.55, a))
const limitZoom = (z: number) => Math.max(0.72, Math.min(1.55, z))

function useCameraControls() {
  const [angle, rotate] = useState(0.105)
  const [zoom, scale] = useState(1)
  const surface = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = surface.current
    if (!el) return
    const points = new Map<number, [number, number]>()
    const distance = () => {
      const [a, b] = Array.from(points.values())
      return Math.hypot(a[0] - b[0], a[1] - b[1])
    }
    function down(e: PointerEvent) {
      if (e.button !== 0 || points.size >= 2) return
      el!.setPointerCapture(e.pointerId)
      points.set(e.pointerId, [e.clientX, e.clientY])
    }
    function move(e: PointerEvent) {
      const last = points.get(e.pointerId)
      if (!last) return
      const before = points.size === 2 ? distance() : 0
      points.set(e.pointerId, [e.clientX, e.clientY])
      if (points.size === 2) {
        const after = distance()
        if (before > 2 && after > 2) scale((z) => limitZoom((z * after) / before))
      } else {
        const delta = (e.clientX - last[0]) / el!.getBoundingClientRect().width
        rotate((a) => limitAngle(a - delta * 1.6))
      }
    }
    function end(e: PointerEvent) {
      points.delete(e.pointerId)
    }
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        rotate((a) => limitAngle(a + e.deltaX * unit * 0.002))
      } else {
        const factor = Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.009 : 0.0016))
        scale((z) => limitZoom(z * factor))
      }
    }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('lostpointercapture', end)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
    return () => {
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('lostpointercapture', end)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
    }
  }, [])
  return { angle, rotate, zoom, scale, surface }
}

export default function Village({
  objects = [],
  availablePlaces,
  selectedPlace,
  onSelectPlace,
  fallback,
}: VillageMapProps & { fallback: React.ReactNode }) {
  const { angle, rotate, zoom, scale, surface } = useCameraControls()
  const [failed, setFailed] = useState(false)
  if (failed || !supportsWebGL()) return fallback
  return (
    <div className="atlas-world">
      <div
        className="atlas-gesture"
        ref={surface}
        title="좌우 드래그로 회전 · 휠 또는 두 손가락으로 확대·축소"
      >
        <Canvas
          aria-label={'마을 지도 · ' + objects.map((o) => recipes[o.recipeId] + ' ×' + o.quantity).join(', ')}
          orthographic
          shadows="percentage"
          dpr={[1, 1.5]}
          camera={{ position: [2, 17, 20], near: 0.1, far: 64, zoom: 48 }}
        >
          <Camera angle={angle} zoom={zoom} fail={() => setFailed(true)} />
          <World />
          <Rumors objects={objects} />
        </Canvas>
      </div>
      <div className="atlas-tools">
        <button type="button" aria-label="왼쪽 회전" onClick={() => rotate((a) => limitAngle(a - 0.18))}>
          ↶
        </button>
        <button type="button" aria-label="오른쪽 회전" onClick={() => rotate((a) => limitAngle(a + 0.18))}>
          ↷
        </button>
        <button type="button" aria-label="축소" onClick={() => scale((z) => limitZoom(z - 0.15))}>
          −
        </button>
        <button type="button" aria-label="확대" onClick={() => scale((z) => limitZoom(z + 0.15))}>
          ＋
        </button>
        <button
          type="button"
          onClick={() => {
            scale(1)
            rotate(0.105)
          }}
        >
          원위치
        </button>
      </div>
      {onSelectPlace && !!availablePlaces?.length && (
        <div className="atlas-places">
          {cardIds.place.map((id) => (
            <button
              type="button"
              key={id}
              disabled={!availablePlaces?.includes(id)}
              aria-pressed={selectedPlace === id}
              onClick={() => onSelectPlace(id)}
            >
              {cards[id].name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
