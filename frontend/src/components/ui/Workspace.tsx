import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { isAxiosError } from 'axios'

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
    return <header className="page-heading"><h1>{title}</h1>{children && <p>{children}</p>}</header>
}

export function StatePanel({ children }: { children: ReactNode }) {
    return <p className="state-panel" role="status">{children}</p>
}

export function PasswordInput({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
    const [visible, setVisible] = useState(false)
    const id = useId()
    const Icon = visible ? EyeOff : Eye
    return (
        <div className="field">
            <label htmlFor={id}>{label}</label>
            <span className="password-field">
                <input {...props} id={id} type={visible ? 'text' : 'password'} />
                <button type="button" className="icon-button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    aria-pressed={visible} onClick={() => setVisible(!visible)}><Icon size={17} /></button>
            </span>
        </div>
    )
}

export function apiMessage(error: unknown, fallback: string) {
    if (isAxiosError<{ message?: string }>(error)) return error.response?.data?.message || fallback
    return fallback
}

export const formatNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format
export const formatDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'short', year: 'numeric' }).format
