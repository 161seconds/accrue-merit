import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AudioLines, BookOpen, CalendarDays, Flame, HandHeart, LayoutGrid, ListChecks, Menu, MessagesSquare, Settings, X } from 'lucide-react'
import { LotusIcon } from '@/components/icons/NatureIcons'
import { useAuth } from '@/contexts/AuthContext'

const primary = [
    { to: '/', label: 'Khu vườn', short: 'Vườn', icon: LayoutGrid },
    { to: '/karma', label: 'Nhật ký', short: 'Nhật ký', icon: BookOpen },
    { to: '/incense', label: 'Thắp nhang', short: 'Thắp nhang', icon: Flame },
    { to: '/wooden-fish', label: 'Gõ mõ', short: 'Gõ mõ', icon: AudioLines },
    { to: '/tasks', label: 'Nhiệm vụ', short: 'Nhiệm vụ', icon: ListChecks },
]

const secondary = [
    { to: '/chat', label: 'Trợ lý', icon: MessagesSquare },
    { to: '/donate', label: 'Quyên góp', icon: HandHeart },
    { to: '/settings', label: 'Cài đặt', icon: Settings },
]

export function Brand() {
    return (
        <Link to="/" className="brand" aria-label="Tích Đức, trang chủ">
            <span className="brand-mark"><LotusIcon className="brand-lotus" aria-hidden="true" /></span>
            <span>Tích Đức</span>
        </Link>
    )
}

export default function Layout() {
    const { user } = useAuth()
    const { pathname } = useLocation()
    const [menuOpen, setMenuOpen] = useState(false)
    const date = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
    const name = user?.name || user?.username || 'Tài khoản'

    useEffect(() => {
        setMenuOpen(false)
        window.scrollTo(0, 0)
    }, [pathname])

    return (
        <div className="app-shell" data-font={user?.settings.font}>
            <a href="#main-content" className="skip-link">Tới nội dung</a>
            <aside className="sidebar">
                <Brand />
                <nav className="sidebar-nav" aria-label="Điều hướng chính">
                    <span className="nav-label">Không gian</span>
                    {primary.map(({ to, label, icon: Icon }) => (
                        <NavLink key={to} to={to} end={to === '/'} className="nav-link"><Icon size={19} />{label}</NavLink>
                    ))}
                    <span className="nav-label">Tiện ích</span>
                    {secondary.map(({ to, label, icon: Icon }) => (
                        <NavLink key={to} to={to} className="nav-link"><Icon size={19} />{label}</NavLink>
                    ))}
                </nav>
                <Link className="sidebar-account" to="/settings">
                    <Avatar name={name} src={user?.avatar} />
                    <span><strong>{name}</strong><small>{user ? '@' + user.username : 'Hồ sơ'}</small></span>
                </Link>
            </aside>
            <div className="app-content">
                <header className="topbar">
                    <div className="mobile-brand"><Brand /></div>
                    <div className="topbar-date"><CalendarDays size={17} /><span>{date}</span></div>
                    <Link className="topbar-account" to="/settings" aria-label="Cài đặt tài khoản">
                        <Avatar name={name} src={user?.avatar} />
                    </Link>
                    <div className="mobile-tools">
                        <button type="button" className="icon-button" aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
                            aria-expanded={menuOpen} aria-controls="mobile-tools-menu" onClick={() => setMenuOpen(!menuOpen)}>
                            {menuOpen ? <X size={21} /> : <Menu size={21} />}
                        </button>
                        {menuOpen && (
                            <nav id="mobile-tools-menu" className="mobile-menu" aria-label="Tiện ích">
                                {secondary.map(({ to, label, icon: Icon }) => (
                                    <NavLink key={to} to={to} className="nav-link" onClick={() => setMenuOpen(false)}>
                                        <Icon size={19} />{label}
                                    </NavLink>
                                ))}
                            </nav>
                        )}
                    </div>
                </header>
                <main id="main-content" className="page-shell">
                    <Outlet />
                </main>
            </div>
            <nav className="bottom-nav" aria-label="Điều hướng chính">
                {primary.map(({ to, short, icon: Icon }) => (
                    <NavLink key={to} to={to} end={to === '/'}><Icon size={21} /><span>{short}</span></NavLink>
                ))}
            </nav>
        </div>
    )
}

export function Avatar({ name, src }: { name: string; src?: string }) {
    return (
        <span className="avatar" aria-hidden="true">
            {src ? <img src={src.startsWith('/static/') ? '/api' + src : src} alt="" /> : (name.trim().split(/\s+/).pop() || '?').slice(0, 1).toUpperCase()}
        </span>
    )
}
