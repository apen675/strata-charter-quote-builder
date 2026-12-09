import type { BrokerCapacity, ProposalOption } from '../types/charter'
import {
  analyzeRouteBriefing,
  getAircraftCabinSpecs,
} from '../utils/flightIntelligence'
import { verifyAndBuildPart295Disclosure } from '../utils/part135Lookup'
import StrataLogo from './StrataLogo'

interface ClientProposalSheetProps {
  brokerName: string
  brokerContact: string
  onBrokerContactChange: (value: string) => void
  brokerCapacity: BrokerCapacity
  hasCarrierRelationship: boolean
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

export default function ClientProposalSheet({
  brokerName,
  brokerContact,
  onBrokerContactChange,
  brokerCapacity,
  hasCarrierRelationship,
  carriesBrokerLiabilityInsurance,
  brokerLiabilityLimit,
  clientName,
  tripDate,
  slots,
  onBackToEditor,
  onLoadDemoProposal,
}: ClientProposalSheetProps) {
  const activeOptions = slots.filter(
    (item): item is ProposalOption => item !== null
  )

  const primaryOption = activeOptions[0]
  const primaryBriefing = primaryOption
    ? analyzeRouteBriefing(primaryOption.routeInput, primaryOption.aircraftType)
    : null

  return (
    <div className="space-y-6">
      {/* Screen-Only Preview Toolbar */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#111114] border border-white/[0.08] p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToEditor}
            className="aero-btn rounded-xl px-4 py-2 bg-[#18181D] hover:bg-[#222229] text-zinc-200 border border-white/10 text-xs font-medium"
          >
            ← Back to Quote Builder
          </button>
          <span className="text-xs text-zinc-400">
            Client Proposal Preview ({activeOptions.length} of 3 aircraft options)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={brokerContact}
            onChange={(e) => onBrokerContactChange(e.target.value)}
            placeholder="Your email or phone for client header..."
            className="rounded-xl bg-[#09090B] border border-white/15 px-3.5 py-2 text-xs text-white placeholder-zinc-500 w-64 focus:border-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => window.print()}
            disabled={activeOptions.length === 0}
            className="aero-btn rounded-xl px-4 py-2 bg-zinc-100 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-semibold"
          >
            Print / Save Client PDF
          </button>
        </div>
      </div>

      {/* White Paper Client Proposal Document */}
      <article className="mx-auto max-w-5xl rounded-2xl bg-white text-zinc-900 shadow-2xl border border-zinc-200 p-8 sm:p-12 print:shadow-none print:border-0 print:rounded-none print:p-6">
        {/* Letterhead Header */}
        <header className="border-b-2 border-zinc-900 pb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <StrataLogo size="md" className="text-zinc-950" />
            <p className="text-xs font-medium text-zinc-500">
              {brokerName !== 'Strata'
                ? `Prepared by ${brokerName} · Private Aviation Charter Briefing`
                : 'Private Aviation Charter Briefing · 14 CFR Part 135 & Part 91'}
            </p>
          </div>

          <div className="sm:text-right text-xs text-zinc-600 space-y-1">
            {brokerContact.trim() && (
              <p className="font-semibold text-zinc-900">{brokerContact}</p>
            )}
            <p>
              Prepared for:{' '}
              <span className="font-semibold text-zinc-900">
                {clientName || 'Prospective Charterer'}
              </span>
            </p>
            <p>
              Target Date:{' '}
              <span className="font-semibold text-zinc-900">{tripDate}</span>
            </p>
          </div>
        </header>

        {/* Flight Route & Distance Briefing Strip */}
        {primaryOption && primaryBriefing && (
          <div className="mt-6 rounded-xl bg-zinc-50 border border-zinc-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Itinerary Briefing
              </span>
              <span className="text-sm font-semibold text-zinc-900">
                {primaryBriefing.summaryLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-700 font-mono tabular-nums">
              <span>{primaryOption.passengerCount} PAX</span>
              {primaryBriefing.distanceNm && (
                <span>· {primaryBriefing.distanceNm.toLocaleString()} NM</span>
              )}
              {primaryBriefing.estimatedFlightTime && (
                <span>· EST. {primaryBriefing.estimatedFlightTime}</span>
              )}
            </div>
          </div>
        )}

        {activeOptions.length === 0 ? (
          <div className="py-16 text-center space-y-4">
            <p className="text-sm font-medium text-zinc-700">
              No aircraft options have been added to this proposal yet.
            </p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Return to the Quote Builder and click Option 01, 02, or 03 on your quotes, or load a sample 3-aircraft comparison below.
            </p>
            <button
              type="button"
              onClick={onLoadDemoProposal}
              className="print:hidden aero-btn rounded-xl px-5 py-2.5 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold"
            >
              Load Sample 3-Option Proposal
            </button>
          </div>
        ) : (
          <>
            {/* Aircraft Comparison Grid */}
            <section
              className={`mt-8 grid grid-cols-1 gap-6 ${
                activeOptions.length === 1
                  ? 'md:grid-cols-1 max-w-xl'
                  : activeOptions.length === 2
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-3'
              }`}
            >
              {activeOptions.map((opt, idx) => {
                const verification = verifyAndBuildPart295Disclosure({
                  tailNumber: opt.tailNumber,
                  operatingPart: opt.operatingPart,
                  brokerCompanyName: brokerName,
                  brokerCapacity,
                  hasCarrierRelationship,
                  carriesBrokerLiabilityInsurance,
                  brokerLiabilityLimit,
                  quotedTotalUsd: opt.taxBreakdown.clientGrandTotalUsd,
                  taxesIncluded: true,
                })

                const cabin = getAircraftCabinSpecs(opt.aircraftType)
                const legBriefing = analyzeRouteBriefing(
                  opt.routeInput,
                  opt.aircraftType
                )
                const isRecommended =
                  activeOptions.length === 3 && idx === 1

                return (
                  <div
                    key={opt.slotNumber}
                    className={`rounded-xl border p-6 flex flex-col justify-between space-y-5 ${
                      isRecommended
                        ? 'border-zinc-900 ring-1 ring-zinc-900 bg-zinc-50/40'
                        : 'border-zinc-200 bg-white'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          Option 0{opt.slotNumber}
                        </span>
                        {isRecommended && (
                          <span className="rounded-full bg-zinc-900 text-white text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5">
                            Recommended
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-medium text-zinc-500">
                          {opt.tierLabel}
                        </p>
                        <h2 className="mt-0.5 text-lg font-bold text-zinc-950">
                          {opt.aircraftType}
                        </h2>
                        <p className="mt-1 font-mono text-xs text-zinc-600">
                          Tail {opt.tailNumber} · {opt.routeInput}
                          {legBriefing.estimatedFlightTime
                            ? ` · ~${legBriefing.estimatedFlightTime}`
                            : ''}
                        </p>
                      </div>

                      {/* Cabin Specifications Strip */}
                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-zinc-100/80 p-3 text-[11px]">
                        <div>
                          <span className="block text-zinc-500">Category</span>
                          <span className="font-semibold text-zinc-900">
                            {cabin.category}
                          </span>
                        </div>
                        <div>
                          <span className="block text-zinc-500">Cabin Height</span>
                          <span className="font-semibold text-zinc-900">
                            {cabin.cabinHeightFt}
                          </span>
                        </div>
                        <div>
                          <span className="block text-zinc-500">Max Seats</span>
                          <span className="font-semibold text-zinc-900">
                            Up to {cabin.maxPassengers} pax
                          </span>
                        </div>
                        <div>
                          <span className="block text-zinc-500">Nonstop Range</span>
                          <span className="font-semibold text-zinc-900 font-mono tabular-nums">
                            {cabin.rangeNm.toLocaleString()} nm
                          </span>
                        </div>
                      </div>

                      {/* All-In Total */}
                      <div className="border-t border-b border-zinc-200 py-4">
                        <span className="block text-[11px] font-medium text-zinc-500">
                          All-In Charter Investment
                        </span>
                        <span className="mt-1 block text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">
                          {formatUsd(opt.taxBreakdown.clientGrandTotalUsd)}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-zinc-500">
                          {opt.operatingPart === 'part_91'
                            ? 'Part 91 Direct / Dry-Lease Estimate'
                            : 'Includes 2026 Federal Excise & Segment Taxes'}
                        </span>
                      </div>

                      {/* Itemized Breakdown */}
                      <div className="space-y-1.5 text-xs text-zinc-600 tabular-nums">
                        <div className="flex justify-between">
                          <span>Aircraft &amp; Crew Charter</span>
                          <span className="font-medium text-zinc-900">
                            {formatUsd(
                              opt.taxBreakdown.netOperatorBaseUsd +
                                opt.taxBreakdown.brokerMarkupUsd
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>2026 US Federal Aviation Taxes</span>
                          <span className="font-medium text-zinc-900">
                            {formatUsd(opt.taxBreakdown.totalIrsTaxesUsd)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Direct Air Carrier Operational Control Box */}
                    <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-3 text-[11px] space-y-1">
                      <span className="block font-semibold text-zinc-900">
                        {opt.operatingPart === 'part_91'
                          ? '14 CFR Part 91 Operational Control'
                          : 'Direct Air Carrier (14 CFR Part 135)'}
                      </span>
                      <span className="block text-zinc-700">
                        {verification.aircraft?.carrierLegalName ||
                          'Verified FAA Part 135 Air Carrier'}
                      </span>
                      {verification.aircraft?.certificateDesignator && (
                        <span className="block font-mono text-[10px] text-zinc-500">
                          FAA Cert #{verification.aircraft.certificateDesignator} ·{' '}
                          {verification.aircraft.safetyRating}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </section>

            {/* Mandatory 14 CFR Part 295 / Part 91 Regulatory Footer */}
            <footer className="mt-10 border-t border-zinc-300 pt-6 space-y-2.5 text-[11px] leading-relaxed text-zinc-600">
              <p className="font-semibold text-zinc-900 uppercase tracking-wider text-[10px]">
                Mandatory Regulatory &amp; Operational Control Disclosures (14 CFR Part 295 / Part 91)
              </p>
              <p>
                {brokerName} acts solely as an air charter broker arranging air transportation on behalf of the charterer and is not a direct air carrier. Operational control of each flight rests exclusively with the FAA-certificated Direct Air Carrier identified above (for 14 CFR Part 135 commercial options) or the aircraft owner/lessee (for 14 CFR Part 91 non-commercial options).
              </p>
              <p>
                {carriesBrokerLiabilityInsurance
                  ? `${brokerName} maintains non-owned aircraft charter broker liability coverage (${brokerLiabilityLimit}). `
                  : ''}
                All quotes are subject to aircraft availability, crew duty limits, FBO slot confirmation, and final charter contract execution.
              </p>
            </footer>
          </>
        )}
      </article>
    </div>
  )
}