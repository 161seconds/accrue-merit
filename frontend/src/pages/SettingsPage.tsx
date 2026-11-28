import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, LockKeyhole, LogOut, Pencil, Trash2, Type } from 'lucide-react'
import toast from 'react-hot-toast'
import { userApi } from '@/api/user.api'
import { Avatar } from '@/components/layout/Layout'
import Dialog from '@/components/ui/Dialog'
import { apiMessage, PageHeading, PasswordInput } from '@/components/ui/Workspace'
import { useAuth } from '@/contexts/AuthContext'

type SettingsDialog = 'name' | 'password' | 'delete'
const titles = { name: 'Đổi tên hiển thị', password: 'Đổi mật khẩu', delete: 'Xóa tài khoản' }

export default function SettingsPage() {
    const { user, updateUser, logout } = useAuth()
    const navigate = useNavigate()
    const [dialog, setDialog] = useState<SettingsDialog | null>(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const name = user?.name || 'Tài khoản'
    const font = user?.settings.font || 'Noto Serif'

    function open(next: SettingsDialog) {
        setError('')
        setDialog(next)
    }

    async function signOut() {
        await logout()
        navigate('/login', { replace: true })
    }

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        const password = String(fields.get('password') || '')
        const confirm_password = String(fields.get('confirm_password') || '')
        if (dialog === 'password' && password !== confirm_password) {
            setError('Mật khẩu xác nhận không khớp.')
            return
        }
        const displayName = String(fields.get('name') || '').trim()
        if (dialog === 'name' && !displayName) {
            setError('Nhập tên hiển thị.')
            return
        }
        setBusy(true)
        setError('')
        try {
            if (dialog === 'name') {
                const response = await userApi.updateProfile({ name: displayName })
                updateUser(response.data.result)
                toast.success('Đã cập nhật tên hiển thị.')
            } else if (dialog === 'password') {
                await userApi.changePassword({ old_password: String(fields.get('old_password')), password, confirm_password })
                toast.success('Đã đổi mật khẩu.')
            } else if (dialog === 'delete') {
                await userApi.deleteAccount(password)
                toast.success('Đã xóa tài khoản.')
                await signOut()
            }
            setDialog(null)
        } catch (error) {
            setError(apiMessage(error, 'Chưa lưu được thay đổi.'))
        } finally {
            setBusy(false)
        }
    }

    async function changeFont(font: string) {
        if (!user) return
        setBusy(true)
        try {
            const response = await userApi.updateSettings({ font })
            updateUser({ ...user, settings: response.data.result })
            toast.success('Đã lưu phông chữ.')
        } catch (error) {
            toast.error(apiMessage(error, 'Chưa đổi được phông chữ.'))
        } finally {
            setBusy(false)
        }
    }

    return (
        <>
            <PageHeading title="Cài đặt">Quản lý hồ sơ và bảo mật tài khoản.</PageHeading>
            <div className="settings-grid">
                <section className="panel profile-panel">
                    <Avatar name={name} src={user?.avatar} />
                    <h2>{name}</h2>
                    <p>{user?.email}</p>
                    {user && <span className="profile-username">@{user.username}</span>}
                </section>
                <div className="settings-stack">
                    <section className="panel settings-panel">
                        <h2>Hồ sơ và bảo mật</h2>
                        <button type="button" className="setting-row" onClick={() => open('name')}>
                            <span><Pencil size={18} />Tên hiển thị</span><ChevronRight size={18} />
                        </button>
                        <button type="button" className="setting-row" onClick={() => open('password')}>
                            <span><LockKeyhole size={18} />Đổi mật khẩu</span><ChevronRight size={18} />
                        </button>
                        <button type="button" className="setting-row" onClick={signOut}>
                            <span><LogOut size={18} />Đăng xuất</span><ChevronRight size={18} />
                        </button>
                    </section>
                    <section className="panel settings-panel">
                        <h2>Tùy chỉnh</h2>
                        <label className="setting-row setting-select"><span><Type size={18} />Phông chữ</span>
                            <select value={font} disabled={busy} onChange={event => changeFont(event.target.value)}>
                                {Array.from(new Set([font, 'Noto Serif', 'Lora', 'Playfair Display', 'Cinzel', 'Quicksand', 'Source Sans 3'])).map(option => <option key={option}>{option}</option>)}
                            </select>
                        </label>
                    </section>
                    <section className="panel settings-panel danger-panel">
                        <h2>Xóa tài khoản</h2>
                        <p>Xóa hồ sơ, nhật ký đức tội và lời nguyện đã lưu.</p>
                        <button type="button" className="button outline-brick" onClick={() => open('delete')}><Trash2 size={17} />Xóa tài khoản</button>
                    </section>
                </div>
            </div>
            <Dialog open={!!dialog} title={dialog ? titles[dialog] : ''} onClose={() => { if (!busy) setDialog(null) }}>
                {dialog && <form className="form-stack" key={dialog} onSubmit={save}>
                    {dialog === 'name' && <label className="field"><span>Tên hiển thị</span><input name="name" defaultValue={name} minLength={1} maxLength={50} required autoFocus /></label>}
                    {dialog === 'password' && <>
                        <PasswordInput label="Mật khẩu cũ" name="old_password" autoComplete="current-password" required />
                        <PasswordInput label="Mật khẩu mới" name="password" autoComplete="new-password" required />
                        <PasswordInput label="Xác nhận mật khẩu" name="confirm_password" autoComplete="new-password" required />
                    </>}
                    {dialog === 'delete' && <>
                        <p className="form-error">Tài khoản và dữ liệu liên quan sẽ bị xóa vĩnh viễn.</p>
                        <PasswordInput label="Mật khẩu xác nhận" name="password" autoComplete="current-password" required />
                    </>}
                    {error && <p className="form-error" role="alert">{error}</p>}
                    <button className={'button ' + (dialog === 'delete' ? 'danger' : 'primary')} type="submit" disabled={busy}>
                        {busy ? 'Đang xử lý…' : dialog === 'delete' ? 'Xóa vĩnh viễn' : 'Lưu thay đổi'}
                    </button>
                </form>}
            </Dialog>
        </>
    )
}
