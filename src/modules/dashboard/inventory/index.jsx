// Inventory Management — full stock tracking with add/remove modals, batch update,
// history log, auto sold-out toggle, threshold alerts, and cross-module events.

import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { emitEvent, useEvent, useBusiness } from '@katacode/store'
import StockAlert from './stock-alert.jsx'

const SEED_INVENTORY = [
  { id: 'inv1', name: 'Nasi Goreng Spesial', category: 'Makanan', stock: 45, threshold: 10, unit: 'porsi', soldOut: false },
  { id: 'inv2', name: 'Mie Goreng', category: 'Makanan', stock: 30, threshold: 10, unit: 'porsi', soldOut: false },
  { id: 'inv3', name: 'Ayam Bakar', category: 'Makanan', stock: 8, threshold: 5, unit: 'porsi', soldOut: false },
  { id: 'inv4', name: 'Es Teh Manis', category: 'Minuman', stock: 2, threshold: 10, unit: 'gelas', soldOut: false },
  { id: 'inv5', name: 'Sate Ayam (10 tusuk)', category: 'Makanan', stock: 0, threshold: 5, unit: 'porsi', soldOut: true },
  { id: 'inv6', name: 'Bakso Jumbo', category: 'Makanan', stock: 15, threshold: 8, unit: 'mangkuk', soldOut: false },
  { id: 'inv7', name: 'Es Jeruk', category: 'Minuman', stock: 20, threshold: 10, unit: 'gelas', soldOut: false },
  { id: 'inv8', name: 'Tempe Goreng', category: 'Lauk', stock: 4, threshold: 5, unit: 'porsi', soldOut: false },
  { id: 'inv9', name: 'Tahu Bakar', category: 'Lauk', stock: 0, threshold: 5, unit: 'porsi', soldOut: true },
  { id: 'inv10', name: 'Jus Alpukat', category: 'Minuman', stock: 12, threshold: 5, unit: 'gelas', soldOut: false },
  { id: 'inv11', name: 'Rendang Padang', category: 'Makanan', stock: 6, threshold: 5, unit: 'porsi', soldOut: false },
  { id: 'inv12', name: 'Kerupuk Udang', category: 'Snack', stock: 50, threshold: 15, unit: 'bungkus', soldOut: false },
]

const SEED_HISTORY = [
  { id: 'h1', itemId: 'inv1', itemName: 'Nasi Goreng Spesial', action: 'add', qty: 20, note: 'Terima dari supplier', user: 'Owner', ts: Date.now() - 3600000 },
  { id: 'h2', itemId: 'inv5', itemName: 'Sate Ayam', action: 'remove', qty: 10, reason: 'sold', user: 'Kasir', ts: Date.now() - 7200000 },
  { id: 'h3', itemId: 'inv4', itemName: 'Es Teh Manis', action: 'remove', qty: 8, reason: 'sold', user: 'Kasir', ts: Date.now() - 14400000 },
  { id: 'h4', itemId: 'inv9', itemName: 'Tahu Bakar', action: 'remove', qty: 5, reason: 'waste', user: 'Owner', ts: Date.now() - 28800000 },
  { id: 'h5', itemId: 'inv6', itemName: 'Bakso Jumbo', action: 'add', qty: 15, note: 'Stok harian', user: 'Owner', ts: Date.now() - 43200000 },
]

const REMOVE_REASONS = ['sold', 'waste', 'expired', 'damaged']
const FILTER_STATUSES = ['all', 'in_stock', 'low', 'out']

