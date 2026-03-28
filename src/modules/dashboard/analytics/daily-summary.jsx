// DailySummary — compact card showing today's revenue, orders, top item + 7-day sparkline SVG.
// Embeddable in the dashboard overview page.

import React, { useMemo } from 'react'
import { useLocale } from '@katacode/locales'

export default function DailySummary({ lang, orders = [], className = '' }) {
  const { t, formatPrice } = useLocale(lang)

  const today = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10)
    return orders.filter((o) => {
      const d = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
      return d === todayStr && o.status !== 'cancelled'
    })
  }, [orders])

  const todayRevenue = today.reduce((sum, o) => sum + (o.total || 0), 0)
  const todayOrders = today.length

  const topItem = useMemo(() => {
    const counts = {}
    today.forEach((o) => {
      ;(o.items || []).forEach((item) => {
        counts[item.name] = (counts[item.name] || 0) + item.quantity
      })
    })
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
    return entries[0] ? entries[0][0] : null
  }, [today])

  // 7-day revenue for sparkline
  const spark7 = useMemo(() => {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().slice(0, 10)
      const rev = orders
        .filter((o) => {
          const od = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
          return od === dateStr && o.status !== 'cancelled'
        })
        .reduce((sum, o) => sum + (o.total || 0), 0)
      days.push(rev)
    }
    return days
  }, [orders])

  const sparkMax = Math.max(...spark7, 1)

  // SVG sparkline path
  const width = 80
  const height = 28
  const sparkPath = spark7
    .map((v, i) => {
      const x = (i / 6) * width
      const y = height - (v / sparkMax) * height
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className={`rounded-xl p-4 shadow-sm ${className}`}
      style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 10%, transparent)' }}>
      <div className="flex items-start justify-between gap-2">
        {/* Stats */}
        <div className="flex-1 min-w-0">
          <p className="text-xs mb-1" style={{ color: 'color-mix(in srgb, var(--text) 55%, transparent)' }}>
            {t('dashboard.analytics.today_revenue')}
          </p>
          <p className="text-2xl font-bold leading-tight" style={{ color: 'var(--primary)' }}>
            {formatPrice(todayRevenue)}
          </p>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
              📋 {todayOrders} {t('dashboard.analytics.today_orders').toLowerCase()}
            </span>
            {topItem && (
              <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
                🏆 {topItem}
              </span>
            )}
          </div>
        </div>

        {/* Sparkline */}
        <div className="flex-shrink-0 pt-1">
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
            {/* Filled area under sparkline */}
            <defs>
              <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path
              d={`${sparkPath} L${width},${height} L0,${height} Z`}
              fill="url(#sparkFill)"
            />
            <path
              d={sparkPath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Last dot */}
            {spark7.length > 0 && (
              <circle
                cx={width}
                cy={height - (spark7[6] / sparkMax) * height}
                r="3"
                fill="var(--primary)"
              />
            )}
          </svg>
          <p className="text-center mt-0.5" style={{ fontSize: 9, color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
            7d
          </p>
        </div>
      </div>
    </div>
  )
}
