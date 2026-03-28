// CustomerDetail — single customer view with profile, order history, favorite items, notes.

import React, { useState, useMemo } from 'react'
import { useLocale } from '@katacode/locales'
import { openWhatsApp } from '@katacode/store'

export default function CustomerDetail({ lang, customer, orders = [], onBack, onCreateOrder, className = '' }) {
  const { t, formatPrice } = useLocale(lang)
  const [note, setNote] = useState(customer?.notes || '')
  const [editingNote, setEditingNote] = useState(false)
  const [savedNote, setSavedNote] = useState(customer?.notes || '')

  const customerOrders = useMemo(
    () =>
      orders
        .filter((o) => o.customerId === customer?.id || o.customerPhone === customer?.phone)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [orders, customer]
  )

  const favoriteItems = useMemo(() => {
    const counts = {}
    customerOrders.forEach((o) => {
      ;(o.items || []).forEach((item) => {
        counts[item.name] = (counts[item.name] || 0) + item.quantity
      })
    })
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, qty]) => ({ name, qty }))
  }, [customerOrders])

  if (!customer) return null

  function handleSaveNote() {
    setSavedNote(note)
    setEditingNote(false)
    // In production: update(customer.id, { notes: note })
  }

  function formatDate(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  function formatTime(ts) {
    if (!ts) return ''
    return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  }

  const statusEmoji = { new: '🟡', processing: '🟠', ready: '🟢', done: '✅', cancelled: '❌' }

  return (
    <div className={`min-h-screen pb-6 ${className}`} style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))' }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3"
        style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <button onClick={onBack} className="p-1 rounded-lg" style={{ color: 'var(--primary)' }}>
          ← {t('dashboard.customers.back')}
        </button>
      </div>

      <div className="px-4 pt-4 grid gap-4">
        {/* Profile card */}
        <div className="rounded-xl p-4 shadow-sm"
          style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
          <div className="flex items-start gap-3">
            <div className="w-14 h-14 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
              style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 12%, transparent)' }}>
              {customer.name?.[0]?.toUpperCase() || '👤'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-lg leading-tight" style={{ color: 'var(--text)' }}>
                  {customer.name}
                </h2>
                {customer.isVip && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: '#f59e0b', color: '#fff' }}>
                    ⭐ {t('dashboard.customers.vip')}
                  </span>
                )}
              </div>
              <p className="text-sm mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
                📞 {customer.phone}
              </p>
              {customer.address && (
                <p className="text-sm mt-0.5 truncate" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
                  📍 {customer.address}
                </p>
              )}
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-2 mt-4 pt-3"
            style={{ borderTop: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <StatCell label={t('dashboard.customers.total_spend')} value={formatPrice(customer.totalSpent || 0)} color="var(--primary)" />
            <StatCell label={t('dashboard.customers.total_orders')} value={String(customer.orderCount || 0)} />
            <StatCell label={t('dashboard.customers.last_order')} value={formatDate(customer.lastOrderAt)} small />
          </div>

          {/* Actions */}
          <div className="flex gap-2 mt-3 flex-wrap">
            {customer.phone && (
              <button
                onClick={() => openWhatsApp({ phone: customer.phone, message: `Halo ${customer.name}! ` })}
                className="flex-1 py-2 rounded-full text-sm font-medium flex items-center justify-center gap-1.5"
                style={{ backgroundColor: '#25D366', color: '#fff' }}>
                <span>💬</span>
                <span>{t('dashboard.customers.send_wa')}</span>
              </button>
            )}
            {onCreateOrder && (
              <button
                onClick={() => onCreateOrder(customer)}
                className="flex-1 py-2 rounded-full text-sm font-medium"
                style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                {t('dashboard.customers.create_order')}
              </button>
            )}
          </div>
        </div>

        {/* Favorite items */}
        {favoriteItems.length > 0 && (
          <div className="rounded-xl p-4 shadow-sm"
            style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h3 className="font-semibold text-sm mb-3" style={{ color: 'var(--text)' }}>
              🏆 {t('dashboard.customers.fav_items')}
            </h3>
            <div className="grid gap-1.5">
              {favoriteItems.map((fav, i) => (
                <div key={fav.name} className="flex items-center gap-2">
                  <span className="text-xs font-bold w-5 text-center"
                    style={{ color: 'color-mix(in srgb, var(--text) 35%, transparent)' }}>
                    {i + 1}
                  </span>
                  <span className="flex-1 text-sm" style={{ color: 'var(--text)' }}>{fav.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 10%, transparent)', color: 'var(--primary)' }}>
                    ×{fav.qty}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        <div className="rounded-xl p-4 shadow-sm"
          style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              📝 {t('dashboard.customers.notes')}
            </h3>
            {!editingNote && (
              <button onClick={() => setEditingNote(true)}
                className="text-xs" style={{ color: 'var(--primary)' }}>
                Edit
              </button>
            )}
          </div>
          {editingNote ? (
            <div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('dashboard.customers.add_note')}
                rows={3}
                className="w-full px-3 py-2 rounded-lg text-sm resize-none"
                style={{
                  border: '1px solid color-mix(in srgb, var(--primary) 40%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--bg) 95%, var(--text))',
                  color: 'var(--text)',
                  outline: 'none',
                }}
              />
              <div className="flex gap-2 mt-2">
                <button onClick={handleSaveNote}
                  className="flex-1 py-1.5 rounded-lg text-sm font-medium"
                  style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                  {t('dashboard.customers.save_note')}
                </button>
                <button onClick={() => { setNote(savedNote); setEditingNote(false) }}
                  className="px-4 py-1.5 rounded-lg text-sm"
                  style={{ border: '1px solid color-mix(in srgb, var(--text) 20%, transparent)', color: 'var(--text)' }}>
                  {t('dashboard.common.cancel')}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm" style={{ color: savedNote ? 'var(--text)' : 'color-mix(in srgb, var(--text) 35%, transparent)' }}>
              {savedNote || t('dashboard.customers.add_note')}
            </p>
          )}
        </div>

        {/* Order history */}
        <div className="rounded-xl shadow-sm overflow-hidden"
          style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
          <div className="px-4 py-3"
            style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h3 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              🧾 {t('dashboard.customers.order_history')}
            </h3>
          </div>
          {customerOrders.length === 0 ? (
            <p className="px-4 py-6 text-sm text-center"
              style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
              {t('dashboard.orders.no_orders')}
            </p>
          ) : (
            <div className="divide-y"
              style={{ borderColor: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
              {customerOrders.map((order) => (
                <div key={order.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">{statusEmoji[order.status] || '📋'}</span>
                        <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                          #{order.id?.slice(-6).toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs mt-0.5"
                        style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                        {(order.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-semibold" style={{ color: 'var(--primary)' }}>
                        {formatPrice(order.total || 0)}
                      </p>
                      <p className="text-xs mt-0.5"
                        style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCell({ label, value, color, small }) {
  return (
    <div className="text-center">
      <p className={`font-bold ${small ? 'text-xs' : 'text-base'}`}
        style={{ color: color || 'var(--text)' }}>
        {value}
      </p>
      <p className="text-xs mt-0.5"
        style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
        {label}
      </p>
    </div>
  )
}
