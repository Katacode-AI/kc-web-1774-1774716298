import { useState } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useUser } from '@katacode/store'

// ─── Translation Map ──────────────────────────────────────────────────────────

const T = {
  id: {
    title: 'Tips untuk Staf',
    subtitle: 'Bagaimana layanan kami hari ini?',
    preset_5k: 'Rp 5.000',
    preset_10k: 'Rp 10.000',
    preset_20k: 'Rp 20.000',
    custom: 'Nominal Lain',
    custom_placeholder: 'Masukkan nominal...',
    or_percent: 'Atau pilih persentase',
    pct_5: '5%',
    pct_10: '10%',
    pct_15: '15%',
    staff: 'Untuk',
    all_staff: 'Semua Staf',
    send_tip: 'Kirim Tips',
    thank_you: 'Terima kasih! 🙏',
    thank_you_sub: 'Tips kamu sangat berarti bagi kami',
    skip: 'Lewati',
    total_tips: 'Total Tips Hari Ini',
    tip_history: 'Riwayat Tips',
    no_tips: 'Belum ada tips',
    from: 'dari',
    amount: 'Nominal',
    loading: 'Memuat...',
  },
  en: {
    title: 'Tip the Staff',
    subtitle: 'How was our service today?',
    preset_5k: 'Rp 5,000',
    preset_10k: 'Rp 10,000',
    preset_20k: 'Rp 20,000',
    custom: 'Custom Amount',
    custom_placeholder: 'Enter amount...',
    or_percent: 'Or choose a percentage',
    pct_5: '5%',
    pct_10: '10%',
    pct_15: '15%',
    staff: 'For',
    all_staff: 'All Staff',
    send_tip: 'Send Tip',
    thank_you: 'Thank you! 🙏',
    thank_you_sub: 'Your tip means a lot to us',
    skip: 'Skip',
    total_tips: "Today's Total Tips",
    tip_history: 'Tip History',
    no_tips: 'No tips yet',
    from: 'from',
    amount: 'Amount',
    loading: 'Loading...',
  },
}

const PRESETS = [5000, 10000, 20000]
const PERCENTAGES = [5, 10, 15]

// ─── Thank You Animation ──────────────────────────────────────────────────────

