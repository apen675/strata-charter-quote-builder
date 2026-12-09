import { useState } from 'react'
import type { BrokerCapacity, ProposalOption } from '../types/charter'

export interface SavedQuoteRecord {
  id: string
  savedAt: string
  clientName: string
  tripDate: string
  brokerName: string
  brokerContact: string
  capacity: BrokerCapacity
  hasRelationship: boolean
  carriesInsurance: boolean
  insuranceLimit: string
  slots: Array<ProposalOption | null>
}

interface QuoteHistoryPageProps {
  savedQuotes: SavedQuoteRecord[]
  activeQuoteId: string | null
  onLoadQuote: (record: SavedQuoteRecord) => void
  onDeleteSelected: (ids: string[]) => void
  onClearAll: () => void
  onStartNewQuote: () => void
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

export default function QuoteHistoryPage({
  savedQuotes,
  activeQuoteId,
  onLoadQuote,
  onDeleteSelected,
  onClearAll,
  onStartNewQuote,
}: QuoteHistoryPageProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  const filteredQuotes = savedQuotes.filter((item) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    const activeOpts = item.slots.filter(Boolean) as ProposalOption[]
    const haystack = [
      item.clientName,
      item.tripDate,
      ...activeOpts.map((o) => `${o.tailNumber} ${o.aircraftType} ${o.routeInput}`),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })

  const allFilteredSelected =
    filteredQuotes.length > 0 &&
    filteredQuotes.every((item) => selectedIds.includes(item.id))

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
    setConfirmClearAll(false)
  }

  const handleToggleSelectAll = () => {
    setConfirmClearAll(false)
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredQuotes.map((q) => q.id))
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)))
    } else {
      const merged = new Set([
        ...selectedIds,
        ...filteredQuotes.map((q) => q.id),
      ])
      setSelectedIds(Array.from(merged))
    }
  }

  const handleDeleteChecked = () => {
    if (selectedIds.length === 0) return
    onDeleteSelected(selectedIds)
    setSelectedIds([])
    setConfirmClearAll(false)
  }

  const handleClearAllClick = () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true)
      return
    }
    onClearAll()
    setSelectedIds([])
    setConfirmClearAll(false)
  }

  return (
    <div className="view-transition space-y-6">
      {/* Top Page Header */}
      <div className="bg-black border border-white/15 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-zinc-500">
              Local browser vault
            </span>
            <span className="font-mono text-xs text-white">
              {savedQuotes.length} saved proposal{savedQuotes.length === 1 ? '' : 's'}
            </span>
          </div>
          <h1 className="text-2xl font-medium tracking-[-0.025em] text-white">
            Saved Client Proposals &amp; Quote History
          </h1>
          <p className="text-xs text-zinc-400">
            Reload a previous client proposal, select specific quotes to remove, or clear your local history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartNewQuote}
            className="aero-btn px-4 py-2.5 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
          >
            + New Blank Quote
          </button>
        </div>
      </div>

      {/* Selection, Search & Clear History Toolbar */}
      {savedQuotes.length > 0 && (
        <div className="bg-black border border-white/15 px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="aero-btn px-3.5 py-2 bg-black hover:bg-white hover:text-black text-zinc-200 border border-white/25 text-xs font-medium"
            >
              {allFilteredSelected
                ? 'Deselect All'
                : `Select All (${filteredQuotes.length})`}
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleDeleteChecked}
                className="aero-btn px-3.5 py-2 bg-red-500/15 hover:bg-red-500 hover:text-white text-red-300 border border-red-500/40 text-xs font-medium"
              >
                Delete Selected ({selectedIds.length})
              </button>
            )}

            <button
              type="button"
              onClick={handleClearAllClick}
              onBlur={() => setConfirmClearAll(false)}
              className={`aero-btn px-3.5 py-2 border text-xs font-medium ${
                confirmClearAll
                  ? 'bg-red-600 text-white border-red-500'
                  : 'bg-black hover:bg-red-500/15 text-zinc-400 hover:text-red-300 border-white/15 hover:border-red-500/40'
              }`}
            >
              {confirmClearAll
                ? 'Click Again to Confirm Clear All'
                : 'Clear History'}
            </button>
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by client, tail, route, or date..."
            className="w-full md:w-72 bg-black border border-white/20 px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
          />
        </div>
      )}

      {/* Saved Proposals Grid */}
      {savedQuotes.length === 0 ? (
        <div className="bg-black border border-white/15 p-10 sm:p-14 text-center space-y-4">
          <span className="font-mono text-xs text-zinc-500">
            History Vault Empty
          </span>
          <h2 className="text-lg font-medium text-white">
            No saved proposals in your browser history
          </h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
            Whenever you save an aircraft to Option 01, 02, or 03 in the Quote Builder, the proposal automatically saves here so you can reopen or export it anytime.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onStartNewQuote}
              className="aero-btn px-5 py-2.5 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
            >
              Start a Quote →
            </button>
          </div>
        </div>
      ) : filteredQuotes.length === 0 ? (
        <div className="bg-black border border-white/15 p-8 text-center text-xs text-zinc-400">
          No saved quotes match "{searchQuery}".
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredQuotes.map((item) => {
            const activeOpts = item.slots.filter(Boolean) as ProposalOption[]
            const isSelected = selectedIds.includes(item.id)
            const isActive = item.id === activeQuoteId
            const lowestTotal =
              activeOpts.length > 0
                ? Math.min(
                    ...activeOpts.map((o) => o.taxBreakdown.clientGrandTotalUsd)
                  )
                : 0

            return (
              <div
                key={item.id}
                className={`bg-black border p-6 flex flex-col justify-between space-y-5 transition-colors ${
                  isSelected
                    ? 'border-red-400/70 bg-red-500/[0.04]'
                    : isActive
                      ? 'border-white/50'
                      : 'border-white/15'
                }`}
              >
                <div className="space-y-4">
                  {/* Card Top Bar with Selection Checkbox */}
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(item.id)}
                        className="w-4 h-4 accent-white bg-black border-white/30 cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-zinc-400">
                        {isSelected ? 'Selected' : 'Select'}
                      </span>
                    </label>

                    <span className="font-mono text-[11px] text-zinc-500">
                      {item.savedAt}
                      {isActive ? ' · Current' : ''}
                    </span>
                  </div>

                  {/* Client & Trip Info */}
                  <div className="space-y-1">
                    <h3 className="text-base font-medium text-white truncate">
                      {item.clientName}
                    </h3>
                    <p className="font-mono text-xs text-zinc-400">
                      {item.tripDate} · {activeOpts.length}/3 option
                      {activeOpts.length === 1 ? '' : 's'}
                    </p>
                  </div>

                  {/* Saved Aircraft List */}
                  <div className="border-t border-white/10 pt-3 space-y-2 text-xs">
                    {activeOpts.map((opt, idx) => (
                      <div
                        key={opt.slotNumber}
                        className="flex items-center justify-between gap-2 text-zinc-300"
                      >
                        <span className="truncate">
                          <span className="font-mono text-zinc-500">
                            0{idx + 1}
                          </span>{' '}
                          {opt.tailNumber || 'TBD'} ·{' '}
                          {opt.aircraftType || 'Aircraft'}
                        </span>
                        <span className="font-mono text-zinc-400 shrink-0">
                          {opt.routeInput || 'Route TBD'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                      {activeOpts.length > 1 ? 'Starting From' : 'All-In Total'}
                    </span>
                    <span className="font-mono text-sm font-medium text-white">
                      {formatUsd(lowestTotal)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLoadQuote(item)}
                    className="aero-btn px-4 py-2 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
                  >
                    Open Proposal →
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}