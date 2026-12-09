import { useState } from 'react'
import type { BrokerCapacity, ProposalOption } from '../types/charter'
import { verifyAndBuildPart295Disclosure } from '../utils/part135Lookup'
import StrataLogo from './StrataLogo'

interface ClientProposalSheetProps {
  brokerName: string
  brokerContact: string
  onBrokerContactChange: (value: string) => void
  brokerCapacity: BrokerCapacity
  hasCarrierRelationship: boolean
  carriesBrokerLiabilityInsurance: boolean
  brokerLiabilityLimit?: string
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

function formatBrokerRoleLabel(capacity: BrokerCapacity): string {
  switch (capacity) {
    case 'agent_of_charterer':
      return 'Agent of the Charterer'
    case 'agent_of_carrier':
      return 'Agent of the Air Carrier'
    case 'principal_indirect_carrier':
      return 'Principal / Indirect Carrier'
  }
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
  const [printHelpVisible, setPrintHelpVisible] = useState(false)
  const populatedOptions = slots.filter(Boolean) as ProposalOption[]

  const resolvedClient = clientName.trim() || 'Private Charter Client'
  const resolvedTripDate = tripDate.trim() || 'Upon Confirmation'
  const resolvedBroker = brokerName.trim() || 'Strata Charter Desk'
  const issueDate = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const primaryOption = populatedOptions[0]
  const masterCompliance = verifyAndBuildPart295Disclosure({
    tailNumber: primaryOption?.tailNumber || '',
    operatingPart: primaryOption?.operatingPart || 'part_135',
    brokerCompanyName: resolvedBroker,
    brokerCapacity,
    hasCarrierRelationship,
    carriesBrokerLiabilityInsurance,
    brokerLiabilityLimit,
    quotedTotalUsd: primaryOption?.taxBreakdown.clientGrandTotalUsd || 0,
    taxesIncluded: true,
  })

  const disclosureParagraphs: string[] = (masterCompliance.disclosureText || '')
    .split('\n\n')
    .filter(Boolean)

  const handlePrintPdf = () => {
    setPrintHelpVisible(true)
    setTimeout(() => {
      try {
        window.print()
      } catch {
        setPrintHelpVisible(true)
      }
    }, 60)
  }

  if (populatedOptions.length === 0) {
    return (
      <section className="bg-black border border-white/15 p-8 sm:p-12 text-center space-y-4">
        <p className="text-xs uppercase tracking-wider text-zinc-500">
          Client Proposal Preview
        </p>
        <h2 className="text-xl font-medium text-white">
          No aircraft options saved yet
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
          Add an aircraft in the Quote Builder and save it to{' '}
          <span className="text-white font-medium">Option 01</span> to generate your client proposal sheet.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="aero-btn px-5 py-2.5 bg-white text-black text-xs font-medium hover:bg-transparent hover:text-white border border-white"
          >
            Return to Quote Builder
          </button>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      {/* Screen-Only Toolbar */}
      <div className="print:hidden max-w-4xl mx-auto bg-black border border-white/15 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onBackToEditor}
            className="text-xs text-zinc-400 hover:text-white transition-colors"
          >
            ← Back to Quote Builder
          </button>

          <div className="h-4 w-px bg-white/15 hidden sm:block" />

          <div className="flex items-center gap-2">
            <label className="text-xs text-zinc-400">Desk Contact:</label>
            <input
              type="text"
              value={brokerContact}
              onChange={(e) => onBrokerContactChange(e.target.value)}
              placeholder="Direct phone or email"
              className="bg-black border border-white/20 px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none w-52 sm:w-64"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrintPdf}
          className="aero-btn px-5 py-2 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
        >
          Download / Print PDF
        </button>
      </div>

      {printHelpVisible && (
        <div className="print:hidden max-w-4xl mx-auto bg-black border border-white/20 px-4 py-2.5 text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Select <strong className="text-white">Save as PDF</strong> in the print dialog. If opened inside WhatsApp or iMessage, open this link in Safari or Chrome first.
          </span>
          <button
            type="button"
            onClick={() => setPrintHelpVisible(false)}
            className="text-zinc-400 hover:text-white underline underline-offset-4"
          >
            Close
          </button>
        </div>
      )}

      {/* Clean, Box-Free Client Proposal Sheet */}
      <article className="max-w-4xl mx-auto bg-white text-zinc-900 shadow-2xl print:shadow-none px-8 py-9 sm:px-12 sm:py-10 print:px-0 print:py-0 space-y-6">
        {/* Header with Original StrataLogo Font */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-900 pb-4">
          <div className="flex items-center gap-4">
            <div className="text-zinc-950">
              <StrataLogo size="md" />
            </div>
            {brokerName.trim() && (
              <>
                <span className="text-zinc-300">|</span>
                <div>
                  <p className="text-sm font-semibold text-zinc-950">
                    {brokerName.trim()}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Private Aviation Charter Proposal
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="sm:text-right text-xs">
            <p className="font-medium text-zinc-950">Charter Flight Quote</p>
            <p className="text-[11px] text-zinc-500">
              Issued {issueDate} · Valid 48 Hours
            </p>
          </div>
        </header>

        {/* Clean Metadata Row (No Boxes) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-zinc-200 pb-4 text-xs">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-400">
              Prepared For
            </span>
            <p className="mt-0.5 font-medium text-zinc-950">{resolvedClient}</p>
          </div>

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-400">
              Travel Date
            </span>
            <p className="mt-0.5 font-medium text-zinc-950">
              {resolvedTripDate}
            </p>
          </div>

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-400">
              Charter Desk
            </span>
            <p className="mt-0.5 font-medium text-zinc-950">{resolvedBroker}</p>
            {brokerContact.trim() && (
              <p className="text-[11px] text-zinc-500">{brokerContact.trim()}</p>
            )}
          </div>

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-zinc-400">
              Broker Role
            </span>
            <p className="mt-0.5 font-medium text-zinc-800">
              {formatBrokerRoleLabel(brokerCapacity)}
            </p>
          </div>
        </section>

        {/* Clean Summary Table (Shown when comparing 2 or 3 options) */}
        {populatedOptions.length > 1 && (
          <section className="space-y-2 break-inside-avoid border-b border-zinc-200 pb-5">
            <h2 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Options Overview
            </h2>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-300 text-[10px] uppercase tracking-wider text-zinc-500">
                  <th className="py-1.5 font-medium">Option</th>
                  <th className="py-1.5 font-medium">Aircraft &amp; Tail</th>
                  <th className="py-1.5 font-medium">Routing</th>
                  <th className="py-1.5 font-medium text-right">Charter</th>
                  <th className="py-1.5 font-medium text-right">IRS Taxes</th>
                  <th className="py-1.5 font-medium text-right">All-In Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {populatedOptions.map((opt, idx) => (
                  <tr key={opt.slotNumber}>
                    <td className="py-2 font-medium text-zinc-950">
                      0{idx + 1} · {opt.tierLabel}
                    </td>
                    <td className="py-2 text-zinc-800">
                      {opt.aircraftType || 'TBD'} ({opt.tailNumber || 'TBD'})
                    </td>
                    <td className="py-2 text-zinc-600">
                      {opt.routeInput || 'TBD'} · {opt.passengerCount} pax
                    </td>
                    <td className="py-2 text-right tabular-nums text-zinc-700">
                      {formatUsd(
                        opt.taxBreakdown.taxableCharterSubtotalUsd +
                          opt.taxBreakdown.passThroughExtrasUsd
                      )}
                    </td>
                    <td className="py-2 text-right tabular-nums text-zinc-600">
                      {formatUsd(opt.taxBreakdown.totalIrsTaxesUsd)}
                    </td>
                    <td className="py-2 text-right tabular-nums font-semibold text-zinc-950">
                      {formatUsd(opt.taxBreakdown.clientGrandTotalUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Box-Free Aircraft Breakdown */}
        <section className="divide-y divide-zinc-200">
          {populatedOptions.map((option, idx) => {
            const verification = verifyAndBuildPart295Disclosure({
              tailNumber: option.tailNumber,
              operatingPart: option.operatingPart,
              brokerCompanyName: resolvedBroker,
              brokerCapacity,
              hasCarrierRelationship,
              carriesBrokerLiabilityInsurance,
              brokerLiabilityLimit,
              quotedTotalUsd: option.taxBreakdown.clientGrandTotalUsd,
              taxesIncluded: true,
            })

            return (
              <div
                key={option.slotNumber}
                className="break-inside-avoid py-5 first:pt-0 last:pb-0 space-y-3"
              >
                {/* Option Title & Total */}
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Option 0{idx + 1} · {option.tierLabel}
                    </span>
                    <h3 className="text-base font-semibold text-zinc-950">
                      {option.aircraftType || 'Charter Aircraft'}{' '}
                      <span className="font-normal text-zinc-500">
                        ({option.tailNumber || 'Tail TBD'})
                      </span>
                    </h3>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                      All-In Total
                    </span>
                    <span className="text-lg font-semibold tabular-nums text-zinc-950">
                      {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                    </span>
                  </div>
                </div>

                {/* Open Two-Column Details + Pricing (No Boxes) */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-xs pt-1">
                  {/* Left 7 Cols: Flight & Carrier Info */}
                  <div className="md:col-span-7 grid grid-cols-2 gap-x-4 gap-y-2.5">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                        Routing
                      </span>
                      <span className="text-zinc-900 font-medium">
                        {option.routeInput || 'TBD'} · {option.segmentCount} leg
                        {option.segmentCount > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                        Passengers &amp; Cabin
                      </span>
                      <span className="text-zinc-900 font-medium">
                        {option.passengerCount} Passengers
                        {verification.aircraft?.cabinClass
                          ? ` · ${verification.aircraft.cabinClass}`
                          : ''}
                      </span>
                    </div>

                    <div className="col-span-2">
                      <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                        Direct Air Carrier &amp; Operating Authority
                      </span>
                      <span className="text-zinc-900">
                        {option.operatingPart === 'part_91'
                          ? '14 CFR Part 91 Non-Commercial (Owner / Dry Lease)'
                          : verification.aircraft
                            ? `${verification.aircraft.carrierLegalName} · FAA Part 135 #${verification.aircraft.certificateDesignator}${
                                verification.aircraft.safetyRating
                                  ? ` (${verification.aircraft.safetyRating})`
                                  : ''
                              }`
                            : '14 CFR Part 135 Commercial Air Carrier'}
                      </span>
                    </div>
                  </div>

                  {/* Right 5 Cols: Clean Line-Item Pricing */}
                  <div className="md:col-span-5 space-y-1 text-xs">
                    <div className="flex justify-between text-zinc-600">
                      <span>Charter Flight Rate</span>
                      <span className="tabular-nums text-zinc-900">
                        {formatUsd(
                          option.taxBreakdown.taxableCharterSubtotalUsd
                        )}
                      </span>
                    </div>

                    {option.taxBreakdown.passThroughExtrasUsd > 0 && (
                      <div className="flex justify-between text-zinc-600">
                        <span>Catering &amp; Handling</span>
                        <span className="tabular-nums text-zinc-900">
                          {formatUsd(option.taxBreakdown.passThroughExtrasUsd)}
                        </span>
                      </div>
                    )}

                    {option.operatingPart === 'part_91' ? (
                      <div className="flex justify-between text-zinc-500">
                        <span>Federal Excise Tax (Part 91)</span>
                        <span className="tabular-nums">$0.00</span>
                      </div>
                    ) : (
                      <>
                        {option.taxBreakdown.fetPercentageTaxUsd > 0 && (
                          <div className="flex justify-between text-zinc-600">
                            <span>2026 Federal Excise Tax (7.5%)</span>
                            <span className="tabular-nums text-zinc-900">
                              {formatUsd(
                                option.taxBreakdown.fetPercentageTaxUsd
                              )}
                            </span>
                          </div>
                        )}
                        {option.taxBreakdown.domesticSegmentTaxUsd > 0 && (
                          <div className="flex justify-between text-zinc-600">
                            <span>
                              2026 Segment Tax ({option.passengerCount} ×{' '}
                              {option.isRuralExempt ? 0 : option.segmentCount}{' '}
                              × $5.30)
                            </span>
                            <span className="tabular-nums text-zinc-900">
                              {formatUsd(
                                option.taxBreakdown.domesticSegmentTaxUsd
                              )}
                            </span>
                          </div>
                        )}
                        {option.taxBreakdown.internationalFacilityTaxUsd >
                          0 && (
                          <div className="flex justify-between text-zinc-600">
                            <span>2026 Intl Arrival/Departure Tax</span>
                            <span className="tabular-nums text-zinc-900">
                              {formatUsd(
                                option.taxBreakdown.internationalFacilityTaxUsd
                              )}
                            </span>
                          </div>
                        )}
                      </>
                    )}

                    <div className="border-t border-zinc-200 pt-1 flex justify-between font-semibold text-zinc-950">
                      <span>Total Due (USD)</span>
                      <span className="tabular-nums">
                        {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </section>

        {/* Clean Terms & Signature Line (No Boxes) */}
        <section className="break-inside-avoid border-t border-zinc-200 pt-4 space-y-4 text-xs">
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Includes aircraft, crew, standard domestic FBO fees, and applicable 2026 IRS taxes. Custom catering, ground transport, Wi-Fi, hangarage, and de-icing are billed at actual cost. Subject to final operator confirmation and signed Charter Agreement.
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-zinc-800">
            <span className="font-medium">Selected Option:</span>
            {populatedOptions.map((opt, idx) => (
              <span key={opt.slotNumber}>
                ○ Option 0{idx + 1} ({opt.tailNumber || 'TBD'} ·{' '}
                {formatUsd(opt.taxBreakdown.clientGrandTotalUsd)})
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 pt-5 text-[10px] uppercase tracking-wider text-zinc-400">
            <div className="border-t border-zinc-300 pt-1">
              Client Signature
            </div>
            <div className="border-t border-zinc-300 pt-1">Printed Name</div>
            <div className="border-t border-zinc-300 pt-1">Date</div>
          </div>
        </section>

        {/* Compact, Smaller Mandatory 14 CFR Part 295 Disclosures */}
        <footer className="break-inside-avoid border-t border-zinc-200 pt-2.5 space-y-1 text-[8.5px] leading-[1.3] text-zinc-400">
          <p className="font-semibold uppercase tracking-wider text-zinc-500">
            Mandatory U.S. DOT Charter Broker Disclosures (14 CFR § 295.24)
          </p>
          {disclosureParagraphs.map((paragraph: string, idx: number) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </footer>
      </article>
    </div>
  )
}