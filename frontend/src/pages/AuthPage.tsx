import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { authApi } from '@/api/auth.api'
import { useAuth } from '@/contexts/AuthContext'
import { Brand } from '@/components/layout/Layout'
import { apiMessage, PasswordInput } from '@/components/ui/Workspace'
import type { LoginResult } from '@/types'

export default function AuthPage({ register = false }: { register?: boolean }) {
    const { isAuthenticated, isLoading, login } = useAuth()
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    if (isAuthenticated) return <Navigate to="/" replace />

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const username = String(form.get('username')).trim()
        const password = String(form.get('password'))
        const confirm_password = String(form.get('confirm_password') || '')
        if (register && password !== confirm_password) {
            setError('Mật khẩu xác nhận không khớp.')
            return
        }
        setError('')
        setBusy(true)
        try {
            const response = register
                ? await authApi.register({ username, password, confirm_password, name: String(form.get('name')).trim(), email: String(form.get('email')).trim() })
                : await authApi.login({ username, password })
            const result: LoginResult = response.data.result
            await login(result.access_token, result.refresh_token, result.user)
        } catch (error) {
            setError(apiMessage(error, register ? 'Chưa thể đăng ký. Vui lòng thử lại.' : 'Chưa thể đăng nhập. Vui lòng thử lại.'))
        } finally {
            setBusy(false)
        }
    }

    return (
        <main className="auth-page">
            <aside className="auth-visual tree-background">
                <Brand />
                <picture className="auth-tree">
                    <source media="(max-width: 810px)" srcSet="/garden-scene.webp" />
                    <img src="/garden-portrait.webp" alt="" />
                </picture>
                <div className="auth-visual-copy"><strong>Vườn công đức</strong><p>Ghi việc thiện và theo dõi sự thay đổi của cây công đức.</p></div>
            </aside>
            <div className="auth-main">
                <section className="auth-form">
                    <h1>{register ? 'Tạo tài khoản' : 'Chào bạn trở lại'}</h1>
                    <p>{register ? 'Bắt đầu khu vườn công đức của riêng bạn.' : 'Đăng nhập để tiếp tục chăm sóc khu vườn.'}</p>
                    <form className="form-stack" onSubmit={submit}>
                        {register && <label className="field"><span>Tên hiển thị</span><input name="name" autoComplete="name" required maxLength={50} /></label>}
                        <label className="field"><span>Tên tài khoản</span>
                            <input name="username" autoComplete="username" required minLength={register ? 3 : undefined}
                                maxLength={register ? 30 : undefined} pattern={register ? '[a-zA-Z0-9_]+' : undefined} />
                        </label>
                        {register && <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required /></label>}
                        <PasswordInput label="Mật khẩu" name="password" required minLength={register ? 6 : undefined}
                            maxLength={register ? 50 : undefined} autoComplete={register ? 'new-password' : 'current-password'} />
                        {register && <PasswordInput label="Xác nhận mật khẩu" name="confirm_password" autoComplete="new-password" required />}
                        {error && <p className="form-error" role="alert">{error}</p>}
                        <button type="submit" className="button primary auth-submit" disabled={busy || isLoading}>
                            {busy ? 'Đang xử lý…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}<ArrowRight size={18} />
                        </button>
                    </form>
                    <p className="auth-toggle">
                        {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
                        <Link to={register ? '/login' : '/register'}>{register ? 'Đăng nhập' : 'Đăng ký'}</Link>
                    </p>
                </section>
            </div>
        </main>
    )
}
