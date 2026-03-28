import { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useUser, useEvent, emitEvent } from '@katacode/store'

// ─── Stamp Circle ─────────────────────────────────────────────────────────────

function StampCircle({ filled, index }) {
  return (
    <div
      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all"
      style={{
        backgroundColor: filled ? 'var(--secondary)' : 'transparent',
        border: filled ? '2px solid var(--secondary)' : '2px solid var(--border)',
      }}
      aria-label={filled ? `Stamp ${index + 1} filled` : `Stamp ${index + 1} empty`}
    >
      {filled && (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M4 10l4.5 4.5L16 6"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  )
}

// ─── Customer Card (owner view) ───────────────────────────────────────────────

function CustomerStampCard({ record, lang, formatPrice, t }) {
  const stampCount = record.stampCount || 0
  const isFull = stampCount >= 10

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-3"
      style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0"
            style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
          >
            {(record.customerName || '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>
              {record.customerName || record.customerId}
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {t('loyalty.progress').replace('{count}', stampCount).replace('{total}', 10)} · {record.totalCards || 0} {t('loyalty.redeemed')}
            </p>
          </div>
        </div>
        {isFull && (
          <span
            className="text-xs rounded-full px-2 py-0.5 font-bold flex-shrink-0"
            style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
          >
            {t('loyalty.full_card')}
          </span>
        )}
      </div>

      {/* Mini stamp grid */}
      <div className="flex gap-1.5 flex-wrap">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="w-6 h-6 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: i < stampCount ? 'var(--secondary)' : 'transparent',
              border: i < stampCount ? '2px solid var(--secondary)' : '2px solid var(--border)',
            }}
          >
            {i < stampCount && (
              <svg width="12" height="12" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M4 10l4.5 4.5L16 6" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function LoyaltyStamps({ lang = 'id', onNavigate, className = '', isOwner = false }) {
  const { t, formatPrice } = useLocale(lang)
  const { user } = useUser()
  const { data: allRecords, loading, add, update } = useDB('loyalty')

  const [redeemSuccess, setRedeemSuccess] = useState(false)
  const [stampAdded, setStampAdded] = useState(false)

  // Current user's record
  const myRecord = useMemo(() => {
    if (!user?.id) return null
    return allRecords.find((r) => r.customerId === user.id) || null
  }, [allRecords, user])

  const stampCount = myRecord?.stampCount || 0
  const isFull = stampCount >= 10

  // Listen for order:placed — auto-stamp
  useEvent('order:placed', async ({ orderId }) => {
    if (!user?.id) return
    if (myRecord) {
      const next = (myRecord.stampCount || 0) + 1
      await update(myRecord.id, { stampCount: next, lastOrderId: orderId, updatedAt: new Date().toISOString() })
    } else {
      await add({
        customerId: user.id,
        customerName: user.name || user.email || 'Customer',
        stampCount: 1,
        totalCards: 0,
        lastOrderId: orderId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    }
    setStampAdded(true)
    setTimeout(() => setStampAdded(false), 2500)
    emitEvent('loyalty:stamp-added', { userId: user.id })
  })

  async function handleRedeem() {
    if (!myRecord || !isFull) return
    await update(myRecord.id, {
      stampCount: 0,
      totalCards: (myRecord.totalCards || 0) + 1,
      updatedAt: new Date().toISOString(),
    })
    setRedeemSuccess(true)
    setTimeout(() => setRedeemSuccess(false), 3000)
    emitEvent('loyalty:redeemed', { userId: user.id })
  }

  // ── Owner View ───────────────────────────────────────────────────────────────

  if (isOwner) {
    return (
      <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
            🎟️ {t('loyalty.title')}
          </h1>
          <span
            className="text-xs rounded-full px-3 py-1 font-semibold"
            style={{ backgroundColor: 'var(--card)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
          >
            {allRecords.length} {lang === 'id' ? 'pelanggan' : 'customers'}
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
            ))}
          </div>
        ) : allRecords.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 text-center">
            <span className="text-5xl select-none">🎟️</span>
            <p className="font-semibold" style={{ color: 'var(--text)' }}>{t('loyalty.no_stamps')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {allRecords.map((record) => (
              <CustomerStampCard key={record.id} record={record} lang={lang} formatPrice={formatPrice} t={t} />
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Customer View ────────────────────────────────────────────────────────────

  return (
    <div className={`flex flex-col gap-5 px-4 pb-8 pt-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
          🎟️ {t('loyalty.title')}
        </h1>
        {stampAdded && (
          <span
            className="text-xs rounded-full px-3 py-1 font-semibold"
            style={{ backgroundColor: 'var(--secondary)', color: '#ffffff' }}
          >
            ✓ {t('loyalty.stamp_added')}
          </span>
        )}
        {redeemSuccess && (
          <span
            className="text-xs rounded-full px-3 py-1 font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
          >
            🎉 {t('loyalty.redeemed')}
          </span>
        )}
      </div>

      {/* Card */}
      <div
        className="rounded-2xl p-5 flex flex-col gap-4"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
      >
        {/* Progress text */}
        <div className="flex items-center justify-between">
          <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
            {t('loyalty.buy_x_get_1')}
          </p>
          <span className="font-bold text-sm" style={{ color: 'var(--primary)' }}>
            {stampCount}/10
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, (stampCount / 10) * 100)}%`, backgroundColor: 'var(--secondary)' }}
          />
        </div>

        {/* Stamp grid */}
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
          {Array.from({ length: 10 }).map((_, i) => (
            <StampCircle key={i} filled={i < stampCount} index={i} />
          ))}
        </div>

        {/* Progress label */}
        <p className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {t('loyalty.progress').replace('{count}', stampCount).replace('{total}', 10)}
        </p>

        {/* Redeem button */}
        {isFull && (
          <button
            onClick={handleRedeem}
            className="w-full rounded-xl py-3.5 font-bold text-base transition-opacity active:opacity-80"
            style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
          >
            🎁 {t('loyalty.redeem')}
          </button>
        )}
      </div>

      {/* Past cards redeemed */}
      {myRecord && (myRecord.totalCards || 0) > 0 && (
        <div
          className="rounded-xl px-4 py-3 flex items-center justify-between"
          style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {t('loyalty.redeemed')}
          </span>
          <span className="font-bold text-sm" style={{ color: 'var(--primary)' }}>
            {myRecord.totalCards}x
          </span>
        </div>
      )}

      {/* No stamps yet hint */}
      {!loading && stampCount === 0 && (
        <p className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {t('loyalty.no_stamps')}
        </p>
      )}
    </div>
  )
}
