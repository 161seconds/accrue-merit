import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ open, onClose, title, children, actions }: {
    open: boolean
    onClose: () => void
    title: string
    children: ReactNode
    actions?: ReactNode
}) {
    const ref = useRef<HTMLDialogElement>(null)
    const label = useId()
    useEffect(() => {
        const dialog = ref.current
        if (open && !dialog?.open) dialog?.showModal()
        if (!open && dialog?.open) dialog.close()
    }, [open])

    return (
        <dialog ref={ref} className="dialog" aria-labelledby={label} onCancel={(event) => { event.preventDefault(); onClose() }}>
            <div className="dialog-heading">
                <h2 id={label}>{title}</h2>
                <button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}><X size={20} /></button>
            </div>
            {children}
            {actions && <div className="dialog-actions">{actions}</div>}
        </dialog>
    )
}
