// Pricing Management — inline price editing, bulk update, price history,
// cost/margin tracking, special prices, and time-based pricing slots.

import React, { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { useUser } from '@katacode/store'
import PriceCalculator from './price-calculator.jsx'

const SEED_PRODUCTS = [
  { id: 'p1', name: 'Nasi Goreng Spesial', category: 'Makanan', price: 15000, cost: 6000, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p2', name: 'Mie Goreng', category: 'Makanan', price: 13000, cost: 5500, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p3', name: 'Ayam Bakar', category: 'Makanan', price: 18000, cost: 10000, specialPrice: 15000, specialFrom: new Date().toISOString().slice(0, 10), specialTo: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) },
  { id: 'p4', name: 'Es Teh Manis', category: 'Minuman', price: 5000, cost: 1500, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p5', name: 'Sate Ayam (10 tusuk)', category: 'Makanan', price: 20000, cost: 12000, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p6', name: 'Bakso Jumbo', category: 'Makanan', price: 16000, cost: 7000, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p7', name: 'Jus Alpukat', category: 'Minuman', price: 12000, cost: 5000, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p8', name: 'Tempe Goreng', category: 'Lauk', price: 5000, cost: 1500, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p9', name: 'Tahu Bakar', category: 'Lauk', price: 5000, cost: 1500, specialPrice: null, specialFrom: null, specialTo: null },
  { id: 'p10', name: 'Rendang Padang', category: 'Makanan', price: 22000, cost: 14000, specialPrice: null, specialFrom: null, specialTo: null },
]

const SEED_PRICE_HISTORY = [
  { id: 'ph1', productId: 'p1', productName: 'Nasi Goreng Spesial', oldPrice: 13000, newPrice: 15000, changedBy: 'Owner', ts: Date.now() - 7 * 86400000 },
  { id: 'ph2', productId: 'p3', productName: 'Ayam Bakar', oldPrice: 15000, newPrice: 18000, changedBy: 'Owner', ts: Date.now() - 14 * 86400000 },
  { id: 'ph3', productId: 'p5', productName: 'Sate Ayam', oldPrice: 18000, newPrice: 20000, changedBy: 'Owner', ts: Date.now() - 30 * 86400000 },
]

const SEED_TIME_SLOTS = [
  { id: 'ts1', productId: 'all', label: 'Makan Siang', from: '11:00', to: '14:00', adjustment: -2000, adjustmentType: 'fixed' },
]

export default function PricingPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t, formatPrice } = useLocale(lang)
  const { user } = useUser()

  const { data: rawProducts, update: updateProduct } = useDB('products')
  const { data: rawHistory, add: addHistory } = useDB('price-history')
  const { data: rawTimeSlots, add: addSlot, remove: removeSlot } = useDB('pricing-rules')

  const products = rawProducts.length > 0 ? rawProducts : SEED_PRODUCTS
  const priceHistory = rawHistory.length > 0 ? rawHistory : SEED_PRICE_HISTORY

  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [editingId, setEditingId] = useState(null)
  const [editPrice, setEditPrice] = useState('')
  const [editCost, setEditCost] = useState('')

  const [showBulkModal, setShowBulkModal] = useState(false)
  const [bulkMode, setBulkMode] = useState('increase_pct')  // 'increase_pct' | 'decrease_pct' | 'fixed'
  const [bulkValue, setBulkValue] = useState('')

  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [showSpecialModal, setShowSpecialModal] = useState(null)  // product
  const [specialPrice, setSpecialPrice] = useState('')
  const [specialFrom, setSpecialFrom] = useState(new Date().toISOString().slice(0, 10))
  const [specialTo, setSpecialTo] = useState('')

  const [showCalcModal, setShowCalcModal] = useState(false)
  const [showTimeModal, setShowTimeModal] = useState(false)
  const [newSlot, setNewSlot] = useState({ label: '', from: '', to: '', adjustment: '', adjustmentType: 'fixed' })

  const today = new Date().toISOString().slice(0, 10)

  function isSpecialActive(product) {
    return product.specialPrice && product.specialFrom <= today && product.specialTo >= today
  }

  function effectivePrice(product) {
    return isSpecialActive(product) ? product.specialPrice : product.price
  }

  function margin(product) {
    const sell = effectivePrice(product)
    if (!sell || !product.cost) return null
    return ((sell - product.cost) / sell) * 100
  }

  function marginColor(pct) {
    if (pct == null) return 'color-mix(in srgb, var(--text) 30%, transparent)'
    if (pct >= 50) return '#22c55e'
    if (pct >= 30) return '#f59e0b'
    return '#ef4444'
  }

  function marginEmoji(pct) {
    if (pct == null) return '—'
    if (pct >= 50) return '🟢'
    if (pct >= 30) return '🟡'
    return '🔴'
  }

  const filtered = useMemo(() => {
    if (!search) return products
    const q = search.toLowerCase()
    return products.filter((p) => p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q))
  }, [products, search])

  function startEdit(product) {
    setEditingId(product.id)
    setEditPrice(String(product.price))
    setEditCost(String(product.cost || ''))
  }

  async function saveEdit(product) {
    const newPrice = parseFloat(editPrice)
    const newCost = parseFloat(editCost) || product.cost
    if (isNaN(newPrice) || newPrice <= 0) { setEditingId(null); return }
    await updateProduct(product.id, { price: newPrice, cost: newCost })
    if (newPrice !== product.price) {
      await addHistory({
        productId: product.id,
        productName: product.name,
        oldPrice: product.price,
        newPrice,
        changedBy: user?.name || 'Owner',
        ts: Date.now(),
      })
    }
    setEditingId(null)
  }

  async function handleBulkUpdate() {
    const val = parseFloat(bulkValue)
    if (isNaN(val) || selectedIds.size === 0) return
    for (const id of selectedIds) {
      const product = products.find((p) => p.id === id)
      if (!product) continue
      let newPrice
      if (bulkMode === 'increase_pct') newPrice = Math.round(product.price * (1 + val / 100))
      else if (bulkMode === 'decrease_pct') newPrice = Math.round(product.price * (1 - val / 100))
      else newPrice = val
      if (newPrice > 0) {
        await updateProduct(id, { price: newPrice })
        await addHistory({ productId: id, productName: product.name, oldPrice: product.price, newPrice, changedBy: user?.name || 'Owner', ts: Date.now() })
      }
    }
    setSelectedIds(new Set()); setShowBulkModal(false); setBulkValue('')
  }

  async function handleSaveSpecial() {
    if (!showSpecialModal || !specialPrice) return
    await updateProduct(showSpecialModal.id, {
      specialPrice: parseFloat(specialPrice),
      specialFrom,
      specialTo,
    })
    setShowSpecialModal(null); setSpecialPrice(''); setSpecialTo('')
  }

  async function handleRemoveSpecial(product) {
    await updateProduct(product.id, { specialPrice: null, specialFrom: null, specialTo: null })
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function formatTs(ts) {
    return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="sticky top-0 z-10" style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <div className="flex items-center justify-between px-4 py-3">
          <h1 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
            💰 {t('dashboard.pricing.title')}
          </h1>
          <div className="flex gap-2">
            <button onClick={() => setShowCalcModal(true)}
              className="px-3 py-1.5 rounded-full text-xs"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', color: 'var(--text)' }}>
              🧮
            </button>
            <button onClick={() => setShowHistoryModal(true)}
              className="px-3 py-1.5 rounded-full text-xs"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', color: 'var(--text)' }}>
              📜
            </button>
            {selectedIds.size > 0 && (
              <button onClick={() => setShowBulkModal(true)}
                className="px-3 py-1.5 rounded-full text-xs font-medium"
                style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                {selectedIds.size} {t('dashboard.pricing.selected')}
              </button>
            )}
          </div>
        </div>

        <div className="px-4 pb-3">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm"
              style={{ color: 'color-mix(in srgb, var(--text) 35%, transparent)' }}>🔍</span>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder={t('dashboard.inventory.search')}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 14%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 98%, var(--text))', color: 'var(--text)', outline: 'none' }} />
          </div>
        </div>
      </div>

      <div className="px-4 pt-3 grid gap-2">
        {/* Select all */}
        {filtered.length > 0 && (
          <button onClick={() => setSelectedIds(selectedIds.size === filtered.length ? new Set() : new Set(filtered.map((p) => p.id)))}
            className="text-left text-xs px-3 py-1.5 rounded-full w-fit"
            style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
            {selectedIds.size === filtered.length ? '☑' : '☐'} {t('dashboard.pricing.select_all')}
          </button>
        )}

        {filtered.map((product) => {
          const isEditing = editingId === product.id
          const isSelected = selectedIds.has(product.id)
          const m = margin(product)
          const active = isSpecialActive(product)
          const effPrice = effectivePrice(product)

          return (
            <div key={product.id} className="rounded-xl shadow-sm overflow-hidden"
              style={{
                backgroundColor: 'var(--bg)',
                border: `1px solid ${isSelected ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 7%, transparent)'}`,
              }}>
              <div className="flex items-start gap-2.5 p-3.5">
                {/* Checkbox */}
                <button onClick={() => toggleSelect(product.id)}
                  className="w-5 h-5 mt-0.5 flex-shrink-0 rounded border-2 flex items-center justify-center"
                  style={{ borderColor: isSelected ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 25%, transparent)', backgroundColor: isSelected ? 'var(--primary)' : 'transparent' }}>
                  {isSelected && <span style={{ fontSize: 11, color: '#fff', lineHeight: 1 }}>✓</span>}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>{product.name}</p>
                      <p className="text-xs mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>{product.category}</p>
                    </div>

                    {/* Price area */}
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)}
                          className="w-24 px-2 py-1 rounded-lg text-sm text-right font-bold"
                          autoFocus
                          style={{ border: '1px solid var(--primary)', backgroundColor: 'color-mix(in srgb, var(--primary) 5%, transparent)', color: 'var(--primary)', outline: 'none' }} />
                        <button onClick={() => saveEdit(product)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium"
                          style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                          ✓
                        </button>
                        <button onClick={() => setEditingId(null)}
                          className="px-2 py-1 rounded-lg text-xs"
                          style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => startEdit(product)}
                        className="text-right flex-shrink-0 active:opacity-70">
                        <p className="text-base font-bold" style={{ color: 'var(--primary)' }}>
                          {formatPrice(effPrice)}
                        </p>
                        {active && (
                          <p className="text-xs line-through" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                            {formatPrice(product.price)}
                          </p>
                        )}
                        <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                          ✏️ {t('dashboard.pricing.edit_price')}
                        </p>
                      </button>
                    )}
                  </div>

                  {/* Cost + margin row */}
                  {isEditing ? (
                    <div className="mt-2">
                      <p className="text-xs mb-1" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                        {t('dashboard.pricing.cost')}
                      </p>
                      <input type="number" value={editCost} onChange={(e) => setEditCost(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-lg text-sm"
                        style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      {product.cost > 0 && (
                        <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                          {t('dashboard.pricing.cost')}: {formatPrice(product.cost)}
                        </span>
                      )}
                      {m !== null && (
                        <span className="text-xs font-semibold flex items-center gap-1" style={{ color: marginColor(m) }}>
                          {marginEmoji(m)} {m.toFixed(1)}%
                        </span>
                      )}
                      {active && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                          style={{ backgroundColor: '#f59e0b', color: '#fff' }}>
                          🏷️ Special
                        </span>
                      )}
                    </div>
                  )}

                  {/* Special price button */}
                  {!isEditing && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      <button onClick={() => { setShowSpecialModal(product); setSpecialPrice(String(product.specialPrice || '')); setSpecialFrom(product.specialFrom || today); setSpecialTo(product.specialTo || '') }}
                        className="text-xs px-2.5 py-1 rounded-full"
                        style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
                        🏷️ {t('dashboard.pricing.special_price')}
                      </button>
                      {active && (
                        <button onClick={() => handleRemoveSpecial(product)}
                          className="text-xs px-2.5 py-1 rounded-full"
                          style={{ border: '1px solid #ef4444', color: '#ef4444' }}>
                          ✕ {t('dashboard.common.cancel')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Bulk Update Modal */}
      {showBulkModal && (
        <ModalWrap title={`${t('dashboard.pricing.bulk_update')} (${selectedIds.size})`} onClose={() => setShowBulkModal(false)}>
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {[
              { value: 'increase_pct', label: t('dashboard.pricing.increase_pct') },
              { value: 'decrease_pct', label: t('dashboard.pricing.decrease_pct') },
              { value: 'fixed', label: t('dashboard.pricing.set_fixed') },
            ].map((opt) => (
              <button key={opt.value} onClick={() => setBulkMode(opt.value)}
                className="py-2 rounded-xl text-xs font-medium"
                style={{ backgroundColor: bulkMode === opt.value ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 6%, transparent)', color: bulkMode === opt.value ? '#fff' : 'var(--text)' }}>
                {opt.label}
              </button>
            ))}
          </div>
          <input type="number" value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}
            placeholder={bulkMode === 'fixed' ? '15000' : '10'}
            className="w-full px-3 py-2.5 rounded-xl text-sm mb-3"
            style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
          <div className="flex gap-2">
            <button onClick={() => setShowBulkModal(false)}
              className="flex-1 py-3 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
              {t('dashboard.pricing.cancel')}
            </button>
            <button onClick={handleBulkUpdate} disabled={!bulkValue}
              className="flex-1 py-3 rounded-xl text-sm font-semibold"
              style={{ backgroundColor: bulkValue ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 12%, transparent)', color: '#fff' }}>
              {t('dashboard.pricing.save')}
            </button>
          </div>
        </ModalWrap>
      )}

      {/* Price History Modal */}
      {showHistoryModal && (
        <ModalWrap title={t('dashboard.pricing.price_history')} onClose={() => setShowHistoryModal(false)}>
          <div className="grid gap-2 max-h-96 overflow-y-auto">
            {[...priceHistory].sort((a, b) => b.ts - a.ts).map((h) => (
              <div key={h.id} className="flex items-start gap-2 py-2"
                style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 6%, transparent)' }}>
                <span className="text-base">💰</span>
                <div className="flex-1">
                  <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>{h.productName}</p>
                  <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                    {formatPrice(h.oldPrice)} → {formatPrice(h.newPrice)} · {h.changedBy}
                  </p>
                </div>
                <p className="text-xs flex-shrink-0" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                  {formatTs(h.ts)}
                </p>
              </div>
            ))}
          </div>
          <button onClick={() => setShowHistoryModal(false)}
            className="w-full mt-3 py-2.5 rounded-xl text-sm"
            style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
            {t('dashboard.common.back')}
          </button>
        </ModalWrap>
      )}

      {/* Special Price Modal */}
      {showSpecialModal && (
        <ModalWrap title={`🏷️ ${t('dashboard.pricing.special_price')} — ${showSpecialModal.name}`} onClose={() => setShowSpecialModal(null)}>
          <label className="block mb-3">
            <span className="text-xs font-medium block mb-1.5" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
              {t('dashboard.pricing.current_price')}
            </span>
            <input type="number" value={specialPrice} onChange={(e) => setSpecialPrice(e.target.value)}
              placeholder="12000"
              className="w-full px-3 py-2.5 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
          </label>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <label className="block">
              <span className="text-xs font-medium block mb-1.5" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
                {t('dashboard.pricing.start_date')}
              </span>
              <input type="date" value={specialFrom} onChange={(e) => setSpecialFrom(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm"
                style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
            </label>
            <label className="block">
              <span className="text-xs font-medium block mb-1.5" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
                {t('dashboard.pricing.end_date')}
              </span>
              <input type="date" value={specialTo} onChange={(e) => setSpecialTo(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm"
                style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
            </label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowSpecialModal(null)}
              className="flex-1 py-3 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
              {t('dashboard.pricing.cancel')}
            </button>
            <button onClick={handleSaveSpecial} disabled={!specialPrice || !specialTo}
              className="flex-1 py-3 rounded-xl text-sm font-semibold"
              style={{ backgroundColor: specialPrice && specialTo ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 12%, transparent)', color: '#fff' }}>
              {t('dashboard.pricing.save')}
            </button>
          </div>
        </ModalWrap>
      )}

      {/* Calculator Modal */}
      {showCalcModal && (
        <ModalWrap title={t('dashboard.pricing.calculator_title')} onClose={() => setShowCalcModal(false)}>
          <PriceCalculator lang={lang} />
          <button onClick={() => setShowCalcModal(false)}
            className="w-full mt-3 py-2.5 rounded-xl text-sm"
            style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
            {t('dashboard.common.back')}
          </button>
        </ModalWrap>
      )}
    </div>
  )
}

function ModalWrap({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
      <div className="w-full max-w-lg rounded-t-2xl p-5 shadow-lg"
        style={{ backgroundColor: 'var(--bg)', maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-base" style={{ color: 'var(--text)' }}>{title}</h3>
          <button onClick={onClose} style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
