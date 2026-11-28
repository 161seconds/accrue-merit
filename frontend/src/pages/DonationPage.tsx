import { useState } from 'react'
import { HandHeart } from 'lucide-react'
import { PageHeading } from '@/components/ui/Workspace'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format
const donors = [
    { name: 'Phật tử ẩn danh', amount: 50_000_000, note: 'Cầu quốc thái dân an' },
    { name: 'Nguyễn Văn A', amount: 20_000_000, note: 'Hồi hướng công đức cho gia tiên' },
    { name: 'Trần Thị B', amount: 15_000_000, note: 'Gieo duyên xây chùa' },
    { name: 'Lê Hoàng C', amount: 10_000_000, note: 'Tùy hỷ công đức' },
    { name: 'Phạm Đại D', amount: 5_000_000, note: 'Bình an cho gia đình' },
]
const amounts = [50_000, 100_000, 200_000, 500_000]

export default function DonationPage() {
    const [preset, setPreset] = useState<number | null>(null)
    const [custom, setCustom] = useState('')

    return (
        <>
            <PageHeading title="Quyên góp">Thông tin dự án và mức đóng góp minh họa.</PageHeading>
            <div className="split-grid donate-grid">
                <div>
                    <section className="campaign-panel tree-background">
                        <span className="campaign-icon"><HandHeart size={23} /></span>
                        <h2>Xây dựng Đại Hùng Bảo Điện</h2>
                        <p>Hoàn thiện phần mái và cột trụ của bảo điện.</p>
                        <div className="campaign-figures"><strong>{currency(450_000_000)}</strong><span>Mục tiêu {currency(1_000_000_000)}</span></div>
                        <progress max={100} value={45} aria-label="Tiến độ quyên góp minh họa" />
                    </section>
                    <section className="recent-section">
                        <header className="section-heading"><h2>Đóng góp minh họa</h2></header>
                        <div className="panel recent-panel">
                            {donors.map(donor => (
                                <div className="record-row" key={donor.name}>
                                    <span className="icon-tile ochre"><HandHeart size={18} /></span>
                                    <div className="record-text"><strong>{donor.name}</strong><span>{donor.note}</span></div>
                                    <strong className="green-text">{currency(donor.amount)}</strong>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
                <section className="panel form-panel donation-form">
                    <h2>Mức đóng góp</h2>
                    <div className="form-stack">
                        <div className="amount-options" role="group" aria-label="Chọn mức đóng góp">
                            {amounts.map(amount => <button key={amount} className="button" type="button" aria-pressed={preset === amount}
                                onClick={() => { setPreset(amount); setCustom('') }}>{currency(amount)}</button>)}
                        </div>
                        <label className="field"><span>Số tiền khác (₫)</span><input type="number" min={1} value={custom} onChange={event => { setCustom(event.target.value); setPreset(null) }} /></label>
                        <label className="field"><span>Lời hồi hướng (tùy chọn)</span><textarea rows={3} /></label>
                        <button type="button" className="button primary" disabled>Chưa mở nhận đóng góp</button>
                    </div>
                </section>
            </div>
        </>
    )
}
