import { useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import ProposalComparisonDeck from './components/ProposalComparisonDeck'
import fleetData from './data/part135Fleet.json'
import type {
  BrokerCapacity,
  Part135AircraftRecord,
  ProposalOption,
  TripTaxRegime,
} from './types/charter'
import { verifyAndBuildPart295Disclosure } from './utils/part135Lookup'
import { parseOperatorEmail, SAMPLE_OPERATOR_EMAILS } from './utils/quoteParser'
import {
  calculate2026CharterTaxes,
  countSegmentsFromRoute,
  detectInternationalRoute,
} from './utils/taxEngine'

const sampleFleet = fleetData as Part135AircraftRecord[]

const DEFAULT_TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Value / Turboprop Option',
  2: 'Recommended Light Jet',
  3: 'Super-Midsize Cabin Upgrade',
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

export default function App() {
  const [viewMode, setViewMode] = useState<'workbench' | 'preview'>('workbench')
  const [rawEmail, setRawEmail] = useState(SAMPLE_OPERATOR_EMAILS[0].text)
  const [parseNotes, setParseNotes] = useState<string[]>([])

  // Active Workbench State
  const [tailInput, setTailInput] = useState('N128BC')
  const [aircraftType, setAircraftType] = useState('Embraer Phenom 300E')
  const [routeInput, setRouteInput] = useState('KBCT -> KTEB')
  const [operatorQuoteUsd, setOperatorQuoteUsd] = useState(18400)
  const [taxesIncluded, setTaxesIncluded] = useState(false)

  // 2026 IRS Tax & Margin Controls
  const [brokerMarkupPercent, setBrokerMarkupPercent] = useState(8)
  const [passengerCount, setPassengerCount] = useState(6)
  const [segmentCount, setSegmentCount] = useState(1)
  const [taxRegime, setTaxRegime] = useState<TripTaxRegime>('domestic_or_225_zone')
  const [isRuralExempt, setIsRuralExempt] = useState(false)
  const [intlDeparturesArrivals, setIntlDeparturesArrivals] = useState(2)

  // Broker & 14 CFR Part 295 Controls
  const [brokerName, setBrokerName] = useState('South Florida Air Charter Group')
  const [brokerContact, setBrokerContact] = useState(
    '24/7 Flight Desk • charter@sflcharter.com • (954) 555-0142'
  )
  const [capacity, setCapacity] = useState<BrokerCapacity>('agent_of_charterer')
  const [hasRelationship, setHasRelationship] = useState(false)
  const [carriesInsurance, setCarriesInsurance] = useState(true)
  const [insuranceLimit, setInsuranceLimit] = useState('$50,000,000 CSL')
  const [copied, setCopied] = useState(false)

  // 3-Option Client Proposal Deck State
  const [clientName, setClientName] = useState('Meridian Capital Partners')
  const [tripDate, setTripDate] = useState('December 19, 2026')
  const [slots, setSlots] = useState<Array<ProposalOption | null>>([
    null,
    null,
    null,
  ])
  const [activeEditingSlot, setActiveEditingSlot] = useState<1 | 2 | 3 | null>(
    null
  )

  const populatedCount = slots.filter(Boolean).length

  const syncRouteTaxDefaults = (nextRoute: string) => {
    setSegmentCount(countSegmentsFromRoute(nextRoute))
    const intlCheck = detectInternationalRoute(nextRoute)
    if (intlCheck.hasNonUsAirport && !intlCheck.isLikelyBahamas225Zone) {
      setTaxRegime('international')
    } else {
      setTaxRegime('domestic_or_225_zone')
    }
  }

  const applyParsedEmail = (emailText: string) => {
    const parsed = parseOperatorEmail(emailText)
    setActiveEditingSlot(null)
    setTailInput(parsed.tailNumber)
    setAircraftType(parsed.aircraftType)
    setRouteInput(parsed.routeDisplay)
    setOperatorQuoteUsd(parsed.basePriceUsd)
    setTaxesIncluded(parsed.taxesIncluded)
    if (parsed.passengerCount) {
      setPassengerCount(parsed.passengerCount)
    }
    if (parsed.routeDisplay) {
      syncRouteTaxDefaults(parsed.routeDisplay)
    }
    setParseNotes(parsed.confidenceNotes)
  }

  const handleLoadSample = (sampleText: string) => {
    setRawEmail(sampleText)
    applyParsedEmail(sampleText)
  }

  const routeFlag = detectInternationalRoute(routeInput)

  const taxBreakdown = calculate2026CharterTaxes({
    operatorQuoteUsd,
    operatorQuoteIncludesTax: taxesIncluded,
    brokerMarkupPercent,
    passengerCount,
    segmentCount,
    taxRegime,
    isRuralAirportExempt: isRuralExempt,
    internationalArrivalsAndDepartures: intlDeparturesArrivals,
  })

  const complianceResult = verifyAndBuildPart295Disclosure({
    tailNumber: tailInput,
    brokerCompanyName: brokerName,
    brokerCapacity: capacity,
    hasCarrierRelationship: hasRelationship,
    carriesBrokerLiabilityInsurance: carriesInsurance,
    brokerLiabilityLimit: insuranceLimit,
    quotedTotalUsd: taxBreakdown.clientGrandTotalUsd,
    taxesIncluded: true,
  })

  const handleSaveToSlot = (slotNumber: 1 | 2 | 3) => {
    const existing = slots[slotNumber - 1]
    const nextOption: ProposalOption = {
      slotNumber,
      tierLabel: existing?.tierLabel || DEFAULT_TIER_LABELS[slotNumber],
      tailNumber: tailInput.trim().toUpperCase(),
      aircraftType: aircraftType.trim(),
      routeInput: routeInput.trim().toUpperCase(),
      operatorQuoteUsd,
      taxesIncluded,
      brokerMarkupPercent,
      passengerCount,
      segmentCount,
      taxRegime,
      isRuralExempt,
      intlDeparturesArrivals,
      taxBreakdown,
    }

    setSlots((prev) => {
      const copy = [...prev]
      copy[slotNumber - 1] = nextOption
      return copy
    })
    setActiveEditingSlot(slotNumber)
  }

  const handleLoadSlotToEditor = (option: ProposalOption) => {
    setActiveEditingSlot(option.slotNumber)
    setTailInput(option.tailNumber)
    setAircraftType(option.aircraftType)
    setRouteInput(option.routeInput)
    setOperatorQuoteUsd(option.operatorQuoteUsd)
    setTaxesIncluded(option.taxesIncluded)
    setBrokerMarkupPercent(option.brokerMarkupPercent)
    setPassengerCount(option.passengerCount)
    setSegmentCount(option.segmentCount)
    setTaxRegime(option.taxRegime)
    setIsRuralExempt(option.isRuralExempt)
    setIntlDeparturesArrivals(option.intlDeparturesArrivals)
    setViewMode('workbench')
  }

  const handleClearSlot = (slotNumber: 1 | 2 | 3) => {
    setSlots((prev) => {
      const copy = [...prev]
      copy[slotNumber - 1] = null
      return copy
    })
    if (activeEditingSlot === slotNumber) {
      setActiveEditingSlot(null)
    }
  }

  const handleUpdateTierLabel = (slotNumber: 1 | 2 | 3, label: string) => {
    setSlots((prev) => {
      const copy = [...prev]
      const current = copy[slotNumber - 1]
      if (current) {
        copy[slotNumber - 1] = { ...current, tierLabel: label }
      }
      return copy
    })
  }

  const handleLoadDemoProposal = () => {
    const demoSpecs: Array<{
      slotNumber: 1 | 2 | 3
      tierLabel: string
      tailNumber: string
      aircraftType: string
      operatorQuoteUsd: number
    }> = [
      {
        slotNumber: 1,
        tierLabel: 'Value / Turboprop Option',
        tailNumber: 'N350FX',
        aircraftType: 'Beechcraft King Air 350i',
        operatorQuoteUsd: 13200,
      },
      {
        slotNumber: 2,
        tierLabel: 'Recommended Light Jet',
        tailNumber: 'N128BC',
        aircraftType: 'Embraer Phenom 300E',
        operatorQuoteUsd: 18400,
      },
      {
        slotNumber: 3,
        tierLabel: 'Super-Midsize Cabin Upgrade',
        tailNumber: 'N350PB',
        aircraftType: 'Bombardier Challenger 350',
        operatorQuoteUsd: 26900,
      },
    ]

    const populated = demoSpecs.map((spec) => {
      const demoTaxes = calculate2026CharterTaxes({
        operatorQuoteUsd: spec.operatorQuoteUsd,
        operatorQuoteIncludesTax: false,
        brokerMarkupPercent: 8,
        passengerCount: 6,
        segmentCount: 1,
        taxRegime: 'domestic_or_225_zone',
        isRuralAirportExempt: false,
        internationalArrivalsAndDepartures: 2,
      })

      return {
        slotNumber: spec.slotNumber,
        tierLabel: spec.tierLabel,
        tailNumber: spec.tailNumber,
        aircraftType: spec.aircraftType,
        routeInput: 'KBCT -> KTEB',
        operatorQuoteUsd: spec.operatorQuoteUsd,
        taxesIncluded: false,
        brokerMarkupPercent: 8,
        passengerCount: 6,
        segmentCount: 1,
        taxRegime: 'domestic_or_225_zone' as TripTaxRegime,
        isRuralExempt: false,
        intlDeparturesArrivals: 2,
        taxBreakdown: demoTaxes,
      }
    })

    setSlots(populated)
    setActiveEditingSlot(null)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(complianceResult.disclosureText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="min-h-screen bg-[#F6F5F0] print:bg-white text-[#14181F]">
      {/* Executive Obsidian Command Header (Hidden when printing PDF) */}
      <header className="print:hidden bg-[#0B1120] text-white border-b border-white/10 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#DFBE7B] to-[#966E26] flex items-center justify-center text-[#0B1120] shadow-sm">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
                />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  Charter Quote Desk
                </h1>
                <span className="hidden md:inline-block text-[10px] font-semibold uppercase tracking-[0.16em] px-2 py-0.5 rounded bg-white/10 text-[#DFBE7B]">
                  Part 135 • 2026 IRS
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Operator Quote Extraction, Excise Tax Engine &amp; 14 CFR § 295.24 Proposals
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-white/[0.07] p-1 border border-white/10 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('workbench')}
              className={`fluent-btn px-4 py-2 rounded-lg text-xs font-semibold ${
                viewMode === 'workbench'
                  ? 'bg-white text-[#0B1120] shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Quote Workbench
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`fluent-btn px-4 py-2 rounded-lg text-xs font-semibold ${
                viewMode === 'preview'
                  ? 'bg-[#B58938] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Client PDF Preview ({populatedCount}/3)
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-6 md:px-10 py-8 print:p-0">
        {viewMode === 'preview' ? (
          <ClientProposalSheet
            brokerName={brokerName}
            brokerContact={brokerContact}
            onBrokerContactChange={setBrokerContact}
            brokerCapacity={capacity}
            hasCarrierRelationship={hasRelationship}
            carriesBrokerLiabilityInsurance={carriesInsurance}
            brokerLiabilityLimit={insuranceLimit}
            clientName={clientName}
            tripDate={tripDate}
            slots={slots}
            onBackToEditor={() => setViewMode('workbench')}
            onLoadDemoProposal={handleLoadDemoProposal}
          />
        ) : (
          <div className="fluent-enter space-y-6">
            {/* Top Panel: Paste-to-Quote Raw Operator Email Input */}
            <section className="bg-white rounded-2xl shadow-[0_2px_16px_rgba(11,17,32,0.04)] border border-stone-200/90 p-6 md:p-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#966E26]">
                    Step 01 • Intake
                  </span>
                  <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#0B1120]">
                    Paste Raw Operator Quote Email
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SAMPLE_OPERATOR_EMAILS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleLoadSample(sample.text)}
                      className="fluent-btn text-xs font-medium px-3 py-1.5 rounded-lg bg-[#F6F5F0] hover:bg-stone-200/80 text-stone-700 border border-stone-300/80"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={4}
                value={rawEmail}
                onChange={(e) => setRawEmail(e.target.value)}
                placeholder="Paste raw email from Avinode or direct charter operator..."
                className="w-full rounded-xl border border-stone-300/90 bg-[#FAF9F6] p-3.5 text-xs leading-relaxed font-mono text-stone-800 focus:bg-white focus:border-[#B58938] focus:ring-2 focus:ring-[#B58938]/20 focus:outline-none transition"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-stone-500 space-y-0.5">
                  {parseNotes.map((note, idx) => (
                    <p key={idx}>• {note}</p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail)}
                  className="fluent-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1120] hover:bg-slate-800 text-white text-xs font-semibold shadow-sm"
                >
                  <svg
                    className="w-3.5 h-3.5 text-[#DFBE7B]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
                    />
                  </svg>
                  Extract Quote Details
                </button>
              </div>
            </section>

            {/* Middle Grid: Active Quote Workbench + Compliance & Tax Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card: Trip, Margin & 2026 IRS Tax Inputs */}
              <div className="bg-white rounded-2xl shadow-[0_2px_16px_rgba(11,17,32,0.04)] border border-stone-200/90 p-6 md:p-7 space-y-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#966E26]">
                      Step 02 • Flight &amp; Margin
                    </span>
                    <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#0B1120]">
                      Aircraft, Routing &amp; Tax Parameters
                    </h2>
                  </div>
                  {activeEditingSlot && (
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-100/80 text-[#87611D] border border-amber-300/60">
                      Editing Option 0{activeEditingSlot}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Tail Number
                    </label>
                    <input
                      type="text"
                      value={tailInput}
                      onChange={(e) => setTailInput(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3.5 py-2 text-sm font-mono font-semibold uppercase text-[#0B1120] focus:border-[#B58938] focus:ring-2 focus:ring-[#B58938]/20 focus:outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Aircraft Model
                    </label>
                    <input
                      type="text"
                      value={aircraftType}
                      onChange={(e) => setAircraftType(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3.5 py-2 text-sm font-medium text-[#0B1120] focus:border-[#B58938] focus:ring-2 focus:ring-[#B58938]/20 focus:outline-none transition"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {sampleFleet.map((plane) => (
                    <button
                      key={plane.tailNumber}
                      type="button"
                      onClick={() => {
                        setTailInput(plane.tailNumber)
                        setAircraftType(plane.aircraftType)
                      }}
                      className="fluent-btn text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#F6F5F0] hover:bg-stone-200/80 text-stone-700 border border-stone-200"
                    >
                      {plane.tailNumber} ({plane.homeBaseIcao})
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Routing
                    </label>
                    <input
                      type="text"
                      value={routeInput}
                      onChange={(e) => {
                        setRouteInput(e.target.value)
                        syncRouteTaxDefaults(e.target.value)
                      }}
                      placeholder="e.g., KFXE -> KTEB"
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3.5 py-2 text-sm font-mono uppercase text-[#0B1120] focus:border-[#B58938] focus:ring-2 focus:ring-[#B58938]/20 focus:outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Operator Quote (USD)
                    </label>
                    <input
                      type="number"
                      value={operatorQuoteUsd}
                      onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1120] focus:border-[#B58938] focus:ring-2 focus:ring-[#B58938]/20 focus:outline-none transition"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taxesIncluded}
                    onChange={(e) => setTaxesIncluded(e.target.checked)}
                    className="rounded border-stone-300 text-[#B58938] focus:ring-[#B58938]"
                  />
                  Operator quote already includes federal taxes (reverse-calculate base)
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Markup %
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={brokerMarkupPercent}
                      onChange={(e) =>
                        setBrokerMarkupPercent(Number(e.target.value))
                      }
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3 py-2 text-sm font-mono tabular-nums text-[#0B1120] focus:border-[#B58938] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Passengers
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="19"
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3 py-2 text-sm font-mono tabular-nums text-[#0B1120] focus:border-[#B58938] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Segments
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={segmentCount}
                      onChange={(e) => setSegmentCount(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3 py-2 text-sm font-mono tabular-nums text-[#0B1120] focus:border-[#B58938] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      2026 IRS Tax Regime
                    </label>
                    <select
                      value={taxRegime}
                      onChange={(e) =>
                        setTaxRegime(e.target.value as TripTaxRegime)
                      }
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3 py-2 text-xs font-medium bg-white text-[#0B1120] focus:border-[#B58938] focus:outline-none"
                    >
                      <option value="domestic_or_225_zone">
                        Domestic / 225-Mi Zone (7.5% + $5.30/seg)
                      </option>
                      <option value="international">
                        International ($23.40/pax Arr/Dep)
                      </option>
                    </select>
                  </div>

                  {taxRegime === 'domestic_or_225_zone' ? (
                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isRuralExempt}
                          onChange={(e) => setIsRuralExempt(e.target.checked)}
                          className="rounded border-stone-300 text-[#B58938]"
                        />
                        Rural airport segment exemption
                      </label>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                        US Intl Events (Arr + Dep)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="4"
                        value={intlDeparturesArrivals}
                        onChange={(e) =>
                          setIntlDeparturesArrivals(Number(e.target.value))
                        }
                        className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#B58938] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {routeFlag.isLikelyBahamas225Zone && (
                  <p className="text-xs text-[#87611D] bg-amber-50/90 border border-amber-300/70 rounded-xl px-3.5 py-2.5 leading-relaxed">
                    Bahamas routing detected: flights within 225 miles of the US border generally remain subject to domestic 7.5% FET under IRC § 4262(a).
                  </p>
                )}

                <hr className="border-stone-200/80" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Brokerage Name
                    </label>
                    <input
                      type="text"
                      value={brokerName}
                      onChange={(e) => setBrokerName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3.5 py-2 text-xs font-medium text-[#0B1120] focus:border-[#B58938] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      14 CFR § 295.24 Capacity
                    </label>
                    <select
                      value={capacity}
                      onChange={(e) =>
                        setCapacity(e.target.value as BrokerCapacity)
                      }
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3 py-2 text-xs font-medium bg-white text-[#0B1120] focus:border-[#B58938] focus:outline-none"
                    >
                      <option value="agent_of_charterer">
                        Agent of the Charterer
                      </option>
                      <option value="agent_of_carrier">
                        Agent of the Air Carrier
                      </option>
                      <option value="principal_indirect_carrier">
                        Principal / Indirect Carrier
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carriesInsurance}
                        onChange={(e) => setCarriesInsurance(e.target.checked)}
                        className="rounded border-stone-300 text-[#B58938]"
                      />
                      Broker liability policy active
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasRelationship}
                        onChange={(e) => setHasRelationship(e.target.checked)}
                        className="rounded border-stone-300 text-[#B58938]"
                      />
                      Carrier corporate affiliation
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                      Broker Insurance Limit
                    </label>
                    <input
                      type="text"
                      disabled={!carriesInsurance}
                      value={insuranceLimit}
                      onChange={(e) => setInsuranceLimit(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-stone-300/90 px-3.5 py-2 text-xs font-mono disabled:bg-stone-100 disabled:text-stone-400"
                    />
                  </div>
                </div>
              </div>

              {/* Right Card: Itemized 2026 Tax Ledger + Save to 3-Option Proposal */}
              <div className="bg-white rounded-2xl shadow-[0_2px_16px_rgba(11,17,32,0.04)] border border-stone-200/90 p-6 md:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#966E26]">
                      Step 03 • Audit &amp; Ledger
                    </span>
                    <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#0B1120]">
                      Client Ledger &amp; Compliance Verification
                    </h2>
                  </div>

                  {/* Save to Option 1 / 2 / 3 Action Bar */}
                  <div className="rounded-xl bg-[#0B1120] p-4 space-y-2.5 text-white">
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#DFBE7B]">
                      Assign Aircraft to Client Proposal Slot
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 3] as const).map((slotNum) => {
                        const isOccupied = Boolean(slots[slotNum - 1])
                        return (
                          <button
                            key={slotNum}
                            type="button"
                            onClick={() => handleSaveToSlot(slotNum)}
                            className={`fluent-btn text-xs font-semibold py-2 px-2 rounded-lg ${
                              isOccupied
                                ? 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
                                : 'bg-[#B58938] hover:bg-[#9E752C] text-white'
                            }`}
                          >
                            {isOccupied
                              ? `Update Option 0${slotNum}`
                              : `Save Option 0${slotNum}`}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* 2026 IRS Tax Summary Card */}
                  <div className="rounded-xl bg-[#F6F5F0] border border-stone-200/90 p-4 space-y-2 text-xs tabular-nums">
                    <div className="flex justify-between text-stone-600">
                      <span>Net Operator Base Charter</span>
                      <span className="font-mono font-medium text-stone-800">
                        {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>Broker Service Fee ({brokerMarkupPercent}%)</span>
                      <span className="font-mono font-medium text-stone-800">
                        {formatUsd(taxBreakdown.brokerMarkupUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-stone-800 border-t border-stone-200 pt-2">
                      <span>Taxable Charter Subtotal</span>
                      <span className="font-mono">
                        {formatUsd(taxBreakdown.taxableCharterSubtotalUsd)}
                      </span>
                    </div>

                    {taxRegime === 'domestic_or_225_zone' ? (
                      <>
                        <div className="flex justify-between text-stone-600">
                          <span>2026 US Federal Excise Tax (7.5%)</span>
                          <span className="font-mono font-medium text-stone-800">
                            {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                          </span>
                        </div>
                        <div className="flex justify-between text-stone-600">
                          <span>
                            2026 Domestic Segment Tax ({passengerCount} pax ×{' '}
                            {isRuralExempt ? 0 : segmentCount} seg × $5.30)
                          </span>
                          <span className="font-mono font-medium text-stone-800">
                            {formatUsd(taxBreakdown.domesticSegmentTaxUsd)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-stone-600">
                        <span>
                          2026 Intl Air Travel Facilities Tax ({passengerCount} pax ×{' '}
                          {intlDeparturesArrivals} × $23.40)
                        </span>
                        <span className="font-mono font-medium text-stone-800">
                          {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-base font-bold text-[#0B1120] border-t border-stone-300 pt-2.5">
                      <span>Client All-In Total</span>
                      <span className="font-mono text-[#966E26]">
                        {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                      </span>
                    </div>
                  </div>

                  {/* Part 135 Badge */}
                  {complianceResult.isVerifiedPart135 &&
                  complianceResult.aircraft ? (
                    <div className="rounded-xl bg-emerald-950/[0.04] border border-emerald-800/20 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-900">
                          <span className="w-2 h-2 rounded-full bg-emerald-600" />
                          Verified Part 135 OpSpecs D085
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-900/10 text-emerald-950">
                          {complianceResult.aircraft.safetyRating}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[#0B1120]">
                        {complianceResult.aircraft.carrierLegalName}
                      </p>
                      <p className="text-xs text-stone-600 mt-0.5">
                        Cert #{complianceResult.aircraft.certificateDesignator} •{' '}
                        {complianceResult.aircraft.aircraftType} (
                        {complianceResult.aircraft.maxPassengers} pax)
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-red-950/[0.04] border border-red-800/25 p-3.5">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-red-800">
                        Compliance Alert — Part 135 Unverified
                      </span>
                      <p className="mt-1 text-xs text-red-950 leading-relaxed">
                        {complianceResult.warnings[0]}
                      </p>
                    </div>
                  )}

                  {/* 14 CFR Part 295 Block */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
                        Generated 14 CFR § 295.24 Disclosure
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="fluent-btn text-xs font-semibold px-3 py-1 rounded-lg bg-[#0B1120] text-white hover:bg-slate-800"
                      >
                        {copied ? 'Copied' : 'Copy Text'}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-[#FAF9F6] border border-stone-200 rounded-xl p-3.5 text-stone-700">
                      {complianceResult.disclosureText}
                    </pre>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Section: 3-Option Side-by-Side Proposal Comparison Deck */}
            <ProposalComparisonDeck
              clientName={clientName}
              onClientNameChange={setClientName}
              tripDate={tripDate}
              onTripDateChange={setTripDate}
              slots={slots}
              activeEditingSlot={activeEditingSlot}
              brokerName={brokerName}
              brokerCapacity={capacity}
              hasCarrierRelationship={hasRelationship}
              carriesBrokerLiabilityInsurance={carriesInsurance}
              brokerLiabilityLimit={insuranceLimit}
              onLoadSlotToEditor={handleLoadSlotToEditor}
              onClearSlot={handleClearSlot}
              onUpdateTierLabel={handleUpdateTierLabel}
              onLoadDemoProposal={handleLoadDemoProposal}
              onOpenPreview={() => setViewMode('preview')}
            />
          </div>
        )}
      </main>
    </div>
  )
}