// Sales Analytics — revenue charts (pure SVG), best sellers, peak hours heatmap,
// revenue by category, date range picker, WhatsApp export.

import React, { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { openWhatsApp, useBusiness } from '@katacode/store'

const RANGE_OPTIONS = ['today', '7', '30', 'custom']

// Seed orders for development/preview
function buildSeedOrders() {
  const categories = ['Makanan', 'Minuman', 'Lauk', 'Snack']
  const items = [
    { name: 'Nasi Goreng Spesial', price: 15000, category: 'Makanan' },
    { name: 'Mie Goreng', price: 13000, category: 'Makanan' },
    { name: 'Ayam Bakar', price: 18000, category: 'Makanan' },
    { name: 'Es Teh Manis', price: 5000, category: 'Minuman' },
    { name: 'Sate Ayam', price: 20000, category: 'Makanan' },
    { name: 'Bakso Jumbo', price: 16000, category: 'Makanan' },
    { name: 'Jus Alpukat', price: 12000, category: 'Minuman' },
    { name: 'Tempe Goreng', price: 5000, category: 'Lauk' },
    { name: 'Kerupuk', price: 3000, category: 'Snack' },
    { name: 'Es Jeruk', price: 7000, category: 'Minuman' },
  ]
  const orders = []
  let id = 1
  for (let day = 29; day >= 0; day--) {
    const date = new Date()
    date.setDate(date.getDate() - day)
    const numOrders = Math.floor(Math.random() * 12) + 3
    for (let o = 0; o < numOrders; o++) {
      const hour = Math.floor(Math.random() * 14) + 7
      const orderItems = []
      const numItems = Math.floor(Math.random() * 3) + 1
      for (let i = 0; i < numItems; i++) {
        const item = items[Math.floor(Math.random() * items.length)]
        const qty = Math.floor(Math.random() * 3) + 1
        orderItems.push({ ...item, quantity: qty })
      }
      const total = orderItems.reduce((s, i) => s + i.price * i.quantity, 0)
      const ts = new Date(date)
      ts.setHours(hour, Math.floor(Math.random() * 60))
      orders.push({ id: `seed-ord-${id++}`, status: 'done', items: orderItems, total, createdAt: ts.toISOString() })
    }
  }
  return orders
}

const SEED_ORDERS = buildSeedOrders()

export default function AnalyticsPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t, formatPrice } = useLocale(lang)
  const { business } = useBusiness()
  const biz = bizProp || business

  const { data: rawOrders } = useDB('orders')
  const orders = rawOrders.length > 0 ? rawOrders : SEED_ORDERS

  const [range, setRange] = useState('7')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState(new Date().toISOString().slice(0, 10))

  const filteredOrders = useMemo(() => {
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)

    return orders.filter((o) => {
      if (o.status === 'cancelled') return false
      const dateStr = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
      if (range === 'today') return dateStr === todayStr
      if (range === '7') {
        const d = new Date(now); d.setDate(d.getDate() - 6)
        return dateStr >= d.toISOString().slice(0, 10)
      }
      if (range === '30') {
        const d = new Date(now); d.setDate(d.getDate() - 29)
        return dateStr >= d.toISOString().slice(0, 10)
      }
      if (range === 'custom' && customFrom && customTo) {
        return dateStr >= customFrom && dateStr <= customTo
      }
      return true
    })
  }, [orders, range, customFrom, customTo])

  const totalRevenue = filteredOrders.reduce((s, o) => s + (o.total || 0), 0)
  const totalOrderCount = filteredOrders.length
  const avgOrder = totalOrderCount > 0 ? totalRevenue / totalOrderCount : 0

  // Bar chart data — group by day
  const barData = useMemo(() => {
    const days = range === 'today' ? 1 : range === '7' ? 7 : range === '30' ? 30 : 14
    const result = []
    const now = new Date()
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().slice(0, 10)
      const dayOrders = filteredOrders.filter((o) => {
        const od = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
        return od === dateStr
      })
      const rev = dayOrders.reduce((s, o) => s + (o.total || 0), 0)
      result.push({ date: dateStr, rev, count: dayOrders.length, label: d.toLocaleDateString('id-ID', { weekday: days <= 7 ? 'short' : undefined, day: 'numeric', month: days > 7 ? 'short' : undefined }) })
    }
    return result
  }, [filteredOrders, range])

  const barMax = Math.max(...barData.map((d) => d.rev), 1)

  // Compare with previous period
  const compareRevenue = useMemo(() => {
    const days = range === 'today' ? 1 : range === '7' ? 7 : 30
    const now = new Date()
    const prevStart = new Date(now); prevStart.setDate(prevStart.getDate() - days * 2)
    const prevEnd = new Date(now); prevEnd.setDate(prevEnd.getDate() - days)
    return orders
      .filter((o) => {
        if (o.status === 'cancelled') return false
        const d = o.createdAt ? new Date(o.createdAt) : null
        return d && d >= prevStart && d <= prevEnd
      })
      .reduce((s, o) => s + (o.total || 0), 0)
  }, [orders, range])

  const compareLabel = range === 'today' ? t('dashboard.analytics.vs_yesterday') : t('dashboard.analytics.vs_last_week')
  const comparePct = compareRevenue > 0 ? ((totalRevenue - compareRevenue) / compareRevenue) * 100 : 0
  const compareUp = comparePct >= 0

  // Best sellers
  const bestSellers = useMemo(() => {
    const counts = {}
    filteredOrders.forEach((o) => {
      ;(o.items || []).forEach((item) => {
        if (!counts[item.name]) counts[item.name] = { name: item.name, qty: 0, revenue: 0 }
        counts[item.name].qty += item.quantity
        counts[item.name].revenue += item.price * item.quantity
      })
    })
    return Object.values(counts).sort((a, b) => b.qty - a.qty).slice(0, 10)
  }, [filteredOrders])

  // Peak hours heatmap (0-23 hours)
  const peakHours = useMemo(() => {
    const hours = new Array(24).fill(0)
    filteredOrders.forEach((o) => {
      if (o.createdAt) {
        const h = new Date(o.createdAt).getHours()
        hours[h] += 1
      }
    })
    return hours
  }, [filteredOrders])
  const peakMax = Math.max(...peakHours, 1)

  // Revenue by category
  const byCategory = useMemo(() => {
    const cats = {}
    filteredOrders.forEach((o) => {
      ;(o.items || []).forEach((item) => {
        const cat = item.category || 'Lainnya'
        cats[cat] = (cats[cat] || 0) + item.price * item.quantity
      })
    })
    return Object.entries(cats).sort((a, b) => b[1] - a[1])
  }, [filteredOrders])
  const catMax = byCategory[0]?.[1] || 1

  function handleShareWA() {
    const topItem = bestSellers[0]?.name || '—'
    const lines = [
      `📊 *Laporan Penjualan — ${biz.name || 'Toko'}*`,
      `Periode: ${range === 'today' ? 'Hari Ini' : `${range} Hari Terakhir`}`,
      '',
      `💰 Pendapatan: ${formatPrice(totalRevenue)}`,
      `📋 Pesanan: ${totalOrderCount}`,
      `📦 Rata-rata: ${formatPrice(avgOrder)}`,
      `🏆 Terlaris: ${topItem}`,
      '',
      `${compareUp ? '📈' : '📉'} ${compareLabel}: ${compareUp ? '+' : ''}${comparePct.toFixed(1)}%`,
    ]
    openWhatsApp({ phone: biz.phone, message: lines.join('\n') })
  }

  // SVG bar chart dimensions
  const chartW = 300
  const chartH = 100
  const barPad = 2
  const barW = Math.max(2, (chartW / barData.length) - barPad)

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 sticky top-0 z-10"
        style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <h1 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
          📊 {t('dashboard.analytics.title')}
        </h1>
        {biz.phone && (
          <button onClick={handleShareWA}
            className="px-3 py-1.5 rounded-full text-xs font-medium"
            style={{ backgroundColor: '#25D366', color: '#fff' }}>
            📲 WA
          </button>
        )}
      </div>

      <div className="px-4 pt-3 grid gap-4">
        {/* Range picker */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {RANGE_OPTIONS.map((r) => {
            const label = r === 'today' ? t('dashboard.analytics.today') : r === '7' ? t('dashboard.analytics.last_7_days') : r === '30' ? t('dashboard.analytics.last_30_days') : t('dashboard.analytics.custom')
            return (
              <button key={r} onClick={() => setRange(r)}
                className="px-4 py-2 rounded-full text-sm font-medium flex-shrink-0"
                style={{
                  backgroundColor: range === r ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 8%, transparent)',
                  color: range === r ? '#fff' : 'var(--text)',
                }}>
                {label}
              </button>
            )
          })}
        </div>

        {/* Custom date range */}
        {range === 'custom' && (
          <div className="flex gap-2">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'var(--bg)', color: 'var(--text)', outline: 'none' }} />
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'var(--bg)', color: 'var(--text)', outline: 'none' }} />
          </div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-2">
          <SummaryCard label={t('dashboard.analytics.today_revenue')} value={formatPrice(totalRevenue)} />
          <SummaryCard label={t('dashboard.analytics.today_orders')} value={String(totalOrderCount)} />
          <SummaryCard label={t('dashboard.analytics.avg_order')} value={formatPrice(avgOrder)} />
        </div>

        {/* Comparison badge */}
        {range !== 'custom' && compareRevenue > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
            style={{ backgroundColor: compareUp ? 'color-mix(in srgb, #22c55e 10%, transparent)' : 'color-mix(in srgb, #ef4444 10%, transparent)' }}>
            <span className="text-lg">{compareUp ? '📈' : '📉'}</span>
            <span className="text-sm font-medium"
              style={{ color: compareUp ? '#16a34a' : '#dc2626' }}>
              {compareUp ? '+' : ''}{comparePct.toFixed(1)}% {compareLabel}
            </span>
          </div>
        )}

        {/* Revenue bar chart */}
        <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
          <h2 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
            {t('dashboard.analytics.revenue')}
          </h2>
          {barData.some((d) => d.rev > 0) ? (
            <>
              <svg width="100%" viewBox={`0 0 ${chartW} ${chartH + 20}`} preserveAspectRatio="none"
                style={{ display: 'block', height: 100 }}>
                {barData.map((d, i) => {
                  const x = i * (chartW / barData.length) + barPad / 2
                  const barH = (d.rev / barMax) * chartH
                  const y = chartH - barH
                  const isToday = d.date === new Date().toISOString().slice(0, 10)
                  return (
                    <g key={d.date}>
                      <rect x={x} y={y} width={barW} height={barH} rx="2"
                        fill={isToday ? 'var(--primary)' : 'color-mix(in srgb, var(--primary) 45%, transparent)'} />
                    </g>
                  )
                })}
              </svg>
              {/* X-axis labels for 7-day view */}
              {barData.length <= 7 && (
                <div className="flex justify-between mt-1">
                  {barData.map((d) => (
                    <span key={d.date} style={{ fontSize: 9, color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                      {d.label}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-center py-8" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
              {t('dashboard.analytics.no_data')}
            </p>
          )}
        </div>

        {/* Best sellers */}
        {bestSellers.length > 0 && (
          <div className="rounded-xl shadow-sm overflow-hidden" style={{ backgroundColor: 'var(--bg)' }}>
            <div className="px-4 py-3" style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
              <h2 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                🏆 {t('dashboard.analytics.best_sellers')}
              </h2>
            </div>
            <div className="divide-y" style={{ borderColor: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
              {bestSellers.map((item, i) => (
                <div key={item.name} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="text-sm font-bold w-5 text-center"
                    style={{ color: i < 3 ? 'var(--accent)' : 'color-mix(in srgb, var(--text) 30%, transparent)' }}>
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate" style={{ color: 'var(--text)' }}>{item.name}</p>
                    <div className="mt-0.5 h-1.5 rounded-full overflow-hidden w-24"
                      style={{ backgroundColor: 'color-mix(in srgb, var(--text) 8%, transparent)' }}>
                      <div className="h-full rounded-full"
                        style={{ width: `${(item.qty / bestSellers[0].qty) * 100}%`, backgroundColor: 'var(--secondary)' }} />
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>×{item.qty}</p>
                    <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                      {formatPrice(item.revenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Peak hours heatmap */}
        <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
          <h2 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
            🕐 {t('dashboard.analytics.peak_hours')}
          </h2>
          <div className="flex gap-0.5 items-end" style={{ height: 40 }}>
            {peakHours.map((count, hour) => (
              <div key={hour} className="flex-1 flex flex-col items-center gap-0.5">
                <div className="w-full rounded-sm"
                  style={{
                    height: `${Math.max(4, (count / peakMax) * 36)}px`,
                    backgroundColor: `color-mix(in srgb, var(--primary) ${Math.max(15, (count / peakMax) * 100)}%, transparent)`,
                  }}
                  title={`${hour}:00 — ${count} orders`}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-1">
            {[0, 6, 12, 18, 23].map((h) => (
              <span key={h} style={{ fontSize: 9, color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                {h.toString().padStart(2, '0')}
              </span>
            ))}
          </div>
        </div>

        {/* Revenue by category */}
        {byCategory.length > 0 && (
          <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
            <h2 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
              📂 {t('dashboard.analytics.revenue_by_category')}
            </h2>
            <div className="grid gap-2.5">
              {byCategory.map(([cat, rev]) => (
                <div key={cat}>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: 'var(--text)' }}>{cat}</span>
                    <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{formatPrice(rev)}</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--text) 8%, transparent)' }}>
                    <div className="h-full rounded-full transition-all"
                      style={{ width: `${(rev / catMax) * 100}%`, backgroundColor: 'var(--primary)' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl p-3 text-center shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
      <p className="text-xs mb-1" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>{label}</p>
      <p className="text-sm font-bold leading-tight" style={{ color: 'var(--primary)' }}>{value}</p>
    </div>
  )
}
