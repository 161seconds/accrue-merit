import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowRight, AudioLines, BookOpen, Flame, Leaf, Plus, Sprout } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { karmaApi } from '@/api/karma.api'
import { KarmaTreeCanvas } from '@/components/KarmaTree3D'
import { treeGrowth } from '@/components/treeGrowth.js'
import { formatDate, formatNumber, PageHeading, StatePanel } from '@/components/ui/Workspace'
import type { KarmaLog } from '@/types'

export default function HomePage() {
    const { user } = useAuth()
    const stats = user?.stats
    const score = (stats?.ducTotal ?? 0) - (stats?.toiTotal ?? 0)
    const growth = treeGrowth(score)
    const [recent, setRecent] = useState<KarmaLog[] | null>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        let current = true
        karmaApi.getAll({ limit: 3 }).then(response => {
            if (current) setRecent(response.data.result.logs)
        }).catch(() => { if (current) setFailed(true) })
        return () => { current = false }
    }, [])

    const metrics = [
        { label: 'Tổng đức', value: stats?.ducTotal, icon: Leaf, tone: 'green' },
        { label: 'Tổng tội', value: stats?.toiTotal, icon: ArrowDownRight, tone: 'brick' },
        { label: 'Lần gõ mõ', value: stats?.moCount, icon: AudioLines, tone: 'ochre' },
        { label: 'Ngày liên tiếp', value: stats?.streak, icon: Flame, tone: 'ochre' },
    ]

    return (
        <>
            <PageHeading title="Vườn công đức">Chào {user?.name || 'bạn'}. Ghi lại những việc thiện và điều bạn muốn thay đổi.</PageHeading>
            <div className="garden-grid">
                <section className="tree-panel tree-background" aria-labelledby="tree-title">
                    <KarmaTreeCanvas score={score} />
                    <header className="tree-heading">
                        <span className="tree-symbol"><Sprout size={18} /></span>
                        <div><h2 id="tree-title">Cây công đức</h2><p>{growth.label}</p></div>
                    </header>
                    <div className="tree-score"><strong>{formatNumber(score)}</strong><span>Điểm ròng</span></div>
                </section>
                <div className="garden-aside">
                    <section className="panel metrics-panel">
                        <h2>Điểm của bạn</h2>
                        <dl className="metrics">
                            {metrics.map(({ label, value, icon: Icon, tone }) => (
                                <div key={label} className="metric-row">
                                    <dt><span className={'icon-tile ' + tone}><Icon size={18} /></span>{label}</dt>
                                    <dd>{formatNumber(value ?? 0)}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                    <section className="journal-actions" aria-label="Ghi vào nhật ký">
                        <Link className="button primary" to="/karma?new=duc"><Plus size={19} />Ghi đức</Link>
                        <Link className="button outline-brick" to="/karma?new=toi"><Plus size={19} />Ghi tội</Link>
                    </section>
                </div>
            </div>
            <section className="recent-section">
                <header className="section-heading"><h2>Nhật ký gần đây</h2><Link className="text-link" to="/karma">Xem nhật ký <ArrowRight size={16} /></Link></header>
                <div className="panel recent-panel">
                    {recent?.length ? recent.map(log => (
                        <div className="record-row" key={log._id}>
                            <span className={'icon-tile ' + (log.type === 'duc' ? 'green' : 'brick')}><BookOpen size={18} /></span>
                            <div className="record-text"><strong>{log.title}</strong><span>{log.category || 'Khác'} · {formatDate(new Date(log.created_at))}</span></div>
                            <strong className={log.type === 'duc' ? 'green-text' : 'brick-text'}>{log.type === 'duc' ? '+' : '−'}{formatNumber(log.points)}</strong>
                        </div>
                    )) : <StatePanel>{failed ? 'Chưa tải được nhật ký.' : recent ? 'Bạn chưa có bản ghi nào.' : 'Đang tải nhật ký…'}</StatePanel>}
                </div>
            </section>
        </>
    )
}
