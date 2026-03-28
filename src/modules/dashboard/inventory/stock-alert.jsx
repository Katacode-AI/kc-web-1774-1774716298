// Stock Alert component — shows items below threshold, quick restock action,
// and WhatsApp notification to owner. Embeddable in dashboard overview or inventory page.

import React from 'react'
import { useLocale } from '@katacode/locales'
import { openWhatsApp, useBusiness } from '@katacode/store'

export default function StockAlert({ lang, items = [], onRestock, className = '' }) {
  const { t, formatPrice } = useLocale(lang)
  const { business } = useBusiness()

  const lowItems = items.filter((item) => item.stock <= item.threshold && item.stock > 0)
  const outItems = items.filter((item) => item.stock === 0)

  function handleWhatsApp() {
    const lines = [
      `⚠️ *Peringatan Stok Rendah — ${business.name || 'Toko'}*`,
      `Tanggal: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      '',
    ]
    outItems.forEach((item) => {
      lines.push(`🔴 *${item.name}* — HABIS`)
    })
    lowItems.forEach((item) => {
      lines.push(`🟡 *${item.name}* — Sisa ${item.stock} (min ${item.threshold})`)
    })
    lines.push('')
    lines.push('Segera lakukan restock!')
    openWhatsApp({ phone: business.phone, message: lines.join('\n') })
  }

  const total = lowItems.length + outItems.length
  if (total === 0) return null

  return (
    <div className={`rounded-xl border shadow-sm overflow-hidden ${className}`}
      style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3"
        style={{ backgroundColor: 'color-mix(in srgb, var(--accent) 12%, transparent)' }}>
        <div className="flex items-center gap-2">
          <span className="text-lg">⚠️</span>
          <span className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
            {t('dashboard.inventory.alert_title')}
          </span>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
            {total}
          </span>
        </div>
        {business.phone && (
          <button
            onClick={handleWhatsApp}
            className="text-xs px-3 py-1.5 rounded-full font-medium flex items-center gap-1"
            style={{ backgroundColor: '#25D366', color: '#fff' }}>
            <span>📲</span>
            <span>{t('dashboard.inventory.notify_wa')}</span>
          </button>
        )}
      </div>

      {/* Item list */}
      <div className="divide-y" style={{ borderColor: 'color-mix(in srgb, var(--text) 8%, transparent)' }}>
        {outItems.map((item) => (
          <AlertRow key={item.id} item={item} status="out" t={t} onRestock={onRestock} />
        ))}
        {lowItems.map((item) => (
          <AlertRow key={item.id} item={item} status="low" t={t} onRestock={onRestock} />
        ))}
      </div>

      {total > 3 && (
        <div className="px-4 py-2 text-xs text-center"
          style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
          {total} {t('dashboard.inventory.items_below')}
        </div>
      )}
    </div>
  )
}

function AlertRow({ item, status, t, onRestock }) {
  const isOut = status === 'out'
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="text-base flex-shrink-0">{isOut ? '🔴' : '🟡'}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
          {item.name}
        </p>
        <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 55%, transparent)' }}>
          {isOut
            ? t('dashboard.inventory.out_of_stock')
            : `${t('dashboard.inventory.current_stock')}: ${item.stock} (min ${item.threshold})`}
        </p>
      </div>
      {onRestock && (
        <button
          onClick={() => onRestock(item)}
          className="text-xs px-3 py-1.5 rounded-full font-medium flex-shrink-0"
          style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
          {t('dashboard.inventory.restock')}
        </button>
      )}
    </div>
  )
}
