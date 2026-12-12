import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  label: string
  className?: string
  // While true, Escape is left to whatever is listening instead of closing.
  keepOpen?: boolean
  onClose: () => void
  children: ReactNode
}

export const Modal = ({ label, className = '', keepOpen = false, onClose, children }: Props) => {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (document.pointerLockElement) document.exitPointerLock()
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`modal ${className}`}
      aria-label={label}
      onClose={onClose}
      onCancel={(event) => keepOpen && event.preventDefault()}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      {children}
    </dialog>
  )
}
