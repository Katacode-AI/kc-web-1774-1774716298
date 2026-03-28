// Shared state bus for all KataCode modules.
// Aliased as @katacode/store.
// Wrap your app with <AppProvider> and consume with the exported hooks.

import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import { formatPrice } from './utils/currency.js'

// ─── Context ─────────────────────────────────────────────────────────────────

export const AppContext = createContext(null)

function useAppContext() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('This hook must be used inside <AppProvider>')
  return ctx
}

// ─── Cart persistence ─────────────────────────────────────────────────────────

const CART_KEY = 'kc_cart'

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveCartToStorage(items) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items))
  } catch {
    // Ignore quota errors
  }
}

function computeTotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0)
}

// ─── Reducer ─────────────────────────────────────────────────────────────────

function buildInitialState(initialBusiness, initialTheme, initialLang) {
  const cartItems = loadCartFromStorage()
  return {
    user: null,
    cart: {
      items: cartItems,
      total: computeTotal(cartItems),
    },
    theme: {
      primary: '#1a73e8',
      secondary: '#34a853',
      accent: '#fbbc04',
      bg: '#ffffff',
      text: '#1f1f1f',
      ...initialTheme,
    },
    business: {
      name: '',
      phone: '',
      address: '',
      hours: '',
      logo: '',
      ...initialBusiness,
    },
    orders: [],
    notifications: [],
    lang: initialLang || 'id',
  }
}

function appReducer(state, action) {
  switch (action.type) {
    // ── User ──────────────────────────────────────────────────────────────────
    case 'SET_USER':
      return { ...state, user: action.payload }

    case 'CLEAR_USER':
      return { ...state, user: null }

    // ── Cart ──────────────────────────────────────────────────────────────────
    case 'CART_ADD': {
      const incoming = action.payload
      const existing = state.cart.items.findIndex(
        (i) => i.id === incoming.id && i.variant === incoming.variant
      )
      let newItems
      if (existing !== -1) {
        newItems = state.cart.items.map((item, idx) =>
          idx === existing
            ? { ...item, quantity: item.quantity + (incoming.quantity || 1) }
            : item
        )
      } else {
        newItems = [...state.cart.items, { ...incoming, quantity: incoming.quantity || 1 }]
      }
      saveCartToStorage(newItems)
      return { ...state, cart: { items: newItems, total: computeTotal(newItems) } }
    }

    case 'CART_REMOVE': {
      const newItems = state.cart.items.filter(
        (i) => !(i.id === action.payload.id && i.variant === action.payload.variant)
      )
      saveCartToStorage(newItems)
      return { ...state, cart: { items: newItems, total: computeTotal(newItems) } }
    }

    case 'CART_UPDATE_QTY': {
      const { id, variant, quantity } = action.payload
      let newItems
      if (quantity <= 0) {
        newItems = state.cart.items.filter(
          (i) => !(i.id === id && i.variant === variant)
        )
      } else {
        newItems = state.cart.items.map((item) =>
          item.id === id && item.variant === variant ? { ...item, quantity } : item
        )
      }
      saveCartToStorage(newItems)
      return { ...state, cart: { items: newItems, total: computeTotal(newItems) } }
    }

    case 'CART_CLEAR':
      saveCartToStorage([])
      return { ...state, cart: { items: [], total: 0 } }

    // ── Theme ─────────────────────────────────────────────────────────────────
    case 'SET_THEME':
      return { ...state, theme: { ...state.theme, ...action.payload } }

    // ── Business ──────────────────────────────────────────────────────────────
    case 'SET_BUSINESS':
      return { ...state, business: { ...state.business, ...action.payload } }

    // ── Lang ──────────────────────────────────────────────────────────────────
    case 'SET_LANG':
      return { ...state, lang: action.payload }

    // ── Orders ────────────────────────────────────────────────────────────────
    case 'ADD_ORDER':
      return { ...state, orders: [...state.orders, action.payload] }

    // ── Notifications ─────────────────────────────────────────────────────────
    case 'ADD_NOTIFICATION':
      return { ...state, notifications: [...state.notifications, action.payload] }

    case 'CLEAR_NOTIFICATIONS':
      return { ...state, notifications: [] }

    default:
      return state
  }
}

// ─── AppProvider ──────────────────────────────────────────────────────────────

export function AppProvider({
  children,
  initialBusiness = {},
  initialTheme = {},
  initialLang = 'id',
}) {
  const [state, dispatch] = useReducer(
    appReducer,
    undefined,
    () => buildInitialState(initialBusiness, initialTheme, initialLang)
  )

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  )
}