function ThankYouScreen({ t, onDone }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-5 text-center">
      <div className="text-7xl animate-bounce select-none">🙏</div>
      <div>
        <p className="text-2xl font-black" style={{ color: 'var(--primary)' }}>{t.thank_you}</p>
        <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>{t.thank_you_sub}</p>
      </div>
      <button
        onClick={onDone}
        className="rounded-full px-8 py-3 font-semibold text-sm mt-4"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)' }}
      >
        OK
      </button>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Tipping({ lang = 'id', onNavigate, className = '', isOwner = false, orderTotal = 0, staffName = '', orderId = '' }) {
  const t = T[lang] || T.id
  const { formatPrice } = useLocale(lang)
  const { user } = useUser()
  const { data: tips, loading, add } = useDB('tips')

  const [selected, setSelected] = useState(null) // preset amount
  const [customAmount, setCustomAmount] = useState('')
  const [selectedPct, setSelectedPct] = useState(null)
  const [done, setDone] = useState(false)

  const tipAmount = selected || (customAmount ? parseInt(customAmount.replace(/\D/g, '')) : 0) || (selectedPct && orderTotal ? Math.round(orderTotal * selectedPct / 100) : 0)

  async function handleSendTip() {
    if (!tipAmount) return
    await add({
      amount: tipAmount,
      staffName: staffName || t.all_staff,
      orderId: orderId || null,
      customerName: user?.name || 'Pelanggan',
      createdAt: new Date().toISOString(),
    })
    setDone(true)
  }

  // ── Owner view ───────────────────────────────────────────────────────────
  if (isOwner) {
    const todayTips = tips.filter((tip) => tip.createdAt?.startsWith(new Date().toISOString().slice(0, 10)))
    const todayTotal = todayTips.reduce((s, tip) => s + (tip.amount || 0), 0)

    return (
      <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>💰 {t.title}</h1>

        {/* Today total */}
        <div className="rounded-xl px-4 py-4" style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}>
          <p className="text-sm opacity-80">{t.total_tips}</p>
          <p className="text-3xl font-black">{formatPrice(todayTotal)}</p>
          <p className="text-xs opacity-70">{todayTips.length} tips</p>
        </div>

        {/* History */}
        <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>{t.tip_history}</p>
        {loading ? (
          <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />)}</div>
        ) : tips.length === 0 ? (
          <div className="flex flex-col items-center py-10 gap-2 text-center">
            <span className="text-4xl">💰</span>
            <p style={{ color: 'var(--text-muted)' }}>{t.no_tips}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {[...tips].reverse().slice(0, 20).map((tip) => (
              <div key={tip.id} className="rounded-xl px-4 py-3 flex items-center justify-between" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{tip.staffName || t.all_staff}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t.from} {tip.customerName} · {tip.createdAt ? new Date(tip.createdAt).toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : ''}
                  </p>
                </div>
                <span className="font-bold" style={{ color: 'var(--secondary)' }}>{formatPrice(tip.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Customer view ─────────────────────────────────────────────────────────
  if (done) return <ThankYouScreen t={t} onDone={() => { setDone(false); onNavigate?.('/') }} />

  return (
    <div className={`flex flex-col gap-5 px-4 pb-8 pt-4 ${className}`}>
      <div className="text-center">
        <div className="text-5xl mb-3">💰</div>
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>{t.title}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{t.subtitle}</p>
        {staffName && <p className="text-sm font-semibold mt-1" style={{ color: 'var(--primary)' }}>👤 {staffName}</p>}
      </div>

      {/* Preset amounts */}
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        {PRESETS.map((amt) => (
          <button
            key={amt}
            onClick={() => { setSelected(selected === amt ? null : amt); setCustomAmount(''); setSelectedPct(null) }}
            className="rounded-xl py-4 font-bold text-sm transition-all active:scale-95"
            style={{
              backgroundColor: selected === amt ? 'var(--primary)' : 'var(--card)',
              color: selected === amt ? '#ffffff' : 'var(--text)',
              border: `1px solid ${selected === amt ? 'var(--primary)' : 'var(--border)'}`,
            }}
          >
            {formatPrice(amt)}
          </button>
        ))}
      </div>

      {/* Percentage buttons */}
      {orderTotal > 0 && (
        <>
          <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>{t.or_percent}</p>
          <div className="flex gap-2">
            {PERCENTAGES.map((pct) => {
              const pctAmt = Math.round(orderTotal * pct / 100)
              return (
                <button
                  key={pct}
                  onClick={() => { setSelectedPct(selectedPct === pct ? null : pct); setSelected(null); setCustomAmount('') }}
                  className="flex-1 rounded-xl py-3 flex flex-col items-center transition-all"
                  style={{
                    backgroundColor: selectedPct === pct ? 'var(--secondary)' : 'var(--card)',
                    border: `1px solid ${selectedPct === pct ? 'var(--secondary)' : 'var(--border)'}`,
                  }}
                >
                  <span className="font-bold text-sm" style={{ color: selectedPct === pct ? '#ffffff' : 'var(--text)' }}>{pct}%</span>
                  <span className="text-xs" style={{ color: selectedPct === pct ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)' }}>{formatPrice(pctAmt)}</span>
                </button>
              )
            })}
          </div>
        </>
      )}

      {/* Custom input */}
      <div>
        <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>{t.custom}</p>
        <input
          type="number"
          value={customAmount}
          onChange={(e) => { setCustomAmount(e.target.value); setSelected(null); setSelectedPct(null) }}
          placeholder={t.custom_placeholder}
          className="w-full rounded-xl px-4 py-3 text-sm outline-none"
          style={{ backgroundColor: 'var(--card)', border: `1px solid ${customAmount ? 'var(--primary)' : 'var(--border)'}`, color: 'var(--text)' }}
        />
      </div>

      {/* Amount preview */}
      {tipAmount > 0 && (
        <div className="rounded-xl px-4 py-3 text-center" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.amount}</p>
          <p className="text-2xl font-black" style={{ color: 'var(--primary)' }}>{formatPrice(tipAmount)}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2">
        <button
          onClick={handleSendTip}
          disabled={!tipAmount}
          className="w-full rounded-xl py-3.5 font-bold text-sm transition-opacity"
          style={{ backgroundColor: tipAmount ? 'var(--primary)' : 'var(--border)', color: '#ffffff', opacity: tipAmount ? 1 : 0.5 }}
        >
          💰 {t.send_tip}
        </button>
        <button
          onClick={() => onNavigate?.('/')}
          className="w-full rounded-xl py-3 text-sm"
          style={{ color: 'var(--text-muted)' }}
        >
          {t.skip}
        </button>
      </div>
    </div>
  )
}
