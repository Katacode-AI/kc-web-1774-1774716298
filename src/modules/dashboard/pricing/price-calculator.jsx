// PriceCalculator — margin calculator component.
// Input: sell price, ingredient cost, overhead %.
// Output: profit per item, margin %, suggested price, compare with market average.

import React, { useState, useMemo } from 'react'
import { useLocale } from '@katacode/locales'

export default function PriceCalculator({ lang, className = '' }) {
  const { t, formatPrice } = useLocale(lang)

  const [sellPrice, setSellPrice] = useState('')
  const [cost, setCost] = useState('')
  const [overhead, setOverhead] = useState('10')
  const [marketAvg, setMarketAvg] = useState('')

  const calc = useMemo(() => {
    const sell = parseFloat(sellPrice) || 0
    const ingr = parseFloat(cost) || 0
    const ovh = parseFloat(overhead) || 0
    if (sell <= 0) return null

    const totalCost = ingr * (1 + ovh / 100)
    const profit = sell - totalCost
    const margin = sell > 0 ? (profit / sell) * 100 : 0
    const suggested = totalCost > 0 ? totalCost / (1 - 0.45) : 0 // target 45% margin

    return { totalCost, profit, margin, suggested }
  }, [sellPrice, cost, overhead])

  function marginColor(pct) {
    if (pct >= 50) return '#22c55e'
    if (pct >= 30) return '#f59e0b'
    return '#ef4444'
  }

  function marginLabel(pct) {
    if (pct >= 50) return t('dashboard.pricing.margin_high')
    if (pct >= 30) return t('dashboard.pricing.margin_mid')
    return t('dashboard.pricing.margin_low')
  }

  const mktAvgNum = parseFloat(marketAvg) || 0

  return (
    <div className={`rounded-xl p-4 shadow-sm ${className}`}
      style={{ backgroundColor: 'var(--bg)', border: '1px solid color-mix(in srgb, var(--text) 10%, transparent)' }}>
      <h3 className="font-semibold text-base mb-4" style={{ color: 'var(--text)' }}>
        🧮 {t('dashboard.pricing.calculator_title')}
      </h3>

      <div className="grid gap-3">
        {/* Sell Price */}
        <label className="block">
          <span className="text-xs font-medium mb-1 block" style={{ color: 'color-mix(in srgb, var(--text) 65%, transparent)' }}>
            {t('dashboard.pricing.sell_price')}
          </span>
          <input
            type="number"
            value={sellPrice}
            onChange={(e) => setSellPrice(e.target.value)}
            placeholder="25000"
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{
              border: '1px solid color-mix(in srgb, var(--text) 20%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--bg) 95%, var(--text))',
              color: 'var(--text)',
              outline: 'none',
            }}
          />
        </label>

        {/* Ingredient Cost */}
        <label className="block">
          <span className="text-xs font-medium mb-1 block" style={{ color: 'color-mix(in srgb, var(--text) 65%, transparent)' }}>
            {t('dashboard.pricing.ingredient_cost')}
          </span>
          <input
            type="number"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="10000"
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{
              border: '1px solid color-mix(in srgb, var(--text) 20%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--bg) 95%, var(--text))',
              color: 'var(--text)',
              outline: 'none',
            }}
          />
        </label>

        {/* Overhead */}
        <label className="block">
          <span className="text-xs font-medium mb-1 block" style={{ color: 'color-mix(in srgb, var(--text) 65%, transparent)' }}>
            {t('dashboard.pricing.overhead_pct')}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={overhead}
              onChange={(e) => setOverhead(e.target.value)}
              placeholder="10"
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{
                border: '1px solid color-mix(in srgb, var(--text) 20%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--bg) 95%, var(--text))',
                color: 'var(--text)',
                outline: 'none',
              }}
            />
            <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>%</span>
          </div>
        </label>

        {/* Market Average (optional) */}
        <label className="block">
          <span className="text-xs font-medium mb-1 block" style={{ color: 'color-mix(in srgb, var(--text) 65%, transparent)' }}>
            {t('dashboard.pricing.market_avg')} ({t('dashboard.common') ? 'opsional' : 'optional'})
          </span>
          <input
            type="number"
            value={marketAvg}
            onChange={(e) => setMarketAvg(e.target.value)}
            placeholder="22000"
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{
              border: '1px solid color-mix(in srgb, var(--text) 20%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--bg) 95%, var(--text))',
              color: 'var(--text)',
              outline: 'none',
            }}
          />
        </label>
      </div>

      {/* Results */}
      {calc && (
        <div className="mt-4 rounded-lg p-4 grid gap-3"
          style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 6%, transparent)' }}>
          {/* Margin gauge */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'color-mix(in srgb, var(--text) 65%, transparent)' }}>
              {t('dashboard.pricing.margin')}
            </span>
            <div className="flex items-center gap-2">
              <div className="w-24 h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'color-mix(in srgb, var(--text) 12%, transparent)' }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, calc.margin))}%`,
                    backgroundColor: marginColor(calc.margin),
                  }}
                />
              </div>
              <span className="text-sm font-bold" style={{ color: marginColor(calc.margin) }}>
                {calc.margin.toFixed(1)}%
              </span>
            </div>
          </div>

          <p className="text-xs font-medium" style={{ color: marginColor(calc.margin) }}>
            {marginLabel(calc.margin)}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <ResultCard
              label={t('dashboard.pricing.profit_per_item')}
              value={formatPrice(calc.profit)}
              color={calc.profit >= 0 ? '#22c55e' : '#ef4444'}
            />
            <ResultCard
              label={t('dashboard.pricing.suggested_price')}
              value={formatPrice(calc.suggested)}
              color="var(--primary)"
            />
          </div>

          {mktAvgNum > 0 && (
            <div className="text-xs pt-1"
              style={{ borderTop: '1px solid color-mix(in srgb, var(--text) 10%, transparent)', color: 'color-mix(in srgb, var(--text) 60%, transparent)' }}>
              {t('dashboard.pricing.market_avg')}: {formatPrice(mktAvgNum)}
              {parseFloat(sellPrice) > 0 && (
                <span className={`ml-2 font-medium ${parseFloat(sellPrice) <= mktAvgNum ? 'text-green-500' : 'text-amber-500'}`}>
                  {parseFloat(sellPrice) <= mktAvgNum ? '✓ Kompetitif' : '↑ Di atas pasar'}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ResultCard({ label, value, color }) {
  return (
    <div className="rounded-lg p-2.5 text-center"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 80%, transparent)' }}>
      <p className="text-xs mb-0.5" style={{ color: 'color-mix(in srgb, var(--text) 55%, transparent)' }}>
        {label}
      </p>
      <p className="text-sm font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  )
}
