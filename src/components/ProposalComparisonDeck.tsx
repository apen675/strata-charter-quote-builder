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
  const [copiedAll, setCopiedAll] = useState(false)
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null)

  const populatedSlots = slots.filter(
    (item): item is ProposalOption => item !== null
  )

  const buildOptionCompliance = (option: ProposalOption) =>
    verifyAndBuildPart295Disclosure({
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

  const handleCopySingleOption = (option: ProposalOption) => {
    const compliance = buildOptionCompliance(option)
    const regTag =
      option.operatingPart === 'part_91'
        ? '14 CFR Part 91 (Owner / Dry Lease)'
        : '14 CFR Part 135 Commercial Charter'

    const text = [
      `OPTION ${option.slotNumber} — ${option.tierLabel.toUpperCase()} [${regTag}]`,
      `Aircraft: ${option.aircraftType || 'TBD'} (${option.tailNumber || 'Tail TBD'})`,
      `Routing: ${option.routeInput || 'TBD'} | Passengers: ${option.passengerCount}`,
      `Charter / Trip Subtotal: ${formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}`,
      `2026 Federal Excise Taxes & Fees: ${formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}`,
      `All-In Total: ${formatUsd(option.taxBreakdown.clientGrandTotalUsd)}`,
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
      `PRIVATE AVIATION PROPOSAL — ${brokerName.toUpperCase()}`,
      `Prepared for: ${clientName.trim() || 'Valued Client'}`,
      `Target Departure Date: ${tripDate.trim() || 'Flexible / Upon Confirmation'}`,
      '====================================================================',
    ]

    const optionBlocks = populatedSlots.map((option) => {
      const compliance = buildOptionCompliance(option)
      const regTag =
        option.operatingPart === 'part_91'
          ? '14 CFR Part 91 (Owner / Dry Lease)'
          : '14 CFR Part 135 Commercial Charter'

      return [
        `OPTION ${option.slotNumber}: ${option.tierLabel} (${regTag})`,
        `• Aircraft: ${option.aircraftType || 'Aircraft TBD'} (Tail: ${option.tailNumber || 'TBD'})`,
        `• Routing: ${option.routeInput || 'Route TBD'} (${option.passengerCount} Passengers)`,
        `• Subtotal: ${formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}`,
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
    <section className="bg-[#111114] border border-[#26262B] p-6 md:p-7 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-[#26262B] pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-400">
            04 · Proposal Matrix · {populatedSlots.length}/3 Active
          </p>
          <h2 className="font-display mt-1 text-2xl font-semibold tracking-[-0.02em] text-white">
            Client Fleet Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="aero-btn text-xs font-medium px-3.5 py-2 bg-[#18181C] hover:bg-[#222228] text-zinc-300 border border-[#2E2E34]"
          >
            Load Sample Fleet
          </button>
          <button
            type="button"
            disabled={populatedSlots.length === 0}
            onClick={handleCopyFullProposal}
            className="aero-btn text-xs font-medium px-4 py-2 bg-[#18181C] hover:bg-[#222228] disabled:bg-[#141417] disabled:text-zinc-600 text-zinc-100 border border-[#2E2E34]"
          >
            {copiedAll
              ? 'Copied Proposal'
              : `Copy Email Text (${populatedSlots.length}/3)`}
          </button>
          <button
            type="button"
            disabled={populatedSlots.length === 0}
            onClick={onOpenPreview}
            className="aero-btn text-xs font-semibold px-4 py-2 bg-zinc-100 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-600 text-zinc-950"
          >
            Export Client PDF →
          </button>
        </div>
      </div>

      {/* Proposal Header Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#09090B] p-4 border border-[#26262B]">
        <div>
          <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
            Client / Principal Name
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => onClientNameChange(e.target.value)}
            placeholder="Meridian Capital Partners"
            className="mt-1.5 w-full bg-[#111114] border border-[#2E2E34] px-3.5 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
            Target Departure Date
          </label>
          <input
            type="text"
            value={tripDate}
            onChange={(e) => onTripDateChange(e.target.value)}
            placeholder="December 19, 2026"
            className="mt-1.5 w-full bg-[#111114] border border-[#2E2E34] px-3.5 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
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
                className="border border-dashed border-[#2E2E34] bg-[#09090B]/60 p-6 flex flex-col items-center justify-center text-center min-h-[320px]"
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">
                  Slot 0{slotNum} · Open
                </span>
                <p className="mt-2.5 text-xs text-zinc-400 max-w-[210px] leading-relaxed">
                  Configure an aircraft above and select{' '}
                  <span className="font-semibold text-zinc-200">
                    Save Option 0{slotNum}
                  </span>
                  .
                </p>
              </div>
            )
          }

          const compliance = buildOptionCompliance(option)
          const isRecommended =
            option.tierLabel.toLowerCase().includes('recommended') ||
            (populatedSlots.length === 3 && option.slotNumber === 2)

          return (
            <div
              key={slotNum}
              className={`aero-card border p-5 flex flex-col justify-between space-y-4 ${
                isEditing
                  ? 'border-amber-400/70 bg-[#151519]'
                  : isRecommended
                    ? 'border-zinc-400 bg-[#151519]'
                    : 'border-[#26262B] bg-[#0D0D10]'
              }`}
            >
              <div className="space-y-3.5">
                {/* Slot Header & Regulatory Status */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                    0{slotNum} ·{' '}
                    {option.operatingPart === 'part_91' ? 'Part 91' : 'Part 135'}
                  </span>
                  {isEditing ? (
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5">
                      Editing
                    </span>
                  ) : isRecommended ? (
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-950 bg-zinc-100 px-2 py-0.5">
                      Primary
                    </span>
                  ) : null}
                </div>

                <input
                  type="text"
                  value={option.tierLabel}
                  onChange={(e) => onUpdateTierLabel(slotNum, e.target.value)}
                  className="w-full bg-[#09090B] border border-[#26262B] px-3 py-1.5 text-xs font-medium text-zinc-200 focus:border-zinc-400 focus:outline-none"
                />

                {/* Aircraft & Tail */}
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-white">
                    {option.aircraftType || 'Aircraft Model TBD'}
                  </h3>
                  <p className="text-xs font-medium tracking-wide text-zinc-400 mt-1">
                    {option.tailNumber || 'TAIL TBD'} · {option.routeInput || 'ROUTE TBD'}
                  </p>
                </div>

                {/* Regulatory Status Box */}
                {option.operatingPart === 'part_91' ? (
                  <div className="bg-[#18181C] border border-[#2E2E34] p-3 text-xs">
                    <div className="flex items-center justify-between font-medium text-zinc-200">
                      <span>14 CFR Part 91</span>
                      <span className="text-[11px] text-zinc-400">
                        Owner / Dry Lease
                      </span>
                    </div>
                    <p className="text-zinc-300 mt-1 truncate">
                      {compliance.aircraft?.carrierLegalName ||
                        'Lessee / Owner Operational Control'}
                    </p>
                    <p className="text-zinc-500 text-[11px] mt-0.5">
                      Non-Commercial · Exempt from IRC § 4261 FET
                    </p>
                  </div>
                ) : compliance.isVerifiedPart135 && compliance.aircraft ? (
                  <div className="bg-emerald-500/[0.06] border border-emerald-500/25 p-3 text-xs">
                    <div className="flex items-center justify-between font-medium text-emerald-400">
                      <span>Part 135 Verified</span>
                      <span className="text-[11px] text-emerald-300">
                        {compliance.aircraft.safetyRating}
                      </span>
                    </div>
                    <p className="text-zinc-100 font-medium mt-1 truncate">
                      {compliance.aircraft.carrierLegalName}
                    </p>
                    <p className="text-zinc-400 text-[11px] mt-0.5">
                      Cert #{compliance.aircraft.certificateDesignator} · Up to{' '}
                      {compliance.aircraft.maxPassengers} pax
                    </p>
                  </div>
                ) : (
                  <div className="bg-red-500/[0.08] border border-red-500/30 p-3 text-xs text-red-200">
                    <span className="font-semibold block text-red-400">
                      {compliance.aircraft?.operatingPart === 'part_91'
                        ? 'Illegal Charter Risk — Part 91 Tail'
                        : 'Unverified Part 135 Tail'}
                    </span>
                    <span className="text-red-300/90 mt-0.5 block">
                      {compliance.aircraft?.operatingPart === 'part_91'
                        ? 'Switch option to Part 91 Dry Lease or use a Part 135 tail.'
                        : 'Verify air carrier certificate before sending.'}
                    </span>
                  </div>
                )}

                {/* Pricing Ledger */}
                <div className="bg-[#09090B] border border-[#26262B] p-3.5 space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between text-zinc-400">
                    <span>
                      {option.operatingPart === 'part_91'
                        ? 'Trip / Dry-Lease Subtotal'
                        : 'Charter + Flight Mgmt'}
                    </span>
                    <span className="font-medium text-zinc-200">
                      {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>
                      {option.operatingPart === 'part_91'
                        ? 'Commercial FET (Exempt)'
                        : '2026 IRS Taxes & Fees'}
                    </span>
                    <span className="font-medium text-zinc-200">
                      {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-white border-t border-[#26262B] pt-2">
                    <span>All-In Total</span>
                    <span>
                      {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div className="pt-2 border-t border-[#26262B] space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadSlotToEditor(option)}
                    className="aero-btn text-xs font-medium py-2 px-2.5 bg-[#18181C] hover:bg-[#222228] text-zinc-200 border border-[#2E2E34]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearSlot(slotNum)}
                    className="aero-btn text-xs font-medium py-2 px-2.5 bg-transparent hover:bg-red-950/40 text-zinc-400 hover:text-red-300 border border-[#26262B]"
                  >
                    Remove
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopySingleOption(option)}
                  className="aero-btn w-full text-xs font-semibold py-2 px-3 bg-zinc-100 hover:bg-white text-zinc-950"
                >
                  {copiedSlot === slotNum
                    ? 'Copied Option + Notice'
                    : option.operatingPart === 'part_91'
                      ? 'Copy Option + Part 91 Notice →'
                      : 'Copy Option + § 295.24 →'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}