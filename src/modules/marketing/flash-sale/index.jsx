import { useState, useEffect, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useCart, emitEvent } from '@katacode/store'

// ─── Countdown hook ───────────────────────────────────────────────────────────

function useCountdown(endAt) {
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    function calc() {
      const diff = new Date(endAt).getTime() - Date.now()
      setRemaining(Math.max(0, diff))
    }
    calc()
    const id = setInterval(calc, 1000)
    return () => clearInterval(id)
  }, [endAt])

  const totalSecs = Math.floor(remaining / 1000)
  const hours = Math.floor(totalSecs / 3600)
  const minutes = Math.floor((totalSecs % 3600) / 60)
  const seconds = totalSecs % 60
  const expired = remaining === 0

  function pad(n) {
    return String(n).padStart(2, '0')
  }

  return { hours, minutes, seconds, expired, pad }
}

// ─── Sale Item Card ───────────────────────────────────────────────────────────

function SaleItemCard({ item, lang, t, formatPrice, onAdd, justAdded }) {
  const discountPct = item.originalPrice > 0
    ? Math.round(((item.originalPrice - item.salePrice) / item.originalPrice) * 100)
    : 0

  return (
    <div
      className="rounded-xl overflow-hidden flex flex-col"
      style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.07)' }}
    >
      {/* Discount badge */}
      <div className="relative">
        <div
          className="flex items-center justify-center text-4xl h-28 select-none"
          style={{ backgroundColor: 'var(--bg)' }}
        >
          {item.image || '🏷️'}
        </div>
        {discountPct > 0 && (
          <span
            className="absolute top-2 right-2 text-xs font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: '#ef4444', color: '#ffffff' }}
          >
            -{discountPct}% {t('flash_sale.off')}
          </span>
        )}
      </div>

      <div className="p-3 flex flex-col gap-2 flex-1">
        <p className="font-semibold text-sm leading-tight line-clamp-2" style={{ color: 'var(--text)' }}>
          {item.name}
        </p>

        {/* Prices */}
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="font-bold text-sm"
            style={{ color: '#ef4444' }}
          >
            {formatPrice(item.salePrice)}
          </span>
          <span
            className="text-xs"
            style={{ color: 'var(--text-muted)', textDecoration: 'line-through' }}
          >
            {formatPrice(item.originalPrice)}
          </span>
        </div>

        <button
          onClick={() => onAdd(item)}
          className="mt-auto rounded-lg py-1.5 text-sm font-semibold w-full transition-opacity active:opacity-80"
          style={{
            backgroundColor: justAdded ? 'var(--secondary)' : 'var(--primary)',
            color: '#ffffff',
          }}
        >
          {justAdded ? '✓ Added' : lang === 'id' ? '+ Keranjang' : '+ Add to Cart'}
        </button>
      </div>
    </div>
  )
}

// ─── Countdown Display ────────────────────────────────────────────────────────

function CountdownDisplay({ hours, minutes, seconds, pad, t }) {
  return (
    <div className="flex items-center gap-1.5">
      <TimeUnit value={pad(hours)} label={t('flash_sale.hours')} />
      <span className="text-xl font-bold" style={{ color: 'var(--text)' }}>:</span>
      <TimeUnit value={pad(minutes)} label={t('flash_sale.minutes')} />
      <span className="text-xl font-bold" style={{ color: 'var(--text)' }}>:</span>
      <TimeUnit value={pad(seconds)} label={t('flash_sale.seconds')} />
    </div>
  )
}

function TimeUnit({ value, label }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl tabular-nums"
        style={{ backgroundColor: 'var(--text)', color: 'var(--bg)' }}
      >
        {value}
      </div>
      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
        {label}
      </span>
    </div>
  )
}

// ─── Owner: Create/Edit Sale Form ─────────────────────────────────────────────

