import { useEffect, useRef, useState } from 'react'
import type { Part135AircraftRecord } from '../types/charter'
import { searchActiveFleet } from '../utils/part135Lookup'

interface FleetSearchBarProps {
  totalAircraftCount: number
  onSelectAircraft: (record: Part135AircraftRecord) => void
}

const QUICK_SEARCH_CHIPS = [
  'Phenom 300',
  'Citation XLS',
  'Challenger 350',
  'Gulfstream',
  'King Air 350',
  'PC-12',
]

export default function FleetSearchBar({
  totalAircraftCount,
  onSelectAircraft,
}: FleetSearchBarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Part135AircraftRecord[]>([])
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsOpen((prev) => !prev)
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault()
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [isOpen])

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      }, 10)
    }
  }, [isOpen])

  const runSearch = (nextValue: string) => {
    setQuery(nextValue)
    setHighlightedIndex(0)
    if (!nextValue.trim()) {
      setResults([])
      return
    }
    setResults(searchActiveFleet(nextValue, 15))
  }

  const handleSelect = (record: Part135AircraftRecord) => {
    onSelectAircraft(record)
    setIsOpen(false)
  }

  const handleModalKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightedIndex((prev) => (prev + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightedIndex((prev) => (prev - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const chosen = results[highlightedIndex]
      if (chosen) {
        handleSelect(chosen)
      }
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="aero-btn rounded-xl bg-[#141418] hover:bg-[#1B1B20] border border-white/10 hover:border-white/20 px-4 py-2 flex items-center gap-3 text-xs text-zinc-300 transition-colors"
      >
        <svg
          className="w-3.5 h-3.5 text-zinc-400 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <span className="truncate">
          Search FAA Fleet ({totalAircraftCount.toLocaleString()} aircraft)...
        </span>
        <kbd className="hidden sm:inline-block rounded-md text-[11px] font-medium text-zinc-400 bg-[#09090B] border border-white/10 px-2 py-0.5">
          Ctrl K
        </kbd>
      </button>

      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-[#111114] border border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="relative flex items-center border-b border-white/10 bg-[#0B0B0E]">
              <svg
                className="w-5 h-5 text-zinc-400 ml-5 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>

              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => runSearch(e.target.value)}
                onKeyDown={handleModalKeyDown}
                placeholder="Search by tail number (N128BC), operator (Makers Air), or jet model..."
                className="w-full bg-transparent px-4 py-4 text-sm sm:text-base text-white placeholder-zinc-500 focus:outline-none"
              />

              {query && (
                <button
                  type="button"
                  onClick={() => runSearch('')}
                  className="text-xs text-zinc-400 hover:text-white px-3 py-1.5 mr-1"
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="mr-4 rounded-lg text-xs font-medium text-zinc-400 hover:text-white bg-[#18181D] border border-white/10 px-2.5 py-1"
              >
                Esc
              </button>
            </div>

            {!query.trim() ? (
              <div className="p-6 sm:p-7 space-y-4">
                <p className="text-xs font-medium text-zinc-400">
                  Popular Aircraft · {totalAircraftCount.toLocaleString()} Verified Part 135 Tails Indexed
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SEARCH_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => runSearch(chip)}
                      className="aero-btn rounded-xl text-xs font-medium px-3.5 py-2 bg-[#18181D] hover:bg-[#222229] text-zinc-200 border border-white/10"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-zinc-500 pt-1 leading-relaxed">
                  Combine words like <span className="text-zinc-300">Phenom FXE</span> or{' '}
                  <span className="text-zinc-300">Challenger 350</span> to narrow results, then press Enter to load the aircraft into your quote.
                </p>
              </div>
            ) : results.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-1.5">
                <p className="text-sm font-medium text-zinc-200">
                  No matching aircraft or Part 135 operator found
                </p>
                <p className="text-xs text-zinc-500">
                  No results for &ldquo;{query}&rdquo;. If this is a private owner or dry-lease aircraft, switch Operating Authority to Part 91.
                </p>
              </div>
            ) : (
              <div className="max-h-[55vh] overflow-y-auto divide-y divide-white/[0.06]">
                {results.map((record, index) => {
                  const isActive = index === highlightedIndex
                  return (
                    <button
                      key={record.tailNumber}
                      type="button"
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelect(record)}
                      className={`w-full text-left px-6 py-4 transition-colors flex items-center justify-between gap-4 ${
                        isActive ? 'bg-[#1A1A20]' : 'hover:bg-[#16161B]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-semibold text-white">
                            {record.tailNumber}
                          </span>
                          <span className="text-xs font-medium text-zinc-200 truncate">
                            {record.aircraftType}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 truncate mt-1">
                          {record.carrierLegalName} · Cert #{record.certificateDesignator}
                          {record.fsdo ? ` · ${record.fsdo}` : ''}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1.5">
                        <span
                          className={`rounded-full text-[11px] font-medium px-3 py-0.5 border ${
                            record.operatingPart === 'part_91'
                              ? 'bg-zinc-800 text-zinc-300 border-white/10'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                          }`}
                        >
                          {record.operatingPart === 'part_91'
                            ? 'Part 91'
                            : `Part 135 · ${record.homeBaseIcao || 'USA'}`}
                        </span>
                        <span className="text-xs text-zinc-500">
                          {record.cabinClass} · {record.maxPassengers} pax
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}