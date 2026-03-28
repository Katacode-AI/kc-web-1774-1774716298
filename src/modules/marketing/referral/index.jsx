import { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useUser, openWhatsApp } from '@katacode/store'

// ─── Rank Badge ───────────────────────────────────────────────────────────────

function RankBadge({ rank }) {
  if (rank === 1) return <span className="text-xl select-none" title="Gold">🥇</span>
  if (rank === 2) return <span className="text-xl select-none" title="Silver">🥈</span>
  if (rank === 3) return <span className="text-xl select-none" title="Bronze">🥉</span>
  return (
    <span
      className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
      style={{ backgroundColor: 'var(--border)', color: 'var(--text-muted)' }}
    >
      {rank}
    </span>
  )
}

// ─── Leaderboard Row ──────────────────────────────────────────────────────────

function LeaderboardRow({ entry, rank, isMe, lang }) {
  return (
    <div
      className="flex items-center gap-3 rounded-xl px-3 py-2.5"
      style={{
        backgroundColor: isMe ? 'color-mix(in srgb, var(--primary) 10%, transparent)' : 'var(--card)',
        border: isMe ? '1px solid var(--primary)' : '1px solid var(--border)',
      }}
    >
      <div className="flex-shrink-0 flex items-center justify-center w-8">
        <RankBadge rank={rank} />
      </div>
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0"
        style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
      >
        {(entry.referrerName || '?').charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>
          {entry.referrerName}
          {isMe && (
            <span className="ml-2 text-xs font-normal" style={{ color: 'var(--primary)' }}>
              ({lang === 'id' ? 'Kamu' : 'You'})
            </span>
          )}
        </p>
      </div>
      <span className="font-bold text-sm flex-shrink-0" style={{ color: 'var(--primary)' }}>
        {entry.count} {lang === 'id' ? 'teman' : 'friends'}
      </span>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Referral({ lang = 'id', onNavigate, className = '' }) {
  const { t, formatPrice } = useLocale(lang)
  const { user } = useUser()
  const { data: referrals, loading } = useDB('referrals')
  const { data: configArr } = useDB('referral-config')

  const [copied, setCopied] = useState(false)

  // Config from DB (first record wins) or fallback defaults
  const config = useMemo(() => {
    const base = configArr && configArr.length > 0 ? configArr[0] : {}
    return {
      referrerReward: base.referrerReward || 10000,
      refereeReward: base.refereeReward || 5000,
      ...base,
    }
  }, [configArr])

  // My referral code — derived from user id
  const myCode = useMemo(() => {
    if (!user?.id) return null
    return `REF-${user.id.slice(-6).toUpperCase()}`
  }, [user])

  // Count of friends I've referred
  const myReferralCount = useMemo(() => {
    if (!user?.id) return 0
    return referrals.filter((r) => r.referrerId === user.id).length
  }, [referrals, user])

  // Leaderboard: top 5 by referral count
  const leaderboard = useMemo(() => {
    const map = {}
    referrals.forEach((r) => {
      if (!r.referrerId) return
      if (!map[r.referrerId]) {
        map[r.referrerId] = { referrerId: r.referrerId, referrerName: r.referrerName || r.referrerId, count: 0 }
      }
      map[r.referrerId].count += 1
    })
    return Object.values(map)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [referrals])

  function handleCopy() {
    if (!myCode) return
    if (navigator.clipboard) {
      navigator.clipboard.writeText(myCode).catch(() => {})
    } else {
      // Fallback for environments without clipboard API
      const el = document.createElement('textarea')
      el.value = myCode
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleShareWA() {
    if (!myCode) return
    const message = lang === 'id'
      ? `Hei! Daftarkan diri kamu dan gunakan kode referral saya *${myCode}* untuk dapat diskon ${formatPrice(config.refereeReward)}! 🎉`
      : `Hey! Sign up and use my referral code *${myCode}* to get ${formatPrice(config.refereeReward)} off! 🎉`
    openWhatsApp({ message })
  }

  return (
    <div className={`flex flex-col gap-5 px-4 pb-8 pt-4 ${className}`}>
      {/* Header */}
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
        🤝 {t('referral.title')}
      </h1>

      {/* Reward info card */}
      <div
        className="rounded-xl p-4 flex flex-col gap-2"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
          {t('referral.reward_text')}
        </p>
        <div className="grid grid-cols-2 gap-3 mt-1">
          <div
            className="rounded-xl p-3 text-center"
            style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
          >
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {lang === 'id' ? 'Kamu dapat' : 'You get'}
            </p>
            <p className="font-bold text-lg mt-0.5" style={{ color: 'var(--primary)' }}>
              {formatPrice(config.referrerReward)}
            </p>
          </div>
          <div
            className="rounded-xl p-3 text-center"
            style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
          >
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {lang === 'id' ? 'Teman dapat' : 'Friend gets'}
            </p>
            <p className="font-bold text-lg mt-0.5" style={{ color: 'var(--secondary)' }}>
              {formatPrice(config.refereeReward)}
            </p>
          </div>
        </div>
      </div>

      {/* My referral code */}
      <div
        className="rounded-xl p-4 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
          {t('referral.your_code')}
        </p>

        {/* Code box */}
        <div
          className="rounded-xl py-4 px-5 flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--bg)', border: '2px dashed var(--primary)' }}
        >
          <span
            className="text-2xl font-bold tracking-widest"
            style={{ fontFamily: 'monospace', color: 'var(--primary)' }}
          >
            {myCode || '—'}
          </span>
          <button
            onClick={handleCopy}
            disabled={!myCode}
            className="rounded-lg px-4 py-2 text-sm font-semibold transition-opacity active:opacity-80 flex-shrink-0"
            style={{
              backgroundColor: copied ? 'var(--secondary)' : 'var(--primary)',
              color: '#ffffff',
            }}
          >
            {copied ? `✓ ${t('referral.copied')}` : t('referral.copy')}
          </button>
        </div>

        {/* Share via WhatsApp */}
        <button
          onClick={handleShareWA}
          disabled={!myCode}
          className="w-full rounded-xl py-3 font-bold text-sm flex items-center justify-center gap-2 transition-opacity active:opacity-80"
          style={{ backgroundColor: '#25D366', color: '#ffffff' }}
        >
          📲 {t('referral.share_wa')}
        </button>
      </div>

      {/* My referral count */}
      <div
        className="rounded-xl px-4 py-3 flex items-center justify-between"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <p className="text-sm" style={{ color: 'var(--text)' }}>
          {t('referral.total_referrals')}
        </p>
        <span className="font-bold text-lg" style={{ color: 'var(--primary)' }}>
          {myReferralCount}
        </span>
      </div>

      {/* Leaderboard */}
      <div className="flex flex-col gap-3">
        <h2 className="font-bold text-base" style={{ color: 'var(--text)' }}>
          🏆 {t('referral.leaderboard')}
        </h2>

        {loading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="flex flex-col items-center py-10 gap-2 text-center">
            <span className="text-4xl select-none">🤝</span>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('referral.no_referrals')}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {leaderboard.map((entry, idx) => (
              <LeaderboardRow
                key={entry.referrerId}
                entry={entry}
                rank={idx + 1}
                isMe={user?.id === entry.referrerId}
                lang={lang}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
