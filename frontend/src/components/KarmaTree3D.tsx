import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import type { TreeRenderer } from './karmaTreeScene'

export function KarmaTreeCanvas({ score }: { score: number }) {
    const mount = useRef<HTMLDivElement>(null)
    const scene = useRef<TreeRenderer | null>(null)
    const currentScore = useRef(score)
    const pointer = useRef<{ id: number; x: number } | null>(null)
    const [ready, setReady] = useState(false)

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

    return (
        <>
            <div className={'tree-view' + (ready ? ' is-interactive' : '')}
                onPointerDown={start} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
                <div className="tree-fallback" aria-hidden={ready}>
                    <img src="/tree-preview.webp" alt="Ảnh xem trước của cây công đức 3D" />
                </div>
                <div className="tree-mount" ref={mount} aria-hidden="true" />
            </div>
            {ready && <div className="tree-controls" aria-label="Góc nhìn cây 3D" role="group">
                <span>Kéo để xoay</span>
                <button type="button" aria-label="Xoay cây sang trái" onClick={() => scene.current?.rotate(-Math.PI / 6)}><ChevronLeft size={19} /></button>
                <button type="button" aria-label="Đặt lại góc nhìn" onClick={() => scene.current?.reset()}><RotateCcw size={16} /></button>
                <button type="button" aria-label="Xoay cây sang phải" onClick={() => scene.current?.rotate(Math.PI / 6)}><ChevronRight size={19} /></button>
            </div>}
        </>
    )
}