export default function InventoryPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t } = useLocale(lang)
  const { business } = useBusiness()

  const { data: rawInventory, add, update } = useDB('inventory')
  const { data: rawHistory, add: addHistory } = useDB('stock-history')

  const inventory = rawInventory.length > 0 ? rawInventory : SEED_INVENTORY
  const history = rawHistory.length > 0 ? rawHistory : SEED_HISTORY

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterCat, setFilterCat] = useState('all')
  const [selectedIds, setSelectedIds] = useState(new Set())

  // Modal states
  const [addModal, setAddModal] = useState(null)  // item
  const [removeModal, setRemoveModal] = useState(null)  // item
  const [batchModal, setBatchModal] = useState(false)
  const [historyModal, setHistoryModal] = useState(false)
  const [thresholdModal, setThresholdModal] = useState(null)  // item

  // Form state for modals
  const [addQty, setAddQty] = useState('')
  const [addNote, setAddNote] = useState('')
  const [removeQty, setRemoveQty] = useState('')
  const [removeReason, setRemoveReason] = useState('sold')
  const [batchQty, setBatchQty] = useState('')
  const [newThreshold, setNewThreshold] = useState('')

  // Auto-decrement on order placed
  useEvent('order:placed', useCallback(({ items }) => {
    if (!items) return
    items.forEach((orderItem) => {
      const invItem = inventory.find((i) => i.name === orderItem.name || i.id === orderItem.id)
      if (invItem) {
        const newStock = Math.max(0, (invItem.stock || 0) - orderItem.quantity)
        update(invItem.id, {
          stock: newStock,
          soldOut: newStock === 0,
        })
        emitEvent('inventory:stock-changed', { itemId: invItem.id, newStock })
      }
    })
  }, [inventory, update]))

  // Auto-restore on order cancelled
  useEvent('order:cancelled', useCallback(({ items }) => {
    if (!items) return
    items.forEach((orderItem) => {
      const invItem = inventory.find((i) => i.name === orderItem.name || i.id === orderItem.id)
      if (invItem) {
        const newStock = (invItem.stock || 0) + orderItem.quantity
        update(invItem.id, { stock: newStock, soldOut: false })
        emitEvent('inventory:stock-changed', { itemId: invItem.id, newStock })
      }
    })
  }, [inventory, update]))

  const categories = useMemo(() => {
    const cats = [...new Set(inventory.map((i) => i.category).filter(Boolean))]
    return ['all', ...cats]
  }, [inventory])

  const filtered = useMemo(() => {
    return inventory.filter((item) => {
      if (search) {
        const q = search.toLowerCase()
        if (!item.name?.toLowerCase().includes(q) && !item.category?.toLowerCase().includes(q)) return false
      }
      if (filterCat !== 'all' && item.category !== filterCat) return false
      if (filterStatus === 'in_stock' && item.stock <= (item.threshold ?? 5)) return false
      if (filterStatus === 'low' && (item.stock === 0 || item.stock > (item.threshold ?? 5))) return false
      if (filterStatus === 'out' && item.stock !== 0) return false
      return true
    })
  }, [inventory, search, filterStatus, filterCat])

  function stockStatus(item) {
    if (item.stock === 0) return 'out'
    if (item.stock <= (item.threshold ?? 5)) return 'low'
    return 'in'
  }

  function stockEmoji(item) {
    const s = stockStatus(item)
    return s === 'out' ? '🔴' : s === 'low' ? '🟡' : '🟢'
  }

  function stockBg(item) {
    const s = stockStatus(item)
    return s === 'out' ? 'color-mix(in srgb, #ef4444 8%, transparent)' : s === 'low' ? 'color-mix(in srgb, #f59e0b 8%, transparent)' : 'color-mix(in srgb, #22c55e 8%, transparent)'
  }

  async function handleAddStock() {
    if (!addModal || !addQty) return
    const qty = parseInt(addQty, 10)
    if (isNaN(qty) || qty <= 0) return
    const newStock = (addModal.stock || 0) + qty
    await update(addModal.id, { stock: newStock, soldOut: newStock === 0 })
    await addHistory({
      itemId: addModal.id,
      itemName: addModal.name,
      action: 'add',
      qty,
      note: addNote || t('dashboard.inventory.received'),
      user: business.name || 'Owner',
      ts: Date.now(),
    })
    emitEvent('inventory:stock-changed', { itemId: addModal.id, newStock })
    setAddModal(null); setAddQty(''); setAddNote('')
  }

  async function handleRemoveStock() {
    if (!removeModal || !removeQty) return
    const qty = parseInt(removeQty, 10)
    if (isNaN(qty) || qty <= 0) return
    const newStock = Math.max(0, (removeModal.stock || 0) - qty)
    await update(removeModal.id, { stock: newStock, soldOut: newStock === 0 })
    await addHistory({
      itemId: removeModal.id,
      itemName: removeModal.name,
      action: 'remove',
      qty,
      reason: removeReason,
      user: business.name || 'Owner',
      ts: Date.now(),
    })
    emitEvent('inventory:stock-changed', { itemId: removeModal.id, newStock })
    setRemoveModal(null); setRemoveQty(''); setRemoveReason('sold')
  }

  async function handleBatchUpdate() {
    if (!batchQty || selectedIds.size === 0) return
    const qty = parseInt(batchQty, 10)
    if (isNaN(qty) || qty < 0) return
    for (const id of selectedIds) {
      await update(id, { stock: qty, soldOut: qty === 0 })
      emitEvent('inventory:stock-changed', { itemId: id, newStock: qty })
    }
    setSelectedIds(new Set()); setBatchModal(false); setBatchQty('')
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filtered.map((i) => i.id)))
    }
  }

  function handleRestock(item) {
    setAddModal(item)
    setAddQty('')
    setAddNote('')
  }

  function formatTs(ts) {
    return new Date(ts).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="sticky top-0 z-10" style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <div className="flex items-center justify-between px-4 py-3">
          <h1 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
            📦 {t('dashboard.inventory.title')}
          </h1>
          <div className="flex gap-2">
            <button onClick={() => setHistoryModal(true)}
              className="px-3 py-1.5 rounded-full text-xs"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', color: 'var(--text)' }}>
              📜 {t('dashboard.inventory.stock_history')}
            </button>
            {selectedIds.size > 0 && (
              <button onClick={() => setBatchModal(true)}
                className="px-3 py-1.5 rounded-full text-xs font-medium"
                style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                {selectedIds.size} {t('dashboard.inventory.select_items')}
              </button>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="px-4 pb-2">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm"
              style={{ color: 'color-mix(in srgb, var(--text) 35%, transparent)' }}>🔍</span>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder={t('dashboard.inventory.search')}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm"
              style={{ border: '1px solid color-mix(in srgb, var(--text) 14%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 98%, var(--text))', color: 'var(--text)', outline: 'none' }} />
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-1.5 px-4 pb-3 overflow-x-auto">
          {FILTER_STATUSES.map((s) => {
            const labels = { all: t('dashboard.inventory.filter_all'), in_stock: t('dashboard.inventory.filter_in_stock'), low: t('dashboard.inventory.filter_low'), out: t('dashboard.inventory.filter_out') }
            return (
              <button key={s} onClick={() => setFilterStatus(s)}
                className="px-3 py-1.5 rounded-full text-xs font-medium flex-shrink-0"
                style={{
                  backgroundColor: filterStatus === s ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 8%, transparent)',
                  color: filterStatus === s ? '#fff' : 'var(--text)',
                }}>
                {s === 'in_stock' ? '🟢 ' : s === 'low' ? '🟡 ' : s === 'out' ? '🔴 ' : ''}{labels[s]}
              </button>
            )
          })}
          {categories.slice(1).map((cat) => (
            <button key={cat} onClick={() => setFilterCat(filterCat === cat ? 'all' : cat)}
              className="px-3 py-1.5 rounded-full text-xs font-medium flex-shrink-0"
              style={{
                backgroundColor: filterCat === cat ? 'color-mix(in srgb, var(--secondary) 80%, transparent)' : 'color-mix(in srgb, var(--text) 8%, transparent)',
                color: filterCat === cat ? '#fff' : 'var(--text)',
              }}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-3 grid gap-3">
        {/* Stock alert */}
        <StockAlert lang={lang} items={inventory} onRestock={handleRestock} />

        {/* Select all (when some selected) */}
        {filtered.length > 0 && (
          <div className="flex items-center gap-2">
            <button onClick={toggleSelectAll}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full"
              style={{
                border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)',
                color: 'var(--text)',
              }}>
              {selectedIds.size === filtered.length ? '☑' : '☐'} {t('dashboard.pricing.select_all')}
            </button>
            <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
              {filtered.length} {t('dashboard.inventory.item').toLowerCase()}
            </span>
          </div>
        )}

        {/* Item list */}
        {filtered.length === 0 ? (
          <p className="text-sm text-center py-12" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
            {t('dashboard.product.empty_search')}
          </p>
        ) : (
          filtered.map((item) => {
            const isSelected = selectedIds.has(item.id)
            return (
              <div key={item.id} className="rounded-xl shadow-sm overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg)',
                  border: `1px solid ${isSelected ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 7%, transparent)'}`,
                }}>
                <div className="flex items-start gap-3 p-3.5">
                  {/* Checkbox */}
                  <button onClick={() => toggleSelect(item.id)}
                    className="w-5 h-5 mt-0.5 flex-shrink-0 rounded border-2 flex items-center justify-center"
                    style={{ borderColor: isSelected ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 25%, transparent)', backgroundColor: isSelected ? 'var(--primary)' : 'transparent' }}>
                    {isSelected && <span style={{ fontSize: 11, color: '#fff', lineHeight: 1 }}>✓</span>}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>{item.name}</p>
                        <p className="text-xs mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
                          {item.category}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-sm">{stockEmoji(item)}</span>
                        <span className="text-base font-bold" style={{ color: 'var(--text)' }}>
                          {item.stock}
                        </span>
                        <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
                          {item.unit}
                        </span>
                      </div>
                    </div>

                    {/* Stock bar */}
                    <div className="mt-2 h-1.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'color-mix(in srgb, var(--text) 8%, transparent)' }}>
                      <div className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, (item.stock / Math.max(item.stock, (item.threshold ?? 5) * 3)) * 100)}%`,
                          backgroundColor: stockStatus(item) === 'in' ? '#22c55e' : stockStatus(item) === 'low' ? '#f59e0b' : '#ef4444',
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                        Min: {item.threshold ?? 5} · {item.soldOut ? `🔴 ${t('dashboard.inventory.sold_out_label')}` : ''}
                      </span>
                      <div className="flex gap-1.5">
                        <button onClick={() => { setAddModal(item); setAddQty(''); setAddNote('') }}
                          className="px-2.5 py-1 rounded-full text-xs font-medium"
                          style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
                          + {t('dashboard.inventory.add_stock')}
                        </button>
                        {item.stock > 0 && (
                          <button onClick={() => { setRemoveModal(item); setRemoveQty(''); setRemoveReason('sold') }}
                            className="px-2.5 py-1 rounded-full text-xs"
                            style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', color: 'var(--text)' }}>
                            - {t('dashboard.inventory.remove_stock')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Add Stock Modal */}
      {addModal && (
        <Modal title={`${t('dashboard.inventory.add_stock')} — ${addModal.name}`} onClose={() => setAddModal(null)}>
          <FormRow label={t('dashboard.inventory.qty')}>
            <NumberInput value={addQty} onChange={setAddQty} placeholder="10" />
          </FormRow>
          <FormRow label={t('dashboard.inventory.note')}>
            <TextInput value={addNote} onChange={setAddNote} placeholder={t('dashboard.inventory.received')} />
          </FormRow>
          <ModalActions
            onConfirm={handleAddStock}
            confirmDisabled={!addQty}
            confirmLabel={t('dashboard.inventory.add_stock')}
            onCancel={() => setAddModal(null)}
            cancelLabel={t('dashboard.inventory.cancel')}
          />
        </Modal>
      )}

      {/* Remove Stock Modal */}
      {removeModal && (
        <Modal title={`${t('dashboard.inventory.remove_stock')} — ${removeModal.name}`} onClose={() => setRemoveModal(null)}>
          <FormRow label={t('dashboard.inventory.current_stock')}>
            <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{removeModal.stock} {removeModal.unit}</p>
          </FormRow>
          <FormRow label={t('dashboard.inventory.qty')}>
            <NumberInput value={removeQty} onChange={setRemoveQty} placeholder="5" max={removeModal.stock} />
          </FormRow>
          <FormRow label={t('dashboard.inventory.reason')}>
            <div className="grid grid-cols-2 gap-1.5">
              {REMOVE_REASONS.map((r) => (
                <button key={r} onClick={() => setRemoveReason(r)}
                  className="py-2 rounded-xl text-xs font-medium"
                  style={{
                    backgroundColor: removeReason === r ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 6%, transparent)',
                    color: removeReason === r ? '#fff' : 'var(--text)',
                  }}>
                  {t(`dashboard.inventory.${r}`)}
                </button>
              ))}
            </div>
          </FormRow>
          <ModalActions
            onConfirm={handleRemoveStock}
            confirmDisabled={!removeQty}
            confirmLabel={t('dashboard.inventory.remove_stock')}
            onCancel={() => setRemoveModal(null)}
            cancelLabel={t('dashboard.inventory.cancel')}
            confirmDanger
          />
        </Modal>
      )}

      {/* Batch Update Modal */}
      {batchModal && (
        <Modal title={`${t('dashboard.inventory.batch_update')} (${selectedIds.size} ${t('dashboard.inventory.item').toLowerCase()})`} onClose={() => setBatchModal(false)}>
          <FormRow label={t('dashboard.inventory.set_stock')}>
            <NumberInput value={batchQty} onChange={setBatchQty} placeholder="20" />
          </FormRow>
          <p className="text-xs mt-1 mb-3" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
            Stok semua item terpilih akan diset ke nilai ini.
          </p>
          <ModalActions
            onConfirm={handleBatchUpdate}
            confirmDisabled={!batchQty}
            confirmLabel={t('dashboard.inventory.save')}
            onCancel={() => setBatchModal(false)}
            cancelLabel={t('dashboard.inventory.cancel')}
          />
        </Modal>
      )}

      {/* History Modal */}
      {historyModal && (
        <Modal title={t('dashboard.inventory.stock_history')} onClose={() => setHistoryModal(false)}>
          <div className="grid gap-2 max-h-96 overflow-y-auto">
            {[...history].sort((a, b) => b.ts - a.ts).map((h) => (
              <div key={h.id} className="flex items-start gap-2 py-2"
                style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 6%, transparent)' }}>
                <span className="text-base flex-shrink-0">{h.action === 'add' ? '⬆️' : '⬇️'}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>{h.itemName}</p>
                  <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                    {h.action === 'add' ? '+' : '-'}{h.qty} · {h.note || h.reason} · {h.user}
                  </p>
                </div>
                <p className="text-xs flex-shrink-0" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                  {formatTs(h.ts)}
                </p>
              </div>
            ))}
          </div>
          <button onClick={() => setHistoryModal(false)}
            className="w-full mt-3 py-2.5 rounded-xl text-sm"
            style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
            {t('dashboard.common.back')}
          </button>
        </Modal>
      )}
    </div>
  )
}

// ─── Shared modal sub-components ──────────────────────────────────────────────

function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
      <div className="w-full max-w-lg rounded-t-2xl p-5 shadow-lg"
        style={{ backgroundColor: 'var(--bg)' }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-base" style={{ color: 'var(--text)' }}>{title}</h3>
          <button onClick={onClose} style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function FormRow({ label, children }) {
  return (
    <label className="block mb-3">
      <span className="text-xs font-medium block mb-1.5"
        style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>{label}</span>
      {children}
    </label>
  )
}

function NumberInput({ value, onChange, placeholder, max }) {
  return (
    <input type="number" value={value} onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder} min="1" max={max}
      className="w-full px-3 py-2.5 rounded-xl text-sm"
      style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
  )
}

function TextInput({ value, onChange, placeholder }) {
  return (
    <input type="text" value={value} onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2.5 rounded-xl text-sm"
      style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
  )
}

function ModalActions({ onConfirm, confirmDisabled, confirmLabel, onCancel, cancelLabel, confirmDanger }) {
  return (
    <div className="flex gap-2 mt-2">
      <button onClick={onCancel}
        className="flex-1 py-3 rounded-xl text-sm"
        style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
        {cancelLabel}
      </button>
      <button onClick={onConfirm} disabled={confirmDisabled}
        className="flex-1 py-3 rounded-xl text-sm font-semibold"
        style={{
          backgroundColor: confirmDisabled ? 'color-mix(in srgb, var(--text) 12%, transparent)' : confirmDanger ? '#ef4444' : 'var(--primary)',
          color: confirmDisabled ? 'color-mix(in srgb, var(--text) 40%, transparent)' : '#fff',
        }}>
        {confirmLabel}
      </button>
    </div>
  )
}