function SaleForm({ lang, t, formatPrice, onSave, onCancel, initial }) {
  const blank = { title: '', startAt: '', endAt: '', items: [] }
  const [form, setForm] = useState(initial || blank)
  const [newItem, setNewItem] = useState({ name: '', originalPrice: '', salePrice: '' })

  function addItem() {
    if (!newItem.name.trim()) return
    setForm((f) => ({
      ...f,
      items: [
        ...f.items,
        {
          productId: `item-${Date.now()}`,
          name: newItem.name.trim(),
          originalPrice: parseFloat(newItem.originalPrice) || 0,
          salePrice: parseFloat(newItem.salePrice) || 0,
        },
      ],
    }))
    setNewItem({ name: '', originalPrice: '', salePrice: '' })
  }

  function removeItem(idx) {
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))
  }

  const fieldClass = 'w-full rounded-xl px-4 py-2.5 text-sm outline-none'
  const fieldStyle = { backgroundColor: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-4"
      style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <p className="font-bold text-base" style={{ color: 'var(--text)' }}>
        {t('flash_sale.title')}
      </p>

      <input
        type="text"
        value={form.title}
        onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        placeholder={lang === 'id' ? 'Judul Flash Sale' : 'Sale title'}
        className={fieldClass}
        style={fieldStyle}
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Mulai' : 'Start'}
          </label>
          <input
            type="datetime-local"
            value={form.startAt}
            onChange={(e) => setForm((f) => ({ ...f, startAt: e.target.value }))}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Selesai' : 'End'}
          </label>
          <input
            type="datetime-local"
            value={form.endAt}
            onChange={(e) => setForm((f) => ({ ...f, endAt: e.target.value }))}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
      </div>

      {/* Items */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
          {lang === 'id' ? 'Item' : 'Items'} ({form.items.length})
        </p>
        {form.items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text)' }}>
            <span className="flex-1 truncate">{item.name}</span>
            <span style={{ textDecoration: 'line-through', color: 'var(--text-muted)' }}>{formatPrice(item.originalPrice)}</span>
            <span style={{ color: '#ef4444', fontWeight: 700 }}>{formatPrice(item.salePrice)}</span>
            <button onClick={() => removeItem(idx)} style={{ color: 'var(--text-muted)' }}>✕</button>
          </div>
        ))}

        {/* Add item row */}
        <div className="grid gap-2" style={{ gridTemplateColumns: '2fr 1fr 1fr auto' }}>
          <input
            value={newItem.name}
            onChange={(e) => setNewItem((n) => ({ ...n, name: e.target.value }))}
            placeholder={lang === 'id' ? 'Nama produk' : 'Product name'}
            className="rounded-lg px-3 py-2 text-sm outline-none"
            style={fieldStyle}
          />
          <input
            type="number"
            value={newItem.originalPrice}
            onChange={(e) => setNewItem((n) => ({ ...n, originalPrice: e.target.value }))}
            placeholder={lang === 'id' ? 'Harga asal' : 'Orig. price'}
            className="rounded-lg px-3 py-2 text-sm outline-none"
            style={fieldStyle}
          />
          <input
            type="number"
            value={newItem.salePrice}
            onChange={(e) => setNewItem((n) => ({ ...n, salePrice: e.target.value }))}
            placeholder={lang === 'id' ? 'Harga sale' : 'Sale price'}
            className="rounded-lg px-3 py-2 text-sm outline-none"
            style={fieldStyle}
          />
          <button
            onClick={addItem}
            className="rounded-lg px-3 py-2 text-sm font-bold"
            style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
          >
            +
          </button>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 rounded-xl py-2.5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
        >
          {t('flash_sale.title') /* cancel label fallback */} ✕
        </button>
        <button
          onClick={() => onSave(form)}
          className="flex-1 rounded-xl py-2.5 text-sm font-bold"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          {lang === 'id' ? 'Simpan' : 'Save'}
        </button>
      </div>
    </div>
  )
}

// ─── Active Sale View ─────────────────────────────────────────────────────────

