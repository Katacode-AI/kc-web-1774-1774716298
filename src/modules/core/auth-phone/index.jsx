import { useState } from 'react'
import { useAuth } from '@katacode/adapter'
import { useUser } from '@katacode/store'

// ─── Internal translations ────────────────────────────────────────────────────
const T = {
  id: {
    title: 'Masuk',
    subtitle: 'Masuk dengan nomor WhatsApp kamu',
    phone_label: 'Nomor Telepon',
    phone_placeholder: '08xx-xxxx-xxxx',
    phone_hint: 'Contoh: 0812-3456-7890',
    send_otp: 'Kirim OTP',
    sending: 'Mengirim...',
    otp_label: 'Kode OTP',
    otp_placeholder: '------',
    otp_hint: 'Masukkan 6 digit kode yang dikirim ke nomor kamu',
    verify: 'Verifikasi',
    verifying: 'Memverifikasi...',
    resend: 'Kirim ulang',
    resend_in: 'Kirim ulang dalam',
    seconds: 'detik',
    back: 'Ganti nomor',
    success: 'Berhasil masuk!',
    error_phone: 'Masukkan nomor telepon yang valid',
    error_otp: 'Masukkan 6 digit kode OTP',
  },
  en: {
    title: 'Sign In',
    subtitle: 'Sign in with your WhatsApp number',
    phone_label: 'Phone Number',
    phone_placeholder: '08xx-xxxx-xxxx',
    phone_hint: 'Example: 0812-3456-7890',
    send_otp: 'Send OTP',
    sending: 'Sending...',
    otp_label: 'OTP Code',
    otp_placeholder: '------',
    otp_hint: 'Enter the 6-digit code sent to your number',
    verify: 'Verify',
    verifying: 'Verifying...',
    resend: 'Resend',
    resend_in: 'Resend in',
    seconds: 's',
    back: 'Change number',
    success: 'Signed in!',
    error_phone: 'Enter a valid phone number',
    error_otp: 'Enter the 6-digit OTP code',
  },
}

// ─── AuthPhone ────────────────────────────────────────────────────────────────
/**
 * AuthPhone — Phone OTP login flow.
 *
 * Props:
 *   lang       – 'id' | 'en'
 *   onSuccess  – () => void  (called after successful login)
 *   onNavigate – (path: string) => void
 */
