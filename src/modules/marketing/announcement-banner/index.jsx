import { useState, useEffect, useMemo } from 'react'
import { useDB } from '@katacode/adapter'
import { useLocale } from '@katacode/locales'

// ─── localStorage helpers ─────────────────────────────────────────────────────

const STORAGE_KEY = 'katacode_dismissed_banners'

function getDismissed() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function saveDismissed(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // ignore
  }
}

// ─── Dot Indicator ────────────────────────────────────────────────────────────

function DotIndicator({ count, active, onSelect }) {
  if (count <= 1) return null
  return (
    <div className="flex items-center justify-center gap-1.5">
      {Array.from({ length: count }).map((_, i) => (
        <button
          key={i}
          onClick={() => onSelect(i)}
          className="rounded-full transition-all"
          style={{
            width: i === active ? '20px' : '8px',
            height: '8px',
            backgroundColor: i === active ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)',
            border: 'none',
            padding: 0,
          }}
          aria-label={`Go to banner ${i + 1}`}
        />
      ))}
    </div>
  )
}

// ─── Single Banner ────────────────────────────────────────────────────────────

function BannerItem({ banner, t, onDismiss, onPrev, onNext, showNav, activeIndex, totalCount }) {
  const bg = banner.bgColor || 'var(--primary)'
  const color = banner.textColor || '#ffffff'

  return (
    <div
      className="relative flex flex-col gap-1.5 px-4 py-3"
      style={{ backgroundColor: bg, minWidth: 0 }}
    >
      {/* Top row: text + dismiss */}
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          {banner.title && (
            <p className="font-bold text-sm leading-tight" style={{ color }}>
              {banner.title}
            </p>
          )}
          {banner.description && (
            <p className="text-xs mt-0.5 leading-snug opacity-90" style={{ color }}>
              {banner.description}
            </p>
          )}
          {banner.ctaText && banner.ctaUrl && (
            <a
              href={banner.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-1.5 text-xs font-bold underline"
              style={{ color }}
            >
              {banner.ctaText} →
            </a>
          )}
        </div>

        {/* Dismiss button */}
        <button
          onClick={onDismiss}
          className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full transition-opacity active:opacity-70 text-sm"
          style={{ backgroundColor: 'rgba(0,0,0,0.18)', color }}
          aria-label={t('banner.dismiss')}
        >
          ✕
        </button>
      </div>

      {/* Navigation row */}
      {showNav && (
        <div className="flex items-center justify-between mt-1">
          <button
            onClick={onPrev}
            className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-opacity active:opacity-70"
            style={{ backgroundColor: 'rgba(0,0,0,0.18)', color }}
            aria-label="Previous banner"
          >
            ‹
          </button>
          <DotIndicator count={totalCount} active={activeIndex} onSelect={() => {}} />
          <button
            onClick={onNext}
            className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-opacity active:opacity-70"
            style={{ backgroundColor: 'rgba(0,0,0,0.18)', color }}
            aria-label="Next banner"
          >
            ›
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Owner: Banner Form ───────────────────────────────────────────────────────

function BannerForm({ lang, t, onSave, onCancel, initial }) {
  const blank = {
    title: '',
    description: '',
    ctaText: '',
    ctaUrl: '',
    bgColor: '#3b82f6',
    textColor: '#ffffff',
    startAt: '',
    endAt: '',
    priority: 0,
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
        {initial ? (lang === 'id' ? 'Edit Banner' : 'Edit Banner') : t('banner.create')}
      </p>

      <div>
        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          {t('banner.title_label')}
        </label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder={lang === 'id' ? 'Judul pengumuman' : 'Announcement title'}
          className={fieldClass}
          style={fieldStyle}
        />
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
          {t('banner.description')}
        </label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder={lang === 'id' ? 'Deskripsi singkat...' : 'Short description...'}
          className={fieldClass}
          style={{ ...fieldStyle, resize: 'none' }}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Teks Tombol CTA' : 'CTA Button Text'}
          </label>
          <input
            type="text"
            value={form.ctaText}
            onChange={(e) => set('ctaText', e.target.value)}
            placeholder={lang === 'id' ? 'Lihat Sekarang' : 'See Now'}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'URL Tombol CTA' : 'CTA URL'}
          </label>
          <input
            type="url"
            value={form.ctaUrl}
            onChange={(e) => set('ctaUrl', e.target.value)}
            placeholder="https://..."
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {t('banner.bg_color')}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.bgColor}
              onChange={(e) => set('bgColor', e.target.value)}
              className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0.5"
              style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              value={form.bgColor}
              onChange={(e) => set('bgColor', e.target.value)}
              className="flex-1 rounded-xl px-3 py-2.5 text-sm outline-none font-mono"
              style={fieldStyle}
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Warna Teks' : 'Text Color'}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.textColor}
              onChange={(e) => set('textColor', e.target.value)}
              className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0.5"
              style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              value={form.textColor}
              onChange={(e) => set('textColor', e.target.value)}
              className="flex-1 rounded-xl px-3 py-2.5 text-sm outline-none font-mono"
              style={fieldStyle}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {t('banner.start_date')}
          </label>
          <input
            type="datetime-local"
            value={form.startAt}
            onChange={(e) => set('startAt', e.target.value)}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {t('banner.end_date')}
          </label>
          <input
            type="datetime-local"
            value={form.endAt}
            onChange={(e) => set('endAt', e.target.value)}
            className={fieldClass}
            style={fieldStyle}
          />
        </div>
      </div>

      {/* Preview */}
      {form.title && (
        <div>
          <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'id' ? 'Pratinjau' : 'Preview'}
          </p>
          <div
            className="rounded-xl px-4 py-3"
            style={{ backgroundColor: form.bgColor }}
          >
            <p className="font-bold text-sm" style={{ color: form.textColor }}>{form.title}</p>
            {form.description && (
              <p className="text-xs mt-0.5 opacity-90" style={{ color: form.textColor }}>{form.description}</p>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 rounded-xl py-2.5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
        >
          {t('banner.cancel')}
        </button>
        <button
          onClick={() => onSave(form)}
          disabled={!form.title.trim()}
          className="flex-1 rounded-xl py-2.5 text-sm font-bold transition-opacity"
          style={{
            backgroundColor: form.title.trim() ? 'var(--primary)' : 'var(--border)',
            color: form.title.trim() ? '#ffffff' : 'var(--text-muted)',
          }}
        >
          {t('banner.save')}
        </button>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AnnouncementBanner({ lang = 'id', onNavigate, className = '', isOwner = false }) {
  const { t } = useLocale(lang)
  const { data: allBanners, loading, add, update, remove } = useDB('announcements')

  const [dismissed, setDismissed] = useState(() => getDismissed())
  const [activeIndex, setActiveIndex] = useState(0)
  const [showForm, setShowForm] = useState(false)
  const [editingBanner, setEditingBanner] = useState(null)

  // Filter to active banners by date range, excluding dismissed
  const activeBanners = useMemo(() => {
    const now = Date.now()
    return allBanners
      .filter((b) => {
        if (dismissed.includes(b.id)) return false
        const start = b.startAt ? new Date(b.startAt).getTime() : 0
        const end = b.endAt ? new Date(b.endAt).getTime() : Infinity
        return now >= start && now <= end
      })
      .sort((a, b) => (b.priority || 0) - (a.priority || 0))
  }, [allBanners, dismissed])

  // Keep index in bounds
  useEffect(() => {
    if (activeIndex >= activeBanners.length && activeBanners.length > 0) {
      setActiveIndex(activeBanners.length - 1)
    }
  }, [activeBanners.length, activeIndex])

  function handleDismiss() {
    if (activeBanners.length === 0) return
    const id = activeBanners[activeIndex].id
    const next = [...dismissed, id]
    setDismissed(next)
    saveDismissed(next)
    setActiveIndex(0)
  }

  function handlePrev() {
    setActiveIndex((i) => (i - 1 + activeBanners.length) % activeBanners.length)
  }

  function handleNext() {
    setActiveIndex((i) => (i + 1) % activeBanners.length)
  }

  async function handleSave(form) {
    if (editingBanner) {
      await update(editingBanner.id, { ...form, updatedAt: new Date().toISOString() })
    } else {
      await add({ ...form, createdAt: new Date().toISOString() })
    }
    setShowForm(false)
    setEditingBanner(null)
  }

  // ── Owner View ───────────────────────────────────────────────────────────────

  if (isOwner) {
    const now = Date.now()
    return (
      <div className={`flex flex-col gap-4 px-4 pb-8 pt-4 ${className}`}>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
            📢 {lang === 'id' ? 'Banner Pengumuman' : 'Announcement Banners'}
          </h1>
          {!showForm && (
            <button
              onClick={() => { setEditingBanner(null); setShowForm(true) }}
              className="rounded-full px-4 py-1.5 text-sm font-semibold"
              style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
            >
              + {t('banner.create')}
            </button>
          )}
        </div>

        {showForm && (
          <BannerForm
            lang={lang}
            t={t}
            initial={editingBanner}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditingBanner(null) }}
          />
        )}

        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--card)' }} />
            ))}
          </div>
        ) : allBanners.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 text-center">
            <span className="text-5xl select-none">📢</span>
            <p className="font-semibold" style={{ color: 'var(--text)' }}>{t('banner.no_announcements')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {allBanners.map((banner) => {
              const start = banner.startAt ? new Date(banner.startAt).getTime() : 0
              const end = banner.endAt ? new Date(banner.endAt).getTime() : Infinity
              const isLive = now >= start && now <= end
              return (
                <div
                  key={banner.id}
                  className="rounded-xl overflow-hidden"
                  style={{ border: '1px solid var(--border)' }}
                >
                  {/* Preview strip */}
                  <div
                    className="px-4 py-2.5"
                    style={{ backgroundColor: banner.bgColor || 'var(--primary)' }}
                  >
                    <p className="font-bold text-sm" style={{ color: banner.textColor || '#ffffff' }}>
                      {banner.title}
                    </p>
                    {banner.description && (
                      <p className="text-xs opacity-90" style={{ color: banner.textColor || '#ffffff' }}>
                        {banner.description}
                      </p>
                    )}
                  </div>

                  {/* Meta row */}
                  <div
                    className="px-4 py-2.5 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--card)' }}
                  >
                    <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {isLive && (
                        <span
                          className="rounded-full px-2 py-0.5 font-bold"
                          style={{ backgroundColor: '#22c55e', color: '#ffffff' }}
                        >
                          LIVE
                        </span>
                      )}
                      {banner.startAt && (
                        <span>{new Date(banner.startAt).toLocaleDateString()}</span>
                      )}
                      {banner.endAt && (
                        <span>– {new Date(banner.endAt).toLocaleDateString()}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => { setEditingBanner(banner); setShowForm(true) }}
                        className="text-xs px-3 py-1 rounded-lg"
                        style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
                      >
                        {lang === 'id' ? 'Edit' : 'Edit'}
                      </button>
                      <button
                        onClick={() => remove && remove(banner.id)}
                        className="text-xs px-3 py-1 rounded-lg"
                        style={{ backgroundColor: 'var(--bg)', color: '#ef4444', border: '1px solid #ef4444' }}
                      >
                        {lang === 'id' ? 'Hapus' : 'Delete'}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── Customer View (banner strip) ─────────────────────────────────────────────

  if (loading || activeBanners.length === 0) return null

  const current = activeBanners[activeIndex] || activeBanners[0]
  const showNav = activeBanners.length > 1

  return (
    <div className={`w-full overflow-hidden ${className}`} style={{ minWidth: '360px' }}>
      <BannerItem
        banner={current}
        t={t}
        onDismiss={handleDismiss}
        onPrev={handlePrev}
        onNext={handleNext}
        showNav={showNav}
        activeIndex={activeIndex}
        totalCount={activeBanners.length}
      />
    </div>
  )
}
