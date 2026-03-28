// Local adapter — localStorage-based adapter for dev/offline use
// Implements the full adapter interface from MODULE_CONTRACT.md

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function lsGet(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw !== null ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage full or unavailable — silently ignore
  }
}

function lsDel(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

// In-memory store for pending OTP verifications: phone → { otp, user }
const pendingVerifications = new Map()
const authChangeListeners = new Set()

function notifyAuthListeners(user) {
  authChangeListeners.forEach((cb) => {
    try { cb(user) } catch { /* ignore */ }
  })
}

const auth = {
  signInPhone(phone) {
    return new Promise((resolve) => {
      // Simulate sending OTP — always succeeds in local adapter
      const otp = String(Math.floor(100000 + Math.random() * 900000))
      const user = {
        id: generateId(),
        phone,
        name: '',
        lang: 'id',
        createdAt: new Date().toISOString(),
      }
      pendingVerifications.set(phone, { otp, user })
      console.log(`[local-adapter] OTP for ${phone}: ${otp}`)
      resolve({ phone, confirmationResult: { otp, phone } })
    })
  },

  verifyOTP(code) {
    return new Promise((resolve, reject) => {
      // Find matching pending verification
      let matched = null
      for (const [phone, record] of pendingVerifications.entries()) {
        if (record.otp === code) {
          matched = { phone, record }
          break
        }
      }
      if (!matched) {
        reject(new Error('Invalid OTP code'))
        return
      }
      const { phone, record } = matched
      pendingVerifications.delete(phone)
      const user = { ...record.user }
      lsSet('kc_user', user)
      notifyAuthListeners(user)
      resolve(user)
    })
  },

  signInWithGoogle() {
    return new Promise((resolve) => {
      const user = {
        id: generateId(),
        name: 'Google User',
        email: `user${Date.now()}@example.com`,
        phone: '',
        lang: 'id',
        provider: 'google',
        isAnonymous: false,
        createdAt: new Date().toISOString(),
      }
      lsSet('kc_user', user)
      notifyAuthListeners(user)
      resolve(user)
    })
  },

  signInWithEmail(email, password) {
    return new Promise((resolve) => {
      // In local adapter, any email/password combo succeeds
      const existing = lsGet('kc_email_users', {})[email]
      const user = existing ?? {
        id: generateId(),
        name: email.split('@')[0],
        email,
        phone: '',
        provider: 'email',
        isAnonymous: false,
        createdAt: new Date().toISOString(),
      }
      // Store user by email for consistency
      const emailUsers = lsGet('kc_email_users', {})
      emailUsers[email] = user
      lsSet('kc_email_users', emailUsers)
      lsSet('kc_user', user)
      notifyAuthListeners(user)
      resolve(user)
    })
  },

  signUpWithEmail(email, password) {
    return auth.signInWithEmail(email, password)
  },

  signInAnonymously() {
    return new Promise((resolve) => {
      const user = {
        id: generateId(),
        name: '',
        email: '',
        phone: '',
        provider: 'anonymous',
        isAnonymous: true,
        createdAt: new Date().toISOString(),
      }
      lsSet('kc_user', user)
      notifyAuthListeners(user)
      resolve(user)
    })
  },

  signInWithApple() {
    return new Promise((resolve) => {
      const user = {
        id: generateId(),
        name: 'Apple User',
        email: `apple${Date.now()}@privaterelay.appleid.com`,
        phone: '',
        provider: 'apple',
        isAnonymous: false,
        createdAt: new Date().toISOString(),
      }
      lsSet('kc_user', user)
      notifyAuthListeners(user)
      resolve(user)
    })
  },

  signOut() {
    return new Promise((resolve) => {
      lsDel('kc_user')
      notifyAuthListeners(null)
      resolve()
    })
  },

  onAuthChange(callback) {
    authChangeListeners.add(callback)
    // Call immediately with current user
    const current = lsGet('kc_user', null)
    try { callback(current) } catch { /* ignore */ }
    // Return unsubscribe function
    return () => authChangeListeners.delete(callback)
  },

  currentUser() {
    return lsGet('kc_user', null)
  },
}

// ─── Database ─────────────────────────────────────────────────────────────────

// Active snapshot listeners: key → { intervalId, lastData, callbacks }
const snapshotListeners = new Map()

function dbKey(path) {
  return `kc_db_${path}`
}

function getCollectionData(path) {
  return lsGet(dbKey(path), [])
}

function setCollectionData(path, docs) {
  lsSet(dbKey(path), docs)
}

const db = {
  getCollection(path, query = null) {
    return Promise.resolve(getCollectionData(path))
  },

  getDocument(path, id) {
    return new Promise((resolve, reject) => {
      const docs = getCollectionData(path)
      const doc = docs.find((d) => d._id === id)
      if (!doc) {
        reject(new Error(`Document ${id} not found in ${path}`))
      } else {
        resolve(doc)
      }
    })
  },

  addDocument(path, data) {
    return new Promise((resolve) => {
      const docs = getCollectionData(path)
      const id = generateId()
      const doc = { ...data, _id: id, _createdAt: new Date().toISOString() }
      docs.push(doc)
      setCollectionData(path, docs)
      resolve(id)
    })
  },

  updateDocument(path, id, data) {
    return new Promise((resolve, reject) => {
      const docs = getCollectionData(path)
      const idx = docs.findIndex((d) => d._id === id)
      if (idx === -1) {
        reject(new Error(`Document ${id} not found in ${path}`))
        return
      }
      docs[idx] = { ...docs[idx], ...data, _updatedAt: new Date().toISOString() }
      setCollectionData(path, docs)
      resolve()
    })
  },

  deleteDocument(path, id) {
    return new Promise((resolve) => {
      const docs = getCollectionData(path)
      const filtered = docs.filter((d) => d._id !== id)
      setCollectionData(path, filtered)
      resolve()
    })
  },

  onSnapshot(path, queryOrCallback, callbackOrUndefined) {
    // Support both (path, callback) and (path, query, callback) signatures
    let callback
    if (typeof queryOrCallback === 'function') {
      callback = queryOrCallback
    } else {
      callback = callbackOrUndefined
    }

    const key = dbKey(path)

    // Call callback immediately with current data
    const initialData = getCollectionData(path)
    try { callback(initialData) } catch { /* ignore */ }

    // Set up polling every 2 seconds
    let lastSerialized = JSON.stringify(initialData)

    const intervalId = setInterval(() => {
      const current = getCollectionData(path)
      const serialized = JSON.stringify(current)
      if (serialized !== lastSerialized) {
        lastSerialized = serialized
        try { callback(current) } catch { /* ignore */ }
      }
    }, 2000)

    // Return unsubscribe function
    return () => clearInterval(intervalId)
  },
}

// ─── Storage ──────────────────────────────────────────────────────────────────

function storageKey(path) {
  return `kc_storage_${path}`
}

const storage = {
  upload(path, file) {
    return new Promise((resolve, reject) => {
      if (!(file instanceof File) && !(file instanceof Blob)) {
        reject(new Error('upload() requires a File or Blob'))
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result
        lsSet(storageKey(path), dataUrl)
        resolve(dataUrl)
      }
      reader.onerror = () => reject(new Error('FileReader failed'))
      reader.readAsDataURL(file)
    })
  },

  getURL(path) {
    return new Promise((resolve, reject) => {
      const dataUrl = lsGet(storageKey(path), null)
      if (dataUrl === null) {
        reject(new Error(`No file stored at path: ${path}`))
      } else {
        resolve(dataUrl)
      }
    })
  },

  delete(path) {
    return new Promise((resolve) => {
      lsDel(storageKey(path))
      resolve()
    })
  },
}

// ─── Analytics ────────────────────────────────────────────────────────────────

const analytics = {
  logEvent(name, params = {}) {
    console.log(`[local-adapter] analytics.logEvent: ${name}`, params)
  },

  setUser(userId) {
    console.log(`[local-adapter] analytics.setUser: ${userId}`)
  },
}

// ─── Export ───────────────────────────────────────────────────────────────────

export const localAdapter = {
  auth,
  db,
  storage,
  analytics,
}

export default localAdapter
