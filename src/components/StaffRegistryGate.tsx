import React, { useEffect, useState } from 'react'

const STAFF_PASSCODE = import.meta.env.VITE_STAFF_PASSCODE || 'STRATA2026'
const STORAGE_UNLOCKED_KEY = 'strata_staff_unlocked_v1'
const STORAGE_VISIBLE_KEY = 'strata_staff_tab_visible_v1'

export function useStaffTabVisibility() {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const params = new URLSearchParams(window.location.search)
    if (params.get('staff') === '1') {
      localStorage.setItem(STORAGE_VISIBLE_KEY, 'true')
      return true
    }
    if (params.get('staff') === '0') {
      localStorage.removeItem(STORAGE_VISIBLE_KEY)
      localStorage.removeItem(STORAGE_UNLOCKED_KEY)
      return false
    }
    return (
      localStorage.getItem(STORAGE_VISIBLE_KEY) === 'true' ||
      localStorage.getItem(STORAGE_UNLOCKED_KEY) === 'true'
    )
  })

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        setIsVisible((prev) => {
          const next = !prev
          if (next) {
            localStorage.setItem(STORAGE_VISIBLE_KEY, 'true')
          } else {
            localStorage.removeItem(STORAGE_VISIBLE_KEY)
          }
          return next
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return isVisible
}

interface StaffRegistryGateProps {
  onBackToWorkbench?: () => void
  children: (onLock: () => void) => React.ReactNode
}

export default function StaffRegistryGate({
  onBackToWorkbench,
  children,
}: StaffRegistryGateProps) {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem(STORAGE_UNLOCKED_KEY) === 'true'
  })
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [error, setError] = useState('')

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault()
    if (passcode.trim() === STAFF_PASSCODE) {
      localStorage.setItem(STORAGE_UNLOCKED_KEY, 'true')
      localStorage.setItem(STORAGE_VISIBLE_KEY, 'true')
      setIsUnlocked(true)
      setError('')
      setPasscode('')
    } else {
      setError('Invalid staff passcode. Access denied.')
    }
  }

  const handleLock = () => {
    localStorage.removeItem(STORAGE_UNLOCKED_KEY)
    setIsUnlocked(false)
    setPasscode('')
  }

  if (isUnlocked) {
    return <>{children(handleLock)}</>
  }

  return (
    <div className="mx-auto my-12 max-w-md rounded-2xl border border-white/[0.08] bg-[#111114] p-8 shadow-2xl">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-zinc-100">
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-white">
          Staff Only — FAA Registry
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          Enter the internal Strata staff passcode to access the Part 135 aircraft database.
        </p>
      </div>

      <form onSubmit={handleUnlock} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Staff Passcode
          </label>
          <div className="relative">
            <svg
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="7.5" cy="15.5" r="5.5" />
              <path d="m21 2-9.6 9.6" />
              <path d="m15.5 7.5 3 3L22 7l-3-3" />
            </svg>
            <input
              type={showPasscode ? 'text' : 'password'}
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value)
                if (error) setError('')
              }}
              placeholder="Enter passcode..."
              autoFocus
              className="w-full rounded-xl border border-white/10 bg-[#09090B] py-2.5 pl-10 pr-10 text-sm text-white placeholder-zinc-600 focus:border-zinc-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPasscode((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
              aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
            >
              {showPasscode ? (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                  <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                  <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                  <line x1="2" x2="22" y1="2" y2="22" />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="aero-btn w-full rounded-xl bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white"
        >
          Unlock FAA Registry →
        </button>

        {onBackToWorkbench && (
          <button
            type="button"
            onClick={onBackToWorkbench}
            className="aero-btn w-full rounded-xl border border-white/10 bg-[#18181D] px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-[#222229]"
          >
            ← Back to Quote Builder
          </button>
        )}
      </form>
    </div>
  )
}