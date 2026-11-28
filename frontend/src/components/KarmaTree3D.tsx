import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Compass, MoonStar, Mountain, RotateCcw, TreeDeciduous, ZoomIn, ZoomOut } from 'lucide-react'
import { LotusIcon } from '@/components/icons/NatureIcons'
import { TempleIcon } from '@/components/icons/ObjectIcons'
import { formatNumber } from '@/components/ui/Workspace'
import type { GardenView, TreeRenderer } from './karmaTreeScene'
import { treeGrowth } from './treeGrowth.js'

const gardenStops = [
    { view: 'overview', label: 'Toàn cảnh', icon: Mountain },
    { view: 'tree', label: 'Cội cây', icon: TreeDeciduous },
    { view: 'temple', label: 'Hiên chùa', icon: TempleIcon },
    { view: 'pond', label: 'Hồ sen', icon: LotusIcon }
] as const

export function KarmaTreeCanvas({ score }: { score: number }) {
    const mount = useRef<HTMLDivElement>(null)
    const scene = useRef<TreeRenderer | null>(null)
    const currentScore = useRef(score)
    const pointer = useRef<{ id: number; x: number } | null>(null)
    const [ready, setReady] = useState(false)
    const [view, setView] = useState<GardenView>('overview')
    const [night, setNight] = useState(false)
    const closeUp = view !== 'overview'
    const showGrowth = !ready || view === 'overview' || view === 'tree'
    const place = gardenStops.find(stop => stop.view === view)
    const PlaceIcon = showGrowth ? LotusIcon : place?.icon ?? LotusIcon

    useEffect(() => {
        let active = true
        import('./karmaTreeScene').then(({ mountTree }) => {
            if (!active || !mount.current) return
            scene.current = mountTree(mount.current, currentScore.current, setReady)
        }).catch(() => { if (active) setReady(false) })
        return () => {
            active = false
            scene.current?.dispose()
            scene.current = null
        }
    }, [])

    useEffect(() => {
        currentScore.current = score
        scene.current?.setScore(score)
    }, [score])

    function start(event: PointerEvent<HTMLDivElement>) {
        if (!ready || pointer.current || event.button !== 0) return
        pointer.current = { id: event.pointerId, x: event.clientX }
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    function move(event: PointerEvent<HTMLDivElement>) {
        const drag = pointer.current
        if (!drag || drag.id !== event.pointerId) return
        scene.current?.rotate((event.clientX - drag.x) * 0.012)
        drag.x = event.clientX
    }

    function release(event: PointerEvent<HTMLDivElement>) {
        if (pointer.current?.id === event.pointerId) pointer.current = null
    }

    function visit(destination: GardenView, keepRotation = false) {
        scene.current?.visit(destination, keepRotation)
        setView(destination)
    }

    function toggleNight() {
        scene.current?.setNight(!night)
        setNight(!night)
    }

    return (
        <section className="garden-viewer" data-ready={ready} aria-labelledby="tree-title">
            <div className="tree-panel tree-background">
                <div className={'tree-view' + (ready ? ' is-interactive' : '')}
                    onPointerDown={start} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
                    <picture className="tree-fallback" aria-hidden={ready}>
                        <source media="(max-width: 610px)" srcSet="/garden-portrait.webp" />
                        <img src="/garden-scene.webp" alt="Cây công đức bên sân chùa, hồ sen và dãy núi" />
                    </picture>
                    <div className="tree-mount" ref={mount} aria-hidden="true" />
                </div>
                <header className="tree-heading">
                    <span className="tree-symbol"><PlaceIcon aria-hidden="true" /></span>
                    <div>
                        <h2 id="tree-title">{showGrowth ? 'Cây công đức' : place?.label}</h2>
                        {showGrowth && <p>{treeGrowth(score).label}</p>}
                    </div>
                </header>
                <div className="tree-score"><strong>{formatNumber(score)}</strong><span>Điểm ròng</span></div>
                {ready && <button type="button" className="tree-night" aria-label="Đêm trăng" aria-pressed={night} onClick={toggleNight}>
                    <MoonStar size={16} aria-hidden="true" /><span>Đêm trăng</span>
                </button>}
                {ready && <div className="tree-controls" aria-label="Góc nhìn cây 3D" role="group">
                    <span>Kéo để xoay</span>
                    <button type="button" aria-label="Xoay cây sang trái" onClick={() => scene.current?.rotate(-Math.PI / 6)}><ChevronLeft size={19} /></button>
                    <button type="button" aria-label="Đặt lại góc nhìn" title="Đặt lại góc nhìn" onClick={() => visit('overview')}><RotateCcw size={16} /></button>
                    <button type="button" aria-label="Xoay cây sang phải" onClick={() => scene.current?.rotate(Math.PI / 6)}><ChevronRight size={19} /></button>
                    <button type="button" className="tree-zoom" aria-label={closeUp ? 'Về toàn cảnh' : 'Nhìn gần cây'}
                        title={closeUp ? 'Về toàn cảnh' : 'Nhìn gần cây'} aria-pressed={closeUp} onClick={() => visit(closeUp ? 'overview' : 'tree', true)}>
                        {closeUp ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
                    </button>
                </div>}
            </div>
            {ready && <div className="garden-trail">
                <span className="garden-trail-label" aria-hidden="true"><Compass size={19} />Dạo vườn</span>
                <div className="garden-stops" role="group" aria-label="Dạo vườn">
                    {gardenStops.map(({ view: destination, label, icon: Icon }) => (
                        <button type="button" key={destination} aria-pressed={view === destination} onClick={() => visit(destination)}>
                            <Icon aria-hidden="true" /><span>{label}</span>
                        </button>
                    ))}
                </div>
            </div>}
        </section>
    )
}
