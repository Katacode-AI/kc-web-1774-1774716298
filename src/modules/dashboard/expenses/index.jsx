// Expense Tracker — add expenses, monthly summary by category, SVG pie chart, P&L.

import React, { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'
import { openWhatsApp, useBusiness } from '@katacode/store'

const CATEGORIES = ['ingredients', 'rent', 'utilities', 'supplies', 'salary', 'other']

const CATEGORY_COLORS = {
  ingredients: '#f59e0b',
  rent: '#ef4444',
  utilities: '#3b82f6',
  supplies: '#8b5cf6',
  salary: '#ec4899',
  other: '#6b7280',
}

const SEED_EXPENSES = [
  { id: 'exp1', amount: 250000, category: 'ingredients', date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), note: 'Belanja bahan dari pasar', createdAt: Date.now() - 86400000 },
  { id: 'exp2', amount: 1500000, category: 'rent', date: new Date().toISOString().slice(0, 10).slice(0, 7) + '-01', note: 'Sewa kios bulan ini', createdAt: Date.now() - 5 * 86400000 },
  { id: 'exp3', amount: 180000, category: 'utilities', date: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10), note: 'Listrik + air', createdAt: Date.now() - 2 * 86400000 },
  { id: 'exp4', amount: 75000, category: 'supplies', date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), note: 'Plastik, wadah', createdAt: Date.now() - 86400000 },
  { id: 'exp5', amount: 800000, category: 'salary', date: new Date().toISOString().slice(0, 10).slice(0, 7) + '-01', note: 'Gaji karyawan', createdAt: Date.now() - 4 * 86400000 },
  { id: 'exp6', amount: 45000, category: 'ingredients', date: new Date().toISOString().slice(0, 10), note: 'Bumbu tambahan', createdAt: Date.now() - 3600000 },
]

