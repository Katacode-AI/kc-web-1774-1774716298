// Order Management — real-time orders, status tabs, kitchen timer, WhatsApp notifications,
// browser sound on new order, daily summary, and cancel/status-change events.

import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { emitEvent, useEvent, openWhatsApp, useBusiness } from '@katacode/store'
import OrderDetail from './order-detail.jsx'

const STATUS_TABS = ['new', 'processing', 'ready', 'done', 'cancelled']
const KITCHEN_THRESHOLD_MS = 20 * 60 * 1000  // 20 minutes

function buildSeedOrders() {
  const now = Date.now()
  return [
    { id: 'ord-a1b2c3', status: 'new', customerName: 'Budi Santoso', customerPhone: '081234567890', deliveryAddress: 'Jl. Mawar No. 12', items: [{ name: 'Nasi Goreng Spesial', price: 15000, quantity: 2 }, { name: 'Es Teh Manis', price: 5000, quantity: 2 }], total: 40000, createdAt: new Date(now - 5 * 60000).toISOString() },
    { id: 'ord-d4e5f6', status: 'new', customerName: 'Ahmad Fauzi', customerPhone: '082345678901', deliveryAddress: 'Perum Griya Asri B7', items: [{ name: 'Ayam Bakar', price: 18000, quantity: 1 }, { name: 'Jus Alpukat', price: 12000, quantity: 1 }], total: 30000, createdAt: new Date(now - 12 * 60000).toISOString() },
    { id: 'ord-g7h8i9', status: 'processing', customerName: 'Siti Rahayu', customerPhone: '089876543210', deliveryAddress: 'Jl. Melati No. 5', items: [{ name: 'Mie Goreng', price: 13000, quantity: 2 }, { name: 'Bakso Jumbo', price: 16000, quantity: 1 }], total: 42000, createdAt: new Date(now - 25 * 60000).toISOString() },
    { id: 'ord-j0k1l2', status: 'ready', customerName: 'Dewi Kartika', customerPhone: '083456789012', deliveryAddress: null, items: [{ name: 'Sate Ayam (10 tusuk)', price: 20000, quantity: 1 }], total: 20000, createdAt: new Date(now - 40 * 60000).toISOString() },
    { id: 'ord-m3n4o5', status: 'done', customerName: 'Rizky Pratama', customerPhone: '084567890123', deliveryAddress: 'Jl. Sudirman No. 45', items: [{ name: 'Rendang Padang', price: 22000, quantity: 2 }, { name: 'Es Jeruk', price: 7000, quantity: 2 }], total: 58000, createdAt: new Date(now - 2 * 3600000).toISOString() },
    { id: 'ord-p6q7r8', status: 'done', customerName: 'Nurul Hidayah', customerPhone: '085678901234', deliveryAddress: null, items: [{ name: 'Tempe Goreng', price: 5000, quantity: 3 }, { name: 'Es Teh Manis', price: 5000, quantity: 2 }], total: 25000, createdAt: new Date(now - 3 * 3600000).toISOString() },
    { id: 'ord-s9t0u1', status: 'cancelled', customerName: 'Agus Setiawan', customerPhone: '086789012345', deliveryAddress: null, items: [{ name: 'Nasi Goreng Spesial', price: 15000, quantity: 1 }], total: 15000, cancelReason: 'Stok habis', createdAt: new Date(now - 4 * 3600000).toISOString() },
  ]
}

const SEED_ORDERS = buildSeedOrders()