function ActiveSaleView({ sale, lang, t, formatPrice }) {
  const { hours, minutes, seconds, expired, pad } = useCountdown(sale.endAt)
  const { addItem } = useCart()
  const [addedMap, setAddedMap] = useState({})

  function handleAdd(item) {
    addItem({
      id: item.productId,
      name: item.name,
      price: item.salePrice,
      quantity: 1,
      image: item.image,
    })
    emitEvent('cart:item-added', { item, source: 'flash-sale', saleId: sale.id })
    setAddedMap((prev) => ({ ...prev, [item.productId]: true }))
    setTimeout(() => setAddedMap((prev) => ({ ...prev, [item.productId]: false })), 1200)
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Urgency banner */}
      <style>{`
        @keyframes flash-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.75; }
        }
        .flash-pulse-banner { animation: flash-pulse 1.4s ease-in-out infinite; }
      `}</style>

      <div
        className="flash-pulse-banner rounded-xl px-4 py-3 flex items-center justify-between gap-3"
        style={{ backgroundColor: '#ef4444' }}
      >
        <div className="flex items-center gap-2">
          <span className="text-xl select-none">⚡</span>
          <div>
            <p className="font-bold text-sm text-white">{sale.title || t('flash_sale.title')}</p>
            <p className="text-xs text-white opacity-90">{t('flash_sale.ends_in')}</p>
          </div>
        </div>
        {expired ? (
          <span className="font-bold text-sm text-white">{t('flash_sale.sale_ended')}</span>
        ) : (
          <CountdownDisplay hours={hours} minutes={minutes} seconds={seconds} pad={pad} t={t} />
        )}
      </div>

      {/* Expired state */}
      {expired ? (
        <div className="flex flex-col items-center py-12 gap-3 text-center">
          <span className="text-5xl select-none">⏰</span>
          <p className="font-bold text-lg" style={{ color: 'var(--text)' }}>
            {t('flash_sale.sale_ended')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {(sale.items || []).map((item) => (
            <SaleItemCard
              key={item.productId}
              item={item}
              lang={lang}
              t={t}
              formatPrice={formatPrice}
              onAdd={handleAdd}
              justAdded={!!addedMap[item.productId]}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function FlashSale({ lang = 'id', onNavigate, className = '', isOwner = false }) {
  const { t, formatPrice } = useLocale(lang)
  const { data: sales, loading, add, update, remove } = useDB('flash-sales')

  const [showForm, setShowForm] = useState(false)
  const [editingSale, setEditingSale] = useState(null)

  const now = Date.now()

  // Only active sales for customer view
  const activeSales = useMemo(() => {
    return sales.filter((s) => {
      const start = new Date(s.startAt).getTime()
      const end = new Date(s.endAt).getTime()
      return now >= start && end > now - 5000 // keep 5s grace for timer
    })
  }, [sales, now])

  async function handleSave(form) {
    if (editingSale) {
      await update(editingSale.id, { ...form, updatedAt: new Date().toISOString() })
    } else {
      await add({ ...form, createdAt: new Date().toISOString() })
    }
    setShowForm(false)
    setEditingSale(null)
  }

  // ── Owner View ───────────────────────────────────────────────────────────────

  if (isOwner) {
    return (
      <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
            ⚡ {t('flash_sale.title')}
          </h1>
          {!showForm && (
            <button
              onClick={() => { setEditingSale(null); setShowForm(true) }}
              className="rounded-full px-4 py-1.5 text-sm font-semibold"
              style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
            >
              + {lang === 'id' ? 'Tambah' : 'Add'}
            </button>
          )}
        </div>

        {showForm && (
          <SaleForm
            lang={lang}
            t={t}
            formatPrice={formatPrice}
            initial={editingSale}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditingSale(null) }}
          />
        )}

        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-32 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
            ))}
          </div>
        ) : sales.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 text-center">
            <span className="text-5xl select-none">⚡</span>
            <p className="font-semibold" style={{ color: 'var(--text)' }}>{t('flash_sale.no_sales')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {sales.map((sale) => {
              const isActive = new Date(sale.startAt).getTime() <= now && new Date(sale.endAt).getTime() > now
              return (
                <div
                  key={sale.id}
                  className="rounded-xl p-4 flex flex-col gap-2"
                  style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>{sale.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {new Date(sale.startAt).toLocaleString()} — {new Date(sale.endAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isActive && (
                        <span
                          className="text-xs rounded-full px-2 py-0.5 font-bold"
                          style={{ backgroundColor: '#22c55e', color: '#ffffff' }}
                        >
                          LIVE
                        </span>
                      )}
                      <button
                        onClick={() => { setEditingSale(sale); setShowForm(true) }}
                        className="text-xs px-3 py-1 rounded-lg"
                        style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
                      >
                        {lang === 'id' ? 'Edit' : 'Edit'}
                      </button>
                      <button
                        onClick={() => remove && remove(sale.id)}
                        className="text-xs px-3 py-1 rounded-lg"
                        style={{ backgroundColor: 'var(--bg)', color: '#ef4444', border: '1px solid #ef4444' }}
                      >
                        {lang === 'id' ? 'Hapus' : 'Delete'}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {(sale.items || []).length} {lang === 'id' ? 'produk' : 'products'}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── Customer View ────────────────────────────────────────────────────────────

  return (
    <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
        ⚡ {t('flash_sale.title')}
      </h1>

      {loading ? (
        <div className="flex flex-col gap-4">
          <div className="h-24 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-48 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
            ))}
          </div>
        </div>
      ) : activeSales.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-3 text-center">
          <span className="text-5xl select-none">⚡</span>
          <p className="font-bold text-lg" style={{ color: 'var(--text)' }}>{t('flash_sale.no_sales')}</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Pantau terus untuk penawaran berikutnya!' : 'Stay tuned for the next deals!'}
          </p>
        </div>
      ) : (
        activeSales.map((sale) => (
          <ActiveSaleView key={sale.id} sale={sale} lang={lang} t={t} formatPrice={formatPrice} />
        ))
      )}
    </div>
  )
}
