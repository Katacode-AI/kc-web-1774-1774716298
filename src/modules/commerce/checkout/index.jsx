import { useState } from 'react'
import { useCart, formatPrice, openWhatsApp, emitEvent } from '@katacode/store'
import { useDB } from '@katacode/adapter'

// ─── Translations ─────────────────────────────────────────────────────────────

const T = {
  id: {
    title: 'Checkout',
    step1: 'Info Pelanggan',
    step2: 'Tinjau Pesanan',
    step3: 'Konfirmasi',
    name_label: 'Nama Lengkap',
    name_placeholder: 'Masukkan nama Anda',
    phone_label: 'Nomor HP',
    phone_placeholder: '08xxxxxxxxxx',
    address_label: 'Alamat Pengiriman',
    address_placeholder: 'Masukkan alamat lengkap',
    notes_label: 'Catatan (opsional)',
    notes_placeholder: 'Instruksi khusus, alergi, dll.',
    delivery_method: 'Metode Pengiriman',
    pickup: 'Ambil Sendiri',
    delivery: 'Diantar',
    order_summary: 'Ringkasan Pesanan',
    subtotal: 'Subtotal',
    next: 'Lanjut',
    back: 'Kembali',
    place_order: 'Pesan Sekarang',
    confirm_wa: 'Konfirmasi via WhatsApp',
    order_received: 'Pesanan Diterima!',
    order_id_label: 'ID Pesanan',
    thank_you: 'Terima kasih atas pesanan Anda.',
    wa_hint: 'Konfirmasi pesanan Anda melalui WhatsApp.',
    back_home: 'Kembali ke Beranda',
    error_name: 'Nama tidak boleh kosong',
    error_phone: 'Nomor HP tidak valid',
    error_address: 'Alamat tidak boleh kosong',
    error_cart: 'Keranjang kosong',
  },
  en: {
    title: 'Checkout',
    step1: 'Customer Info',
    step2: 'Review Order',
    step3: 'Confirmation',
    name_label: 'Full Name',
    name_placeholder: 'Enter your name',
    phone_label: 'Phone Number',
    phone_placeholder: '08xxxxxxxxxx',
    address_label: 'Delivery Address',
    address_placeholder: 'Enter full address',
    notes_label: 'Notes (optional)',
    notes_placeholder: 'Special instructions, allergies, etc.',
    delivery_method: 'Delivery Method',
    pickup: 'Pickup',
    delivery: 'Delivery',
    order_summary: 'Order Summary',
    subtotal: 'Subtotal',
    next: 'Next',
    back: 'Back',
    place_order: 'Place Order',
    confirm_wa: 'Confirm via WhatsApp',
    order_received: 'Order Received!',
    order_id_label: 'Order ID',
    thank_you: 'Thank you for your order.',
    wa_hint: 'Confirm your order via WhatsApp.',
    back_home: 'Back to Home',
    error_name: 'Name is required',
    error_phone: 'Phone number is invalid',
    error_address: 'Address is required',
    error_cart: 'Cart is empty',
  },
}

// ─── generateOrderId ──────────────────────────────────────────────────────────

function generateOrderId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const rand = Array.from(
    { length: 4 },
    () => chars[Math.floor(Math.random() * chars.length)]
  ).join('')
  return `KC-${new Date().getFullYear()}-${rand}`
}

// ─── Step Indicator ───────────────────────────────────────────────────────────

