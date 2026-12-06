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
    <section className="bg-[#FAF8F5] rounded-2xl border border-[#DDD6CC] p-6 md:p-7 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-[#DDD6CC] pb-5">
        <div>
          <span className="inline-block text-[10px] font-semibold italic uppercase tracking-[0.22em] px-3 py-1 rounded-full bg-white text-[#1C1917] border border-[#D6CEC2]">
            Curated Fleet Deck
          </span>
          <h2 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-[#1C1917]">
            Client Proposal Comparison
          </h2>
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-[#78716C]">
            Three-Option Flight Presentation ✦ Part 135 & Part 91
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="ui-btn text-xs font-medium px-3.5 py-2 rounded-full bg-white hover:bg-[#EFECE6] text-[#44403C] border border-[#D6CEC2]"
          >
            Load Sample Fleet
          </button>
          <button
            type="button"
            disabled={populatedSlots.length === 0}
            onClick={handleCopyFullProposal}
            className="ui-btn text-xs font-medium px-4 py-2 rounded-full bg-white hover:bg-[#EFECE6] disabled:bg-[#EFECE6]/50 disabled:text-[#A8A29E] text-[#1C1917] border border-[#D6CEC2]"
          >
            {copiedAll
              ? 'Copied Proposal'
              : `Copy Email Text (${populatedSlots.length}/3)`}
          </button>
          <button
            type="button"
            disabled={populatedSlots.length === 0}
            onClick={onOpenPreview}
            className="ui-btn text-xs font-medium px-5 py-2 rounded-full bg-[#1C1917] hover:bg-[#292524] disabled:bg-[#D6CEC2] disabled:text-white text-[#FAF8F5]"
          >
            Preview Client PDF
          </button>
        </div>
      </div>

      {/* Proposal Header Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F3EFEA] p-4 rounded-xl border border-[#DDD6CC]">
        <div>
          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
            Client / Principal Name
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => onClientNameChange(e.target.value)}
            placeholder="e.g., Meridian Capital Partners"
            className="mt-1.5 w-full rounded-lg border border-[#D6CEC2] bg-white px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
            Target Departure Date
          </label>
          <input
            type="text"
            value={tripDate}
            onChange={(e) => onTripDateChange(e.target.value)}
            placeholder="e.g., December 19, 2026"
            className="mt-1.5 w-full rounded-lg border border-[#D6CEC2] bg-white px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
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
                className="rounded-2xl border border-dashed border-[#CFC6B8] bg-[#F3EFEA]/60 p-6 flex flex-col items-center justify-center text-center min-h-[310px]"
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8C8275]">
                  Option 0{slotNum}
                </span>
                <span className="my-2 text-[#B8AFA2] text-sm">✦</span>
                <p className="text-xs text-[#78716C] max-w-[210px] leading-relaxed">
                  Configure an aircraft above and click{' '}
                  <span className="font-semibold text-[#1C1917]">
                    Save to Option {slotNum}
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
              className={`surface-card rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                isEditing
                  ? 'border-[#8A6A4B] bg-white ring-1 ring-[#8A6A4B]/30'
                  : isRecommended
                    ? 'border-[#1C1917] bg-white'
                    : 'border-[#DDD6CC] bg-white'
              }`}
            >
              <div className="space-y-3.5">
                {/* Slot Header & Regulatory Pill */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[#57534E] border border-[#DDD6CC]">
                    Option 0{slotNum} ·{' '}
                    {option.operatingPart === 'part_91' ? 'Part 91' : 'Part 135'}
                  </span>
                  {isEditing ? (
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6A4B] bg-[#F3EFEA] px-2.5 py-0.5 rounded-full">
                      Editing
                    </span>
                  ) : isRecommended ? (
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] bg-[#1C1917] px-2.5 py-0.5 rounded-full">
                      ✦ Preferred
                    </span>
                  ) : null}
                </div>

                <input
                  type="text"
                  value={option.tierLabel}
                  onChange={(e) => onUpdateTierLabel(slotNum, e.target.value)}
                  className="w-full rounded-lg border border-[#E5DFD5] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#6E5338] focus:border-[#1C1917] focus:bg-white focus:outline-none"
                />

                {/* Aircraft & Tail */}
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-[#1C1917]">
                    {option.aircraftType || 'Aircraft Model TBD'}
                  </h3>
                  <p className="text-xs font-mono text-[#78716C] mt-0.5">
                    {option.tailNumber || 'TAIL TBD'} · {option.routeInput || 'ROUTE TBD'}
                  </p>
                </div>

                {/* Regulatory Status Box */}
                {option.operatingPart === 'part_91' ? (
                  <div className="rounded-xl bg-[#F3EFEA] border border-[#D6CEC2] p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-[#1C1917]">
                      <span>14 CFR Part 91</span>
                      <span className="text-[11px] font-normal text-[#57534E]">
                        Owner / Dry Lease
                      </span>
                    </div>
                    <p className="text-[#44403C] mt-1 truncate">
                      {compliance.aircraft?.carrierLegalName ||
                        'Lessee / Owner Operational Control'}
                    </p>
                    <p className="text-[#78716C] text-[11px] mt-0.5">
                      Non-Commercial · Exempt from IRC § 4261 FET
                    </p>
                  </div>
                ) : compliance.isVerifiedPart135 && compliance.aircraft ? (
                  <div className="rounded-xl bg-emerald-950/[0.04] border border-emerald-800/20 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-emerald-900">
                      <span>Part 135 Verified</span>
                      <span className="text-[11px] font-medium text-emerald-800">
                        {compliance.aircraft.safetyRating}
                      </span>
                    </div>
                    <p className="text-[#1C1917] font-medium mt-1 truncate">
                      {compliance.aircraft.carrierLegalName}
                    </p>
                    <p className="text-[#78716C] text-[11px] mt-0.5">
                      Cert #{compliance.aircraft.certificateDesignator} · Up to{' '}
                      {compliance.aircraft.maxPassengers} pax
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl bg-red-950/[0.04] border border-red-800/25 p-3 text-xs text-red-950">
                    <span className="font-semibold block text-red-900">
                      {compliance.aircraft?.operatingPart === 'part_91'
                        ? 'Illegal Charter Risk — Part 91 Tail'
                        : 'Unverified Part 135 Tail'}
                    </span>
                    <span className="text-red-900/90 mt-0.5 block">
                      {compliance.aircraft?.operatingPart === 'part_91'
                        ? 'Switch option to Part 91 Dry Lease or use a Part 135 tail.'
                        : 'Verify air carrier certificate before sending.'}
                    </span>
                  </div>
                )}

                {/* Pricing Ledger */}
                <div className="rounded-xl bg-[#FAF8F5] border border-[#E5DFD5] p-3.5 space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-[#57534E]">
                    <span>
                      {option.operatingPart === 'part_91'
                        ? 'Trip / Dry-Lease Subtotal'
                        : 'Charter + Flight Mgmt'}
                    </span>
                    <span className="font-mono text-[#1C1917]">
                      {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>
                      {option.operatingPart === 'part_91'
                        ? 'Commercial FET (Part 91 Exempt)'
                        : '2026 IRS Taxes & Fees'}
                    </span>
                    <span className="font-mono text-[#1C1917]">
                      {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-[#1C1917] border-t border-[#DDD6CC] pt-2">
                    <span>All-In Total</span>
                    <span className="font-mono text-[#1C1917]">
                      {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div className="pt-2 border-t border-[#EFECE6] space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadSlotToEditor(option)}
                    className="ui-btn text-xs font-medium py-1.5 px-2.5 rounded-full bg-[#F3EFEA] hover:bg-[#E7E0D6] text-[#1C1917] border border-[#D6CEC2]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearSlot(slotNum)}
                    className="ui-btn text-xs font-medium py-1.5 px-2.5 rounded-full bg-white hover:bg-red-50 text-[#78716C] hover:text-red-800 border border-[#DDD6CC]"
                  >
                    Remove
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopySingleOption(option)}
                  className="ui-btn w-full text-xs font-medium py-2 px-3 rounded-full bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5]"
                >
                  {copiedSlot === slotNum
                    ? 'Copied Option + Notice'
                    : option.operatingPart === 'part_91'
                      ? 'Copy Option + Part 91 Notice'
                      : 'Copy Option + § 295.24'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}