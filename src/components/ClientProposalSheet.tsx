import { useState } from 'react'
import type { BrokerCapacity, ProposalOption } from '../types/charter'
import { findPart135Aircraft } from '../utils/part135Lookup'

interface ClientProposalSheetProps {
  brokerName: string
  brokerContact: string
  onBrokerContactChange: (value: string) => void
  brokerCapacity: BrokerCapacity
  hasCarrierRelationship: boolean
  relationshipDetails?: string
  carriesBrokerLiabilityInsurance: boolean
  brokerLiabilityLimit: string
  clientName: string
  tripDate: string
  slots: Array<ProposalOption | null>
  onBackToEditor: () => void
  onLoadDemoProposal: () => void
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

function formatBrokerCapacitySentence(
  brokerName: string,
  capacity: BrokerCapacity
): string {
  switch (capacity) {
    case 'agent_of_charterer':
      return `${brokerName} is acting solely as an authorized agent of the charterer (client) in arranging this air transportation and is not a direct air carrier.`
    case 'agent_of_carrier':
      return `${brokerName} is acting as an authorized agent of the direct air carrier in arranging this air transportation.`
    case 'principal_indirect_carrier':
      return `${brokerName} is acting as a principal and indirect air carrier in contracting for this air transportation; actual flight operations are conducted by the direct air carrier(s) listed above.`
  }
}

export default function ClientProposalSheet({
  brokerName,
  brokerContact,
  onBrokerContactChange,
  brokerCapacity,
  hasCarrierRelationship,
  relationshipDetails,
  carriesBrokerLiabilityInsurance,
  brokerLiabilityLimit,
  clientName,
  tripDate,
  slots,
  onBackToEditor,
  onLoadDemoProposal,
}: ClientProposalSheetProps) {
  const [validityHours, setValidityHours] = useState(48)
  const [quoteRef] = useState(() => {
    const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '')
    return `Q-${stamp}-01`
  })

  const populatedSlots = slots.filter(
    (item): item is ProposalOption => item !== null
  )

  const hasPart135Options = populatedSlots.some(
    (opt) => opt.operatingPart === 'part_135'
  )
  const hasPart91Options = populatedSlots.some(
    (opt) => opt.operatingPart === 'part_91'
  )

  // Flag any Part 135 commercial option whose tail isn't verified as Part 135
  const unverifiedPart135Options = populatedSlots.filter((opt) => {
    if (opt.operatingPart !== 'part_135') return false
    const record = findPart135Aircraft(opt.tailNumber)
    return !record || record.operatingPart !== 'part_135' || !record.d085Verified
  })

  const issueDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  const gridColsClass =
    populatedSlots.length === 1
      ? 'grid-cols-1 max-w-xl mx-auto'
      : populatedSlots.length === 2
        ? 'grid-cols-1 md:grid-cols-2 print:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-3 print:grid-cols-3'