function StepIndicator({ step, total, labels }) {
  return (
    <div className="flex items-center justify-center gap-0 px-4 mb-6">
      {Array.from({ length: total }).map((_, i) => {
        const idx = i + 1
        const isActive = idx === step
        const isDone = idx < step
        return (
          <div key={idx} className="flex items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors"
                style={{
                  backgroundColor: isActive || isDone ? 'var(--primary)' : 'var(--border)',
                  color: isActive || isDone ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {isDone ? '✓' : idx}
              </div>
              <span
                className="text-xs font-medium text-center leading-tight max-w-[60px]"
                style={{ color: isActive ? 'var(--primary)' : 'var(--text-muted)' }}
              >
                {labels[i]}
              </span>
            </div>
            {i < total - 1 && (
              <div
                className="w-10 h-0.5 mb-4 mx-1 flex-shrink-0"
                style={{ backgroundColor: isDone ? 'var(--primary)' : 'var(--border)' }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Step 1: Customer Info ────────────────────────────────────────────────────

function StepCustomerInfo({ lang, form, setForm, onNext }) {
  const t = T[lang] || T.id
  const [errors, setErrors] = useState({})

  function validate() {
    const errs = {}
    if (!form.name.trim()) errs.name = t.error_name
    if (!form.phone.trim() || !/^[0-9+\-\s]{6,20}$/.test(form.phone.replace(/\s/g, ''))) {
      errs.phone = t.error_phone
    }
    if (!form.address.trim()) errs.address = t.error_address
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function handleNext() {
    if (validate()) onNext()
  }

  const fieldClass = 'w-full rounded-xl px-4 py-3 text-sm outline-none'
  const fieldStyle = {
    backgroundColor: 'var(--card)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
  }
  const errorStyle = { color: '#ef4444', fontSize: '0.75rem', marginTop: '0.25rem' }

  return (
    <div className="flex flex-col gap-4">
      {/* Name */}
      <div>
        <label className="block text-sm font-semibold mb-1" style={{ color: 'var(--text)' }}>
          {t.name_label} *
        </label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder={t.name_placeholder}
          className={fieldClass}
          style={{ ...fieldStyle, borderColor: errors.name ? '#ef4444' : 'var(--border)' }}
        />
        {errors.name && <p style={errorStyle}>{errors.name}</p>}
      </div>

      {/* Phone */}
      <div>
        <label className="block text-sm font-semibold mb-1" style={{ color: 'var(--text)' }}>
          {t.phone_label} *
        </label>
        <input
          type="tel"
          inputMode="numeric"
          value={form.phone}
          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
          placeholder={t.phone_placeholder}
          className={fieldClass}
          style={{ ...fieldStyle, borderColor: errors.phone ? '#ef4444' : 'var(--border)' }}
        />
        {errors.phone && <p style={errorStyle}>{errors.phone}</p>}
      </div>

      {/* Address */}
      <div>
        <label className="block text-sm font-semibold mb-1" style={{ color: 'var(--text)' }}>
          {t.address_label} *
        </label>
        <textarea
          rows={3}
          value={form.address}
          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          placeholder={t.address_placeholder}
          className={fieldClass}
          style={{ ...fieldStyle, borderColor: errors.address ? '#ef4444' : 'var(--border)', resize: 'none' }}
        />
        {errors.address && <p style={errorStyle}>{errors.address}</p>}
      </div>

      {/* Notes */}
      <div>
        <label className="block text-sm font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          {t.notes_label}
        </label>
        <textarea
          rows={2}
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          placeholder={t.notes_placeholder}
          className={fieldClass}
          style={{ ...fieldStyle, resize: 'none' }}
        />
      </div>

      <button
        onClick={handleNext}
        className="w-full rounded-xl py-3.5 font-bold text-base mt-2 transition-opacity active:opacity-80"
        style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
      >
        {t.next} →
      </button>
    </div>
  )
}

// ─── Step 2: Order Review ─────────────────────────────────────────────────────

function StepOrderReview({ lang, form, setForm, items, total, onNext, onBack }) {
  const t = T[lang] || T.id

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-bold text-base" style={{ color: 'var(--text)' }}>
        {t.order_summary}
      </h2>

      {/* Items */}
      <div className="flex flex-col gap-2">
        {items.map((item) => {
          const displayName = lang !== 'id' && item.name_en ? item.name_en : item.name
          return (
            <div
              key={`${item.id}-${item.variant ?? ''}`}
              className="flex items-center justify-between gap-2 py-2"
              style={{ borderBottom: '1px solid var(--border)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl select-none flex-shrink-0">{item.image || '🛍️'}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight truncate" style={{ color: 'var(--text)' }}>
                    {displayName}
                  </p>
                  {item.variant && (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.variant}</p>
                  )}
                </div>
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  x{item.quantity}
                </p>
                <p className="text-xs" style={{ color: 'var(--primary)' }}>
                  {formatPrice(item.price * item.quantity, 'IDR')}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Subtotal */}
      <div className="flex items-center justify-between pt-1">
        <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>{t.subtotal}</span>
        <span className="font-bold text-lg" style={{ color: 'var(--primary)' }}>
          {formatPrice(total, 'IDR')}
        </span>
      </div>

      {/* Delivery method */}
      <div>
        <p className="text-sm font-semibold mb-2" style={{ color: 'var(--text)' }}>
          {t.delivery_method}
        </p>
        <div className="flex gap-3">
          {['pickup', 'delivery'].map((method) => (
            <button
              key={method}
              onClick={() => setForm((f) => ({ ...f, deliveryMethod: method }))}
              className="flex-1 rounded-xl py-3 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: form.deliveryMethod === method ? 'var(--primary)' : 'var(--card)',
                color: form.deliveryMethod === method ? '#ffffff' : 'var(--text)',
                border: '1px solid var(--border)',
              }}
            >
              {method === 'pickup' ? `🏃 ${t.pickup}` : `🚚 ${t.delivery}`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3 mt-2">
        <button
          onClick={onBack}
          className="flex-1 rounded-xl py-3 font-semibold text-sm transition-opacity active:opacity-80"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
        >
          ← {t.back}
        </button>
        <button
          onClick={onNext}
          className="flex-1 rounded-xl py-3 font-bold text-sm transition-opacity active:opacity-80"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          {t.place_order}
        </button>
      </div>
    </div>
  )
}

// ─── Step 3: Confirmation ─────────────────────────────────────────────────────

function StepConfirmation({ lang, orderId, form, items, total, business, onNavigate }) {
  const t = T[lang] || T.id

  function handleWhatsApp() {
    if (!business?.phone) return
    const itemLines = items
      .map((item) => {
        const name = lang !== 'id' && item.name_en ? item.name_en : item.name
        return `• ${name} x${item.quantity} - ${formatPrice(item.price * item.quantity, 'IDR')}`
      })
      .join('\n')

    const sep = '──────────────────'
    const message = lang === 'id'
      ? `Halo ${business.name}! Saya ingin konfirmasi pesanan:\n\nID: ${orderId}\n\n${itemLines}\n${sep}\nTotal: ${formatPrice(total, 'IDR')}\n\nNama: ${form.name}\nHP: ${form.phone}\nAlamat: ${form.address}${form.notes ? `\nCatatan: ${form.notes}` : ''}`
      : `Hello ${business.name}! I'd like to confirm my order:\n\nID: ${orderId}\n\n${itemLines}\n${sep}\nTotal: ${formatPrice(total, 'IDR')}\n\nName: ${form.name}\nPhone: ${form.phone}\nAddress: ${form.address}${form.notes ? `\nNotes: ${form.notes}` : ''}`

    openWhatsApp({ phone: business.phone, message })
  }

  return (
    <div className="flex flex-col items-center gap-5 text-center py-4">
      <span className="text-6xl select-none">🎉</span>
      <div>
        <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>
          {t.order_received}
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {t.thank_you}
        </p>
      </div>

      {/* Order ID */}
      <div
        className="w-full rounded-xl p-4"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{t.order_id_label}</p>
        <p
          className="text-xl font-bold tracking-widest"
          style={{ fontFamily: 'monospace', color: 'var(--primary)' }}
        >
          {orderId}
        </p>
      </div>

      {/* Summary */}
      <div className="w-full text-left" style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
        {items.map((item) => {
          const displayName = lang !== 'id' && item.name_en ? item.name_en : item.name
          return (
            <div key={`${item.id}-${item.variant ?? ''}`} className="flex justify-between py-1">
              <span className="text-sm" style={{ color: 'var(--text)' }}>
                {displayName} x{item.quantity}
              </span>
              <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                {formatPrice(item.price * item.quantity, 'IDR')}
              </span>
            </div>
          )
        })}
        <div className="flex justify-between pt-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
          <span className="font-bold" style={{ color: 'var(--text)' }}>Total</span>
          <span className="font-bold" style={{ color: 'var(--primary)' }}>{formatPrice(total, 'IDR')}</span>
        </div>
      </div>

      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
        {t.wa_hint}
      </p>

      {business?.phone && (
        <button
          onClick={handleWhatsApp}
          className="w-full rounded-xl py-3.5 font-bold text-base transition-opacity active:opacity-80"
          style={{ backgroundColor: '#25D366', color: '#ffffff' }}
        >
          📲 {t.confirm_wa}
        </button>
      )}

      <button
        onClick={() => onNavigate && onNavigate('/')}
        className="w-full rounded-xl py-3 font-semibold text-sm transition-opacity active:opacity-80"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
      >
        {t.back_home}
      </button>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Checkout({ lang = 'id', onNavigate, business }) {
  const t = T[lang] || T.id
  const { items, total, clearCart } = useCart()
  const { add: addOrder } = useDB('orders')

  const [step, setStep] = useState(1)
  const [orderId, setOrderId] = useState(null)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
    deliveryMethod: 'pickup',
  })

  const stepLabels = [t.step1, t.step2, t.step3]

  async function handlePlaceOrder() {
    const id = generateOrderId()
    setOrderId(id)

    try {
      await addOrder({
        id,
        customer: {
          name: form.name,
          phone: form.phone,
          address: form.address,
          notes: form.notes,
        },
        deliveryMethod: form.deliveryMethod,
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          name_en: i.name_en,
          price: i.price,
          quantity: i.quantity,
          variant: i.variant,
        })),
        total,
        status: 'pending',
        createdAt: new Date().toISOString(),
      })
    } catch {
      // Non-critical — continue to confirmation even if DB write fails
    }

    emitEvent('order:placed', { orderId: id, items, total })
    clearCart()
    setStep(3)
  }

  if (items.length === 0 && step < 3) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center">
        <span className="text-5xl">🛒</span>
        <p className="font-bold text-lg" style={{ color: 'var(--text)' }}>{t.error_cart}</p>
        <button
          onClick={() => onNavigate && onNavigate(-1)}
          className="rounded-xl px-6 py-3 font-semibold text-sm"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          ← {t.back}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-0 pb-8">
      {/* Header */}
      <div className="px-4 pt-4 pb-4">
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>{t.title}</h1>
      </div>

      {/* Step indicator */}
      <StepIndicator step={step} total={3} labels={stepLabels} />

      {/* Step content */}
      <div className="px-4 flex-1">
        {step === 1 && (
          <StepCustomerInfo
            lang={lang}
            form={form}
            setForm={setForm}
            onNext={() => setStep(2)}
          />
        )}
        {step === 2 && (
          <StepOrderReview
            lang={lang}
            form={form}
            setForm={setForm}
            items={items}
            total={total}
            onBack={() => setStep(1)}
            onNext={handlePlaceOrder}
          />
        )}
        {step === 3 && orderId && (
          <StepConfirmation
            lang={lang}
            orderId={orderId}
            form={form}
            items={items.length > 0 ? items : []}
            total={total}
            business={business}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </div>
  )
}
