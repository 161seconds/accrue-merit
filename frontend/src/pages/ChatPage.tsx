import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Send, Sprout } from 'lucide-react'
import { PageHeading } from '@/components/ui/Workspace'

type Message = { role: 'user' | 'model'; text: string; id: number }
const welcome = 'Nam mô A Di Đà Phật. Bần Tăng có thể chia sẻ về chánh niệm và Phật pháp. Thí chủ muốn hỏi điều gì?'

export default function ChatPage() {
    const [messages, setMessages] = useState<Message[]>([])
    const [input, setInput] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const viewport = useRef<HTMLDivElement>(null)
    const request = useRef<AbortController | null>(null)
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY

    useEffect(() => {
        const element = viewport.current
        if (element) element.scrollTop = element.scrollHeight
    }, [messages, busy, error])
    useEffect(() => () => request.current?.abort(), [])

    async function send(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const text = input.trim()
        if (!text || request.current) return
        if (!apiKey) { setError('Trợ lý chưa được cấu hình.'); return }
        const controller = new AbortController()
        request.current = controller
        const next: Message[] = [...messages, { role: 'user', text, id: messages.length + 1 }]
        setMessages(next)
        setInput('')
        setBusy(true)
        setError('')
        try {
            const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                signal: controller.signal,
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: "Bạn là Tuệ Năng AI, trợ lý chánh niệm. Xưng là Bần Tăng và gọi người dùng là Thí chủ. Trả lời từ bi, ngắn gọn." }] },
                    contents: next.map(message => ({ role: message.role, parts: [{ text: message.text }] })),
                }),
            })
            const data = await response.json()
            const reply = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || '').join('')
            if (!response.ok || !reply) throw new Error('Empty assistant response')
            setMessages([...next, { role: 'model', text: reply, id: next.length + 1 }])
        } catch {
            if (!controller.signal.aborted) setError('Chưa kết nối được với trợ lý. Vui lòng thử lại.')
        } finally {
            request.current = null
            if (!controller.signal.aborted) setBusy(false)
        }
    }

    const display: Message[] = [{ role: 'model', text: welcome, id: 0 }, ...messages]
    return (
        <>
            <PageHeading title="Tuệ Năng">Trò chuyện về chánh niệm và Phật pháp.</PageHeading>
            <section className="panel chat-panel">
                <div ref={viewport} className="chat-messages" role="log" aria-label="Cuộc trò chuyện">
                    {display.map(message => (
                        <div key={message.id} className={'chat-row ' + (message.role === 'user' ? 'from-user' : '')}>
                            {message.role === 'model' && <span className="icon-tile green"><Sprout size={17} /></span>}
                            <div className="chat-bubble">
                                {message.text.split(/(\*\*.+?\*\*)/g).map((part, index) =>
                                    part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part)}
                            </div>
                        </div>
                    ))}
                    {busy && <p className="chat-status" role="status">Tuệ Năng đang trả lời…</p>}
                    {error && <p className="form-error" role="alert">{error}</p>}
                </div>
                <form className="chat-composer" onSubmit={send}>
                    <textarea aria-label="Tin nhắn" placeholder="Nhập điều bạn muốn hỏi…" rows={2} value={input} onChange={event => setInput(event.target.value)}
                        onKeyDown={event => {
                            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                                event.preventDefault()
                                event.currentTarget.form?.requestSubmit()
                            }
                        }} />
                    <button type="submit" className="button primary" disabled={!input.trim() || busy}><Send size={17} />Gửi</button>
                </form>
            </section>
        </>
    )
}
