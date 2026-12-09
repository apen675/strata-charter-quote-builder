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
  const resolvedTripDate = tripDate.trim() || 'Upcoming Charter'
  const resolvedBroker = brokerName.trim() || 'Strata Charter Desk'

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

  const disclosureParagraphs = masterCompliance.disclosureText
    .split('\n\n')
    .filter(Boolean)

  const handlePrintPdf = () => {
    setPrintHelpVisible(true)
    // Slight delay lets React flush any open state before invoking the browser print dialog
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
      <section className="bg-black border border-white/15 p-8 sm:p-12 text-center space-y-5">
        <span className="font-mono text-xs text-zinc-500">
          Client PDF Proposal
        </span>
        <h2 className="text-xl font-medium text-white">
          No aircraft options saved to this proposal yet
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
          Enter an aircraft in the Quote Builder and click{' '}
          <span className="text-white font-medium">Option 01</span> (or{' '}
          <span className="text-white font-medium">Compare &amp; Export</span>) to generate your printable client PDF dossier.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onLoadDemoProposal}
            className="aero-btn px-5 py-2.5 bg-white text-black text-xs font-medium hover:bg-transparent hover:text-white border border-white"
          >
            Go to Quote Builder →
          </button>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      {/* Screen-Only Action Bar */}
      <div className="print:hidden bg-black border border-white/15 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToEditor}
            className="aero-btn px-4 py-2 bg-black hover:bg-white hover:text-black text-zinc-300 border border-white/25 text-xs font-medium"
          >
            ← Back to Quote Builder
          </button>

          <div className="flex items-center gap-2">
            <label className="text-xs text-zinc-400">Broker Contact:</label>
            <input
              type="text"
              value={brokerContact}
              onChange={(e) => onBrokerContactChange(e.target.value)}
              placeholder="Phone or email for PDF footer"
              className="bg-black border border-white/20 px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none w-52 sm:w-64"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrintPdf}
          className="aero-btn px-6 py-2.5 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
        >
          Print / Save PDF ({populatedOptions.length} Option{populatedOptions.length > 1 ? 's' : ''})
        </button>
      </div>

      {printHelpVisible && (
        <div className="print:hidden bg-black border border-white/20 px-4 py-3 text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Tip: In the print window, choose <strong className="text-white">Save as PDF</strong> as your destination. If opened inside iMessage/WhatsApp, open this link in Safari or Chrome first.
          </span>
          <button
            type="button"
            onClick={() => setPrintHelpVisible(false)}
            className="text-zinc-400 hover:text-white underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Printable Proposal Document (Dark on screen, crisp White Paper when printed/saved to PDF) */}
      <article className="bg-black print:bg-white text-zinc-100 print:text-zinc-950 border border-white/15 print:border-zinc-300 p-7 sm:p-12 print:p-0 space-y-8">
        {/* Document Masthead */}
        <header className="border-b border-white/15 print:border-zinc-300 pb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="text-white print:text-zinc-950">
              <StrataLogo size="md" />
            </div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 print:text-zinc-600">
              Private Aviation Charter Proposal &amp; Regulatory Disclosure
            </p>
          </div>

          <div className="sm:text-right space-y-1 text-xs">
            <p className="font-medium text-white print:text-zinc-950">
              Prepared for: {resolvedClient}
            </p>
            <p className="font-mono text-zinc-400 print:text-zinc-700">
              Travel Date: {resolvedTripDate}
            </p>
            <p className="text-zinc-400 print:text-zinc-700">
              Prepared by: {resolvedBroker}
              {brokerContact.trim() ? ` · ${brokerContact.trim()}` : ''}
            </p>
          </div>
        </header>

        {/* Aircraft Options Grid */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400 print:text-zinc-700">
              Presented Aircraft Options ({populatedOptions.length})
            </h2>
            <span className="font-mono text-[11px] text-zinc-500 print:text-zinc-600">
              2026 IRS FET &amp; 14 CFR Part 295 Compliant
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5">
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
                  className="break-inside-avoid border border-white/15 print:border-zinc-300 bg-[#060608] print:bg-zinc-50 p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-white/10 print:border-zinc-200 pb-4">
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 print:text-zinc-600">
                        Option 0{idx + 1} · {option.tierLabel}
                      </span>
                      <h3 className="mt-1 text-lg font-medium text-white print:text-zinc-950">
                        {option.aircraftType || 'Charter Aircraft'}{' '}
                        <span className="font-mono text-sm text-zinc-400 print:text-zinc-700">
                          ({option.tailNumber || 'Tail TBD'})
                        </span>
                      </h3>
                      <p className="mt-0.5 font-mono text-xs text-zinc-400 print:text-zinc-700">
                        Routing: {option.routeInput || 'TBD'} ·{' '}
                        {option.passengerCount} Passengers · {option.segmentCount}{' '}
                        Leg{option.segmentCount > 1 ? 's' : ''}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <span className="block font-mono text-[11px] text-zinc-400 print:text-zinc-600">
                        All-In Client Total
                      </span>
                      <span className="font-mono text-2xl font-semibold text-white print:text-zinc-950">
                        {formatUsd(option.taxBreakdown.clientGrandTotalUsd)}
                      </span>
                    </div>
                  </div>

                  {/* Direct Air Carrier & Pricing Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <span className="block font-mono text-[11px] text-zinc-500 print:text-zinc-600">
                        Direct Air Carrier &amp; Operating Authority
                      </span>
                      {option.operatingPart === 'part_91' ? (
                        <p className="font-medium text-zinc-200 print:text-zinc-900">
                          14 CFR Part 91 Non-Commercial (Owner / Dry Lease Operational Control)
                        </p>
                      ) : verification.aircraft ? (
                        <>
                          <p className="font-medium text-white print:text-zinc-950">
                            {verification.aircraft.carrierLegalName}
                          </p>
                          <p className="font-mono text-zinc-400 print:text-zinc-700">
                            FAA Part 135 Certificate #
                            {verification.aircraft.certificateDesignator}
                            {verification.aircraft.safetyRating
                              ? ` · ${verification.aircraft.safetyRating}`
                              : ''}
                          </p>
                        </>
                      ) : (
                        <p className="text-zinc-300 print:text-zinc-800">
                          14 CFR Part 135 Direct Air Carrier (Certificate verification pending)
                        </p>
                      )}
                    </div>

                    <div className="space-y-1 sm:border-l sm:border-white/10 sm:print:border-zinc-300 sm:pl-4">
                      <div className="flex justify-between text-zinc-400 print:text-zinc-700">
                        <span>Charter Subtotal</span>
                        <span className="font-mono text-zinc-100 print:text-zinc-950">
                          {formatUsd(option.taxBreakdown.taxableCharterSubtotalUsd)}
                        </span>
                      </div>
                      {option.taxBreakdown.passThroughExtrasUsd > 0 && (
                        <div className="flex justify-between text-zinc-400 print:text-zinc-700">
                          <span>Pass-Through Catering / Handling</span>
                          <span className="font-mono text-zinc-100 print:text-zinc-950">
                            {formatUsd(option.taxBreakdown.passThroughExtrasUsd)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-zinc-400 print:text-zinc-700">
                        <span>
                          {option.operatingPart === 'part_91'
                            ? 'Commercial Federal Excise Tax'
                            : '2026 IRS FET & Segment Fees'}
                        </span>
                        <span className="font-mono text-zinc-100 print:text-zinc-950">
                          {formatUsd(option.taxBreakdown.totalIrsTaxesUsd)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Mandatory 14 CFR Part 295 DOT Regulatory Disclosures */}
        <footer className="break-inside-avoid border-t border-white/15 print:border-zinc-300 pt-6 space-y-2.5 text-[11px] leading-relaxed text-zinc-400 print:text-zinc-700">
          <p className="font-mono uppercase tracking-wider text-zinc-300 print:text-zinc-900 font-medium">
            Mandatory U.S. DOT Charter Broker Disclosures (14 CFR § 295.24)
          </p>
          {disclosureParagraphs.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </footer>
      </article>
    </div>
  )
}