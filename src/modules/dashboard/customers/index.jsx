// Customer Management — list, sort, VIP badges, WhatsApp blast, customer detail.

import React, { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { openWhatsApp, useEvent, emitEvent, useBusiness } from '@katacode/store'
import CustomerDetail from './customer-detail.jsx'

const SORT_OPTIONS = ['spend', 'freq', 'recent']

const SEED_CUSTOMERS = [
  { id: 'cust1', name: 'Budi Santoso', phone: '081234567890', address: 'Jl. Mawar No. 12, Bandung', orderCount: 15, totalSpent: 375000, lastOrderAt: new Date(Date.now() - 86400000).toISOString(), isVip: true, createdAt: new Date(Date.now() - 60 * 86400000).toISOString() },
  { id: 'cust2', name: 'Siti Rahayu', phone: '089876543210', address: 'Jl. Melati No. 5, Bandung', orderCount: 8, totalSpent: 200000, lastOrderAt: new Date(Date.now() - 2 * 86400000).toISOString(), isVip: false, createdAt: new Date(Date.now() - 30 * 86400000).toISOString() },
  { id: 'cust3', name: 'Ahmad Fauzi', phone: '082345678901', address: 'Perum Griya Asri Blok B No. 7', orderCount: 23, totalSpent: 580000, lastOrderAt: new Date(Date.now() - 3600000).toISOString(), isVip: true, createdAt: new Date(Date.now() - 90 * 86400000).toISOString() },
  { id: 'cust4', name: 'Dewi Kartika', phone: '083456789012', address: 'Jl. Anggrek No. 3', orderCount: 4, totalSpent: 80000, lastOrderAt: new Date(Date.now() - 5 * 86400000).toISOString(), isVip: false, createdAt: new Date(Date.now() - 10 * 86400000).toISOString() },
  { id: 'cust5', name: 'Rizky Pratama', phone: '084567890123', address: 'Kos Putra Jl. Sudirman No. 45', orderCount: 31, totalSpent: 775000, lastOrderAt: new Date(Date.now() - 7200000).toISOString(), isVip: true, createdAt: new Date(Date.now() - 120 * 86400000).toISOString() },
  { id: 'cust6', name: 'Nurul Hidayah', phone: '085678901234', address: 'Jl. Dahlia No. 8, RT 03', orderCount: 6, totalSpent: 150000, lastOrderAt: new Date(Date.now() - 4 * 86400000).toISOString(), isVip: false, createdAt: new Date(Date.now() - 20 * 86400000).toISOString() },
  { id: 'cust7', name: 'Agus Setiawan', phone: '086789012345', address: 'Jl. Kenanga No. 22', orderCount: 12, totalSpent: 300000, lastOrderAt: new Date(Date.now() - 86400000 * 7).toISOString(), isVip: false, createdAt: new Date(Date.now() - 45 * 86400000).toISOString() },
  { id: 'cust8', name: 'Lestari Wulandari', phone: '087890123456', address: 'Perumahan Graha Indah No. 15', orderCount: 19, totalSpent: 475000, lastOrderAt: new Date(Date.now() - 43200000).toISOString(), isVip: true, createdAt: new Date(Date.now() - 75 * 86400000).toISOString() },
]

const VIP_THRESHOLD_DEFAULT = 300000

export default function CustomersPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t, formatPrice } = useLocale(lang)
  const { business } = useBusiness()

  const { data: rawCustomers, update } = useDB('customers')
  const { data: orders } = useDB('orders')

  const customers = rawCustomers.length > 0 ? rawCustomers : SEED_CUSTOMERS

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('spend')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [showBlast, setShowBlast] = useState(false)
  const [blastTarget, setBlastTarget] = useState('all')
  const [blastMsg, setBlastMsg] = useState('')
  const [vipThreshold, setVipThreshold] = useState(VIP_THRESHOLD_DEFAULT)

  // Listen to customer:activity events
  useEvent('customer:activity', ({ customerId, total }) => {
    const customer = customers.find((c) => c.id === customerId)
    if (customer) {
      update(customerId, {
        orderCount: (customer.orderCount || 0) + 1,
        totalSpent: (customer.totalSpent || 0) + total,
        lastOrderAt: new Date().toISOString(),
      })
    }
  })

  const sortedCustomers = useMemo(() => {
    let filtered = customers.filter((c) => {
      if (!search) return true
      const q = search.toLowerCase()
      return c.name?.toLowerCase().includes(q) || c.phone?.includes(q)
    })

    if (sort === 'spend') filtered = [...filtered].sort((a, b) => (b.totalSpent || 0) - (a.totalSpent || 0))
    else if (sort === 'freq') filtered = [...filtered].sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0))
    else if (sort === 'recent') filtered = [...filtered].sort((a, b) => new Date(b.lastOrderAt || 0) - new Date(a.lastOrderAt || 0))

    return filtered
  }, [customers, search, sort])

  const vipCustomers = sortedCustomers.filter((c) => (c.totalSpent || 0) >= vipThreshold || c.isVip)
  const recentCustomers = sortedCustomers.filter((c) => {
    if (!c.lastOrderAt) return false
    return new Date() - new Date(c.lastOrderAt) < 7 * 86400000
  })

  function handleBlast() {
    let targets
    if (blastTarget === 'all') targets = sortedCustomers
    else if (blastTarget === 'vip') targets = vipCustomers
    else targets = recentCustomers

    targets.forEach((c) => {
      if (c.phone) openWhatsApp({ phone: c.phone, message: blastMsg })
    })
    setShowBlast(false)
    setBlastMsg('')
  }

  function handleToggleVip(customer) {
    update(customer.id, { isVip: !customer.isVip })
  }

  function formatDate(ts) {
    if (!ts) return '—'
    const d = new Date(ts)
    const diff = (Date.now() - d) / 86400000
    if (diff < 1) return 'Hari ini'
    if (diff < 2) return 'Kemarin'
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
  }

  if (selectedCustomer) {
    return (
      <CustomerDetail
        lang={lang}
        customer={selectedCustomer}
        orders={orders}
        onBack={() => setSelectedCustomer(null)}
        onCreateOrder={() => onNavigate?.('/dashboard/orders')}
      />
    )
  }

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 sticky top-0 z-10"
        style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <div>
          <h1 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
            👥 {t('dashboard.customers.title')}
          </h1>
          <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>
            {sortedCustomers.length} {t('dashboard.customers.customer').toLowerCase()}
          </p>
        </div>
        <button onClick={() => setShowBlast(true)}
          className="px-3 py-2 rounded-full text-xs font-medium"
          style={{ backgroundColor: '#25D366', color: '#fff' }}>
          📢 {t('dashboard.customers.blast')}
        </button>
      </div>

      <div className="px-4 pt-3 grid gap-3">
        {/* Search */}
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm"
            style={{ color: 'color-mix(in srgb, var(--text) 35%, transparent)' }}>🔍</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('dashboard.customers.search')}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm"
            style={{
              border: '1px solid color-mix(in srgb, var(--text) 14%, transparent)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text)',
              outline: 'none',
            }}
          />
        </div>

        {/* Sort */}
        <div className="flex gap-1.5 overflow-x-auto">
          {SORT_OPTIONS.map((s) => {
            const label = s === 'spend' ? t('dashboard.customers.sort_spend') : s === 'freq' ? t('dashboard.customers.sort_freq') : t('dashboard.customers.sort_recent')
            return (
              <button key={s} onClick={() => setSort(s)}
                className="px-4 py-1.5 rounded-full text-xs font-medium flex-shrink-0"
                style={{
                  backgroundColor: sort === s ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 8%, transparent)',
                  color: sort === s ? '#fff' : 'var(--text)',
                }}>
                {label}
              </button>
            )
          })}
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2">
          <StatBadge emoji="👥" value={sortedCustomers.length} label="Total" />
          <StatBadge emoji="⭐" value={vipCustomers.length} label="VIP" color="#f59e0b" />
          <StatBadge emoji="🔁" value={recentCustomers.length} label="7 Hari" color="var(--secondary)" />
        </div>

        {/* Customer list */}
        {sortedCustomers.length === 0 ? (
          <p className="text-sm text-center py-12" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
            {t('dashboard.customers.no_customers')}
          </p>
        ) : (
          <div className="grid gap-2">
            {sortedCustomers.map((customer) => {
              const isVip = (customer.totalSpent || 0) >= vipThreshold || customer.isVip
              return (
                <button
                  key={customer.id}
                  onClick={() => setSelectedCustomer(customer)}
                  className="w-full text-left rounded-xl p-3.5 shadow-sm active:opacity-80"
                  style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 7%, transparent)' }}>
                  <div className="flex items-start gap-3">
                    {/* Avatar */}
                    <div className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-base flex-shrink-0"
                      style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 12%, transparent)', color: 'var(--primary)' }}>
                      {customer.name?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                          {customer.name}
                        </span>
                        {isVip && (
                          <span className="text-xs px-1.5 py-0.5 rounded-full font-bold"
                            style={{ backgroundColor: '#f59e0b', color: '#fff' }}>
                            ⭐ VIP
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                        {customer.phone}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold" style={{ color: 'var(--primary)' }}>
                        {formatPrice(customer.totalSpent || 0)}
                      </p>
                      <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                        {customer.orderCount || 0}x · {formatDate(customer.lastOrderAt)}
                      </p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* WhatsApp Blast Modal */}
      {showBlast && (
        <div className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <div className="w-full max-w-lg rounded-t-2xl p-5 shadow-lg"
            style={{ backgroundColor: 'var(--bg)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base" style={{ color: 'var(--text)' }}>
                📢 {t('dashboard.customers.blast')}
              </h3>
              <button onClick={() => setShowBlast(false)}
                style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>✕</button>
            </div>

            {/* Target selector */}
            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {[
                { value: 'all', label: `${t('dashboard.customers.blast_all')} (${sortedCustomers.length})` },
                { value: 'vip', label: `⭐ VIP (${vipCustomers.length})` },
                { value: 'recent', label: `🔁 7d (${recentCustomers.length})` },
              ].map((opt) => (
                <button key={opt.value} onClick={() => setBlastTarget(opt.value)}
                  className="py-2 rounded-xl text-xs font-medium text-center"
                  style={{
                    backgroundColor: blastTarget === opt.value ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 8%, transparent)',
                    color: blastTarget === opt.value ? '#fff' : 'var(--text)',
                  }}>
                  {opt.label}
                </button>
              ))}
            </div>

            <textarea
              value={blastMsg}
              onChange={(e) => setBlastMsg(e.target.value)}
              placeholder={t('dashboard.customers.blast_msg')}
              rows={4}
              className="w-full px-3 py-2.5 rounded-xl text-sm resize-none mb-3"
              style={{
                border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))',
                color: 'var(--text)',
                outline: 'none',
              }}
            />

            <div className="flex gap-2">
              <button onClick={() => setShowBlast(false)}
                className="flex-1 py-3 rounded-xl text-sm"
                style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
                {t('dashboard.common.cancel')}
              </button>
              <button onClick={handleBlast} disabled={!blastMsg.trim()}
                className="flex-1 py-3 rounded-xl text-sm font-semibold"
                style={{
                  backgroundColor: blastMsg.trim() ? '#25D366' : 'color-mix(in srgb, var(--text) 15%, transparent)',
                  color: '#fff',
                }}>
                💬 {t('dashboard.customers.send_blast')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatBadge({ emoji, value, label, color }) {
  return (
    <div className="rounded-xl p-2.5 text-center shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
      <span className="text-base">{emoji}</span>
      <p className="font-bold text-base mt-0.5" style={{ color: color || 'var(--text)' }}>{value}</p>
      <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 45%, transparent)' }}>{label}</p>
    </div>
  )
}
