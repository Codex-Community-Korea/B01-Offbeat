import {
  Component,
  createContext,
  lazy,
  Suspense,
  useContext,
  useState,
  useEffect,
  type ReactNode,
  type RefObject,
} from 'react'
import VillageMap, { type VillageMapProps } from '../ui/components/VillageMap'
import './map.css'

const Scene = lazy(() => import('./Village'))
const Mode = createContext({ enabled: false, toggle: () => {} })

export function MapMode({ children }: { children: ReactNode }) {
  const [enabled, set] = useState(
    () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('mode') === '3d',
  )
  function toggle() {
    const url = new URL(location.href)
    url.searchParams.set('mode', enabled ? '2d' : '3d')
    history.replaceState(history.state, '', url)
    set(!enabled)
  }
  return <Mode.Provider value={{ enabled, toggle }}>{children}</Mode.Provider>
}

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function RenderMap({
  dialogRef,
  ...props
}: VillageMapProps & { dialogRef?: RefObject<HTMLDialogElement | null> }) {
  const { enabled, toggle } = useContext(Mode)
  const [visible, set] = useState(!dialogRef)
  useEffect(() => {
    const dialog = dialogRef?.current
    if (!dialog) return
    const observe = new MutationObserver(() => set(dialog.open))
    observe.observe(dialog, { attributes: true, attributeFilter: ['open'] })
    return () => observe.disconnect()
  }, [dialogRef])
  const paper = <VillageMap {...props} />
  const fallback = (
    <>
      {paper}
      <span role="status">3D를 표시할 수 없어 지도로 돌아왔습니다.</span>
    </>
  )
  return (
    <div className="atlas">
      {enabled && visible ? (
        <Boundary fallback={fallback}>
          <Suspense fallback={paper}>
            <Scene {...props} fallback={fallback} />
          </Suspense>
        </Boundary>
      ) : (
        paper
      )}
      <button className="atlas-mode" type="button" onClick={toggle}>
        {enabled ? '2D' : '3D'}
      </button>
    </div>
  )
}
