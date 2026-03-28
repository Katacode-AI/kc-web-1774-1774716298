import { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useUser, useEvent } from '@katacode/store'

// ─── Translation Map ──────────────────────────────────────────────────────────

const T = {
  id: {
    title: 'Ulasan Pelanggan',
    prompt: 'Bagaimana pengalaman kamu?',
    nps_question: 'Seberapa besar kemungkinan kamu merekomendasikan kami?',
    nps_hint_low: 'Sangat tidak mungkin',
    nps_hint_high: 'Sangat mungkin',
    text_placeholder: 'Ceritakan pengalamanmu... (opsional)',
    submit: 'Kirim Ulasan',
    skip: 'Lewati',
    thank_you: 'Terima kasih! 🙏',
    thank_you_sub: 'Ulasan kamu sangat membantu kami berkembang',
    avg_rating: 'Rating Rata-rata',
    total_reviews: 'Total Ulasan',
    nps_score: 'NPS Score',
    reviews: 'Daftar Ulasan',
    no_reviews: 'Belum ada ulasan',
    loading: 'Memuat...',
    promoters: 'Promoter',
    passives: 'Pasif',
    detractors: 'Kritik',
    anonymous: 'Anonim',
    today: 'Hari ini',
    this_week: 'Minggu ini',
    this_month: 'Bulan ini',
    all: 'Semua',
    filter: 'Filter',
    emoji_1: '😡',
    emoji_2: '😐',
    emoji_3: '😊',
    emoji_4: '😄',
    emoji_5: '🤩',
    label_1: 'Buruk',
    label_2: 'Biasa',
    label_3: 'Oke',
    label_4: 'Bagus',
    label_5: 'Luar Biasa!',
  },
  en: {
    title: 'Customer Feedback',
    prompt: 'How was your experience?',
    nps_question: 'How likely are you to recommend us?',
    nps_hint_low: 'Not likely',
    nps_hint_high: 'Very likely',
    text_placeholder: 'Tell us about your experience... (optional)',
    submit: 'Submit Feedback',
    skip: 'Skip',
    thank_you: 'Thank you! 🙏',
    thank_you_sub: 'Your feedback helps us improve',
    avg_rating: 'Average Rating',
    total_reviews: 'Total Reviews',
    nps_score: 'NPS Score',
    reviews: 'Review List',
    no_reviews: 'No reviews yet',
    loading: 'Loading...',
    promoters: 'Promoters',
    passives: 'Passives',
    detractors: 'Detractors',
    anonymous: 'Anonymous',
    today: 'Today',
    this_week: 'This week',
    this_month: 'This month',
    all: 'All',
    filter: 'Filter',
    emoji_1: '😡',
    emoji_2: '😐',
    emoji_3: '😊',
    emoji_4: '😄',
    emoji_5: '🤩',
    label_1: 'Bad',
    label_2: 'Okay',
    label_3: 'Good',
    label_4: 'Great',
    label_5: 'Amazing!',
  },
}

const EMOJIS = [1, 2, 3, 4, 5]
const RATING_COLORS = { 1: '#ef4444', 2: '#f97316', 3: '#eab308', 4: '#22c55e', 5: '#8b5cf6' }

// ─── NPS Indicator ────────────────────────────────────────────────────────────

function NPSBar({ score, promoters, passives, detractors, total, t }) {
  const proPct = total > 0 ? (promoters / total) * 100 : 0
  const pasPct = total > 0 ? (passives / total) * 100 : 0
  const detPct = total > 0 ? (detractors / total) * 100 : 0

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-0.5 h-3 rounded-full overflow-hidden">
        <div style={{ width: `${detPct}%`, backgroundColor: '#ef4444' }} />
        <div style={{ width: `${pasPct}%`, backgroundColor: '#eab308' }} />
        <div style={{ width: `${proPct}%`, backgroundColor: '#22c55e' }} />
      </div>
      <div className="flex justify-between text-xs">
        <span style={{ color: '#ef4444' }}>😡 {t.detractors} {Math.round(detPct)}%</span>
        <span style={{ color: '#eab308' }}>😐 {t.passives} {Math.round(pasPct)}%</span>
        <span style={{ color: '#22c55e' }}>😊 {t.promoters} {Math.round(proPct)}%</span>
      </div>
    </div>
  )
}

// ─── Feedback Form ────────────────────────────────────────────────────────────

