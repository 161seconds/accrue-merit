import { useEffect, useRef, useState } from 'react'
import { Check, ListChecks, LockKeyhole } from 'lucide-react'
import toast from 'react-hot-toast'
import { missionApi } from '@/api/mission.api'
import { MissionIcon } from '@/components/ui/Icons'
import { apiMessage, formatNumber, PageHeading, StatePanel } from '@/components/ui/Workspace'
import { useAuth } from '@/contexts/AuthContext'

interface Mission { _id?: string; id?: string; icon: string; name: string; desc: string; pts: number; isChain: boolean; chainDays?: number }

export default function TaskPage() {
    const { refreshProfile } = useAuth()
    const [missions, setMissions] = useState<Mission[] | null>(null)
    const [completed, setCompleted] = useState<string[]>([])
    const [busy, setBusy] = useState<string[]>([])
    const [error, setError] = useState('')
    const [expanded, setExpanded] = useState(false)
    const pending = useRef(new Set<string>())

    useEffect(() => {
        let current = true
        missionApi.getAll().then(({ data }) => {
            if (!current) return
            const list = data.result || data
            setMissions(Array.isArray(list) ? list : [])
            setCompleted(data.completedIds || [])
        }).catch(() => { if (current) setError('Chưa tải được nhiệm vụ.') })
        return () => { current = false }
    }, [])

    async function complete(mission: Mission) {
        const id = mission._id || mission.id
        if (!id || completed.includes(id) || pending.current.has(id)) return
        pending.current.add(id)
        setBusy(Array.from(pending.current))
        try {
            await missionApi.complete(id)
            setCompleted(previous => [...previous, id])
            toast.success('Đã ghi nhận và cộng điểm.')
            await refreshProfile()
        } catch (error) {
            toast.error(apiMessage(error, 'Chưa ghi nhận được nhiệm vụ.'))
        } finally {
            pending.current.delete(id)
            setBusy(Array.from(pending.current))
        }
    }

    const daily = missions?.filter(mission => !mission.isChain) ?? []
    const chains = missions?.filter(mission => mission.isChain) ?? []
    const done = daily.filter(mission => completed.includes(mission._id || mission.id || '')).length

    function renderMission(mission: Mission) {
        const id = mission._id || mission.id || mission.name
        const isDone = completed.includes(id)
        return (
            <article className="panel mission-card" key={id}>
                <div className="mission-top">
                    <span className="icon-tile green"><MissionIcon icon={mission.icon} className="mission-icon" /></span>
                    <strong className="points-label">+{formatNumber(mission.pts)} đức</strong>
                </div>
                <h3>{mission.name}</h3><p>{mission.desc}</p>
                {mission.isChain
                    ? <span className="chain-label"><LockKeyhole size={15} />{mission.chainDays ? mission.chainDays + ' ngày' : 'Nhiệm vụ chuỗi'}</span>
                    : <button className={'button ' + (isDone ? 'quiet' : '')} type="button" disabled={isDone || busy.includes(id) || !(mission._id || mission.id)} onClick={() => complete(mission)}>
                        {isDone ? <><Check size={17} />Đã ghi nhận</> : busy.includes(id) ? 'Đang ghi nhận…' : 'Hoàn thành'}
                    </button>}
            </article>
        )
    }

    return (
        <>
            <PageHeading title="Nhiệm vụ">Chọn một việc thiện, ghi nhận khi bạn hoàn thành.</PageHeading>
            {daily.length > 0 && <section className="panel mission-progress"><span className="icon-tile green"><ListChecks size={22} /></span>
                <div><h2>Tiến độ phiên này</h2><p>{done} / {daily.length} nhiệm vụ đã ghi nhận</p></div>
                <progress value={done} max={daily.length} aria-label="Tiến độ nhiệm vụ" />
            </section>}
            {!missions?.length && <div className="panel"><StatePanel>{error || (missions ? 'Chưa có danh mục nhiệm vụ.' : 'Đang tải nhiệm vụ…')}</StatePanel></div>}
            {daily.length > 0 && <section className="recent-section">
                <header className="section-heading"><h2>Việc thiện mỗi ngày</h2></header>
                <div className="mission-grid">{(expanded ? daily : daily.slice(0, 9)).map(renderMission)}</div>
                {daily.length > 9 && <button className="button list-more" type="button" onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : 'Xem thêm nhiệm vụ'}</button>}
            </section>}
            {chains.length > 0 && <section className="recent-section">
                <header className="section-heading"><h2>Nhiệm vụ chuỗi</h2></header>
                <div className="mission-grid">{chains.map(renderMission)}</div>
            </section>}
        </>
    )
}