  return (
    <div className="view-transition space-y-5">
      {/* Screen-Only Action Toolbar */}
      <div className="print:hidden bg-white rounded-lg border border-neutral-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToEditor}
            className="ui-btn text-xs font-medium px-3 py-2 rounded-md bg-neutral-100 hover:bg-neutral-200/80 text-neutral-800 border border-neutral-300"
          >
            ← Back to Workbench
          </button>
          <div>
            <p className="text-sm font-semibold text-neutral-900">
              Client Proposal Preview
            </p>
            <p className="text-xs text-neutral-500">
              Internal broker markups are hidden. Ready for PDF print export.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            <label className="font-medium text-neutral-600">Contact:</label>
            <input
              type="text"
              value={brokerContact}
              onChange={(e) => onBrokerContactChange(e.target.value)}
              className="rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs w-64 focus:border-neutral-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <label className="font-medium text-neutral-600">Valid (hrs):</label>
            <input
              type="number"
              min="12"
              max="168"
              value={validityHours}
              onChange={(e) => setValidityHours(Number(e.target.value))}
              className="rounded-md border border-neutral-300 px-2 py-1.5 text-xs w-16 focus:border-neutral-900 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={populatedSlots.length === 0}
            onClick={() => window.print()}
            className="ui-btn text-xs font-medium px-4 py-2 rounded-md bg-[#111827] hover:bg-neutral-800 disabled:bg-neutral-300 text-white"
          >
            Print / Save as PDF
          </button>
        </div>
      </div>

      {/* Screen-Only Compliance Warning */}
      {unverifiedPart135Options.length > 0 && (
        <div className="print:hidden rounded-lg bg-red-50 border border-red-200 p-4 text-xs text-red-900">
          <span className="font-semibold block text-red-800">
            Compliance Alert — Unverified or Part 91 Tail in Commercial Mode
          </span>
          <p className="mt-1">
            Option{' '}
            {unverifiedPart135Options
              .map((o) => `${o.slotNumber} (${o.tailNumber || 'No Tail'})`)
              .join(', ')}{' '}
            is marked as Part 135 commercial charter without a verified Part 135 OpSpecs D085 certificate. Verify Part 135 status or switch the option to Part 91 Owner / Dry Lease before sending.
          </p>
        </div>
      )}

      {/* Printable Proposal Document */}
      {populatedSlots.length === 0 ? (
        <div className="bg-white rounded-lg border border-neutral-200 p-12 text-center space-y-3">
          <p className="text-base font-semibold text-neutral-900">
            No Aircraft Options Saved Yet
          </p>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Return to the workbench to save up to three aircraft quotes, or load the sample fleet to preview the PDF layout.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={onBackToEditor}
              className="ui-btn text-xs font-medium px-4 py-2 rounded-md bg-[#111827] text-white"
            >
              Return to Workbench
            </button>
            <button
              type="button"
              onClick={onLoadDemoProposal}
              className="ui-btn text-xs font-medium px-4 py-2 rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-300"
            >
              Load Sample Fleet
            </button>
          </div>
        </div>
      ) : (
        <article className="bg-white rounded-lg border border-neutral-200 print:border-0 print:rounded-none overflow-hidden">
          {/* Editorial Aviation Masthead */}
          <div className="bg-[#111827] text-white px-8 py-7 print:px-6 print:py-5 border-b border-neutral-800">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-amber-300/90">
                  Private Aviation Flight Proposal
                </p>
                <h2 className="font-editorial mt-1.5 text-3xl font-medium tracking-tight text-white">
                  {brokerName || 'Executive Air Charter'}
                </h2>
                <p className="mt-1 text-xs text-neutral-300">{brokerContact}</p>
              </div>

              <div className="sm:text-right text-xs space-y-1 text-neutral-300 tabular-nums">
                <p>
                  <span className="text-neutral-400">Reference:</span>{' '}
                  <span className="font-mono text-white">{quoteRef}</span>
                </p>
                <p>
                  <span className="text-neutral-400">Date:</span>{' '}
                  <span className="text-white">{issueDate}</span>
                </p>
                <p>
                  <span className="text-neutral-400">Valid For:</span>{' '}
                  <span className="text-white">{validityHours} Hours</span>
                </p>
              </div>
            </div>

            {/* Client & Itinerary Summary Bar */}
            <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Prepared For
                </span>
                <span className="font-medium text-sm text-white mt-0.5 block">
                  {clientName.trim() || 'Valued Client'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Target Departure
                </span>
                <span className="font-medium text-sm text-white mt-0.5 block">
                  {tripDate.trim() || 'Flexible / Upon Confirmation'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Itinerary
                </span>
                <span className="font-mono font-medium text-sm text-white mt-0.5 block">
                  {populatedSlots[0]?.routeInput || 'Custom Routing'} (
                  {populatedSlots[0]?.passengerCount || 1} Pax)
                </span>
              </div>
            </div>
          </div>

          {/* Main Body: Side-by-Side Aircraft Option Cards */}
          <div className="p-8 print:p-5 space-y-6">
            <div className={`grid ${gridColsClass} gap-4`}>
              {populatedSlots.map((option) => {
                const fleetRecord = findPart135Aircraft(option.tailNumber)
                const isRecommended =
                  option.tierLabel.toLowerCase().includes('recommended') ||
                  (populatedSlots.length === 3 && option.slotNumber === 2)
                const isPart91 = option.operatingPart === 'part_91'

                return (
                  <div
                    key={option.slotNumber}
                    className={`rounded-lg border p-5 flex flex-col justify-between space-y-4 ${
                      isRecommended
                        ? 'border-neutral-900 bg-white'
                        : 'border-neutral-200 bg-white'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Option Header */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          Option {option.slotNumber} ·{' '}
                          {isPart91 ? 'Part 91' : 'Part 135'}
                        </span>
                        {isRecommended && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-900 text-white">
                            Recommended
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-medium text-amber-800">
                          {option.tierLabel}
                        </p>
                        <h3 className="text-base font-semibold text-neutral-900 leading-snug mt-0.5">
                          {option.aircraftType || 'Executive Aircraft'}
                        </h3>
                        <p className="text-xs font-mono text-neutral-500 mt-0.5">
                          {option.tailNumber || 'TBD'}
                          {fleetRecord ? ` · ${fleetRecord.cabinClass}` : ''}
                        </p>
                      </div>

                      {/* Cabin & Route Specs */}
                      <div className="border-t border-b border-neutral-200 py-2.5 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Routing</span>
                          <span className="font-mono font-medium text-neutral-900">
                            {option.routeInput || 'TBD'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Passengers</span>
                          <span className="font-medium text-neutral-900">
                            {option.passengerCount} Quoted
                            {fleetRecord ? ` (${fleetRecord.maxPassengers} Max)` : ''}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Operating Rules</span>
                          <span
                            className={`font-medium ${
                              isPart91 ? 'text-slate-700' : 'text-emerald-800'
                            }`}
                          >
                            {isPart91
                              ? '14 CFR Part 91 (Private)'
                              : fleetRecord?.safetyRating || 'FAA Part 135'}
                          </span>
                        </div>
                      </div>

                      {/* Operational Control Block */}
                      <div className="rounded-md bg-[#F7F7F5] border border-neutral-200 p-3 text-[11px] leading-snug">
                        <span className="block font-semibold uppercase tracking-wider text-neutral-500 text-[10px]">
                          {isPart91
                            ? 'Operational Control (14 CFR Part 91)'
                            : 'Direct Air Carrier (Operational Control)'}
                        </span>
                        {isPart91 ? (
                          <>
                            <p className="font-medium text-neutral-900 mt-0.5">
                              {fleetRecord?.carrierLegalName ||
                                'Aircraft Owner / Dry Lessee'}
                            </p>
                            <p className="text-neutral-600 mt-0.5">
                              Non-Commercial Owner / Dry-Lease Operation
                            </p>
                          </>
                        ) : fleetRecord &&
                          fleetRecord.operatingPart === 'part_135' ? (
                          <>
                            <p className="font-medium text-neutral-900 mt-0.5">
                              {fleetRecord.carrierLegalName}
                            </p>
                            <p className="text-neutral-600 mt-0.5">
                              FAA Part 135 Cert #{fleetRecord.certificateDesignator}
                            </p>
                          </>
                        ) : (
                          <p className="font-medium text-red-700 mt-0.5">
                            Pending Part 135 Certificate Verification ({option.tailNumber})
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Client Financial Summary */}
                    <div className="rounded-md bg-[#111827] text-white p-3.5 space-y-1.5 text-xs tabular-nums">
                      <div className="flex justify-between text-neutral-300">
                        <span>
                          {isPart91
                            ? 'Trip / Dry-Lease Subtotal'
                            : 'Charter & Flight Mgmt'}
                        </span>
                        <span className="font-mono">
                          {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                        </span>
                      </div>
                      <div className="flex justify-between text-neutral-300">
                        <span>
                          {isPart91
                            ? 'Commercial FET (Part 91 Exempt)'
                            : '2026 Federal Excise Taxes'}
                        </span>
                        <span className="font-mono">
                          {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold text-white border-t border-white/15 pt-2">
                        <span>All-In Total</span>
                        <span className="font-mono text-amber-300">
                          {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Consolidated Regulatory Disclosures */}
            <section className="rounded-lg bg-[#F7F7F5] border border-neutral-200 p-4 print:p-3.5 space-y-2 text-[11px] leading-relaxed text-neutral-700">
              {hasPart135Options && (
                <>
                  <h4 className="font-semibold uppercase tracking-wider text-neutral-900 text-xs">
                    Mandatory Air Charter Broker Disclosures (14 CFR § 295.24) & Terms
                  </h4>
                  <p>
                    <strong className="text-neutral-900">1. Broker Capacity:</strong>{' '}
                    {formatBrokerCapacitySentence(brokerName, brokerCapacity)}
                  </p>
                  <p>
                    <strong className="text-neutral-900">2. Carrier Affiliation:</strong>{' '}
                    {hasCarrierRelationship
                      ? relationshipDetails?.trim() ||
                        'An affiliated business relationship exists between the broker and the direct air carrier(s) listed above.'
                      : `${brokerName} has no corporate or financial affiliation with the direct air carrier(s) operating these flights.`}
                  </p>
                  <p>
                    <strong className="text-neutral-900">3. Liability Insurance:</strong>{' '}
                    {carriesBrokerLiabilityInsurance
                      ? `${brokerName} maintains non-owned/charter broker liability insurance (${brokerLiabilityLimit}) in addition to the direct air carrier's primary aviation liability policy.`
                      : `${brokerName} does not carry separate broker aviation liability insurance; passenger and third-party liability coverage is provided solely by the direct air carrier in operational control.`}
                  </p>
                  <p>
                    <strong className="text-neutral-900">
                      4. Variable Post-Flight Contingencies:
                    </strong>{' '}
                    Part 135 totals include all known 2026 U.S. Federal Excise Taxes and domestic segment/facility fees. Additional charges apply only for client-requested extras or operational/weather contingencies (such as aircraft de-icing, heated hangarage, international overflight/handling permits, Wi-Fi data usage, or bespoke catering).
                  </p>
                </>
              )}

              {hasPart91Options && (
                <div className={hasPart135Options ? 'pt-2 border-t border-neutral-200' : ''}>
                  <h4 className="font-semibold uppercase tracking-wider text-neutral-900 text-xs mb-1">
                    14 CFR Part 91 Non-Commercial Operational Control & Tax Notice
                  </h4>
                  <p>
                    Any option designated as <strong className="text-neutral-900">14 CFR Part 91</strong> represents a non-commercial owner or dry-lease flight estimate rather than a commercial air charter. Operational control rests solely with the aircraft owner or dry lessee (subject to 14 CFR § 91.23 Truth-in-Leasing requirements where applicable), and commercial IRC § 4261 Federal Excise Taxes do not apply.
                  </p>
                </div>
              )}
            </section>

            {/* Client Acceptance Line */}
            <footer className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[11px] text-neutral-500">
              <div>
                <p className="font-medium text-neutral-800">
                  To confirm an option, reply with your preferred Option Number to initiate the agreement.
                </p>
                <p>Issued by {brokerName}</p>
              </div>
              <div className="sm:text-right">
                <div className="w-56 border-b border-neutral-400 h-5 mb-1" />
                <span>Client Authorization / Date</span>
              </div>
            </footer>
          </div>
        </article>
      )}
    </div>
  )
}