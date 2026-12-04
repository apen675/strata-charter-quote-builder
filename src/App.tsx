import { useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import ProposalComparisonDeck from './components/ProposalComparisonDeck'
import fleetData from './data/part135Fleet.json'
import type {
  BrokerCapacity,
  OperatingPart,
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
  const [operatingPart, setOperatingPart] = useState<OperatingPart>('part_135')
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
    '24/7 Flight Desk · charter@sflcharter.com · (954) 555-0142'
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
    operatingPart,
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
    operatingPart,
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
    const defaultLabel =
      operatingPart === 'part_91'
        ? 'Part 91 Owner / Dry Lease Option'
        : DEFAULT_TIER_LABELS[slotNumber]

    const nextOption: ProposalOption = {
      slotNumber,
      tierLabel: existing?.tierLabel || defaultLabel,
      operatingPart,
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
    setOperatingPart(option.operatingPart)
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
      operatingPart: OperatingPart
      tierLabel: string
      tailNumber: string
      aircraftType: string
      operatorQuoteUsd: number
    }> = [
      {
        slotNumber: 1,
        operatingPart: 'part_91',
        tierLabel: 'Part 91 Dry-Lease / Owner Estimate',
        tailNumber: 'N910FX',
        aircraftType: 'Cessna Citation CJ4',
        operatorQuoteUsd: 14200,
      },
      {
        slotNumber: 2,
        operatingPart: 'part_135',
        tierLabel: 'Recommended Part 135 Light Jet',
        tailNumber: 'N128BC',
        aircraftType: 'Embraer Phenom 300E',
        operatorQuoteUsd: 18400,
      },
      {
        slotNumber: 3,
        operatingPart: 'part_135',
        tierLabel: 'Part 135 Super-Midsize Upgrade',
        tailNumber: 'N350PB',
        aircraftType: 'Bombardier Challenger 350',
        operatorQuoteUsd: 26900,
      },
    ]

    const populated = demoSpecs.map((spec) => {
      const demoTaxes = calculate2026CharterTaxes({
        operatingPart: spec.operatingPart,
        operatorQuoteUsd: spec.operatorQuoteUsd,
        operatorQuoteIncludesTax: false,
        brokerMarkupPercent: spec.operatingPart === 'part_91' ? 0 : 8,
        passengerCount: 6,
        segmentCount: 1,
        taxRegime: 'domestic_or_225_zone',
        isRuralAirportExempt: false,
        internationalArrivalsAndDepartures: 2,
      })

      return {
        slotNumber: spec.slotNumber,
        tierLabel: spec.tierLabel,
        operatingPart: spec.operatingPart,
        tailNumber: spec.tailNumber,
        aircraftType: spec.aircraftType,
        routeInput: 'KBCT -> KTEB',
        operatorQuoteUsd: spec.operatorQuoteUsd,
        taxesIncluded: false,
        brokerMarkupPercent: spec.operatingPart === 'part_91' ? 0 : 8,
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
    <div className="min-h-screen bg-[#F7F7F5] print:bg-white text-neutral-900">
      {/* Clean Architectural Navigation Bar */}
      <header className="print:hidden bg-white border-b border-neutral-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h1 className="font-editorial text-2xl font-medium tracking-tight text-neutral-900">
              Charter Quote Desk
            </h1>
            <span className="hidden sm:inline-block text-xs text-neutral-400">
              Part 135 · Part 91 · 2026 IRS Excise · 14 CFR § 295.24
            </span>
          </div>

          <div className="inline-flex rounded-md bg-[#F7F7F5] p-1 border border-neutral-200 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('workbench')}
              className={`ui-btn px-3.5 py-1.5 rounded text-xs font-medium ${
                viewMode === 'workbench'
                  ? 'bg-white text-neutral-900 shadow-2xs border border-neutral-200/80'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Quote Workbench
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`ui-btn px-3.5 py-1.5 rounded text-xs font-medium ${
                viewMode === 'preview'
                  ? 'bg-[#111827] text-white'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Client PDF Preview ({populatedCount}/3)
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-6 py-7 print:p-0">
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
          <div className="view-transition space-y-6">
            {/* Operator Email Intake */}
            <section className="bg-white rounded-lg border border-neutral-200 p-6 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-neutral-900">
                    Operator Quote Intake
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Paste raw operator email text to parse aircraft, tail number, route, and base rate.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_OPERATOR_EMAILS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleLoadSample(sample.text)}
                      className="ui-btn text-xs font-medium px-2.5 py-1.5 rounded-md bg-[#F7F7F5] hover:bg-neutral-200/70 text-neutral-700 border border-neutral-300"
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
                placeholder="Paste raw email from Avinode, direct charter operator, or Part 91 flight department..."
                className="w-full rounded-md border border-neutral-300 bg-[#FAFAF9] p-3 text-xs leading-relaxed font-mono text-neutral-800 focus:bg-white focus:border-neutral-900 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-neutral-500 space-y-0.5">
                  {parseNotes.map((note, idx) => (
                    <p key={idx}>· {note}</p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail)}
                  className="ui-btn px-4 py-2 rounded-md bg-[#111827] hover:bg-neutral-800 text-white text-xs font-medium"
                >
                  Extract Quote Details
                </button>
              </div>
            </section>

            {/* Middle Grid: Trip Parameters + Ledger & Compliance */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card: Aircraft, Regulatory Mode & Tax Inputs */}
              <div className="bg-white rounded-lg border border-neutral-200 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold tracking-tight text-neutral-900">
                    Trip & Regulatory Parameters
                  </h2>
                  {activeEditingSlot && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-amber-100/80 text-amber-900 border border-amber-300/60">
                      Editing Option {activeEditingSlot}
                    </span>
                  )}
                </div>

                {/* Part 135 vs Part 91 Operating Rules Selector */}
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1.5">
                    Operating Authority
                  </label>
                  <div className="grid grid-cols-2 gap-2 rounded-md bg-[#F7F7F5] p-1 border border-neutral-200">
                    <button
                      type="button"
                      onClick={() => setOperatingPart('part_135')}
                      className={`ui-btn py-1.5 px-3 rounded text-xs font-medium ${
                        operatingPart === 'part_135'
                          ? 'bg-white text-neutral-900 shadow-2xs border border-neutral-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      Part 135 (Commercial Charter)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOperatingPart('part_91')}
                      className={`ui-btn py-1.5 px-3 rounded text-xs font-medium ${
                        operatingPart === 'part_91'
                          ? 'bg-[#111827] text-white'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      Part 91 (Owner / Dry Lease)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      Tail Number
                    </label>
                    <input
                      type="text"
                      value={tailInput}
                      onChange={(e) => setTailInput(e.target.value)}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono font-medium uppercase text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      Aircraft Model
                    </label>
                    <input
                      type="text"
                      value={aircraftType}
                      onChange={(e) => setAircraftType(e.target.value)}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Fleet Selector (Shows Part 135 and Part 91 tails) */}
                <div className="flex flex-wrap gap-1.5">
                  {sampleFleet.map((plane) => (
                    <button
                      key={plane.tailNumber}
                      type="button"
                      onClick={() => {
                        setTailInput(plane.tailNumber)
                        setAircraftType(plane.aircraftType)
                      }}
                      className={`ui-btn text-[11px] font-mono px-2 py-0.5 rounded border ${
                        plane.operatingPart === 'part_91'
                          ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-800 border-slate-300'
                          : 'bg-[#F7F7F5] hover:bg-neutral-200/70 text-neutral-700 border-neutral-200'
                      }`}
                    >
                      {plane.tailNumber} (
                      {plane.operatingPart === 'part_91' ? 'P91' : plane.homeBaseIcao})
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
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
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono uppercase text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      {operatingPart === 'part_91'
                        ? 'Direct Trip / Lease Cost (USD)'
                        : 'Operator Quote (USD)'}
                    </label>
                    <input
                      type="number"
                      value={operatorQuoteUsd}
                      onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>
                </div>

                {operatingPart === 'part_135' && (
                  <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taxesIncluded}
                      onChange={(e) => setTaxesIncluded(e.target.checked)}
                      className="rounded border-neutral-300 text-neutral-900"
                    />
                    Operator quote already includes federal taxes (reverse-calculate base)
                  </label>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      {operatingPart === 'part_91'
                        ? 'Coord / Mgmt Fee %'
                        : 'Broker Markup %'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={brokerMarkupPercent}
                      onChange={(e) =>
                        setBrokerMarkupPercent(Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      Passengers
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="19"
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      Segments
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={segmentCount}
                      onChange={(e) => setSegmentCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>
                </div>

                {operatingPart === 'part_135' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600">
                        2026 IRS Tax Regime
                      </label>
                      <select
                        value={taxRegime}
                        onChange={(e) =>
                          setTaxRegime(e.target.value as TripTaxRegime)
                        }
                        className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs bg-white text-neutral-900 focus:border-neutral-900 focus:outline-none"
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
                      <div className="flex items-end pb-1.5">
                        <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isRuralExempt}
                            onChange={(e) => setIsRuralExempt(e.target.checked)}
                            className="rounded border-neutral-300 text-neutral-900"
                          />
                          Rural airport segment exemption
                        </label>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-neutral-600">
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
                          className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-mono tabular-nums focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-700 bg-slate-100 border border-slate-300 rounded-md px-3 py-2 leading-relaxed">
                    Part 91 non-commercial mode active: IRC § 4261 commercial 7.5% FET and segment fees are set to $0.00 (fuel excise taxes apply at the pump).
                  </p>
                )}

                {operatingPart === 'part_135' && routeFlag.isLikelyBahamas225Zone && (
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 leading-relaxed">
                    Bahamas routing detected: flights within 225 miles of the US border generally remain subject to domestic 7.5% FET under IRC § 4262(a).
                  </p>
                )}

                <hr className="border-neutral-200" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      Brokerage / Desk Name
                    </label>
                    <input
                      type="text"
                      value={brokerName}
                      onChange={(e) => setBrokerName(e.target.value)}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      14 CFR § 295.24 Capacity
                    </label>
                    <select
                      value={capacity}
                      disabled={operatingPart === 'part_91'}
                      onChange={(e) =>
                        setCapacity(e.target.value as BrokerCapacity)
                      }
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs bg-white text-neutral-900 disabled:bg-neutral-100 disabled:text-neutral-400 focus:border-neutral-900 focus:outline-none"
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
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carriesInsurance}
                        onChange={(e) => setCarriesInsurance(e.target.checked)}
                        className="rounded border-neutral-300 text-neutral-900"
                      />
                      Broker liability policy active
                    </label>
                    <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasRelationship}
                        onChange={(e) => setHasRelationship(e.target.checked)}
                        className="rounded border-neutral-300 text-neutral-900"
                      />
                      Carrier corporate affiliation
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600">
                      Broker Insurance Limit
                    </label>
                    <input
                      type="text"
                      disabled={!carriesInsurance}
                      value={insuranceLimit}
                      onChange={(e) => setInsuranceLimit(e.target.value)}
                      className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-mono disabled:bg-neutral-100 disabled:text-neutral-400"
                    />
                  </div>
                </div>
              </div>

              {/* Right Card: Itemized Ledger & Regulatory Verification */}
              <div className="bg-white rounded-lg border border-neutral-200 p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <h2 className="text-base font-semibold tracking-tight text-neutral-900">
                    Pricing Ledger & Compliance
                  </h2>

                  {/* Save to Option 1 / 2 / 3 Action Bar */}
                  <div className="rounded-md bg-[#F7F7F5] border border-neutral-200 p-3 space-y-2">
                    <span className="block text-xs font-medium text-neutral-600">
                      Save current quote to proposal comparison:
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 3] as const).map((slotNum) => {
                        const isOccupied = Boolean(slots[slotNum - 1])
                        return (
                          <button
                            key={slotNum}
                            type="button"
                            onClick={() => handleSaveToSlot(slotNum)}
                            className={`ui-btn text-xs font-medium py-1.5 px-2 rounded-md ${
                              isOccupied
                                ? 'bg-white hover:bg-neutral-100 text-neutral-900 border border-neutral-300'
                                : 'bg-[#111827] hover:bg-neutral-800 text-white'
                            }`}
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
                  <div className="rounded-md bg-[#F7F7F5] border border-neutral-200 p-4 space-y-2 text-xs tabular-nums">
                    <div className="flex justify-between text-neutral-600">
                      <span>
                        {operatingPart === 'part_91'
                          ? 'Direct Trip / Dry-Lease Base'
                          : 'Net Operator Base Charter'}
                      </span>
                      <span className="font-mono text-neutral-900">
                        {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-neutral-600">
                      <span>
                        {operatingPart === 'part_91'
                          ? `Coordination / Mgmt Fee (${brokerMarkupPercent}%)`
                          : `Broker Service Fee (${brokerMarkupPercent}%)`}
                      </span>
                      <span className="font-mono text-neutral-900">
                        {formatUsd(taxBreakdown.brokerMarkupUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-neutral-800 border-t border-neutral-200 pt-2">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        {formatUsd(taxBreakdown.taxableCharterSubtotalUsd)}
                      </span>
                    </div>

                    {operatingPart === 'part_91' ? (
                      <div className="flex justify-between text-neutral-600">
                        <span>Commercial FET & Segment Fees (Part 91 Exempt)</span>
                        <span className="font-mono text-neutral-900">$0.00</span>
                      </div>
                    ) : taxRegime === 'domestic_or_225_zone' ? (
                      <>
                        <div className="flex justify-between text-neutral-600">
                          <span>2026 US Federal Excise Tax (7.5%)</span>
                          <span className="font-mono text-neutral-900">
                            {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                          </span>
                        </div>
                        <div className="flex justify-between text-neutral-600">
                          <span>
                            2026 Domestic Segment Tax ({passengerCount} pax ×{' '}
                            {isRuralExempt ? 0 : segmentCount} seg × $5.30)
                          </span>
                          <span className="font-mono text-neutral-900">
                            {formatUsd(taxBreakdown.domesticSegmentTaxUsd)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-neutral-600">
                        <span>
                          2026 Intl Air Travel Facilities Tax ({passengerCount} pax ×{' '}
                          {intlDeparturesArrivals} × $23.40)
                        </span>
                        <span className="font-mono text-neutral-900">
                          {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm font-semibold text-neutral-900 border-t border-neutral-300 pt-2">
                      <span>Client All-In Total</span>
                      <span className="font-mono text-neutral-900">
                        {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                      </span>
                    </div>
                  </div>

                  {/* Regulatory Badge (Part 91 Mode vs Part 135 Verified vs Illegal Charter Alert) */}
                  {operatingPart === 'part_91' ? (
                    <div className="rounded-md bg-slate-100/80 border border-slate-300 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          14 CFR Part 91 — Non-Commercial Flight
                        </span>
                        <span className="text-[11px] font-medium text-slate-600">
                          Owner / Dry Lease
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-neutral-900">
                        {complianceResult.aircraft?.carrierLegalName ||
                          'Lessee / Owner Operational Control'}
                      </p>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        Exempt from commercial 7.5% FET · Subject to 14 CFR § 91.23 dry-lease rules
                      </p>
                      {complianceResult.warnings.length > 0 && (
                        <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                          {complianceResult.warnings[0]}
                        </p>
                      )}
                    </div>
                  ) : complianceResult.isVerifiedPart135 &&
                    complianceResult.aircraft ? (
                    <div className="rounded-md bg-emerald-50/60 border border-emerald-200 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-900">
                          Verified Part 135 OpSpecs D085
                        </span>
                        <span className="text-[11px] font-medium text-emerald-800">
                          {complianceResult.aircraft.safetyRating}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-neutral-900">
                        {complianceResult.aircraft.carrierLegalName}
                      </p>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        Cert #{complianceResult.aircraft.certificateDesignator} ·{' '}
                        {complianceResult.aircraft.aircraftType} (
                        {complianceResult.aircraft.maxPassengers} pax)
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-md bg-red-50/70 border border-red-200 p-3.5 space-y-2.5">
                      <div>
                        <span className="text-xs font-semibold text-red-800">
                          {complianceResult.aircraft?.operatingPart === 'part_91'
                            ? 'Illegal Charter Guardrail — Part 91 Aircraft'
                            : 'Compliance Alert — Part 135 Unverified'}
                        </span>
                        <p className="mt-1 text-xs text-red-900 leading-relaxed">
                          {complianceResult.warnings[0]}
                        </p>
                      </div>

                      {complianceResult.aircraft?.operatingPart === 'part_91' && (
                        <button
                          type="button"
                          onClick={() => setOperatingPart('part_91')}
                          className="ui-btn text-xs font-medium px-3 py-1.5 rounded bg-[#111827] hover:bg-neutral-800 text-white"
                        >
                          Switch to Part 91 Owner / Dry Lease Mode
                        </button>
                      )}
                    </div>
                  )}

                  {/* Regulatory Disclosure Block */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-neutral-600">
                        {operatingPart === 'part_91'
                          ? '14 CFR Part 91 Operational Control Notice'
                          : '14 CFR § 295.24 Mandatory Disclosure'}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="ui-btn text-xs font-medium px-2.5 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-300"
                      >
                        {copied ? 'Copied' : 'Copy Text'}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-[#FAFAF9] border border-neutral-200 rounded-md p-3.5 text-neutral-700">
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