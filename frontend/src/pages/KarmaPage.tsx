import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDownRight, ArrowLeft, ArrowRight, Leaf, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { karmaApi } from '@/api/karma.api'
import Dialog from '@/components/ui/Dialog'
import { apiMessage, formatDate, formatNumber, PageHeading, StatePanel } from '@/components/ui/Workspace'
import { useAuth } from '@/contexts/AuthContext'
import type { KarmaLog, Pagination } from '@/types'

const categories = ['Từ thiện', 'Gia đình', 'Học tập', 'Công việc', 'Sức khoẻ', 'Môi trường', 'Khác']
type LogType = KarmaLog['type']
type Editor = { type: LogType; log?: KarmaLog }

export default function KarmaPage() {
    const { user, refreshProfile } = useAuth()
    const [params, setParams] = useSearchParams()
    const [filter, setFilter] = useState<LogType | 'all'>('all')
    const [page, setPage] = useState(1)
    const [version, reload] = useState(0)
    const [logs, setLogs] = useState<KarmaLog[] | null>(null)
    const [pagination, setPagination] = useState<Pagination | null>(null)
    const [error, setError] = useState('')
    const [editor, setEditor] = useState<Editor | null>(null)
    const [deleting, setDeleting] = useState<KarmaLog | null>(null)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        const type = params.get('new')
        if (type === 'duc' || type === 'toi') {
            setEditor({ type })
            setParams({}, { replace: true })
        }
    }, [params, setParams])

    useEffect(() => {
        let current = true
        setError('')
        setLogs(null)
        karmaApi.getAll({ type: filter === 'all' ? undefined : filter, page, limit: 12 }).then(response => {
            if (!current) return
            setLogs(response.data.result.logs)
            setPagination(response.data.result.pagination)
        }).catch(() => { if (current) setError('Chưa tải được nhật ký.') })
        return () => { current = false }
    }, [filter, page, version])

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!editor) return
        const form = new FormData(event.currentTarget)
        const title = String(form.get('title')).trim()
        if (!title) { toast.error('Nhập tên hành động.'); return }
        const data = {
            title, description: String(form.get('description')).trim(),
            points: Number(form.get('points')), category: String(form.get('category'))
        }
        setBusy(true)
        try {
            if (editor.log) await karmaApi.update(editor.log._id, data)
            else await karmaApi.create({ type: editor.type, ...data })
            toast.success('Đã lưu bản ghi.')
            setEditor(null)
            if (!editor.log) {
                setFilter(editor.type)
                setPage(1)
            }
            reload(value => value + 1)
            await refreshProfile()
        } catch (error) {
            toast.error(apiMessage(error, 'Chưa lưu được bản ghi.'))
        } finally {
            setBusy(false)
        }
    }

    async function remove() {
        if (!deleting) return
        setBusy(true)
        try {
            await karmaApi.delete(deleting._id)
            toast.success('Đã xóa bản ghi.')
            setDeleting(null)
            if (page > 1 && logs?.length === 1) setPage(page - 1)
            reload(value => value + 1)
            await refreshProfile()
        } catch (error) {
            toast.error(apiMessage(error, 'Chưa xóa được bản ghi.'))
        } finally {
            setBusy(false)
        }
    }

    const log = editor?.log
    const selectedCategory = log?.category || 'Khác'
    const categoryOptions = categories.includes(selectedCategory) ? categories : [...categories, selectedCategory]

    return (
        <>
            <PageHeading title="Nhật ký đức tội">Ghi lại việc đã làm và điều bạn muốn cải thiện.</PageHeading>
            <div className="summary-pair">
                <div className="panel summary-tile"><span className="icon-tile green"><Leaf size={22} /></span><div><span>Tổng đức</span><strong>{formatNumber(user?.stats.ducTotal ?? 0)}</strong></div></div>
                <div className="panel summary-tile"><span className="icon-tile brick"><ArrowDownRight size={22} /></span><div><span>Tổng tội</span><strong>{formatNumber(user?.stats.toiTotal ?? 0)}</strong></div></div>
            </div>
            <section className="panel records-panel">
                <header className="records-toolbar">
                    <div className="segmented" role="group" aria-label="Lọc nhật ký">
                        {([['all', 'Tất cả'], ['duc', 'Đức'], ['toi', 'Tội']] as const).map(([type, label]) => (
                            <button type="button" key={type} aria-pressed={filter === type} onClick={() => { setFilter(type); setPage(1) }}>{label}</button>
                        ))}
                    </div>
                    <button className="button primary" type="button" onClick={() => setEditor({ type: filter === 'toi' ? 'toi' : 'duc' })}><Plus size={19} />Bản ghi mới</button>
                </header>
                {logs?.length ? logs.map(item => (
                    <div className="record-row journal-record" key={item._id}>
                        <span className={'icon-tile ' + (item.type === 'duc' ? 'green' : 'brick')}>
                            {item.type === 'duc' ? <Leaf size={18} /> : <ArrowDownRight size={18} />}
                        </span>
                        <div className="record-text">
                            <strong>{item.title}</strong>
                            <span>{item.category || 'Khác'} · {formatDate(new Date(item.created_at))}</span>
                            {item.description && <p>{item.description}</p>}
                        </div>
                        <strong className={item.type === 'duc' ? 'green-text' : 'brick-text'}>{item.type === 'duc' ? '+' : '−'}{formatNumber(item.points)}</strong>
                        <div className="record-actions">
                            <button type="button" className="icon-button" aria-label={'Sửa ' + item.title} onClick={() => setEditor({ type: item.type, log: item })}><Pencil size={16} /></button>
                            <button type="button" className="icon-button destructive" aria-label={'Xóa ' + item.title} onClick={() => setDeleting(item)}><Trash2 size={16} /></button>
                        </div>
                    </div>
                )) : <StatePanel>{error || (logs ? 'Chưa có bản ghi trong mục này.' : 'Đang tải nhật ký…')}{error && <button className="text-link" onClick={() => reload(value => value + 1)}>Thử lại</button>}</StatePanel>}
                {pagination && pagination.totalPages > 1 && (
                    <footer className="pagination">
                        <button type="button" className="icon-button" aria-label="Trang trước" disabled={page === 1} onClick={() => setPage(page - 1)}><ArrowLeft size={16} /></button>
                        <span>{page} / {pagination.totalPages}</span>
                        <button type="button" className="icon-button" aria-label="Trang sau" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}><ArrowRight size={16} /></button>
                    </footer>
                )}
            </section>
            <Dialog open={!!editor} title={log ? 'Sửa bản ghi' : 'Bản ghi mới'} onClose={() => { if (!busy) setEditor(null) }}>
                {editor && (
                    <form className="form-stack" onSubmit={save}>
                        {!log && <label className="field"><span>Loại bản ghi</span>
                            <select value={editor.type} onChange={event => setEditor({ type: event.target.value as LogType })}>
                                <option value="duc">Ghi đức</option><option value="toi">Ghi tội</option>
                            </select>
                        </label>}
                        <label className="field"><span>Tên hành động</span><input name="title" defaultValue={log?.title} required maxLength={100} autoFocus /></label>
                        <div className="field-pair">
                            <label className="field"><span>Danh mục</span>
                                <select name="category" defaultValue={selectedCategory}>{categoryOptions.map(category => <option key={category}>{category}</option>)}</select>
                            </label>
                            <label className="field"><span>Điểm</span><input name="points" type="number" min={1} max={100} step="any" defaultValue={log?.points ?? 5} required /></label>
                        </div>
                        <label className="field"><span>Ghi chú</span><textarea name="description" defaultValue={log?.description} rows={3} maxLength={500} /></label>
                        <button className="button primary" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu bản ghi'}</button>
                    </form>
                )}
            </Dialog>
            <Dialog open={!!deleting} title="Xóa bản ghi" onClose={() => { if (!busy) setDeleting(null) }} actions={
                <><button className="button" type="button" disabled={busy} onClick={() => setDeleting(null)}>Hủy</button>
                    <button className="button danger" type="button" disabled={busy} onClick={remove}>{busy ? 'Đang xóa…' : 'Xóa bản ghi'}</button></>
            }>
                {deleting && <p>Điểm của bản ghi “{deleting.title}” sẽ được trừ khỏi thống kê.</p>}
            </Dialog>
        </>
    )
}
