import { useEffect, useState, type FormEvent } from 'react'
import { Flame, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { wishApi } from '@/api/wish.api'
import IncenseTrack from '@/components/IncenseTrack'
import Dialog from '@/components/ui/Dialog'
import { apiMessage, formatDate, PageHeading, StatePanel } from '@/components/ui/Workspace'
import type { Wish } from '@/types'

const categories = [
    ['binh-an', 'Bình an'], ['suc-khoe', 'Sức khoẻ'], ['gia-dao', 'Gia đạo'],
    ['hoc-tap', 'Học tập'], ['su-nghiep', 'Sự nghiệp'], ['tinh-duyen', 'Tình duyên'], ['khac', 'Khác'],
]
const incenseTypes = [['tram-huong', 'Trầm hương'], ['que', 'Quế'], ['nhai', 'Nhài'], ['bach-dan', 'Bạch đàn']]

export default function IncensePage() {
    const [wishes, setWishes] = useState<Wish[] | null>(null)
    const [error, setError] = useState('')
    const [content, setContent] = useState('')
    const [burning, setBurning] = useState(false)
    const [playback, setPlayback] = useState(0)
    const [busy, setBusy] = useState(false)
    const [deleting, setDeleting] = useState<Wish | null>(null)

    useEffect(() => {
        let current = true
        wishApi.getAll({ limit: 20 }).then(response => {
            if (current) setWishes(response.data.result.wishes)
        }).catch(() => { if (current) setError('Chưa tải được lời nguyện.') })
        return () => { current = false }
    }, [])

    useEffect(() => {
        if (!playback) return
        const timer = window.setTimeout(() => setBurning(false), 60_000)
        return () => window.clearTimeout(timer)
    }, [playback])

    function light() {
        setBurning(true)
        setPlayback(previous => previous + 1)
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        if (!content.trim()) { toast.error('Nhập lời nguyện của bạn.'); return }
        setBusy(true)
        try {
            const response = await wishApi.create({ category: String(fields.get('category')), incense_type: String(fields.get('incense')), content: content.trim() })
            setContent('')
            setWishes(previous => [response.data.result, ...(previous ?? [])].slice(0, 20))
            light()
            toast.success('Đã lưu lời nguyện.')
        } catch (error) {
            toast.error(apiMessage(error, 'Chưa lưu được lời nguyện.'))
        } finally {
            setBusy(false)
        }
    }

    async function remove() {
        if (!deleting) return
        setBusy(true)
        try {
            await wishApi.delete(deleting._id)
            setWishes(previous => previous?.filter(wish => wish._id !== deleting._id) ?? [])
            setDeleting(null)
            toast.success('Đã xóa lời nguyện.')
        } catch (error) {
            toast.error(apiMessage(error, 'Chưa xóa được lời nguyện.'))
        } finally {
            setBusy(false)
        }
    }

    return (
        <>
            <PageHeading title="Thắp nhang">Dành một phút tĩnh tâm.</PageHeading>
            <div className="split-grid incense-grid">
                <div className="incense-ritual">
                    <figure className={'incense-visual' + (burning ? ' is-burning' : '')}>
                        <div className="incense-halo" aria-hidden="true" />
                        <div className="incense-art" aria-hidden="true">
                            <i className="incense-stick" /><i className="incense-stick" /><i className="incense-stick" />
                            <i className="incense-smoke" /><i className="incense-smoke" />
                            <div className="incense-bowl" />
                        </div>
                        <button className="button incense-light" type="button" onClick={light}>
                            <Flame size={18} />Thắp nhang
                        </button>
                        <figcaption aria-live="polite"><span />{burning ? 'Nhang đang cháy' : 'Chưa thắp nhang'}</figcaption>
                    </figure>
                    {playback > 0 && <IncenseTrack playback={playback} />}
                </div>
                <section className="panel form-panel">
                    <h2>Lời nguyện mới</h2>
                    <form className="form-stack" onSubmit={submit}>
                        <div className="field-pair">
                            <label className="field"><span>Danh mục</span><select name="category">{categories.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                            <label className="field"><span>Loại nhang</span><select name="incense">{incenseTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                        </div>
                        <label className="field"><span>Lời nguyện</span><textarea maxLength={300} rows={4} value={content} required onChange={event => setContent(event.target.value)} /></label>
                        <button className="button" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Thắp và lưu lời nguyện'}</button>
                    </form>
                </section>
            </div>
            <section className="recent-section">
                <header className="section-heading"><h2>Lời nguyện đã lưu</h2></header>
                <div className="panel recent-panel">
                    {wishes?.length ? wishes.map(wish => (
                        <div className="record-row" key={wish._id}>
                            <span className="icon-tile ochre"><Flame size={18} /></span>
                            <div className="record-text"><strong>{wish.content}</strong><span>{categories.find(([value]) => value === wish.category)?.[1] || wish.category} · {formatDate(new Date(wish.created_at))}</span></div>
                            <button type="button" className="icon-button destructive" aria-label="Xóa lời nguyện" onClick={() => setDeleting(wish)}><Trash2 size={17} /></button>
                        </div>
                    )) : <StatePanel>{error || (wishes ? 'Bạn chưa lưu lời nguyện nào.' : 'Đang tải lời nguyện…')}</StatePanel>}
                </div>
            </section>
            <Dialog open={!!deleting} title="Xóa lời nguyện" onClose={() => { if (!busy) setDeleting(null) }} actions={
                <><button type="button" className="button" disabled={busy} onClick={() => setDeleting(null)}>Hủy</button>
                    <button type="button" className="button danger" disabled={busy} onClick={remove}>Xóa lời nguyện</button></>
            }><p>{deleting?.content}</p></Dialog>
        </>
    )
}
