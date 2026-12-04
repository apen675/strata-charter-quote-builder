import { useState } from 'react'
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
    <div className="min-h-screen bg-slate-100 text-slate-900 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Charter Quote Builder
          </h1>
          <p className="mt-1 text-slate-600">
            Paste-to-Quote Extractor, 2026 IRS Tax Engine &amp; 3-Option Part 295 Proposal Builder
          </p>
        </header>

        {/* Top Panel: Paste-to-Quote Raw Operator Email Input */}
        <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. Paste Raw Operator Quote Email
              </h2>
              <p className="text-xs text-slate-500">
                Drop in an operator email to extract aircraft, route, passengers, and pricing.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_OPERATOR_EMAILS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => handleLoadSample(sample.text)}
                  className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300"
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
            placeholder="Paste operator email text here..."
            className="w-full rounded-lg border border-slate-300 p-3 text-sm font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 space-y-0.5">
              {parseNotes.map((note, idx) => (
                <p key={idx}>• {note}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => applyParsedEmail(rawEmail)}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              Extract Quote Details
            </button>
          </div>
        </section>

        {/* Middle Grid: Active Quote Workbench + Compliance & Tax Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Card: Trip, Margin & 2026 IRS Tax Inputs */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                2. Aircraft, Margin &amp; 2026 IRS Tax Parameters
              </h2>
              {activeEditingSlot && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  Editing Option {activeEditingSlot}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Tail Number
                </label>
                <input
                  type="text"
                  value={tailInput}
                  onChange={(e) => setTailInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-mono uppercase focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Aircraft Type
                </label>
                <input
                  type="text"
                  value={aircraftType}
                  onChange={(e) => setAircraftType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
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
                  className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300"
                >
                  {plane.tailNumber} ({plane.homeBaseIcao})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Route
                </label>
                <input
                  type="text"
                  value={routeInput}
                  onChange={(e) => {
                    setRouteInput(e.target.value)
                    syncRouteTaxDefaults(e.target.value)
                  }}
                  placeholder="e.g., KFXE -> KTEB"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Operator Quote (USD)
                </label>
                <input
                  type="number"
                  value={operatorQuoteUsd}
                  onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={taxesIncluded}
                onChange={(e) => setTaxesIncluded(e.target.checked)}
                className="rounded border-slate-300"
              />
              Operator quote already includes federal taxes (reverse-calculate base)
            </label>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Broker Markup %
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={brokerMarkupPercent}
                  onChange={(e) => setBrokerMarkupPercent(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Passengers
                </label>
                <input
                  type="number"
                  min="1"
                  max="19"
                  value={passengerCount}
                  onChange={(e) => setPassengerCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Segments
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={segmentCount}
                  onChange={(e) => setSegmentCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  IRS Tax Regime
                </label>
                <select
                  value={taxRegime}
                  onChange={(e) => setTaxRegime(e.target.value as TripTaxRegime)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-600 focus:outline-none"
                >
                  <option value="domestic_or_225_zone">
                    Domestic / 225-Mi Zone (7.5% + $5.30/seg)
                  </option>
                  <option value="international">
                    International ($23.40/pax Arrival/Departure)
                  </option>
                </select>
              </div>

              {taxRegime === 'domestic_or_225_zone' ? (
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isRuralExempt}
                      onChange={(e) => setIsRuralExempt(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Rural airport segment exemption
                  </label>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {routeFlag.isLikelyBahamas225Zone && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Bahamas routing detected: flights within 225 miles of the US border generally remain subject to domestic 7.5% FET under IRC § 4262(a).
              </p>
            )}

            <hr className="border-slate-200" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Brokerage Name
                </label>
                <input
                  type="text"
                  value={brokerName}
                  onChange={(e) => setBrokerName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  14 CFR § 295.24 Capacity
                </label>
                <select
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value as BrokerCapacity)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-600 focus:outline-none"
                >
                  <option value="agent_of_charterer">Agent of the Charterer</option>
                  <option value="agent_of_carrier">Agent of the Air Carrier</option>
                  <option value="principal_indirect_carrier">
                    Principal / Indirect Carrier
                  </option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={carriesInsurance}
                    onChange={(e) => setCarriesInsurance(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Broker liability policy active
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasRelationship}
                    onChange={(e) => setHasRelationship(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Carrier corporate affiliation
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Broker Insurance Limit
                </label>
                <input
                  type="text"
                  disabled={!carriesInsurance}
                  value={insuranceLimit}
                  onChange={(e) => setInsuranceLimit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Right Card: Itemized 2026 Tax Ledger + Save to 3-Option Proposal */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                3. Client Pricing Breakdown &amp; Save to Proposal
              </h2>

              {/* Save to Option 1 / 2 / 3 Action Bar */}
              <div className="rounded-lg bg-blue-50/70 border border-blue-200 p-3.5 space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-blue-900">
                  Add Current Quote to Client Comparison Deck
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((slotNum) => {
                    const isOccupied = Boolean(slots[slotNum - 1])
                    return (
                      <button
                        key={slotNum}
                        type="button"
                        onClick={() => handleSaveToSlot(slotNum)}
                        className="text-xs font-semibold py-2 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                      >
                        {isOccupied
                          ? `Update Option ${slotNum}`
                          : `Save to Option ${slotNum}`}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 2026 IRS Tax Summary Card */}
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Net Operator Base Charter</span>
                  <span className="font-mono">
                    {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Broker Service Fee ({brokerMarkupPercent}%)</span>
                  <span className="font-mono">
                    {formatUsd(taxBreakdown.brokerMarkupUsd)}
                  </span>
                </div>
                <div className="flex justify-between font-medium text-slate-800 border-t border-slate-200 pt-1.5">
                  <span>Taxable Charter Subtotal</span>
                  <span className="font-mono">
                    {formatUsd(taxBreakdown.taxableCharterSubtotalUsd)}
                  </span>
                </div>

                {taxRegime === 'domestic_or_225_zone' ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>2026 US Federal Excise Tax (7.5%)</span>
                      <span className="font-mono">
                        {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>
                        2026 Domestic Segment Tax ({passengerCount} pax ×{' '}
                        {isRuralExempt ? 0 : segmentCount} seg × $5.30)
                      </span>
                      <span className="font-mono">
                        {formatUsd(taxBreakdown.domesticSegmentTaxUsd)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-slate-600">
                    <span>
                      2026 Intl Air Travel Facilities Tax ({passengerCount} pax ×{' '}
                      {intlDeparturesArrivals} × $23.40)
                    </span>
                    <span className="font-mono">
                      {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-base font-bold text-slate-900 border-t border-slate-300 pt-2">
                  <span>Client All-In Proposal Total</span>
                  <span className="font-mono text-blue-700">
                    {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                  </span>
                </div>
              </div>

              {/* Part 135 Badge */}
              {complianceResult.isVerifiedPart135 && complianceResult.aircraft ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Verified Part 135 OpSpecs D085
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                      {complianceResult.aircraft.safetyRating}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {complianceResult.aircraft.carrierLegalName}
                  </p>
                  <p className="text-xs text-slate-600">
                    Cert #{complianceResult.aircraft.certificateDesignator} •{' '}
                    {complianceResult.aircraft.aircraftType} (
                    {complianceResult.aircraft.maxPassengers} pax)
                  </p>
                </div>
              ) : (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-red-800">
                    Compliance Alert — Part 135 Unverified
                  </span>
                  <p className="mt-1 text-xs text-red-900">
                    {complianceResult.warnings[0]}
                  </p>
                </div>
              )}

              {/* 14 CFR Part 295 Block */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Generated 14 CFR § 295.24 Disclosure
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="text-xs font-semibold px-3 py-1 rounded bg-slate-900 text-white hover:bg-slate-800"
                  >
                    {copied ? 'Copied!' : 'Copy Disclosure'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-slate-800">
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
        />
      </div>
    </div>
  )
}