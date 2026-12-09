import { useState } from 'react'
import type { BrokerCapacity, ProposalOption } from '../types/charter'
import { verifyAndBuildPart295Disclosure } from '../utils/part135Lookup'

interface ProposalComparisonDeckProps {
  clientName: string
  onClientNameChange: (value: string) => void
  tripDate: string
  onTripDateChange: (value: string) => void
  slots: Array<ProposalOption | null>
  activeEditingSlot: 1 | 2 | 3 | null
  brokerName: string
  brokerCapacity: BrokerCapacity
  hasCarrierRelationship: boolean
  carriesBrokerLiabilityInsurance: boolean
  brokerLiabilityLimit?: string
  onLoadSlotToEditor: (option: ProposalOption) => void
  onClearSlot: (slotNumber: 1 | 2 | 3) => void
  onUpdateTierLabel: (slotNumber: 1 | 2 | 3, label: string) => void
  onLoadDemoProposal: () => void
  onOpenPreview: () => void
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

export default function ProposalComparisonDeck({
  clientName,
  onClientNameChange,
  tripDate,
  onTripDateChange,
  slots,
  activeEditingSlot,
  brokerName,
  brokerCapacity,
  hasCarrierRelationship,
  carriesBrokerLiabilityInsurance,
  brokerLiabilityLimit,
  onLoadSlotToEditor,
  onClearSlot,
  onUpdateTierLabel,
  onLoadDemoProposal,
  onOpenPreview,
}: ProposalComparisonDeckProps) {
  const [copiedSummary, setCopiedSummary] = useState(false)
  const populatedOptions = slots.filter(Boolean) as ProposalOption[]

  const buildEmailSummary = () => {
    const resolvedClient = clientName.trim() || 'Client'
    const resolvedDate = tripDate.trim() || 'Upcoming Charter'

    const lines = [
      `CHARTER FLIGHT PROPOSAL — ${resolvedClient.toUpperCase()}`,
      `Travel Date: ${resolvedDate}`,
      `Prepared by: ${brokerName || 'Charter Desk'}`,
      '',
    ]

    populatedOptions.forEach((option, index) => {
      const compliance = verifyAndBuildPart295Disclosure({
        tailNumber: option.tailNumber,
        operatingPart: option.operatingPart,
        brokerCompanyName: brokerName,
        brokerCapacity,
        hasCarrierRelationship,
        carriesBrokerLiabilityInsurance,
        brokerLiabilityLimit,
        quotedTotalUsd: option.taxBreakdown.clientGrandTotalUsd,
        taxesIncluded: true,
      })

      const carrierSummary =
        option.operatingPart === 'part_91'
          ? '14 CFR Part 91 Non-Commercial Operation'
          : compliance.aircraft
            ? `${compliance.aircraft.carrierLegalName} (Part 135 Cert #${compliance.aircraft.certificateDesignator})`
            : '14 CFR Part 135 Charter Operator'

      lines.push(
        `OPTION 0${index + 1} — ${option.tierLabel.toUpperCase()}`,
        `Aircraft: ${option.aircraftType || 'TBD'} (Tail ${option.tailNumber || 'TBD'})`,
        `Routing: ${option.routeInput || 'TBD'} · ${option.passengerCount} Passengers`,
        `Direct Air Carrier: ${carrierSummary}`,
        `Charter / Trip Subtotal: ${formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}`,
        `2026 Federal Excise Taxes & Fees: ${formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}`,
        `ALL-IN CLIENT TOTAL: ${formatUsd(option.taxBreakdown.clientGrandTotalUsd)}`,
        ''
      )
    })

    lines.push(
      'All commercial Part 135 options include mandatory 2026 IRS Federal Excise Tax (7.5%) and domestic segment fees ($5.30/pax/segment) or international arrival/departure taxes ($23.40/pax) in compliance with 14 CFR § 295.24.'
    )

    return lines.join('\n')
  }

  const handleCopySummary = () => {
    if (populatedOptions.length === 0) return
    navigator.clipboard.writeText(buildEmailSummary())
    setCopiedSummary(true)
    setTimeout(() => setCopiedSummary(false), 2000)
  }

  const handleClearAllSlots = () => {
    ;([1, 2, 3] as const).forEach((slotNum) => {
      if (slots[slotNum - 1]) {
        onClearSlot(slotNum)
      }
    })
  }

  return (
    <section className="bg-black border border-white/15 p-6 sm:p-8 space-y-6 shadow-2xl">
      {/* Header & Client Info */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 border-b border-white/10 pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-zinc-500">
              Client proposal deck
            </span>
            <span className="font-mono text-xs text-white">
              {populatedOptions.length}/3 options saved
            </span>
          </div>
          <h2 className="text-lg font-medium text-white">
            Side-by-side aircraft comparison
          </h2>
          <p className="text-xs text-zinc-400">
            Compare aircraft options, edit tier labels, remove unwanted options, or generate the client PDF.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Client / Passenger Name
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => onClientNameChange(e.target.value)}
              placeholder="Enter client name"
              className="w-full sm:w-48 bg-black border border-white/15 px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Trip Date
            </label>
            <input
              type="text"
              value={tripDate}
              onChange={(e) => onTripDateChange(e.target.value)}
              placeholder="Enter travel date"
              className="w-full sm:w-44 bg-black border border-white/15 px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="aero-btn text-xs font-medium px-3.5 py-2 bg-black hover:bg-white hover:text-black text-zinc-300 border border-white/25"
          >
            + Add Aircraft in Quote Builder
          </button>

          {populatedOptions.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopySummary}
                className="aero-btn text-xs font-medium px-3.5 py-2 bg-black hover:bg-white hover:text-black text-zinc-300 border border-white/25"
              >
                {copiedSummary ? 'Copied to Clipboard ✓' : 'Copy Email Summary'}
              </button>

              <button
                type="button"
                onClick={handleClearAllSlots}
                className="aero-btn text-xs font-medium px-3.5 py-2 bg-black hover:bg-red-500/15 text-zinc-400 hover:text-red-300 border border-white/15 hover:border-red-500/40"
              >
                Clear All
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenPreview}
          disabled={populatedOptions.length === 0}
          className="aero-btn text-xs font-medium px-5 py-2.5 bg-white hover:bg-transparent hover:text-white disabled:bg-zinc-900 disabled:text-zinc-600 disabled:border-white/10 text-black border border-white"
        >
          Preview Client PDF ({populatedOptions.length}) →
        </button>
      </div>

      {/* 3-Column Comparison Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {([1, 2, 3] as const).map((slotNum) => {
          const option = slots[slotNum - 1]
          const isEditingThis = activeEditingSlot === slotNum

          if (!option) {
            return (
              <div
                key={slotNum}
                className="bg-black border border-dashed border-white/15 p-6 flex flex-col justify-between min-h-[290px]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-zinc-500">
                      Option 0{slotNum}
                    </span>
                    <span className="text-xs text-zinc-600">Empty</span>
                  </div>
                  <p className="text-sm font-medium text-zinc-300">
                    No aircraft saved in Option 0{slotNum}
                  </p>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Configure an aircraft in the Quote Builder and click{' '}
                    <span className="text-zinc-300 font-medium">
                      Option 0{slotNum}
                    </span>{' '}
                    to add it here.
                  </p>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={onLoadDemoProposal}
                    className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                  >
                    + Add aircraft in Quote Builder
                  </button>
                </div>
              </div>
            )
          }

          const compliance = verifyAndBuildPart295Disclosure({
            tailNumber: option.tailNumber,
            operatingPart: option.operatingPart,
            brokerCompanyName: brokerName,
            brokerCapacity,
            hasCarrierRelationship,
            carriesBrokerLiabilityInsurance,
            brokerLiabilityLimit,
            quotedTotalUsd: option.taxBreakdown.clientGrandTotalUsd,
            taxesIncluded: true,
          })

          return (
            <div
              key={slotNum}
              className={`bg-black border p-6 flex flex-col justify-between space-y-5 transition-colors ${
                isEditingThis ? 'border-white/50' : 'border-white/15'
              }`}
            >
              <div className="space-y-4">
                {/* Top Slot Header with Single Trash Can Icon */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-zinc-400">
                    Option 0{slotNum}
                    {isEditingThis ? ' · Active' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onClearSlot(slotNum)}
                    aria-label={`Delete Option 0${slotNum}`}
                    title={`Delete Option 0${slotNum}`}
                    className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/30 transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-4 h-4"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      <line x1="10" x2="10" y1="11" y2="17" />
                      <line x1="14" x2="14" y1="11" y2="17" />
                    </svg>
                  </button>
                </div>

                {/* Editable Tier Title */}
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">
                    Option Label
                  </label>
                  <input
                    type="text"
                    value={option.tierLabel}
                    onChange={(e) =>
                      onUpdateTierLabel(slotNum, e.target.value)
                    }
                    className="w-full bg-black border border-white/15 px-3 py-1.5 text-xs font-medium text-white focus:border-white focus:outline-none"
                  />
                </div>

                {/* Aircraft & Tail */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-white">
                      {option.tailNumber || 'TAIL TBD'}
                    </span>
                    <span
                      className={`text-xs ${
                        option.operatingPart === 'part_91'
                          ? 'text-zinc-400'
                          : compliance.isVerifiedPart135
                            ? 'text-emerald-400'
                            : 'text-red-400'
                      }`}
                    >
                      {option.operatingPart === 'part_91'
                        ? 'Part 91'
                        : compliance.isVerifiedPart135
                          ? 'Part 135 Verified'
                          : 'Unverified'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-200">
                    {option.aircraftType || 'Aircraft Model TBD'}
                  </p>
                  <p className="font-mono text-xs text-zinc-400">
                    {option.routeInput || 'Route TBD'} · {option.passengerCount} pax
                  </p>
                </div>

                {/* Carrier Info */}
                <div className="border-l border-white/15 pl-3 py-0.5 text-xs">
                  {option.operatingPart === 'part_91' ? (
                    <span className="text-zinc-300">
                      14 CFR Part 91 Non-Commercial
                    </span>
                  ) : compliance.aircraft ? (
                    <div className="space-y-0.5">
                      <p className="font-medium text-zinc-200">
                        {compliance.aircraft.carrierLegalName}
                      </p>
                      <p className="font-mono text-zinc-500">
                        Cert #{compliance.aircraft.certificateDesignator}
                        {compliance.aircraft.maxPassengers
                          ? ` · ${compliance.aircraft.maxPassengers} pax`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <span className="text-red-400">
                      Operator certificate unverified
                    </span>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="border-t border-white/10 pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-zinc-400">
                    <span>Charter Subtotal</span>
                    <span className="font-mono text-zinc-200">
                      {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>
                      {option.operatingPart === 'part_91'
                        ? 'Commercial FET'
                        : '2026 IRS Taxes'}
                    </span>
                    <span className="font-mono text-zinc-200">
                      {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline border-t border-white/10 pt-2">
                    <span className="font-medium text-zinc-300">
                      Client Total
                    </span>
                    <span className="font-mono text-lg font-medium text-white">
                      {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Footer Action */}
              <div className="pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => onLoadSlotToEditor(option)}
                  className="aero-btn w-full text-xs font-medium py-2 px-3 bg-white hover:bg-transparent hover:text-white text-black border border-white"
                >
                  Edit in Quote Builder
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}