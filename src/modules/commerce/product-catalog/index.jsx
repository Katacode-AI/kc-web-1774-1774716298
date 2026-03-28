import { useState, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useCart, emitEvent } from '@katacode/store'
import { useLocale } from '@katacode/locales'

// ─── Loading Skeleton ─────────────────────────────────────────────────────────

function ProductSkeleton() {
  return (
    <div className="rounded-xl overflow-hidden animate-pulse" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}>
      <div className="h-32 rounded-t-xl" style={{ backgroundColor: 'var(--border)' }} />
      <div className="p-3 flex flex-col gap-2">
        <div className="h-4 rounded-full w-3/4" style={{ backgroundColor: 'var(--border)' }} />
        <div className="h-3 rounded-full w-1/2" style={{ backgroundColor: 'var(--border)' }} />
        <div className="h-8 rounded-lg mt-1" style={{ backgroundColor: 'var(--border)' }} />
      </div>
    </div>
  )
}

// ─── Product Card ─────────────────────────────────────────────────────────────

function ProductCard({ product, lang, onAdd, onNavigate, justAdded }) {
  const { t, formatPrice } = useLocale(lang)
  const displayName = lang !== 'id' && product.name_en ? product.name_en : product.name

  return (
    <div
      className="rounded-xl overflow-hidden flex flex-col cursor-pointer transition-transform active:scale-95"
      style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.07)' }}
      onClick={() => onNavigate && onNavigate(`/products/${product.id}`)}
    >
      {/* Image / Emoji */}
      <div
        className="flex items-center justify-center text-5xl h-32 rounded-t-xl select-none"
        style={{ backgroundColor: 'var(--bg)' }}
      >
        {product.image || '🏪'}
      </div>

      {/* Info */}
      <div className="p-3 flex flex-col gap-1 flex-1">
        <p className="font-semibold text-sm leading-tight line-clamp-2" style={{ color: 'var(--text)' }}>
          {displayName}
        </p>
        <p className="text-xs line-clamp-1" style={{ color: 'var(--text-muted)' }}>
          {product.description || ''}
        </p>
        <p className="font-bold text-sm mt-auto pt-1" style={{ color: 'var(--primary)' }}>
          {formatPrice(product.price)}
        </p>

        {/* Add button */}
        <button
          className="mt-1 rounded-lg py-1.5 text-sm font-semibold w-full transition-opacity"
          style={{
            backgroundColor: justAdded ? 'var(--secondary)' : 'var(--primary)',
            color: '#ffffff',
          }}
          onClick={(e) => {
            e.stopPropagation()
            onAdd(product)
          }}
        >
          {justAdded ? t('product.added') : t('product.add')}
        </button>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ProductCatalog({ lang = 'id', onNavigate, className = '' }) {
  const { t } = useLocale(lang)
  const { data: products, loading } = useDB('products')
  const { addItem } = useCart()

  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('__all__')
  const [addedMap, setAddedMap] = useState({})

  // Derive unique categories
  const categories = useMemo(() => {
    const cats = [...new Set(products.map((p) => p.category).filter(Boolean))]
    return cats
  }, [products])

  // Filter products
  const filtered = useMemo(() => {
    let result = products
    if (activeCategory !== '__all__') {
      result = result.filter((p) => p.category === activeCategory)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.name_en?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q)
      )
    }
    return result
  }, [products, activeCategory, search])

  function handleAdd(product) {
    const item = {
      id: product.id,
      name: product.name,
      name_en: product.name_en || product.name,
      price: product.price,
      quantity: 1,
      image: product.image,
      variant: undefined,
      notes: undefined,
      category: product.category,
    }
    addItem(item)
    emitEvent('cart:item-added', { item })

    setAddedMap((prev) => ({ ...prev, [product.id]: true }))
    setTimeout(() => {
      setAddedMap((prev) => ({ ...prev, [product.id]: false }))
    }, 1200)
  }

  return (
    <div className={`flex flex-col min-h-0 ${className}`} style={{ color: 'var(--text)' }}>
      {/* Search bar */}
      <div className="px-4 pt-4 pb-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('product.search')}
          className="w-full rounded-xl px-4 py-2.5 text-sm outline-none"
          style={{
            backgroundColor: 'var(--card)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
          }}
        />
      </div>

      {/* Category tabs */}
      {!loading && categories.length > 0 && (
        <div className="flex gap-2 px-4 pb-3 overflow-x-auto scrollbar-hide">
          <button
            onClick={() => setActiveCategory('__all__')}
            className="flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: activeCategory === '__all__' ? 'var(--primary)' : 'var(--card)',
              color: activeCategory === '__all__' ? '#ffffff' : 'var(--text-muted)',
              border: '1px solid var(--border)',
            }}
          >
            {t('product.all_categories')}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className="flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors"
              style={{
                backgroundColor: activeCategory === cat ? 'var(--primary)' : 'var(--card)',
                color: activeCategory === cat ? '#ffffff' : 'var(--text-muted)',
                border: '1px solid var(--border)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 px-4 pb-6">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {[...Array(6)].map((_, i) => (
              <ProductSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <span className="text-5xl select-none">🏪</span>
            <p className="font-semibold text-base" style={{ color: 'var(--text)' }}>
              {search.trim() ? t('product.empty_search') : t('product.empty')}
            </p>
            {search.trim() && (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {t('product.empty_hint')}
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                lang={lang}
                onAdd={handleAdd}
                onNavigate={onNavigate}
                justAdded={!!addedMap[product.id]}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
