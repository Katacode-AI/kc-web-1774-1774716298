// Firebase adapter — production-ready adapter using Firebase SDK
// Import createFirebaseAdapter(firebaseConfig) and call it once in your app entry point.
// Modules never import from 'firebase/*' directly — always via the adapter hooks.

import { initializeApp, getApps } from 'firebase/app'
import {
  getAuth,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously as fbSignInAnonymously,
  signOut as fbSignOut,
  onAuthStateChanged,
} from 'firebase/auth'
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot as fbOnSnapshot,
  query as fbQuery,
  serverTimestamp,
} from 'firebase/firestore'
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage'
import {
  getAnalytics,
  logEvent as fbLogEvent,
  setUserId,
} from 'firebase/analytics'

/**
 * Initialize Firebase and return the full adapter object.
 *
 * @param {Object} firebaseConfig - The Firebase project config object from the console.
 * @returns {Object} Adapter conforming to the KataCode adapter interface.
 */
export function createFirebaseAdapter(firebaseConfig) {
  // Avoid re-initializing if already done (e.g. in HMR environments)
  const app =
    getApps().find((a) => a.name === (firebaseConfig.appName || '[DEFAULT]')) ||
    initializeApp(firebaseConfig, firebaseConfig.appName)

  const fbAuth = getAuth(app)
  const firestore = getFirestore(app)
  const fbStorage = getStorage(app)

  // Analytics is not available in all environments (SSR, Node); guard it.
  let analyticsInstance = null
  try {
    if (typeof window !== 'undefined') {
      analyticsInstance = getAnalytics(app)
    }
  } catch {
    // Analytics unavailable (e.g. missing measurementId)
  }

  // ─── Recaptcha ──────────────────────────────────────────────────────────────
  // We create a single invisible RecaptchaVerifier lazily on first phone sign-in.
  let recaptchaVerifier = null

  function getRecaptchaVerifier() {
    if (recaptchaVerifier) return recaptchaVerifier
    if (typeof window === 'undefined') throw new Error('Phone auth requires a browser environment')
    let container = document.getElementById('kc-recaptcha-container')
    if (!container) {
      container = document.createElement('div')
      container.id = 'kc-recaptcha-container'
      document.body.appendChild(container)
    }
    recaptchaVerifier = new RecaptchaVerifier(fbAuth, 'kc-recaptcha-container', {
      size: 'invisible',
    })
    return recaptchaVerifier
  }

  // Store the OTP confirmation result between signInPhone and verifyOTP
  let pendingConfirmation = null

  // ─── Auth ──────────────────────────────────────────────────────────────────

  const auth = {
    async signInPhone(phone) {
      const verifier = getRecaptchaVerifier()
      pendingConfirmation = await signInWithPhoneNumber(fbAuth, phone, verifier)
      return { phone, confirmationResult: pendingConfirmation }
    },

    async verifyOTP(code) {
      if (!pendingConfirmation) {
        throw new Error('No pending phone sign-in. Call signInPhone() first.')
      }
      const result = await pendingConfirmation.confirm(code)
      pendingConfirmation = null
      return normalizeUser(result.user)
    },

    async signInWithGoogle() {
      const provider = new GoogleAuthProvider()
      const result = await signInWithPopup(fbAuth, provider)
      return normalizeUser(result.user)
    },

    async signInWithEmail(email, password) {
      try {
        const result = await signInWithEmailAndPassword(fbAuth, email, password)
        return normalizeUser(result.user)
      } catch (err) {
        // If user does not exist, create account automatically
        if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
          const result = await createUserWithEmailAndPassword(fbAuth, email, password)
          return normalizeUser(result.user)
        }
        throw err
      }
    },

    async signUpWithEmail(email, password) {
      const result = await createUserWithEmailAndPassword(fbAuth, email, password)
      return normalizeUser(result.user)
    },

    async signInAnonymously() {
      const result = await fbSignInAnonymously(fbAuth)
      return normalizeUser(result.user)
    },

    async signInWithApple() {
      const provider = new OAuthProvider('apple.com')
      provider.addScope('email')
      provider.addScope('name')
      // Use redirect on iOS, popup on desktop
      const isMobile = typeof window !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)
      if (isMobile) {
        await signInWithRedirect(fbAuth, provider)
        return null // Redirect flow — page will reload
      }
      const result = await signInWithPopup(fbAuth, provider)
      return normalizeUser(result.user)
    },

    async signOut() {
      await fbSignOut(fbAuth)
    },

    onAuthChange(callback) {
      const unsubscribe = onAuthStateChanged(fbAuth, (fbUser) => {
        callback(fbUser ? normalizeUser(fbUser) : null)
      })
      return unsubscribe
    },

    currentUser() {
      const fbUser = fbAuth.currentUser
      return fbUser ? normalizeUser(fbUser) : null
    },
  }

  function normalizeUser(fbUser) {
    return {
      id: fbUser.uid,
      name: fbUser.displayName || '',
      email: fbUser.email || '',
      phone: fbUser.phoneNumber || '',
      photoURL: fbUser.photoURL || '',
      isAnonymous: fbUser.isAnonymous || false,
    }
  }

  // ─── Database ───────────────────────────────────────────────────────────────

  const db = {
    async getCollection(path, queryConstraints = null) {
      const colRef = collection(firestore, path)
      const q = queryConstraints ? fbQuery(colRef, ...queryConstraints) : colRef
      const snapshot = await getDocs(q)
      return snapshot.docs.map((d) => ({ _id: d.id, ...d.data() }))
    },

    async getDocument(path, id) {
      const docRef = doc(firestore, path, id)
      const snapshot = await getDoc(docRef)
      if (!snapshot.exists()) throw new Error(`Document ${id} not found in ${path}`)
      return { _id: snapshot.id, ...snapshot.data() }
    },

    async addDocument(path, data) {
      const colRef = collection(firestore, path)
      const docRef = await addDoc(colRef, { ...data, _createdAt: serverTimestamp() })
      return docRef.id
    },

    async updateDocument(path, id, data) {
      const docRef = doc(firestore, path, id)
      await updateDoc(docRef, { ...data, _updatedAt: serverTimestamp() })
    },

    async deleteDocument(path, id) {
      const docRef = doc(firestore, path, id)
      await deleteDoc(docRef)
    },

    onSnapshot(path, queryConstraintsOrCallback, callbackOrUndefined) {
      let callback
      let queryConstraints

      if (typeof queryConstraintsOrCallback === 'function') {
        callback = queryConstraintsOrCallback
        queryConstraints = null
      } else {
        queryConstraints = queryConstraintsOrCallback
        callback = callbackOrUndefined
      }

      const colRef = collection(firestore, path)
      const q = queryConstraints ? fbQuery(colRef, ...queryConstraints) : colRef

      const unsubscribe = fbOnSnapshot(q, (snapshot) => {
        const docs = snapshot.docs.map((d) => ({ _id: d.id, ...d.data() }))
        callback(docs)
      })

      return unsubscribe
    },
  }

  // ─── Storage ────────────────────────────────────────────────────────────────

  const storage = {
    async upload(path, file) {
      const ref = storageRef(fbStorage, path)
      await uploadBytes(ref, file)
      return getDownloadURL(ref)
    },

    async getURL(path) {
      const ref = storageRef(fbStorage, path)
      return getDownloadURL(ref)
    },

    async delete(path) {
      const ref = storageRef(fbStorage, path)
      await deleteObject(ref)
    },
  }

  // ─── Analytics ──────────────────────────────────────────────────────────────

  const analytics = {
    logEvent(name, params = {}) {
      if (analyticsInstance) {
        fbLogEvent(analyticsInstance, name, params)
      }
    },

    setUser(userId) {
      if (analyticsInstance) {
        setUserId(analyticsInstance, userId)
      }
    },
  }

  // ─── Return adapter ─────────────────────────────────────────────────────────

  return { auth, db, storage, analytics }
}

export default createFirebaseAdapter
