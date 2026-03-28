// OrderDetail — single order view with full item list, status timeline,
// customer info, cancel/refund, print receipt, and reorder action.

import React, { useState } from 'react'
import { useLocale } from '@katacode/locales'
import { openWhatsApp, emitEvent } from '@katacode/store'

const STATUS_FLOW = ['new', 'processing', 'ready', 'done']
const STATUS_EMOJI = { new: '🟡', processing: '🟠', ready: '🟢', done: '✅', cancelled: '❌' }
const STATUS_LABEL = {
  id: { new: 'Baru', processing: 'Diproses', ready: 'Siap', done: 'Selesai', cancelled: 'Dibatalkan' },
  en: { new: 'New', processing: 'Processing', ready: 'Ready', done: 'Done', cancelled: 'Cancelled' },
}

export default function OrderDetail({ lang, order, onBack, onStatusChange, onCancel, className = '' }) {
  const { t, formatPrice } = useLocale(lang)
  const [showCancelDialog, setShowCancelDialog] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  if (!order) return null

  const statusLabels = STATUS_LABEL[lang] || STATUS_LABEL.id
  const currentIdx = STATUS_FLOW.indexOf(order.status)
  const isCancelled = order.status === 'cancelled'
  const isDone = order.status === 'done'
  const canAdvance = !isCancelled && !isDone && currentIdx < STATUS_FLOW.length - 1

  function formatDateTime(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  }

  function nextStatusLabel() {
    const next = STATUS_FLOW[currentIdx + 1]
    if (next === 'processing') return t('dashboard.orders.mark_processing')
    if (next === 'ready') return t('dashboard.orders.mark_ready')
    if (next === 'done') return t('dashboard.orders.mark_done')
    return ''
  }

  function handleAdvance() {
    const nextStatus = STATUS_FLOW[currentIdx + 1]
    onStatusChange?.(order.id, nextStatus)
    if (order.customerPhone && nextStatus === 'ready') {
      const msg = `✅ Pesanan #${order.id?.slice(-6).toUpperCase()} Anda sudah siap! Silakan diambil.`
      openWhatsApp({ phone: order.customerPhone, message: msg })
    }
    emitEvent('order:status-changed', { orderId: order.id, status: nextStatus })
  }

  function handleCancel() {
    if (!cancelReason) return
    onCancel?.(order.id, cancelReason)
    // Restore inventory
    emitEvent('order:cancelled', { orderId: order.id, items: order.items })
    if (order.customerPhone) {
      const msg = `❌ Maaf, pesanan #${order.id?.slice(-6).toUpperCase()} dibatalkan. Alasan: ${cancelReason}. Mohon maaf atas ketidaknyamanannya.`
      openWhatsApp({ phone: order.customerPhone, message: msg })
    }
    setShowCancelDialog(false)
  }

  function handlePrint() {
    window.print()
  }

  function handleReorder() {
    // Emit so the parent app can pre-fill a new order with the same items
    emitEvent('order:reorder-requested', { items: order.items, customerId: order.customerId })
  }

  return (
    <div className={`min-h-screen pb-6 ${className}`} style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))' }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center justify-between"
        style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <button onClick={onBack} className="text-sm font-medium" style={{ color: 'var(--primary)' }}>
          ← {t('dashboard.orders.back')}
        </button>
        <h1 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
          {t('dashboard.orders.detail')}
        </h1>
        <button onClick={handlePrint} className="text-sm" style={{ color: 'color-mix(in srgb, var(--text) 55%, transparent)' }}>
          🖨️
        </button>
      </div>

      <div className="px-4 pt-4 grid gap-4">
        {/* Status card */}
        <div className="rounded-xl p-4 shadow-sm"
          style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                {t('dashboard.orders.order_id')}
              </p>
              <p className="font-bold text-base" style={{ color: 'var(--text)' }}>
                #{order.id?.slice(-8).toUpperCase()}
              </p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
              style={{ backgroundColor: 'color-mix(in srgb, var(--text) 8%, transparent)' }}>
              <span>{STATUS_EMOJI[order.status] || '📋'}</span>
              <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                {statusLabels[order.status]}
              </span>
            </div>
          </div>

          {/* Status timeline */}
          <div className="flex items-center gap-0">
            {STATUS_FLOW.map((s, i) => {
              const isDone = i <= currentIdx && !isCancelled
              const isCurrent = i === currentIdx && !isCancelled
              return (
                <React.Fragment key={s}>
                  <div className="flex flex-col items-center">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold`}
                      style={{
                        backgroundColor: isDone ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 10%, transparent)',
                        color: isDone ? '#fff' : 'color-mix(in srgb, var(--text) 40%, transparent)',
                        ring: isCurrent ? '2px solid var(--primary)' : 'none',
                      }}>
                      {isDone ? '✓' : i + 1}
                    </div>
                    <p style={{ fontSize: 9, color: isDone ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 35%, transparent)', marginTop: 2 }}>
                      {statusLabels[s]}
                    </p>
                  </div>
                  {i < STATUS_FLOW.length - 1 && (
                    <div className="flex-1 h-0.5 mb-4"
                      style={{ backgroundColor: i < currentIdx && !isCancelled ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 12%, transparent)' }} />
                  )}
                </React.Fragment>
              )
            })}
          </div>

          <p className="text-xs mt-2" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
            {t('dashboard.orders.placed_at')}: {formatDateTime(order.createdAt)}
          </p>
        </div>

        {/* Items list */}
        <div className="rounded-xl shadow-sm overflow-hidden"
          style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
          <div className="px-4 py-3"
            style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              🛍️ {t('dashboard.orders.items')}
            </h3>
          </div>
          <div className="divide-y" style={{ borderColor: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
            {(order.items || []).map((item, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <span className="text-sm font-bold w-5 text-center"
                  style={{ color: 'color-mix(in srgb, var(--text) 35%, transparent)' }}>
                  ×{item.quantity}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>{item.name}</p>
                  {item.variant && (
                    <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>{item.variant}</p>
                  )}
                  {item.notes && (
                    <p className="text-xs italic" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>{item.notes}</p>
                  )}
                </div>
                <p className="text-sm font-semibold flex-shrink-0" style={{ color: 'var(--text)' }}>
                  {formatPrice(item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>
          <div className="px-4 py-3 flex justify-between items-center"
            style={{ borderTop: '2px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <span className="font-bold text-base" style={{ color: 'var(--text)' }}>
              {t('dashboard.orders.total')}
            </span>
            <span className="font-bold text-lg" style={{ color: 'var(--primary)' }}>
              {formatPrice(order.total || 0)}
            </span>
          </div>
        </div>

        {/* Customer info */}
        {(order.customerName || order.customerPhone) && (
          <div className="rounded-xl p-4 shadow-sm"
            style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
              👤 {t('dashboard.orders.customer')}
            </h3>
            <div className="flex items-center justify-between">
              <div>
                {order.customerName && (
                  <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>{order.customerName}</p>
                )}
                {order.customerPhone && (
                  <p className="text-xs mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 55%, transparent)' }}>
                    {order.customerPhone}
                  </p>
                )}
                {order.deliveryAddress && (
                  <p className="text-xs mt-1" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                    📍 {order.deliveryAddress}
                  </p>
                )}
              </div>
              {order.customerPhone && (
                <button
                  onClick={() => openWhatsApp({ phone: order.customerPhone, message: `Halo ${order.customerName || ''}! ` })}
                  className="px-3 py-1.5 rounded-full text-sm font-medium"
                  style={{ backgroundColor: '#25D366', color: '#fff' }}>
                  💬 WA
                </button>
              )}
            </div>
          </div>
        )}

        {/* Notes */}
        {order.notes && (
          <div className="rounded-xl p-4 shadow-sm"
            style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h3 className="font-semibold text-sm mb-2" style={{ color: 'var(--text)' }}>
              📝 {t('dashboard.orders.notes')}
            </h3>
            <p className="text-sm" style={{ color: 'var(--text)' }}>{order.notes}</p>
          </div>
        )}

        {/* Action buttons */}
        <div className="grid gap-2">
          {canAdvance && (
            <button onClick={handleAdvance}
              className="w-full py-3 rounded-xl font-semibold text-sm"
              style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
              {nextStatusLabel()} →
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={handleReorder}
              className="py-2.5 rounded-xl text-sm font-medium"
              style={{ border: '1px solid var(--primary)', color: 'var(--primary)', backgroundColor: 'transparent' }}>
              🔁 {t('dashboard.orders.reorder')}
            </button>
            <button onClick={handlePrint}
              className="py-2.5 rounded-xl text-sm font-medium"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 20%, transparent)', color: 'var(--text)', backgroundColor: 'transparent' }}>
              🖨️ {t('dashboard.orders.print_receipt')}
            </button>
          </div>
          {!isCancelled && !isDone && (
            <button onClick={() => setShowCancelDialog(true)}
              className="w-full py-2.5 rounded-xl text-sm font-medium"
              style={{ border: '1px solid #ef4444', color: '#ef4444', backgroundColor: 'transparent' }}>
              ✕ {t('dashboard.orders.cancel_order')}
            </button>
          )}
        </div>
      </div>

      {/* Cancel dialog */}
      {showCancelDialog && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <div className="w-full max-w-lg rounded-2xl p-5 shadow-lg"
            style={{ backgroundColor: 'var(--bg)' }}>
            <h3 className="font-bold text-base mb-3" style={{ color: 'var(--text)' }}>
              {t('dashboard.orders.cancel_reason')}
            </h3>
            <div className="grid gap-2 mb-4">
              {[
                t('dashboard.orders.reason_out_of_stock'),
                t('dashboard.orders.reason_customer_request'),
                t('dashboard.orders.reason_other'),
              ].map((r) => (
                <button key={r}
                  onClick={() => setCancelReason(r)}
                  className="w-full py-2.5 px-4 rounded-xl text-left text-sm font-medium"
                  style={{
                    border: `1px solid ${cancelReason === r ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 15%, transparent)'}`,
                    backgroundColor: cancelReason === r ? 'color-mix(in srgb, var(--primary) 8%, transparent)' : 'transparent',
                    color: 'var(--text)',
                  }}>
                  {cancelReason === r ? '✓ ' : ''}{r}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowCancelDialog(false)}
                className="flex-1 py-2.5 rounded-xl text-sm"
                style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
                {t('dashboard.common.cancel')}
              </button>
              <button onClick={handleCancel} disabled={!cancelReason}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{
                  backgroundColor: cancelReason ? '#ef4444' : 'color-mix(in srgb, var(--text) 15%, transparent)',
                  color: '#fff',
                  opacity: cancelReason ? 1 : 0.5,
                }}>
                {t('dashboard.orders.cancel_order')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