export default function ExpensesPage({ lang, theme, business: bizProp, onNavigate }) {
  const { t, formatPrice } = useLocale(lang)
  const { business } = useBusiness()
  const biz = bizProp || business

  const { data: rawExpenses, add, remove } = useDB('expenses')
  const { data: orders } = useDB('orders')

  const expenses = rawExpenses.length > 0 ? rawExpenses : SEED_EXPENSES

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ amount: '', category: 'ingredients', date: new Date().toISOString().slice(0, 10), note: '' })
  const [saving, setSaving] = useState(false)

  const thisMonth = new Date().toISOString().slice(0, 7) // 'YYYY-MM'

  const monthExpenses = useMemo(
    () => expenses.filter((e) => (e.date || '').slice(0, 7) === thisMonth),
    [expenses, thisMonth]
  )

  const totalExpenses = monthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0)

  // Monthly revenue from orders
  const monthRevenue = useMemo(() => {
    return orders
      .filter((o) => {
        const d = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 7) : ''
        return d === thisMonth && o.status !== 'cancelled'
      })
      .reduce((sum, o) => sum + (o.total || 0), 0)
  }, [orders, thisMonth])

  const netProfit = monthRevenue - totalExpenses

  // By category
  const byCategory = useMemo(() => {
    const map = {}
    CATEGORIES.forEach((c) => { map[c] = 0 })
    monthExpenses.forEach((e) => {
      if (e.category in map) map[e.category] += e.amount || 0
    })
    return map
  }, [monthExpenses])

  // SVG pie chart
  const pieData = useMemo(() => {
    const total = Object.values(byCategory).reduce((s, v) => s + v, 0)
    if (total === 0) return []
    let cumAngle = -90 // start from top
    return CATEGORIES
      .filter((c) => byCategory[c] > 0)
      .map((c) => {
        const pct = byCategory[c] / total
        const angle = pct * 360
        const startAngle = cumAngle
        cumAngle += angle
        return { category: c, pct, angle, startAngle, endAngle: startAngle + angle }
      })
  }, [byCategory])

  function polarToCart(cx, cy, r, angleDeg) {
    const rad = (angleDeg * Math.PI) / 180
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
  }

  function pieArcPath(cx, cy, r, startAngle, endAngle) {
    const start = polarToCart(cx, cy, r, startAngle)
    const end = polarToCart(cx, cy, r, endAngle)
    const largeArc = endAngle - startAngle > 180 ? 1 : 0
    return `M${cx},${cy} L${start.x.toFixed(2)},${start.y.toFixed(2)} A${r},${r} 0 ${largeArc},1 ${end.x.toFixed(2)},${end.y.toFixed(2)} Z`
  }

  async function handleSave() {
    if (!form.amount || !form.date) return
    setSaving(true)
    try {
      await add({ ...form, amount: parseFloat(form.amount), createdAt: Date.now() })
      setForm({ amount: '', category: 'ingredients', date: new Date().toISOString().slice(0, 10), note: '' })
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  function handleShareWA() {
    const catLabel = (c) => t(`dashboard.expenses.cat_${c}`)
    const lines = [
      `📊 *Laporan Keuangan — ${biz.name || 'Toko'}*`,
      `Bulan: ${new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`,
      '',
      `💰 Pendapatan: ${formatPrice(monthRevenue)}`,
      `💸 Pengeluaran: ${formatPrice(totalExpenses)}`,
      `${netProfit >= 0 ? '✅' : '❌'} Laba Bersih: ${formatPrice(netProfit)}`,
      '',
      '*Rincian Pengeluaran:*',
      ...CATEGORIES.filter((c) => byCategory[c] > 0).map((c) => `• ${catLabel(c)}: ${formatPrice(byCategory[c])}`),
    ]
    openWhatsApp({ phone: biz.phone, message: lines.join('\n') })
  }

  function catLabel(c) {
    return t(`dashboard.expenses.cat_${c}`)
  }

  return (
    <div className="min-h-screen pb-20" style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 96%, var(--text))' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 sticky top-0 z-10"
        style={{ backgroundColor: 'var(--bg)', boxShadow: '0 1px 0 color-mix(in srgb, var(--text) 8%, transparent)' }}>
        <h1 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
          🧾 {t('dashboard.expenses.title')}
        </h1>
        <button onClick={() => setShowForm(true)}
          className="px-4 py-2 rounded-full text-sm font-medium"
          style={{ backgroundColor: 'var(--primary)', color: '#fff' }}>
          + {t('dashboard.expenses.add_expense')}
        </button>
      </div>

      <div className="px-4 pt-4 grid gap-4">
        {/* P&L summary */}
        <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              {t('dashboard.expenses.monthly_summary')} — {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </h2>
            {biz.phone && (
              <button onClick={handleShareWA}
                className="text-xs px-2.5 py-1 rounded-full"
                style={{ backgroundColor: '#25D366', color: '#fff' }}>
                📲 WA
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <PLCard label={t('dashboard.expenses.total_revenue')} value={formatPrice(monthRevenue)} color="var(--primary)" />
            <PLCard label={t('dashboard.expenses.total_expenses')} value={formatPrice(totalExpenses)} color="#ef4444" />
            <PLCard
              label={t('dashboard.expenses.net_profit')}
              value={formatPrice(Math.abs(netProfit))}
              prefix={netProfit >= 0 ? '✅ ' : '❌ '}
              color={netProfit >= 0 ? '#22c55e' : '#ef4444'}
            />
          </div>
        </div>

        {/* Pie chart + legend */}
        {pieData.length > 0 && (
          <div className="rounded-xl p-4 shadow-sm" style={{ backgroundColor: 'var(--bg)' }}>
            <h2 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>
              🥧 {t('dashboard.expenses.expense_breakdown')}
            </h2>
            <div className="flex items-start gap-4">
              {/* Pie */}
              <svg width="120" height="120" viewBox="0 0 120 120" className="flex-shrink-0">
                {pieData.map((slice) => (
                  <path
                    key={slice.category}
                    d={pieArcPath(60, 60, 54, slice.startAngle, slice.endAngle)}
                    fill={CATEGORY_COLORS[slice.category]}
                    stroke="var(--bg)"
                    strokeWidth="2"
                  />
                ))}
                {/* Donut hole */}
                <circle cx="60" cy="60" r="28" fill="var(--bg)" />
                <text x="60" y="64" textAnchor="middle" style={{ fontSize: 10, fill: 'var(--text)', fontWeight: 600 }}>
                  {formatPrice(totalExpenses).replace(/\s/g, '')}
                </text>
              </svg>

              {/* Legend */}
              <div className="grid gap-1.5 flex-1">
                {CATEGORIES.filter((c) => byCategory[c] > 0).map((c) => (
                  <div key={c} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[c] }} />
                    <span className="flex-1 text-xs truncate" style={{ color: 'var(--text)' }}>{catLabel(c)}</span>
                    <span className="text-xs font-medium flex-shrink-0" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
                      {((byCategory[c] / totalExpenses) * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Category bars */}
            <div className="grid gap-2 mt-4 pt-3"
              style={{ borderTop: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
              {CATEGORIES.filter((c) => byCategory[c] > 0).map((c) => (
                <div key={c}>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: 'var(--text)' }}>{catLabel(c)}</span>
                    <span style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>{formatPrice(byCategory[c])}</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--text) 10%, transparent)' }}>
                    <div className="h-full rounded-full"
                      style={{
                        width: `${(byCategory[c] / totalExpenses) * 100}%`,
                        backgroundColor: CATEGORY_COLORS[c],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Expense list */}
        <div className="rounded-xl shadow-sm overflow-hidden" style={{ backgroundColor: 'var(--bg)' }}>
          <div className="px-4 py-3"
            style={{ borderBottom: '1px solid color-mix(in srgb, var(--text) 8%, transparent)' }}>
            <h2 className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
              {t('dashboard.expenses.this_month')}
            </h2>
          </div>
          {monthExpenses.length === 0 ? (
            <p className="px-4 py-8 text-sm text-center" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
              {t('dashboard.expenses.no_expenses')}
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
              {[...monthExpenses].sort((a, b) => new Date(b.date) - new Date(a.date)).map((exp) => (
                <div key={exp.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[exp.category] || '#6b7280' }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                      {catLabel(exp.category)}
                    </p>
                    {exp.note && (
                      <p className="text-xs truncate" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>
                        {exp.note}
                      </p>
                    )}
                    <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>
                      {new Date(exp.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <p className="text-sm font-semibold flex-shrink-0" style={{ color: '#ef4444' }}>
                    -{formatPrice(exp.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Expense Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <div className="w-full max-w-lg rounded-t-2xl p-5 shadow-lg"
            style={{ backgroundColor: 'var(--bg)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base" style={{ color: 'var(--text)' }}>
                + {t('dashboard.expenses.add_expense')}
              </h3>
              <button onClick={() => setShowForm(false)} style={{ color: 'color-mix(in srgb, var(--text) 40%, transparent)' }}>✕</button>
            </div>

            <div className="grid gap-3">
              {/* Amount */}
              <FormField label={t('dashboard.expenses.amount')}>
                <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="50000" className="w-full px-3 py-2.5 rounded-xl text-sm"
                  style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
              </FormField>

              {/* Category */}
              <FormField label={t('dashboard.expenses.category')}>
                <div className="grid grid-cols-3 gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button key={c} onClick={() => setForm({ ...form, category: c })}
                      className="py-2 px-2 rounded-xl text-xs font-medium text-center"
                      style={{
                        backgroundColor: form.category === c ? CATEGORY_COLORS[c] : 'color-mix(in srgb, var(--text) 6%, transparent)',
                        color: form.category === c ? '#fff' : 'var(--text)',
                      }}>
                      {catLabel(c)}
                    </button>
                  ))}
                </div>
              </FormField>

              {/* Date */}
              <FormField label={t('dashboard.expenses.date')}>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl text-sm"
                  style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
              </FormField>

              {/* Note */}
              <FormField label={t('dashboard.expenses.note')}>
                <input type="text" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Contoh: Beli bahan dari pasar" className="w-full px-3 py-2.5 rounded-xl text-sm"
                  style={{ border: '1px solid color-mix(in srgb, var(--text) 18%, transparent)', backgroundColor: 'color-mix(in srgb, var(--bg) 97%, var(--text))', color: 'var(--text)', outline: 'none' }} />
              </FormField>
            </div>

            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowForm(false)}
                className="flex-1 py-3 rounded-xl text-sm"
                style={{ border: '1px solid color-mix(in srgb, var(--text) 15%, transparent)', color: 'var(--text)' }}>
                {t('dashboard.expenses.cancel')}
              </button>
              <button onClick={handleSave} disabled={!form.amount || saving}
                className="flex-1 py-3 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: form.amount ? 'var(--primary)' : 'color-mix(in srgb, var(--text) 15%, transparent)', color: '#fff', opacity: form.amount ? 1 : 0.6 }}>
                {saving ? '...' : t('dashboard.expenses.save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function PLCard({ label, value, color, prefix = '' }) {
  return (
    <div className="rounded-xl p-2.5 text-center"
      style={{ backgroundColor: 'color-mix(in srgb, var(--text) 4%, transparent)' }}>
      <p className="text-xs mb-0.5" style={{ color: 'color-mix(in srgb, var(--text) 50%, transparent)' }}>{label}</p>
      <p className="text-xs font-bold leading-tight" style={{ color }}>
        {prefix}{value}
      </p>
    </div>
  )
}

function FormField({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs font-medium block mb-1.5" style={{ color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
        {label}
      </span>
      {children}
    </label>
  )
}
