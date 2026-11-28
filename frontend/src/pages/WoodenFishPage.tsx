import { useEffect, useRef, useState } from 'react'
import { AudioLines } from 'lucide-react'
import toast from 'react-hot-toast'
import { woodenFishApi } from '@/api/woodenfish.api'
import { WoodenFishIcon } from '@/components/icons/ObjectIcons'
import { formatNumber, PageHeading } from '@/components/ui/Workspace'
import { useAuth } from '@/contexts/AuthContext'

export default function WoodenFishPage() {
    const { user, refreshProfile } = useAuth()
    const [count, setCount] = useState(user?.stats.moCount ?? 0)
    const [pulse, setPulse] = useState(0)
    const pending = useRef(0)
    const sending = useRef(false)

    useEffect(() => {
        let current = true
        woodenFishApi.getCount().then(response => {
            if (current && !sending.current) setCount(value => Math.max(value, response.data.result.moCount))
        }).catch(() => {})
        return () => { current = false }
    }, [])

    async function tap() {
        setPulse(value => value + 1)
        setCount(value => value + 1)
        pending.current += 1
        if (sending.current) return
        sending.current = true
        while (pending.current > 0) {
            const batch = pending.current
            pending.current = 0
            try {
                const response = await woodenFishApi.tap(batch)
                setCount(response.data.result.moCount + pending.current)
            } catch {
                setCount(value => value - batch)
                toast.error('Chưa ghi nhận được lượt gõ.')
            }
        }
        sending.current = false
        await refreshProfile()
    }

    return (
        <>
            <PageHeading title="Gõ mõ">Mỗi lượt gõ cộng một điểm đức.</PageHeading>
            <section className="fish-stage tree-background">
                <div className="fish-stage-count"><span><AudioLines size={17} /> Tổng lượt gõ</span><strong>{formatNumber(count)}</strong></div>
                <div className="fish-instrument">
                    <span className="fish-ring" aria-hidden="true" />
                    {pulse > 0 && <span key={pulse} className="fish-ripple" aria-hidden="true" />}
                    <button className="fish-tap" type="button" aria-label="Gõ mõ" onClick={tap}><WoodenFishIcon aria-hidden="true" /></button>
                </div>
                <p>Chạm vào mõ để gõ</p>
            </section>
        </>
    )
}
