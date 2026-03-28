// Adapter context — provides all adapter hooks to the component tree.
// Aliased as @katacode/adapter in module imports.
// Usage: wrap your app with <AdapterProvider adapter={localAdapter}> or <AdapterProvider adapter={createFirebaseAdapter(config)}>

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react'
import { getAdapter, setAdapter } from './index.js'

// ─── Context ─────────────────────────────────────────────────────────────────

const AdapterContext = createContext(null)

// ─── Provider ────────────────────────────────────────────────────────────────

export function AdapterProvider({ adapter, children }) {
  // Register the adapter globally so getAdapter() works anywhere
  useEffect(() => {
    setAdapter(adapter)
  }, [adapter])

  return (
    <AdapterContext.Provider value={adapter}>
      {children}
    </AdapterContext.Provider>
  )
}

// ─── Internal hook to get adapter safely ─────────────────────────────────────

function useAdapterInstance() {
  const ctx = useContext(AdapterContext)
  if (!ctx) throw new Error('useAdapterInstance: must be used inside <AdapterProvider>')
  return ctx
}

// ─── useDB ────────────────────────────────────────────────────────────────────
// Returns { data, loading, error, add, update, remove }
// Subscribes to real-time updates via onSnapshot.

export function useDB(collectionPath) {
  const adapter = useAdapterInstance()
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const unsubscribeRef = useRef(null)

  useEffect(() => {
    setLoading(true)
    setError(null)

    try {
      const unsub = adapter.db.onSnapshot(collectionPath, (docs) => {
        setData(docs)
        setLoading(false)
      })
      unsubscribeRef.current = unsub
    } catch (err) {
      setError(err)
      setLoading(false)
    }

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, [collectionPath]) // eslint-disable-line react-hooks/exhaustive-deps

  const add = useCallback(
    (docData) => adapter.db.addDocument(collectionPath, docData),
    [collectionPath] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const update = useCallback(
    (id, docData) => adapter.db.updateDocument(collectionPath, id, docData),
    [collectionPath] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const remove = useCallback(
    (id) => adapter.db.deleteDocument(collectionPath, id),
    [collectionPath] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return { data, loading, error, add, update, remove }
}

// ─── useDoc ───────────────────────────────────────────────────────────────────
// Returns { doc, loading, error, update, remove }
// Fetches a single document and re-fetches when id changes.

export function useDoc(collectionPath, id) {
  const adapter = useAdapterInstance()
  const [docData, setDocData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!id) {
      setDocData(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    adapter.db
      .getDocument(collectionPath, id)
      .then((d) => {
        setDocData(d)
        setLoading(false)
      })
      .catch((err) => {
        setError(err)
        setLoading(false)
      })
  }, [collectionPath, id]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback(
    (data) => adapter.db.updateDocument(collectionPath, id, data),
    [collectionPath, id] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const remove = useCallback(
    () => adapter.db.deleteDocument(collectionPath, id),
    [collectionPath, id] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return { doc: docData, loading, error, update, remove }
}

// ─── useAuth ──────────────────────────────────────────────────────────────────
// Returns { user, loading, signInPhone, verifyOTP, signInGoogle, signOut }

export function useAuth() {
  const adapter = useAdapterInstance()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const unsubscribeRef = useRef(null)

  useEffect(() => {
    const unsub = adapter.auth.onAuthChange((u) => {
      setUser(u)
      setLoading(false)
    })
    unsubscribeRef.current = unsub

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
        unsubscribeRef.current = null
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const signInPhone = useCallback(
    (phone) => adapter.auth.signInWithPhone(phone),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const verifyOTP = useCallback(
    (code) => adapter.auth.verifyOTP(code),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const signInGoogle = useCallback(
    () => adapter.auth.signInWithGoogle(),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const signOut = useCallback(
    () => adapter.auth.signOut(),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return { user, loading, signInPhone, verifyOTP, signInGoogle, signOut }
}

// ─── useStorage ───────────────────────────────────────────────────────────────
// Returns { upload, getURL }

export function useStorage() {
  const adapter = useAdapterInstance()

  const upload = useCallback(
    (path, file) => adapter.storage.upload(path, file),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const getURL = useCallback(
    (path) => adapter.storage.getURL(path),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return { upload, getURL }
}

// ─── useAnalytics ─────────────────────────────────────────────────────────────
// Returns { logEvent }

export function useAnalytics() {
  const adapter = useAdapterInstance()

  const logEvent = useCallback(
    (name, params) => adapter.analytics.logEvent(name, params),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  )

  return { logEvent }
}
