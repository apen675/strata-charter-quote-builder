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

  // Global Ctrl+K / Cmd+K shortcut to pop open the search modal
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

  // Auto-focus the search input whenever the modal opens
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
      {/* Top Header Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="aero-btn bg-[#111114] hover:bg-[#18181C] border border-[#2E2E34] hover:border-zinc-500 px-3.5 py-1.5 flex items-center gap-3 text-xs text-zinc-300"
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
          Search FAA Fleet ({totalAircraftCount.toLocaleString()})...
        </span>
        <kbd className="hidden sm:inline-block text-[10px] font-medium tracking-wider text-zinc-500 bg-[#09090B] border border-[#26262B] px-1.5 py-0.5">
          Ctrl K
        </kbd>
      </button>

      {/* Centered Spotlight Search Modal */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#111114] border border-[#3F3F46] shadow-2xl overflow-hidden"
          >
            {/* Large Search Bar Header */}
            <div className="relative flex items-center border-b border-[#26262B] bg-[#09090B]">
              <svg
                className="w-5 h-5 text-zinc-400 ml-4 shrink-0"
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
                placeholder="Type tail number (N128BC), operator (Makers Air), or jet model..."
                className="w-full bg-transparent px-3.5 py-4 text-sm sm:text-base text-white placeholder-zinc-500 focus:outline-none"
              />

              {query && (
                <button
                  type="button"
                  onClick={() => runSearch('')}
                  className="text-xs text-zinc-400 hover:text-white px-2.5 py-1 mr-1"
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="mr-3 text-[11px] font-medium uppercase tracking-wider text-zinc-400 hover:text-white bg-[#18181C] border border-[#2E2E34] px-2.5 py-1"
              >
                Esc
              </button>
            </div>

            {/* Modal Body: Quick Chips or Instant Results */}
            {!query.trim() ? (
              <div className="p-5 space-y-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                  Quick Search · {totalAircraftCount.toLocaleString()} Verified Part 135 Tails Indexed
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SEARCH_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => runSearch(chip)}
                      className="aero-btn text-xs font-medium px-3 py-1.5 bg-[#18181C] hover:bg-[#222228] text-zinc-200 border border-[#2E2E34]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-zinc-500 pt-1">
                  Tip: Combine terms like <span className="text-zinc-300">Phenom FXE</span> or{' '}
                  <span className="text-zinc-300">Challenger 350</span> to narrow results, then press Enter to load into your quote.
                </p>
              </div>
            ) : results.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-1">
                <p className="text-sm font-medium text-zinc-200">
                  No matching aircraft or Part 135 operator found
                </p>
                <p className="text-xs text-zinc-500">
                  No results for “{query}” — if this is a private owner or dry-lease aircraft, switch Section 02 to Part 91 mode.
                </p>
              </div>
            ) : (
              <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#26262B]">
                {results.map((record, index) => {
                  const isActive = index === highlightedIndex
                  return (
                    <button
                      key={record.tailNumber}
                      type="button"
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelect(record)}
                      className={`w-full text-left px-5 py-3.5 transition-colors flex items-center justify-between gap-4 ${
                        isActive ? 'bg-[#1C1C22]' : 'hover:bg-[#18181C]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-semibold tracking-wider text-white">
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

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-[0.12em] px-2.5 py-0.5 border ${
                            record.operatingPart === 'part_91'
                              ? 'bg-zinc-800 text-zinc-300 border-zinc-700'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          }`}
                        >
                          {record.operatingPart === 'part_91'
                            ? 'Part 91'
                            : `Part 135 · ${record.homeBaseIcao || 'USA'}`}
                        </span>
                        <span className="text-[11px] text-zinc-500">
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