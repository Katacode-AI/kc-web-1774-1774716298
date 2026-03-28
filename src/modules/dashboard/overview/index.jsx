// Dashboard Overview — main home page for the owner dashboard.
// Shows: 4 stat cards, quick actions, recent orders, low-stock alerts, 7-day sparkline.

import React, { useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useBusiness } from '@katacode/store'

const STATUS_COLOR = { new: '#f59e0b', processing: '#3b82f6', ready: '#22c55e', done: '#6b7280', cancelled: '#ef4444' }
const STATUS_LABEL = {
  id: { new: 'Baru', processing: 'Diproses', ready: 'Siap', done: 'Selesai', cancelled: 'Batal' },
  en: { new: 'New', processing: 'Processing', ready: 'Ready', done: 'Done', cancelled: 'Cancelled' },
}

export default function OverviewPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t, formatPrice } = useLocale(lang)
  const { business } = useBusiness()
  const biz = bizProp || business

  const { data: orders } = useDB('orders')
  const { data: inventory } = useDB('inventory')
  const { data: customers } = useDB('customers')

  const todayStr = new Date().toISOString().slice(0, 10)

  const todayOrders = useMemo(
    () => orders.filter((o) => {
      const d = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
      return d === todayStr && o.status !== 'cancelled'
    }),
    [orders, todayStr]
  )

  const todayRevenue = todayOrders.reduce((sum, o) => sum + (o.total || 0), 0)
  const todayOrderCount = todayOrders.length

  // New customers today
  const todayCustomers = useMemo(
    () => customers.filter((c) => {
      const d = c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : ''
      return d === todayStr
    }).length,
    [customers, todayStr]
  )

  // Low stock items
  const lowStockItems = useMemo(
    () => inventory.filter((item) => item.stock <= (item.threshold ?? 5)),
    [inventory]
  )

  // 7-day revenue sparkline data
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

  // Recent 5 orders (newest first)
  const recentOrders = useMemo(
    () => [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    [orders]
  )

  const hour = new Date().getHours()
  const greeting = hour < 12
    ? t('dashboard.overview.good_morning')
    : hour < 17
    ? t('dashboard.overview.good_afternoon')
    : t('dashboard.overview.good_evening')

  const statusLabels = STATUS_LABEL[lang] || STATUS_LABEL.id

  function formatTime(ts) {
    if (!ts) return ''
    return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  }

  // Sparkline SVG
  const sparkW = 100
  const sparkH = 32
  const sparkPath = spark7.map((v, i) => {
    const x = (i / 6) * sparkW
    const y = sparkH - (v / sparkMax) * sparkH
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="px-4 pt-5 pb-4" style={{ backgroundColor: 'var(--bg)' }}>
        <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
          {greeting},
        </p>
        <h1 className="font-bold text-xl" style={{ color: 'var(--text)' }}>
          {biz.name || t('dashboard.overview.title')} 👋
        </h1>
        <p className="text-xs mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
          {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      <div className="px-4 pt-3 grid gap-4">
        {/* 4 stat cards */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            emoji="💰"
            label={t('dashboard.overview.today_revenue')}
            value={formatPrice(todayRevenue)}
            color="var(--primary)"
            onClick={() => onNavigate?.('/dashboard/analytics')}
          />
          <StatCard
            emoji="📋"
            label={t('dashboard.overview.today_orders')}
            value={String(todayOrderCount)}
            color="var(--secondary)"
            onClick={() => onNavigate?.('/dashboard/orders')}
          />
          <StatCard
            emoji="👥"
            label={t('dashboard.overview.new_customers')}
            value={String(todayCustomers)}
            color="#8b5cf6"
            onClick={() => onNavigate?.('/dashboard/customers')}
          />
          <StatCard
            emoji="⚠️"
            label={t('dashboard.overview.low_stock')}
            value={String(lowStockItems.length)}
            color={lowStockItems.length > 0 ? '#f59e0b' : '#22c55e'}
            onClick={() => onNavigate?.('/dashboard/inventory')}
          />
        </div>

        {/* 7-day trend chart */}
        <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              📈 {t('dashboard.overview.trend_7days')}
            </h2>
          </div>
          <svg width="100%" viewBox={`0 0 ${sparkW} ${sparkH + 8}`} preserveAspectRatio="none" style={{ display: 'block', height: 56 }}>
            <defs>
              <linearGradient id="overviewFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.2" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            <path d={`${sparkPath} L${sparkW},${sparkH} L0,${sparkH} Z`} fill="url(#overviewFill)" />
            <path d={sparkPath} fill="none" stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            {spark7.map((v, i) => (
              <circle key={i} cx={(i / 6) * sparkW} cy={sparkH - (v / sparkMax) * sparkH} r="2" fill="var(--primary)" />
            ))}
          </svg>
          {/* Day labels */}
          <div className="flex justify-between mt-1">
            {spark7.map((_, i) => {
              const d = new Date()
              d.setDate(d.getDate() - (6 - i))
              const label = d.toLocaleDateString('id-ID', { weekday: 'short' })
              return (
                <span key={i} style={{ fontSize: 9, color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                  {label}
                </span>
              )
            })}
          </div>
        </div>

        {/* Quick actions */}
        <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
          <h2 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
            ⚡ {t('dashboard.overview.quick_actions')}
          </h2>
          <div className="grid grid-cols-3 gap-2">
            <QuickAction emoji="➕" label={t('dashboard.overview.add_product')} onClick={() => onNavigate?.('/dashboard/pricing')} />
            <QuickAction emoji="📦" label={t('dashboard.overview.update_stock')} onClick={() => onNavigate?.('/dashboard/inventory')} />
            <QuickAction emoji="📋" label={t('dashboard.overview.view_orders')} onClick={() => onNavigate?.('/dashboard/orders')} />
          </div>
        </div>

        {/* Recent orders */}
        <div className="rounded-xl shadow-sm overflow-hidden" style={{ backgroundColor: 'var(--bg)' }}>
          <div className="flex items-center justify-between px-4 py-3"
            style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h2 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              🧾 {t('dashboard.overview.recent_orders')}
            </h2>
            <button onClick={() => onNavigate?.('/dashboard/orders')}
              className="text-xs" style={{ color: 'var(--primary)' }}>
              {t('dashboard.overview.see_all')}
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-4 py-6 text-sm text-center" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
              {t('dashboard.overview.no_recent_orders')}
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: STATUS_COLOR[order.status] || '#6b7280' }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
                      {order.customerName || '—'}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                      {(order.items || []).map((i) => i.name).join(', ')}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--primary)' }}>
                      {formatPrice(order.total || 0)}
                    </p>
                    <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                      {formatTime(order.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low stock alerts */}
        {lowStockItems.length > 0 ? (
          <div className="rounded-xl shadow-sm overflow-hidden" style={{ backgroundColor: 'var(--bg)' }}>
            <div className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
              <h2 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                ⚠️ {t('dashboard.overview.low_stock_alerts')}
              </h2>
              <button onClick={() => onNavigate?.('/dashboard/inventory')}
                className="text-xs" style={{ color: 'var(--primary)' }}>
                {t('dashboard.overview.see_all')}
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
              {lowStockItems.slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span>{item.stock === 0 ? '🔴' : '🟡'}</span>
                  <span className="flex-1 text-sm" style={{ color: 'var(--text)' }}>{item.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                      {item.stock === 0 ? t('dashboard.inventory.out_of_stock') : `${item.stock}`}
                    </span>
                    <button onClick={() => onNavigate?.('/dashboard/inventory')}
                      className="text-xs px-2.5 py-1 rounded-full"
                      style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                      {t('dashboard.overview.restock')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl px-4 py-3 flex items-center gap-2"
            style={{ backgroundColor: 'color-mix(in srgb, #22c55e 8%, transparent)', border: '1px solid color-mix(in srgb, #22c55e 20%, transparent)' }}>
            <span>✅</span>
            <span className="text-sm" style={{ color: '#16a34a' }}>{t('dashboard.overview.all_stocked')}</span>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ emoji, label, value, color, onClick }) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl p-3 shadow-sm text-left active:opacity-80"
      style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
      <span className="text-xl block mb-1">{emoji}</span>
      <p className="text-xs mb-1" style={{ color: 'color-mix(in srgb, var(--text) 55%, transparent)' }}>{label}</p>
      <p className="text-lg font-bold leading-tight" style={{ color }}>{value}</p>
    </button>
  )
}

function QuickAction({ emoji, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 py-3 rounded-xl active:opacity-80"
      style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 6%, transparent)' }}>
      <span className="text-xl">{emoji}</span>
      <span className="text-xs text-center font-medium leading-tight" style={{ color: 'var(--primary)' }}>
        {label}
      </span>
    </button>
  )
}
