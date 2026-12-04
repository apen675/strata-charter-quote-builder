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
  brokerLiabilityLimit: string
  onLoadSlotToEditor: (option: ProposalOption) => void
  onClearSlot: (slotNumber: 1 | 2 | 3) => void
  onUpdateTierLabel: (slotNumber: 1 | 2 | 3, label: string) => void
  onLoadDemoProposal: () => void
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
}: ProposalComparisonDeckProps) {
  const [copiedAll, setCopiedAll] = useState(false)
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null)

  const populatedSlots = slots.filter(
    (item): item is ProposalOption => item !== null
  )

  const buildOptionCompliance = (option: ProposalOption) =>
    verifyAndBuildPart295Disclosure({
      tailNumber: option.tailNumber,
      brokerCompanyName: brokerName,
      brokerCapacity,
      hasCarrierRelationship,
      carriesBrokerLiabilityInsurance,
      brokerLiabilityLimit,
      quotedTotalUsd: option.taxBreakdown.clientGrandTotalUsd,
      taxesIncluded: true,
    })

  const handleCopySingleOption = (option: ProposalOption) => {
    const compliance = buildOptionCompliance(option)
    const text = [
      `OPTION ${option.slotNumber} — ${option.tierLabel.toUpperCase()}`,
      `Aircraft: ${option.aircraftType || 'TBD'} (${option.tailNumber || 'Tail TBD'})`,
      `Routing: ${option.routeInput || 'TBD'} | Passengers: ${option.passengerCount}`,
      `Charter & Broker Service Subtotal: ${formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}`,
      `2026 Federal Excise Taxes & Fees: ${formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}`,
      `All-In Client Total: ${formatUsd(option.taxBreakdown.clientGrandTotalUsd)}`,
      '',
      compliance.disclosureText,
    ].join('\n')

    navigator.clipboard.writeText(text)
    setCopiedSlot(option.slotNumber)
    setTimeout(() => setCopiedSlot(null), 2000)
  }

  const handleCopyFullProposal = () => {
    if (populatedSlots.length === 0) return

    const headerLines = [
      `PRIVATE AIR CHARTER PROPOSAL — ${brokerName.toUpperCase()}`,
      `Prepared for: ${clientName.trim() || 'Valued Client'}`,
      `Target Departure Date: ${tripDate.trim() || 'Flexible / Upon Confirmation'}`,
      '====================================================================',
    ]

    const optionBlocks = populatedSlots.map((option) => {
      const compliance = buildOptionCompliance(option)
      return [
        `OPTION ${option.slotNumber}: ${option.tierLabel}`,
        `• Aircraft: ${option.aircraftType || 'Aircraft TBD'} (Tail: ${option.tailNumber || 'TBD'})`,
        `• Routing: ${option.routeInput || 'Route TBD'} (${option.passengerCount} Passengers)`,
        `• Charter Subtotal: ${formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}`,
        `• 2026 IRS Taxes & Segment Fees: ${formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}`,
        `• TOTAL ALL-IN PRICE: ${formatUsd(option.taxBreakdown.clientGrandTotalUsd)}`,
        '',
        compliance.disclosureText,
        '--------------------------------------------------------------------',
      ].join('\n')
    })

    navigator.clipboard.writeText([...headerLines, '', ...optionBlocks].join('\n'))
    setCopiedAll(true)
    setTimeout(() => setCopiedAll(false), 2500)
  }

  return (
    <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            4. Client 3-Option Side-by-Side Proposal Deck
          </h2>
          <p className="text-xs text-slate-500">
            Save up to three vetted aircraft options above, compare pricing and safety ratings side by side, and copy the complete client proposal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="text-xs font-semibold px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300"
          >
            Load 3-Option Demo Fleet
          </button>
          <button
            type="button"
            disabled={populatedSlots.length === 0}
            onClick={handleCopyFullProposal}
            className="text-xs font-semibold px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white shadow-sm"
          >
            {copiedAll
              ? 'Copied Full Proposal!'
              : `Copy Full Proposal (${populatedSlots.length}/3 Options)`}
          </button>
        </div>
      </div>

      {/* Proposal Header Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Client / Principal Name
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => onClientNameChange(e.target.value)}
            placeholder="e.g., Meridian Capital Partners"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Target Trip Date(s)
          </label>
          <input
            type="text"
            value={tripDate}
            onChange={(e) => onTripDateChange(e.target.value)}
            placeholder="e.g., Dec 19, 2026"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* 3-Column Comparison Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {([1, 2, 3] as const).map((slotNum) => {
          const option = slots[slotNum - 1]
          const isEditing = activeEditingSlot === slotNum

          if (!option) {
            return (
              <div
                key={slotNum}
                className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 flex flex-col items-center justify-center text-center min-h-[300px]"
              >
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Option {slotNum} Slot Empty
                </span>
                <p className="mt-2 text-xs text-slate-500 max-w-[220px]">
                  Configure an aircraft in the workspace above and click{' '}
                  <span className="font-semibold text-slate-700">
                    Save to Option {slotNum}
                  </span>
                  .
                </p>
              </div>
            )
          }

          const compliance = buildOptionCompliance(option)

          return (
            <div
              key={slotNum}
              className={`rounded-xl border p-5 flex flex-col justify-between space-y-4 transition ${
                isEditing
                  ? 'border-blue-600 ring-2 ring-blue-100 bg-blue-50/20'
                  : 'border-slate-200 bg-white shadow-sm'
              }`}
            >
              <div className="space-y-3">
                {/* Slot Header & Editable Tier Label */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-slate-900 text-white">
                    Option {slotNum}
                  </span>
                  {isEditing && (
                    <span className="text-xs font-semibold text-blue-700">
                      Editing in Workspace
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  value={option.tierLabel}
                  onChange={(e) => onUpdateTierLabel(slotNum, e.target.value)}
                  className="w-full rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
                />

                {/* Aircraft & Tail */}
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {option.aircraftType || 'Aircraft Model TBD'}
                  </h3>
                  <p className="text-xs font-mono text-slate-600 mt-0.5">
                    Tail: {option.tailNumber || 'TBD'} • {option.routeInput || 'Route TBD'}
                  </p>
                </div>

                {/* Part 135 & Safety Status */}
                {compliance.isVerifiedPart135 && compliance.aircraft ? (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs">
                    <div className="flex items-center justify-between font-semibold text-emerald-900">
                      <span>Part 135 Verified</span>
                      <span>{compliance.aircraft.safetyRating}</span>
                    </div>
                    <p className="text-emerald-800 mt-0.5 truncate">
                      {compliance.aircraft.carrierLegalName}
                    </p>
                    <p className="text-emerald-700 text-[11px]">
                      Cert #{compliance.aircraft.certificateDesignator} • Up to{' '}
                      {compliance.aircraft.maxPassengers} pax
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-900">
                    <span className="font-bold uppercase tracking-wide text-[11px] text-red-800 block">
                      Unverified Part 135 Tail
                    </span>
                    Verify air carrier certificate before sending quote.
                  </div>
                )}

                {/* Pricing Ledger */}
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Charter + Broker Fee</span>
                    <span className="font-mono">
                      {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>2026 IRS Taxes &amp; Fees</span>
                    <span className="font-mono">
                      {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-1.5">
                    <span>Client All-In Total</span>
                    <span className="font-mono text-blue-700">
                      {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadSlotToEditor(option)}
                    className="text-xs font-semibold py-1.5 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                  >
                    Edit Option
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearSlot(slotNum)}
                    className="text-xs font-semibold py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200"
                  >
                    Clear Slot
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopySingleOption(option)}
                  className="w-full text-xs font-semibold py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white"
                >
                  {copiedSlot === slotNum
                    ? 'Copied Option + 295 Disclosure!'
                    : 'Copy Option + § 295.24 Disclosure'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}