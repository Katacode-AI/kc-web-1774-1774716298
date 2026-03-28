import { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { emitEvent } from '@katacode/store'

// ─── Validation helpers ───────────────────────────────────────────────────────

function validateCode(code, records, orderTotal) {
  const now = Date.now()
  const record = records.find((r) => r.code?.toUpperCase() === code.toUpperCase())

  if (!record) return { valid: false, reason: 'invalid' }

  if (record.expiryDate && new Date(record.expiryDate).getTime() < now) {
    return { valid: false, reason: 'expired' }
  }

  if (record.maxUses > 0 && (record.usedCount || 0) >= record.maxUses) {
    return { valid: false, reason: 'max_uses' }
  }

  if (record.minOrder > 0 && orderTotal < record.minOrder) {
    return { valid: false, reason: 'min_order', minOrder: record.minOrder }
  }

  return { valid: true, record }
}

function calcDiscount(record, orderTotal) {
  if (record.type === 'percent') {
    return Math.round((orderTotal * record.value) / 100)
  }
  return Math.min(record.value, orderTotal)
}

// ─── Owner: Code Form ─────────────────────────────────────────────────────────

function CodeForm({ lang, t, formatPrice, onSave, onCancel, initial }) {
  const blank = {
    code: '',
    type: 'fixed',
    value: '',
    minOrder: '',
    maxUses: '',
    expiryDate: '',
    specificItems: '',
  }
  const [form, setForm] = useState(initial || blank)

  const fieldClass = 'w-full rounded-xl px-4 py-2.5 text-sm outline-none'
  const fieldStyle = { backgroundColor: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }

  function set(key, val) {
    setForm((f) => ({ ...f, [key]: val }))
  }

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-4"
      style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <p className="font-bold text-base" style={{ color: 'var(--text)' }}>
        {initial ? (lang === 'id' ? 'Edit Kode' : 'Edit Code') : t('promo.create')}
      </p>

      {/* Code */}
      <div>
        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          {lang === 'id' ? 'Kode Promo' : 'Promo Code'}
        </label>
        <input
          type="text"
          value={form.code}
          onChange={(e) => set('code', e.target.value.toUpperCase())}
          placeholder="HEMAT20"
          className={fieldClass}
          style={{ ...fieldStyle, fontFamily: 'monospace', textTransform: 'uppercase', letterSpacing: '0.08em' }}
        />
      </div>

      {/* Type + value */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Tipe' : 'Type'}
          </label>
          <select
            value={form.type}
            onChange={(e) => set('type', e.target.value)}
            className={fieldClass}
            style={fieldStyle}
          >
            <option value="fixed">{lang === 'id' ? 'Nominal Tetap' : 'Fixed Amount'}</option>
            <option value="percent">{lang === 'id' ? 'Persentase' : 'Percentage'}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {form.type === 'percent' ? '% Diskon' : (lang === 'id' ? 'Nominal (Rp)' : 'Amount (Rp)')}
          </label>
          <input
            type="number"
            value={form.value}
            onChange={(e) => set('value', e.target.value)}
            placeholder={form.type === 'percent' ? '20' : '10000'}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
      </div>

      {/* Min order + max uses */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Min. Pesanan (Rp)' : 'Min. Order (Rp)'}
          </label>
          <input
            type="number"
            value={form.minOrder}
            onChange={(e) => set('minOrder', e.target.value)}
            placeholder="0"
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Maks. Penggunaan' : 'Max Uses'}
          </label>
          <input
            type="number"
            value={form.maxUses}
            onChange={(e) => set('maxUses', e.target.value)}
            placeholder={lang === 'id' ? 'Tak terbatas' : 'Unlimited'}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
      </div>

      {/* Expiry */}
      <div>
        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          {t('promo.valid_until')}
        </label>
        <input
          type="date"
          value={form.expiryDate}
          onChange={(e) => set('expiryDate', e.target.value)}
          className={fieldClass}
          style={fieldStyle}
        />
      </div>

      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 rounded-xl py-2.5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
        >
          {t('promo.cancel')}
        </button>
        <button
          onClick={() => onSave({
            ...form,
            value: parseFloat(form.value) || 0,
            minOrder: parseFloat(form.minOrder) || 0,
            maxUses: parseInt(form.maxUses) || 0,
          })}
          className="flex-1 rounded-xl py-2.5 text-sm font-bold"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          {t('promo.save')}
        </button>
      </div>
    </div>
  )
}

// ─── Owner: Code List Row ─────────────────────────────────────────────────────

function CodeRow({ code, lang, t, formatPrice, onEdit }) {
  const now = Date.now()
  const expired = code.expiryDate && new Date(code.expiryDate).getTime() < now
  const exhausted = code.maxUses > 0 && (code.usedCount || 0) >= code.maxUses

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-2"
      style={{
        backgroundColor: 'var(--card)',
        border: '1px solid var(--border)',
        opacity: expired || exhausted ? 0.6 : 1,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-bold text-base tracking-widest"
            style={{ fontFamily: 'monospace', color: 'var(--primary)' }}
          >
            {code.code}
          </span>
          {expired && (
            <span className="text-xs rounded-full px-2 py-0.5" style={{ backgroundColor: '#ef4444', color: '#ffffff' }}>
              {t('promo.expired')}
            </span>
          )}
          {exhausted && !expired && (
            <span className="text-xs rounded-full px-2 py-0.5" style={{ backgroundColor: '#f59e0b', color: '#ffffff' }}>
              {t('promo.max_uses_reached')}
            </span>
          )}
        </div>
        <button
          onClick={() => onEdit(code)}
          className="text-xs px-3 py-1 rounded-lg flex-shrink-0"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
        >
          {lang === 'id' ? 'Edit' : 'Edit'}
        </button>
      </div>

      <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
        <span>
          {code.type === 'percent' ? `${code.value}%` : formatPrice(code.value)} {lang === 'id' ? 'diskon' : 'off'}
        </span>
        {code.minOrder > 0 && (
          <span>{lang === 'id' ? 'Min.' : 'Min.'} {formatPrice(code.minOrder)}</span>
        )}
        <span>
          {t('promo.usage')}: {code.usedCount || 0}{code.maxUses > 0 ? `/${code.maxUses}` : ''}
        </span>
        {code.expiryDate && (
          <span>{t('promo.valid_until')}: {new Date(code.expiryDate).toLocaleDateString()}</span>
        )}
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PromoCodes({ lang = 'id', onNavigate, className = '', isOwner = false, orderTotal = 0 }) {
  const { t, formatPrice } = useLocale(lang)
  const { data: codes, loading, add, update } = useDB('promo-codes')

  // Customer state
  const [inputCode, setInputCode] = useState('')
  const [applying, setApplying] = useState(false)
  const [appliedRecord, setAppliedRecord] = useState(null)
  const [errorKey, setErrorKey] = useState('')
  const [minOrderNeeded, setMinOrderNeeded] = useState(0)

  // Owner state
  const [showForm, setShowForm] = useState(false)
  const [editingCode, setEditingCode] = useState(null)

  async function handleApply() {
    const trimmed = inputCode.trim()
    if (!trimmed) return
    setApplying(true)
    setErrorKey('')
    setAppliedRecord(null)

    const result = validateCode(trimmed, codes, orderTotal)

    if (!result.valid) {
      setErrorKey(result.reason)
      if (result.reason === 'min_order') setMinOrderNeeded(result.minOrder)
    } else {
      setAppliedRecord(result.record)
      // Increment usedCount
      await update(result.record.id, { usedCount: (result.record.usedCount || 0) + 1 })
      emitEvent('promo:applied', {
        code: result.record.code,
        type: result.record.type,
        value: result.record.value,
        discount: calcDiscount(result.record, orderTotal),
      })
    }
    setApplying(false)
  }

  function getErrorMessage() {
    if (errorKey === 'invalid') return t('promo.invalid')
    if (errorKey === 'expired') return t('promo.expired')
    if (errorKey === 'max_uses') return t('promo.max_uses_reached')
    if (errorKey === 'min_order') {
      return `${t('promo.min_order_required')} ${formatPrice(minOrderNeeded)}`
    }
    return ''
  }

  async function handleSave(form) {
    if (editingCode) {
      await update(editingCode.id, { ...form, updatedAt: new Date().toISOString() })
    } else {
      await add({ ...form, usedCount: 0, createdAt: new Date().toISOString() })
    }
    setShowForm(false)
    setEditingCode(null)
  }

  // ── Owner View ───────────────────────────────────────────────────────────────

  if (isOwner) {
    return (
      <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
            🎫 {t('promo.manage')}
          </h1>
          {!showForm && (
            <button
              onClick={() => { setEditingCode(null); setShowForm(true) }}
              className="rounded-full px-4 py-1.5 text-sm font-semibold"
              style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
            >
              + {t('promo.create')}
            </button>
          )}
        </div>

        {showForm && (
          <CodeForm
            lang={lang}
            t={t}
            formatPrice={formatPrice}
            initial={editingCode}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditingCode(null) }}
          />
        )}

        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
            ))}
          </div>
        ) : codes.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 text-center">
            <span className="text-5xl select-none">🎫</span>
            <p className="font-semibold" style={{ color: 'var(--text)' }}>
              {lang === 'id' ? 'Belum ada kode promo' : 'No promo codes yet'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {codes.map((code) => (
              <CodeRow
                key={code.id}
                code={code}
                lang={lang}
                t={t}
                formatPrice={formatPrice}
                onEdit={(c) => { setEditingCode(c); setShowForm(true) }}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Customer View ────────────────────────────────────────────────────────────

  const discountAmount = appliedRecord ? calcDiscount(appliedRecord, orderTotal) : 0

  return (
    <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
        🎫 {lang === 'id' ? 'Kode Promo' : 'Promo Code'}
      </h1>

      {/* Input row */}
      <div
        className="rounded-xl p-4 flex flex-col gap-3"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <label className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
          {t('promo.enter_code')}
        </label>

        <div className="flex gap-2">
          <input
            type="text"
            value={inputCode}
            onChange={(e) => { setInputCode(e.target.value.toUpperCase()); setErrorKey(''); setAppliedRecord(null) }}
            onKeyDown={(e) => e.key === 'Enter' && handleApply()}
            placeholder="HEMAT20"
            disabled={!!appliedRecord}
            className="flex-1 rounded-xl px-4 py-2.5 text-sm outline-none font-mono tracking-widest uppercase"
            style={{
              backgroundColor: 'var(--bg)',
              border: `1px solid ${errorKey ? '#ef4444' : appliedRecord ? '#22c55e' : 'var(--border)'}`,
              color: 'var(--text)',
            }}
          />
          <button
            onClick={handleApply}
            disabled={applying || !!appliedRecord || !inputCode.trim()}
            className="rounded-xl px-5 py-2.5 text-sm font-bold transition-opacity active:opacity-80"
            style={{
              backgroundColor: applying || !!appliedRecord ? 'var(--border)' : 'var(--primary)',
              color: applying || !!appliedRecord ? 'var(--text-muted)' : '#ffffff',
            }}
          >
            {applying ? '...' : t('promo.apply')}
          </button>
        </div>

        {/* Error state */}
        {errorKey && (
          <div className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}>
            <span className="text-sm" style={{ color: '#ef4444' }}>✕ {getErrorMessage()}</span>
          </div>
        )}

        {/* Success state */}
        {appliedRecord && (
          <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2" style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}>
            <div>
              <p className="text-sm font-semibold" style={{ color: '#166534' }}>
                ✓ {t('promo.discount_applied')}
              </p>
              <p className="text-xs mt-0.5" style={{ color: '#166534' }}>
                {t('promo.applied')}: <strong>{appliedRecord.code}</strong>
              </p>
            </div>
            {orderTotal > 0 && (
              <span className="font-bold text-sm flex-shrink-0" style={{ color: '#16a34a' }}>
                -{formatPrice(discountAmount)}
              </span>
            )}
          </div>
        )}

        {/* Clear */}
        {appliedRecord && (
          <button
            onClick={() => { setAppliedRecord(null); setInputCode('') }}
            className="text-xs text-center"
            style={{ color: 'var(--text-muted)' }}
          >
            {lang === 'id' ? '× Hapus kode' : '× Remove code'}
          </button>
        )}
      </div>
    </div>
  )
}
