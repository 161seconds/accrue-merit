import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

export default function ProtectedRoute() {
    const { isAuthenticated, isLoading } = useAuth()
    if (isLoading) return <div className="screen-state" role="status"><span className="spinner" />Đang tải khu vườn</div>
    return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />
}