export default function AuthPhone({ lang = 'id', onSuccess, onNavigate }) {
  const t = (key) => T[lang]?.[key] ?? T.id[key] ?? key

  const { signInPhone, verifyOTP } = useAuth()
  const { setUser } = useUser()

  // Steps: 'phone' | 'otp' | 'done'
  const [step, setStep] = useState('phone')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resendCountdown, setResendCountdown] = useState(0)

  // ── Validation helpers ──────────────────────────────────────────────────────
  function isValidPhone(val) {
    // Accept 10-13 digits, optionally prefixed with +62 or 0
    return /^(\+62|62|0)\d{8,12}$/.test(val.replace(/[\s\-]/g, ''))
  }

  function isValidOTP(val) {
    return /^\d{6}$/.test(val.replace(/\s/g, ''))
  }

  // ── Resend countdown timer ──────────────────────────────────────────────────
  function startResendTimer() {
    setResendCountdown(30)
    const interval = setInterval(() => {
      setResendCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  // ── Send OTP ────────────────────────────────────────────────────────────────
  async function handleSendOTP(e) {
    e.preventDefault()
    setError('')

    const cleaned = phone.replace(/[\s\-]/g, '')
    if (!isValidPhone(cleaned)) {
      setError(t('error_phone'))
      return
    }

    setLoading(true)
    try {
      await signInPhone(cleaned)
      setStep('otp')
      startResendTimer()
    } catch (err) {
      setError(err?.message ?? 'Error')
    } finally {
      setLoading(false)
    }
  }

  // ── Verify OTP ──────────────────────────────────────────────────────────────
  async function handleVerifyOTP(e) {
    e.preventDefault()
    setError('')

    const cleaned = otp.replace(/\s/g, '')
    if (!isValidOTP(cleaned)) {
      setError(t('error_otp'))
      return
    }

    setLoading(true)
    try {
      const user = await verifyOTP(cleaned)
      setUser(user)
      setStep('done')
      onSuccess?.()
    } catch (err) {
      setError(err?.message ?? 'Error')
    } finally {
      setLoading(false)
    }
  }

  // ── Resend OTP ──────────────────────────────────────────────────────────────
  async function handleResend() {
    if (resendCountdown > 0) return
    setError('')
    setLoading(true)
    try {
      const cleaned = phone.replace(/[\s\-]/g, '')
      await signInPhone(cleaned)
      startResendTimer()
    } catch (err) {
      setError(err?.message ?? 'Error')
    } finally {
      setLoading(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div
        className="w-full max-w-sm mx-auto rounded-xl shadow-sm p-6"
        style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
      >
        {/* Title */}
        <div className="text-center mb-6">
          <span className="text-4xl" aria-hidden="true">📞</span>
          <h1
            className="text-xl font-bold mt-2"
            style={{ color: 'var(--text)' }}
          >
            {t('title')}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {t('subtitle')}
          </p>
        </div>

        {/* ── Phone step ── */}
        {step === 'phone' && (
          <form onSubmit={handleSendOTP} noValidate>
            <div className="mb-4">
              <label
                htmlFor="katacode-phone"
                className="block text-sm font-medium mb-1"
                style={{ color: 'var(--text)' }}
              >
                {t('phone_label')}
              </label>
              <input
                id="katacode-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('phone_placeholder')}
                className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--bg)',
                  border: '1px solid var(--border)',
                  color: 'var(--text)',
                }}
              />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {t('phone_hint')}
              </p>
            </div>

            {error && (
              <p className="text-xs mb-3 font-medium" style={{ color: 'var(--error)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full text-sm font-semibold transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--white)' }}
            >
              {loading ? `⏳ ${t('sending')}` : t('send_otp')}
            </button>
          </form>
        )}

        {/* ── OTP step ── */}
        {step === 'otp' && (
          <form onSubmit={handleVerifyOTP} noValidate>
            <div className="mb-4">
              <label
                htmlFor="katacode-otp"
                className="block text-sm font-medium mb-1"
                style={{ color: 'var(--text)' }}
              >
                {t('otp_label')}
              </label>
              <input
                id="katacode-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={t('otp_placeholder')}
                className="w-full rounded-xl px-4 py-3 text-sm text-center tracking-[0.4em] outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--bg)',
                  border: '1px solid var(--border)',
                  color: 'var(--text)',
                }}
              />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {t('otp_hint')}
              </p>
            </div>

            {error && (
              <p className="text-xs mb-3 font-medium" style={{ color: 'var(--error)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full text-sm font-semibold transition-opacity disabled:opacity-60 mb-3"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--white)' }}
            >
              {loading ? `⏳ ${t('verifying')}` : t('verify')}
            </button>

            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
              <button
                type="button"
                onClick={() => { setStep('phone'); setOtp(''); setError('') }}
                className="underline underline-offset-2"
              >
                {t('back')}
              </button>

              {resendCountdown > 0 ? (
                <span>
                  {t('resend_in')} {resendCountdown}{t('seconds')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading}
                  className="underline underline-offset-2 disabled:opacity-50"
                  style={{ color: 'var(--primary)' }}
                >
                  {t('resend')}
                </button>
              )}
            </div>
          </form>
        )}

        {/* ── Done step ── */}
        {step === 'done' && (
          <div className="text-center py-4">
            <span className="text-4xl" aria-hidden="true">✅</span>
            <p
              className="text-sm font-semibold mt-3"
              style={{ color: 'var(--text)' }}
            >
              {t('success')}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
