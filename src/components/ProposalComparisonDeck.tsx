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
  onCopyClientEmail?: () => void
  emailCopied?: boolean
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
  onCopyClientEmail,
  emailCopied,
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
        `Charter Subtotal: ${formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}`,
        `2026 Federal Excise Taxes & Fees: ${formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}`,
        `ALL-IN CLIENT TOTAL: ${formatUsd(option.taxBreakdown.clientGrandTotalUsd)}`,
        ''
      )
    })

    return lines.join('\n')
  }

  const handleCopy = () => {
    if (onCopyClientEmail) {
      onCopyClientEmail()
      return
    }
    if (populatedOptions.length === 0) return
    navigator.clipboard.writeText(buildEmailSummary())
    setCopiedSummary(true)
    setTimeout(() => setCopiedSummary(false), 2000)
  }

  const handleClearAll = () => {
    ;([1, 2, 3] as const).forEach((slotNum) => {
      if (slots[slotNum - 1]) {
        onClearSlot(slotNum)
      }
    })
  }

  const isCopied = Boolean(emailCopied || copiedSummary)

  return (
    <div className="space-y-6 font-sans">
      {/* Clean Header Bar */}
      <div className="bg-black border border-white/15 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 shadow-2xl">
        <div className="space-y-1.5">
          <p className="text-xs text-zinc-500 tabular-nums">
            Compare Jets · {populatedOptions.length} of 3 saved
          </p>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-white">
            Aircraft Comparison
          </h1>
          <p className="text-xs text-zinc-400">
            Review saved options side by side before exporting your client proposal.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">
              Client Name
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => onClientNameChange(e.target.value)}
              placeholder="Enter client name"
              className="w-full sm:w-52 bg-black border border-white/20 px-3.5 py-2 font-sans text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">
              Trip Date
            </label>
            <input
              type="text"
              value={tripDate}
              onChange={(e) => onTripDateChange(e.target.value)}
              placeholder="e.g. January 20, 2027"
              className="w-full sm:w-44 bg-black border border-white/20 px-3.5 py-2 font-sans text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Separated 3-Column Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {([1, 2, 3] as const).map((slotNum) => {
          const option = slots[slotNum - 1]
          const isEditing = activeEditingSlot === slotNum

          if (!option) {
            return (
              <div
                key={slotNum}
                className="bg-black border border-dashed border-white/15 p-7 flex flex-col justify-between min-h-[340px]"
              >
                <div className="space-y-2">
                  <span className="text-xs text-zinc-500 tabular-nums">
                    Option 0{slotNum}
                  </span>
                  <h2 className="text-base font-medium text-zinc-300">
                    Empty Slot
                  </h2>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Go to Quote Builder to configure an aircraft and save it here.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onLoadDemoProposal}
                  className="aero-btn w-full py-2.5 text-xs font-medium text-zinc-300 hover:text-black hover:bg-white border border-white/20"
                >
                  + Add Aircraft
                </button>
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
              className={`bg-black border p-7 flex flex-col justify-between space-y-6 shadow-2xl transition-colors ${
                isEditing ? 'border-white/50' : 'border-white/15'
              }`}
            >
              <div className="space-y-5">
                {/* Card Header + Single Trash Can Icon */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-500 tabular-nums">
                    Option 0{slotNum}
                    {isEditing ? ' · Editing' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onClearSlot(slotNum)}
                    aria-label={`Delete Option 0${slotNum}`}
                    title={`Delete Option 0${slotNum}`}
                    className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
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

                {/* Editable Label */}
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={option.tierLabel}
                    onChange={(e) => onUpdateTierLabel(slotNum, e.target.value)}
                    className="w-full bg-black border border-white/15 px-3 py-1.5 font-sans text-xs font-medium text-white focus:border-white focus:outline-none"
                  />
                </div>

                {/* Main Aircraft Info */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-medium text-white truncate">
                      {option.aircraftType || 'Aircraft TBD'}
                    </h2>
                    <span
                      className={`text-xs shrink-0 ${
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
                          ? 'Verified'
                          : 'Unverified'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {option.tailNumber || 'Tail TBD'} · {option.routeInput || 'Route TBD'} · {option.passengerCount} pax
                  </p>
                  <p className="text-xs text-zinc-500 truncate pt-0.5">
                    {option.operatingPart === 'part_91'
                      ? '14 CFR Part 91 Non-Commercial'
                      : compliance.aircraft
                        ? `${compliance.aircraft.carrierLegalName} (#${compliance.aircraft.certificateDesignator})`
                        : 'Operator unverified'}
                  </p>
                </div>

                {/* Clean Pricing Summary */}
                <div className="border-t border-white/10 pt-4 space-y-2 text-xs">
                  <div className="flex justify-between text-zinc-400">
                    <span>Charter Subtotal</span>
                    <span className="font-sans tabular-nums text-zinc-200">
                      {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>
                      {option.operatingPart === 'part_91'
                        ? 'Commercial FET'
                        : '2026 IRS Taxes'}
                    </span>
                    <span className="font-sans tabular-nums text-zinc-200">
                      {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline border-t border-white/10 pt-3">
                    <span className="font-medium text-zinc-300">
                      All-In Total
                    </span>
                    <span className="font-sans tabular-nums text-2xl font-medium tracking-[-0.02em] text-white">
                      {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLoadSlotToEditor(option)}
                className="aero-btn w-full py-2.5 text-xs font-medium bg-white hover:bg-transparent hover:text-white text-black border border-white"
              >
                Edit Option
              </button>
            </div>
          )
        })}
      </div>

      {/* Simple Bottom Export Bar */}
      <div className="bg-black border border-white/15 px-6 py-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="aero-btn px-4 py-2.5 bg-black hover:bg-white hover:text-black text-zinc-200 border border-white/25 text-xs font-medium"
          >
            ← Back to Quote Builder
          </button>

          {populatedOptions.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs text-zinc-500 hover:text-red-400 transition-colors px-2"
            >
              Clear All
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {populatedOptions.length > 0 && (
            <button
              type="button"
              onClick={handleCopy}
              className="aero-btn px-4 py-2.5 bg-black hover:bg-white hover:text-black text-white border border-white/25 text-xs font-medium"
            >
              {isCopied ? 'Email Copied' : 'Copy Email Summary'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPreview}
            disabled={populatedOptions.length === 0}
            className="aero-btn px-6 py-2.5 bg-white hover:bg-transparent hover:text-white disabled:bg-zinc-900 disabled:text-zinc-600 disabled:border-white/10 text-black border border-white text-xs font-medium"
          >
            Open Client PDF →
          </button>
        </div>
      </div>
    </div>
  )
}