export default function OrdersPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t, formatPrice } = useLocale(lang)
  const { business } = useBusiness()
  const biz = bizProp || business

  const { data: rawOrders, update } = useDB('orders')
  const orders = rawOrders.length > 0 ? rawOrders : SEED_ORDERS

  const [activeTab, setActiveTab] = useState('new')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [now, setNow] = useState(Date.now())

  // Kitchen timer tick
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  // Sound/vibration on new order
  const prevNewCountRef = useRef(0)
  const newOrders = useMemo(() => orders.filter((o) => o.status === 'new'), [orders])
  useEffect(() => {
    if (newOrders.length > prevNewCountRef.current) {
      // Browser notification if permitted
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(t('dashboard.orders.new_order'), {
          body: newOrders[newOrders.length - 1]?.customerName || '',
          icon: '/icon-192.png',
        })
      }
      // Vibration
      if ('vibrate' in navigator) navigator.vibrate([200, 100, 200])
    }
    prevNewCountRef.current = newOrders.length
  }, [newOrders.length])

  // Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }, [])

  const tabOrders = useMemo(
    () => orders.filter((o) => o.status === activeTab)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [orders, activeTab]
  )

  const todayStr = new Date().toISOString().slice(0, 10)
  const todayOrders = useMemo(
    () => orders.filter((o) => {
      const d = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : ''
      return d === todayStr
    }),
    [orders, todayStr]
  )
  const todayRevenue = todayOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (o.total || 0), 0)
  const todayCancelled = todayOrders.filter((o) => o.status === 'cancelled').length
  const cancelRate = todayOrders.length > 0 ? ((todayCancelled / todayOrders.length) * 100).toFixed(0) : 0

  function tabCount(status) {
    return orders.filter((o) => o.status === status).length
  }

  function elapsedLabel(createdAt) {
    const ms = now - new Date(createdAt).getTime()
    const mins = Math.floor(ms / 60000)
    if (mins < 60) return `${mins}m`
    return `${Math.floor(mins / 60)}h ${mins % 60}m`
  }

  function isOverdue(createdAt) {
    return now - new Date(createdAt).getTime() > KITCHEN_THRESHOLD_MS
  }

  async function handleStatusChange(orderId, newStatus) {
    const order = orders.find((o) => o.id === orderId)
    if (!order) return
    await update(orderId, { status: newStatus, [`${newStatus}At`]: new Date().toISOString() })
    emitEvent('order:status-changed', { orderId, status: newStatus, order })

    // WhatsApp notification to customer
    if (order.customerPhone) {
      const messages = {
        processing: `🍳 Pesanan #${orderId.slice(-6).toUpperCase()} Anda sedang diproses. Terima kasih telah menunggu!`,
        ready: `✅ Pesanan #${orderId.slice(-6).toUpperCase()} Anda sudah siap! Silakan diambil.`,
        done: `🙏 Pesanan #${orderId.slice(-6).toUpperCase()} selesai. Terima kasih sudah berkunjung!`,
      }
      if (messages[newStatus]) {
        // Only trigger if explicitly notifying (not auto-send to avoid spam)
      }
    }
  }

  async function handleCancel(orderId, reason) {
    await update(orderId, { status: 'cancelled', cancelReason: reason, cancelledAt: new Date().toISOString() })
    const order = orders.find((o) => o.id === orderId)
    emitEvent('order:cancelled', { orderId, items: order?.items, reason })
    if (order?.customerPhone) {
      const msg = `❌ Maaf, pesanan #${orderId.slice(-6).toUpperCase()} dibatalkan. Alasan: ${reason}.`
      openWhatsApp({ phone: order.customerPhone, message: msg })
    }
    setSelectedOrder(null)
  }

  function handleNotifyWA(order, newStatus) {
    if (!order.customerPhone) return
    const messages = {
      processing: `🍳 Halo ${order.customerName || ''}! Pesanan #${order.id.slice(-6).toUpperCase()} sedang kami proses. Tunggu ya!`,
      ready: `✅ Halo ${order.customerName || ''}! Pesanan #${order.id.slice(-6).toUpperCase()} sudah siap diambil.`,
      done: `🙏 Terima kasih ${order.customerName || ''}! Pesanan #${order.id.slice(-6).toUpperCase()} selesai.`,
    }
    openWhatsApp({ phone: order.customerPhone, message: messages[newStatus] || '' })
  }

  if (selectedOrder) {
    const order = orders.find((o) => o.id === selectedOrder) || orders[0]
    return (
      <OrderDetail
        lang={lang}
        order={order}
        onBack={() => setSelectedOrder(null)}
        onStatusChange={handleStatusChange}
        onCancel={handleCancel}
      />
    )
  }

  const STATUS_TAB_LABELS = {
    id: { new: 'Baru', processing: 'Diproses', ready: 'Siap', done: 'Selesai', cancelled: 'Batal' },
    en: { new: 'New', processing: 'Processing', ready: 'Ready', done: 'Done', cancelled: 'Cancelled' },
  }
  const tabLabels = STATUS_TAB_LABELS[lang] || STATUS_TAB_LABELS.id

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="sticky top-0 z-10" style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <div className="flex items-center justify-between px-4 py-3">
          <h1 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
            📋 {t('dashboard.orders.title')}
          </h1>
          {/* New orders badge */}
          {tabCount('new') > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
              style={{ backgroundColor: 'color-mix(in srgb, #f59e0b 15%, transparent)', border: '1px solid #f59e0b' }}>
              <span className="text-xs animate-pulse">🔔</span>
              <span className="text-xs font-bold" style={{ color: '#b45309' }}>
                {tabCount('new')} {t('dashboard.orders.tab_new')}
              </span>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-0 overflow-x-auto"
          style={{ borderBottom: '2px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
          {STATUS_TABS.map((status) => {
            const count = tabCount(status)
            const isActive = activeTab === status
            return (
              <button key={status}
                onClick={() => setActiveTab(status)}
                className="flex-shrink-0 px-4 py-3 text-sm font-medium flex items-center gap-1.5 relative"
                style={{ color: isActive ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 55%, transparent)' }}>
                {tabLabels[status]}
                {count > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full font-bold"
                    style={{
                      backgroundColor: isActive ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 12%, transparent)',
                      color: isActive ? '#fff' : 'var(--text)',
                    }}>
                    {count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full"
                    style={{ backgroundColor: 'var(--primary)' }} />
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="px-4 pt-3 grid gap-3">
        {tabOrders.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-3xl mb-2">📭</p>
            <p className="text-sm" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
              {t('dashboard.orders.no_orders')}
            </p>
          </div>
        ) : (
          tabOrders.map((order) => {
            const elapsed = elapsedLabel(order.createdAt)
            const overdue = isOverdue(order.createdAt) && (order.status === 'new' || order.status === 'processing')
            return (
              <div key={order.id}
                className="rounded-xl shadow-sm overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg)',
                  border: `1px solid ${overdue ? '#ef4444' : 'color-mix(in srgb, var(--text) 7%, transparent)'}`,
                }}>
                {/* Card header */}
                <button
                  onClick={() => setSelectedOrder(order.id)}
                  className="w-full text-left px-4 pt-3 pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm" style={{ color: 'var(--text)' }}>
                          #{order.id.slice(-6).toUpperCase()}
                        </span>
                        <span className="font-medium text-sm" style={{ color: 'var(--text)' }}>
                          {order.customerName || '—'}
                        </span>
                      </div>
                      <p className="text-xs mt-0.5 truncate"
                        style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                        {(order.items || []).map((i) => `${i.name} ×${i.quantity}`).join(' · ')}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-base" style={{ color: 'var(--primary)' }}>
                        {formatPrice(order.total || 0)}
                      </p>
                      <p className="text-xs flex items-center justify-end gap-1"
                        style={{ color: overdue ? '#ef4444' : 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                        {overdue && '⚠️ '}{t('dashboard.orders.elapsed')}: {elapsed}
                      </p>
                    </div>
                  </div>
                </button>

                {/* Action buttons */}
                {order.status !== 'done' && order.status !== 'cancelled' && (
                  <div className="px-4 pb-3 flex gap-1.5 flex-wrap">
                    {order.status === 'new' && (
                      <ActionBtn
                        label={t('dashboard.orders.mark_processing')}
                        color="var(--primary)"
                        onClick={() => handleStatusChange(order.id, 'processing')}
                      />
                    )}
                    {order.status === 'processing' && (
                      <ActionBtn
                        label={t('dashboard.orders.mark_ready')}
                        color="var(--secondary)"
                        onClick={() => handleStatusChange(order.id, 'ready')}
                      />
                    )}
                    {order.status === 'ready' && (
                      <ActionBtn
                        label={t('dashboard.orders.mark_done')}
                        color="#22c55e"
                        onClick={() => handleStatusChange(order.id, 'done')}
                      />
                    )}
                    {order.customerPhone && (
                      <ActionBtn
                        label="💬 WA"
                        color="#25D366"
                        onClick={() => handleNotifyWA(order, order.status === 'new' ? 'processing' : order.status === 'processing' ? 'ready' : 'done')}
                      />
                    )}
                    <ActionBtn
                      label={t('dashboard.orders.cancel_order')}
                      color="#ef4444"
                      outline
                      onClick={() => setSelectedOrder(order.id)}
                    />
                  </div>
                )}
              </div>
            )
          })
        )}

        {/* Daily summary */}
        <div className="rounded-xl p-4 shadow-sm mt-2"
          style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 5%, transparent)', border: '1px solid color-mix(in srgb, var(--primary) 12%, transparent)' }}>
          <h2 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
            📊 {t('dashboard.orders.daily_summary')}
          </h2>
          <div className="grid grid-cols-3 gap-2">
            <SummaryCell label={t('dashboard.analytics.today_orders')} value={String(todayOrders.filter((o) => o.status !== 'cancelled').length)} />
            <SummaryCell label={t('dashboard.analytics.today_revenue')} value={formatPrice(todayRevenue)} color="var(--primary)" />
            <SummaryCell label={t('dashboard.orders.cancellation_rate')} value={`${cancelRate}%`} color={parseInt(cancelRate) > 10 ? '#ef4444' : '#22c55e'} />
          </div>
        </div>
      </div>
    </div>
  )
}

function ActionBtn({ label, color, outline, onClick }) {
  return (
    <button onClick={onClick}
      className="px-3 py-1.5 rounded-full text-xs font-medium flex-shrink-0"
      style={outline
        ? { border: `1px solid ${color}`, color, backgroundColor: 'transparent' }
        : { backgroundColor: color, color: '#fff' }}>
      {label}
    </button>
  )
}

function SummaryCell({ label, value, color }) {
  return (
    <div className="text-center">
      <p className="font-bold text-sm" style={{ color: color || 'var(--text)' }}>{value}</p>
      <p className="text-xs mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>{label}</p>
    </div>
  )
}
