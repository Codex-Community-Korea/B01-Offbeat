import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Button } from './Button'

type Props = { open: boolean; onClose: () => void; children: ReactNode; label?: string }

export function Modal({ open, onClose, children, label = '안내' }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (!open) return
    const dialog = ref.current!
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [open])

  return <dialog className="rum-modal" aria-label={label} ref={ref}
    onCancel={event => { event.preventDefault(); onClose() }}>
    {children}
    <Button variant="primary" onClick={onClose}>닫기</Button>
  </dialog>
}
