import { useEffect } from 'react'
import { Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from '@/components/layout/Layout'
import ProtectedRoute from '@/routes/ProtectedRoute'
import AuthPage from '@/pages/AuthPage'
import HomePage from '@/pages/HomePage'
import KarmaPage from '@/pages/KarmaPage'
import IncensePage from '@/pages/IncensePage'
import WoodenFishPage from '@/pages/WoodenFishPage'
import SettingsPage from '@/pages/SettingsPage'
import DonationPage from '@/pages/DonationPage'
import ChatPage from '@/pages/ChatPage'
import TaskPage from '@/pages/TaskPage'
import { enableSmoothWheel } from '@/utils/smoothWheel'

export default function App() {
    const { pathname } = useLocation()
    useEffect(enableSmoothWheel, [pathname])

    return (
        <>
            <Toaster
                position="top-right"
                toastOptions={{
                    style: {
                        background: 'var(--paper)',
                        color: 'var(--ink)',
                        border: '1px solid var(--line)',
                        fontSize: '15px',
                        boxShadow: 'var(--shadow)'
                    }
                }}
            />

            <Routes>
                <Route path="/login" element={<AuthPage key="login" />} />
                <Route path="/register" element={<AuthPage key="register" register />} />
                <Route element={<ProtectedRoute />}>
                    <Route element={<Layout />}>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/karma" element={<KarmaPage />} />
                        <Route path="/incense" element={<IncensePage />} />
                        <Route path="/wooden-fish" element={<WoodenFishPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route path="/tasks" element={<TaskPage />} />
                        <Route path="/donate" element={<DonationPage />} />
                        <Route path="/chat" element={<ChatPage />} />
                    </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </>
    )
}