function FeedbackForm({ t, onSubmit, onSkip }) {
  const [rating, setRating] = useState(null)
  const [nps, setNps] = useState(null)
  const [text, setText] = useState('')
  const [done, setDone] = useState(false)

  async function handleSubmit() {
    if (!rating) return
    await onSubmit({ rating, nps, text: text.trim(), createdAt: new Date().toISOString() })
    setDone(true)
  }

  if (done) {
    return (
      <div className="flex flex-col items-center py-12 gap-4 text-center">
        <div className="text-6xl animate-bounce">🙏</div>
        <p className="text-xl font-black" style={{ color: 'var(--primary)' }}>{t.thank_you}</p>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{t.thank_you_sub}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Emoji rating */}
      <div className="flex flex-col items-center gap-3">
        <p className="font-semibold text-base text-center" style={{ color: 'var(--text)' }}>{t.prompt}</p>
        <div className="flex gap-3">
          {EMOJIS.map((v) => (
            <button
              key={v}
              onClick={() => setRating(rating === v ? null : v)}
              className="flex flex-col items-center gap-1 transition-all active:scale-90"
              style={{ opacity: rating !== null && rating !== v ? 0.4 : 1 }}
            >
              <span
                className="text-4xl transition-transform"
                style={{ transform: rating === v ? 'scale(1.3)' : 'scale(1)' }}
              >
                {t[`emoji_${v}`]}
              </span>
              <span className="text-xs font-semibold" style={{ color: rating === v ? RATING_COLORS[v] : 'var(--text-muted)' }}>
                {t[`label_${v}`]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* NPS */}
      <div className="flex flex-col gap-2">
        <p className="text-sm text-center" style={{ color: 'var(--text)' }}>{t.nps_question}</p>
        <div className="flex gap-1 justify-center flex-wrap">
          {Array.from({ length: 11 }, (_, i) => (
            <button
              key={i}
              onClick={() => setNps(nps === i ? null : i)}
              className="w-8 h-8 rounded-lg text-xs font-bold transition-all"
              style={{
                backgroundColor: nps === i ? (i <= 6 ? '#ef4444' : i <= 8 ? '#eab308' : '#22c55e') : 'var(--card)',
                color: nps === i ? '#ffffff' : 'var(--text)',
                border: `1px solid ${nps === i ? 'transparent' : 'var(--border)'}`,
              }}
            >
              {i}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>{t.nps_hint_low}</span>
          <span>{t.nps_hint_high}</span>
        </div>
      </div>

      {/* Text */}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.text_placeholder}
        rows={3}
        className="rounded-xl px-4 py-3 text-sm outline-none resize-none"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)' }}
      />

      <div className="flex flex-col gap-2">
        <button
          onClick={handleSubmit}
          disabled={!rating}
          className="w-full rounded-xl py-3.5 font-bold text-sm"
          style={{ backgroundColor: rating ? 'var(--primary)' : 'var(--border)', color: '#ffffff' }}
        >
          {t.submit}
        </button>
        <button onClick={onSkip} className="text-sm text-center py-2" style={{ color: 'var(--text-muted)' }}>
          {t.skip}
        </button>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function FeedbackSurvey({ lang = 'id', onNavigate, className = '', isOwner = false, autoShow = false }) {
  const t = T[lang] || T.id
  const { formatPrice } = useLocale(lang)
  const { user } = useUser()
  const { data: feedbacks, loading, add } = useDB('feedback')

  const [showForm, setShowForm] = useState(autoShow)
  const [filterPeriod, setFilterPeriod] = useState('all')

  // Auto-show after order delivered
  useEvent('order:delivered', () => {
    if (!isOwner) setShowForm(true)
  })

  const stats = useMemo(() => {
    if (!feedbacks.length) return { avg: 0, total: 0, npsScore: 0, promoters: 0, passives: 0, detractors: 0 }
    const withRating = feedbacks.filter((f) => f.rating)
    const avg = withRating.reduce((s, f) => s + f.rating, 0) / (withRating.length || 1)
    const withNps = feedbacks.filter((f) => f.nps !== undefined && f.nps !== null)
    const promoters = withNps.filter((f) => f.nps >= 9).length
    const passives = withNps.filter((f) => f.nps >= 7 && f.nps <= 8).length
    const detractors = withNps.filter((f) => f.nps <= 6).length
    const npsScore = withNps.length > 0 ? Math.round(((promoters - detractors) / withNps.length) * 100) : 0
    return { avg, total: feedbacks.length, npsScore, promoters, passives, detractors, npsTotal: withNps.length }
  }, [feedbacks])

  const filteredFeedbacks = useMemo(() => {
    const now = new Date()
    const today = now.toISOString().slice(0, 10)
    return feedbacks.filter((f) => {
      if (!f.createdAt) return true
      const d = f.createdAt.slice(0, 10)
      if (filterPeriod === 'today') return d === today
      if (filterPeriod === 'this_week') {
        const monday = new Date(now); monday.setDate(now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1))
        return d >= monday.toISOString().slice(0, 10)
      }
      if (filterPeriod === 'this_month') return d.slice(0, 7) === today.slice(0, 7)
      return true
    }).reverse()
  }, [feedbacks, filterPeriod])

  async function handleSubmit(data) {
    await add({ ...data, userId: user?.id || null, userName: user?.name || t.anonymous })
    setShowForm(false)
  }

  // ── Customer: show form popup ─────────────────────────────────────────────
  if (showForm && !isOwner) {
    return (
      <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>⭐ {t.title}</h1>
        <FeedbackForm t={t} onSubmit={handleSubmit} onSkip={() => setShowForm(false)} />
      </div>
    )
  }

  // ── Customer: button to open form ─────────────────────────────────────────
  if (!isOwner) {
    return (
      <div className={`px-4 pb-4 pt-2 ${className}`}>
        <button
          onClick={() => setShowForm(true)}
          className="w-full rounded-xl py-3 font-semibold text-sm"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          ⭐ {t.prompt}
        </button>
      </div>
    )
  }

  // ── Owner view ────────────────────────────────────────────────────────────
  return (
    <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>⭐ {t.title}</h1>

      {/* Stats */}
      <div className="flex gap-2">
        <div className="flex-1 rounded-xl p-4 flex flex-col items-center gap-1" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}>
          <p className="text-3xl font-black" style={{ color: 'var(--primary)' }}>{stats.avg.toFixed(1)}</p>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="text-sm" style={{ color: i <= Math.round(stats.avg) ? '#eab308' : 'var(--border)' }}>★</span>
            ))}
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{stats.total} {t.total_reviews}</p>
        </div>
        <div className="flex-1 rounded-xl p-4 flex flex-col items-center gap-1" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}>
          <p className="text-3xl font-black" style={{ color: stats.npsScore >= 0 ? 'var(--secondary)' : '#ef4444' }}>{stats.npsScore > 0 ? '+' : ''}{stats.npsScore}</p>
          <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{t.nps_score}</p>
        </div>
      </div>

      {/* NPS bar */}
      {stats.npsTotal > 0 && (
        <NPSBar score={stats.npsScore} promoters={stats.promoters} passives={stats.passives} detractors={stats.detractors} total={stats.npsTotal} t={t} />
      )}

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['all', 'today', 'this_week', 'this_month'].map((p) => (
          <button key={p} onClick={() => setFilterPeriod(p)} className="rounded-full px-3 py-1.5 text-xs font-semibold flex-shrink-0" style={{ backgroundColor: filterPeriod === p ? 'var(--primary)' : 'var(--card)', color: filterPeriod === p ? '#ffffff' : 'var(--text)', border: `1px solid ${filterPeriod === p ? 'var(--primary)' : 'var(--border)'}` }}>
            {t[p]}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />)}</div>
      ) : filteredFeedbacks.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-3 text-center">
          <span className="text-5xl select-none">⭐</span>
          <p className="font-semibold" style={{ color: 'var(--text)' }}>{t.no_reviews}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filteredFeedbacks.map((fb) => (
            <div key={fb.id} className="rounded-xl p-4 flex flex-col gap-2" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                  {t[`emoji_${fb.rating}`] || '⭐'} {fb.userName || t.anonymous}
                </p>
                <div className="flex items-center gap-2">
                  {fb.nps !== undefined && fb.nps !== null && (
                    <span className="text-xs rounded-full px-2 py-0.5" style={{ backgroundColor: fb.nps >= 9 ? '#dcfce7' : fb.nps >= 7 ? '#fef9c3' : '#fee2e2', color: fb.nps >= 9 ? '#166534' : fb.nps >= 7 ? '#854d0e' : '#dc2626' }}>
                      NPS: {fb.nps}
                    </span>
                  )}
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {fb.createdAt ? new Date(fb.createdAt).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US') : ''}
                  </p>
                </div>
              </div>
              {fb.text && <p className="text-sm italic" style={{ color: 'var(--text-muted)' }}>"{fb.text}"</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