// ─── useCart ──────────────────────────────────────────────────────────────────

export function useCart() {
  const { state, dispatch } = useAppContext()
  const { items, total } = state.cart

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)

  const addItem = useCallback(
    (item) => dispatch({ type: 'CART_ADD', payload: item }),
    [dispatch]
  )

  const removeItem = useCallback(
    (id, variant = undefined) => dispatch({ type: 'CART_REMOVE', payload: { id, variant } }),
    [dispatch]
  )

  const updateQuantity = useCallback(
    (id, quantity, variant = undefined) =>
      dispatch({ type: 'CART_UPDATE_QTY', payload: { id, variant, quantity } }),
    [dispatch]
  )

  const clearCart = useCallback(
    () => dispatch({ type: 'CART_CLEAR' }),
    [dispatch]
  )

  const getTotal = useCallback(
    (currency = 'IDR') => formatPrice(total, currency),
    [total]
  )

  return { items, total, itemCount, addItem, removeItem, updateQuantity, clearCart, getTotal }
}

// ─── useUser ──────────────────────────────────────────────────────────────────

export function useUser() {
  const { state, dispatch } = useAppContext()

  const setUser = useCallback(
    (user) => dispatch({ type: 'SET_USER', payload: user }),
    [dispatch]
  )

  const clearUser = useCallback(
    () => dispatch({ type: 'CLEAR_USER' }),
    [dispatch]
  )

  return {
    user: state.user,
    setUser,
    clearUser,
    isLoggedIn: state.user !== null,
  }
}

// ─── useLang ──────────────────────────────────────────────────────────────────

export function useLang() {
  const { state, dispatch } = useAppContext()

  const setLang = useCallback(
    (lang) => dispatch({ type: 'SET_LANG', payload: lang }),
    [dispatch]
  )

  /**
   * Translate helper.
   * t({ id: 'Halo', en: 'Hello' }) → picks state.lang, falls back to 'id'.
   */
  const t = useCallback(
    (translations) => translations[state.lang] ?? translations['id'] ?? '',
    [state.lang]
  )

  return { lang: state.lang, setLang, t }
}

// ─── useTheme ─────────────────────────────────────────────────────────────────

export function useTheme() {
  const { state, dispatch } = useAppContext()

  const setTheme = useCallback(
    (theme) => dispatch({ type: 'SET_THEME', payload: theme }),
    [dispatch]
  )

  /**
   * Apply theme colours as CSS custom properties on :root.
   * Call this once when the app mounts or when the theme changes.
   */
  const applyTheme = useCallback(
    (themeOverride) => {
      const resolved = themeOverride
        ? { ...state.theme, ...themeOverride }
        : state.theme
      if (typeof document === 'undefined') return
      const root = document.documentElement
      Object.entries(resolved).forEach(([key, value]) => {
        root.style.setProperty(`--${key}`, value)
      })
      if (themeOverride) dispatch({ type: 'SET_THEME', payload: themeOverride })
    },
    [state.theme, dispatch]
  )

  return { theme: state.theme, setTheme, applyTheme }
}

// ─── useBusiness ──────────────────────────────────────────────────────────────

export function useBusiness() {
  const { state, dispatch } = useAppContext()

  const setBusiness = useCallback(
    (business) => dispatch({ type: 'SET_BUSINESS', payload: business }),
    [dispatch]
  )

  return { business: state.business, setBusiness }
}

// ─── Event system ─────────────────────────────────────────────────────────────

const eventBus = new EventTarget()

export function emitEvent(name, data) {
  eventBus.dispatchEvent(new CustomEvent(name, { detail: data }))
}

export function useEvent(name, handler) {
  const handlerRef = useRef(handler)
  // Keep ref up to date without re-subscribing
  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    const listener = (event) => {
      handlerRef.current(event.detail)
    }
    eventBus.addEventListener(name, listener)
    return () => eventBus.removeEventListener(name, listener)
  }, [name])
}

// ─── WhatsApp helper ──────────────────────────────────────────────────────────

export function openWhatsApp({ phone, message }) {
  const clean = phone.replace(/\D/g, '')
  const wa = clean.startsWith('0') ? '62' + clean.slice(1) : clean
  window.open(`https://wa.me/${wa}?text=${encodeURIComponent(message)}`, '_blank')
}

// ─── Re-export ────────────────────────────────────────────────────────────────

export { formatPrice }
