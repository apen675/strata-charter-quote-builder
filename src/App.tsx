import { useEffect, useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import FaaRegistryBar from './components/FaaRegistryBar'
import ProposalComparisonDeck from './components/ProposalComparisonDeck'
import fleetData from './data/part135Fleet.json'
import type {
  BrokerCapacity,
  OperatingPart,
  Part135AircraftRecord,
  ProposalOption,
  RegistryMetadata,
  TripTaxRegime,
} from './types/charter'
import { loadRegistryFromBrowser } from './utils/fleetStorage'
import {
  getActiveRegistryMeta,
  setActiveFleetRegistry,
  verifyAndBuildPart295Disclosure,
} from './utils/part135Lookup'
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
  const [registryMeta, setRegistryMeta] = useState<RegistryMetadata>(() =>
    getActiveRegistryMeta()
  )
  const [rawEmail, setRawEmail] = useState(SAMPLE_OPERATOR_EMAILS[0].text)
  const [parseNotes, setParseNotes] = useState<string[]>([])

  useEffect(() => {
    loadRegistryFromBrowser().then((stored) => {
      if (stored && stored.records.length > 0) {
        setActiveFleetRegistry(stored.records, stored.meta)
        setRegistryMeta(stored.meta)
      }
    })
  }, [])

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
  const quickSampleButtons = sampleFleet.slice(0, 8)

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
    <div className="min-h-screen bg-[#F3EFEA] print:bg-white text-[#1C1917]">
      {/* Warm Editorial Navigation Header */}
      <header className="print:hidden bg-[#FAF8F5]/95 border-b border-[#DDD6CC] sticky top-0 z-20 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[10px] font-semibold italic uppercase tracking-[0.22em] px-3 py-1 rounded-full bg-[#1C1917] text-[#FAF8F5]">
              Flight Desk
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C1917]">
              Charter Quote Desk
            </h1>
            <span className="hidden md:inline-block text-[11px] uppercase tracking-[0.2em] text-[#78716C]">
              ✦ Part 135 & Part 91
            </span>
          </div>

          <div className="inline-flex rounded-full bg-[#EFECE6] p-1 border border-[#D6CEC2] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('workbench')}
              className={`ui-btn px-4 py-1.5 rounded-full text-xs font-medium ${
                viewMode === 'workbench'
                  ? 'bg-white text-[#1C1917] shadow-2xs border border-[#DDD6CC]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Quote Workbench
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`ui-btn px-4 py-1.5 rounded-full text-xs font-medium ${
                viewMode === 'preview'
                  ? 'bg-[#1C1917] text-[#FAF8F5]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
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
            {/* Official FAA Part 135 Registry Bar */}
            <FaaRegistryBar
              meta={registryMeta}
              onRegistryUpdated={setRegistryMeta}
            />

            {/* Operator Email Intake */}
            <section className="bg-[#FAF8F5] rounded-2xl border border-[#DDD6CC] p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8A6A4B]">
                    01 ✦ Email Parser
                  </p>
                  <h2 className="font-display mt-0.5 text-xl font-semibold tracking-tight text-[#1C1917]">
                    Operator Quote Intake
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_OPERATOR_EMAILS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleLoadSample(sample.text)}
                      className="ui-btn text-xs font-medium px-3 py-1.5 rounded-full bg-white hover:bg-[#EFECE6] text-[#44403C] border border-[#D6CEC2]"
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
                className="w-full rounded-xl border border-[#D6CEC2] bg-white p-3.5 text-xs leading-relaxed font-mono text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#78716C] space-y-0.5">
                  {parseNotes.map((note, idx) => (
                    <p key={idx}>· {note}</p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail)}
                  className="ui-btn px-5 py-2 rounded-full bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium"
                >
                  Extract Quote Details
                </button>
              </div>
            </section>

            {/* Middle Grid: Trip Parameters + Ledger & Compliance */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card: Aircraft, Regulatory Mode & Tax Inputs */}
              <div className="bg-[#FAF8F5] rounded-2xl border border-[#DDD6CC] p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8A6A4B]">
                      02 ✦ Flight & Authority
                    </p>
                    <h2 className="font-display mt-0.5 text-xl font-semibold tracking-tight text-[#1C1917]">
                      Trip & Regulatory Parameters
                    </h2>
                  </div>
                  {activeEditingSlot && (
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full bg-white text-[#8A6A4B] border border-[#D6CEC2]">
                      Editing Option 0{activeEditingSlot}
                    </span>
                  )}
                </div>

                {/* Part 135 vs Part 91 Operating Rules Selector */}
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E] mb-1.5">
                    Operating Authority
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#EFECE6] p-1 border border-[#D6CEC2]">
                    <button
                      type="button"
                      onClick={() => setOperatingPart('part_135')}
                      className={`ui-btn py-1.5 px-3 rounded-full text-xs font-medium ${
                        operatingPart === 'part_135'
                          ? 'bg-white text-[#1C1917] shadow-2xs border border-[#DDD6CC]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      Part 135 (Commercial)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOperatingPart('part_91')}
                      className={`ui-btn py-1.5 px-3 rounded-full text-xs font-medium ${
                        operatingPart === 'part_91'
                          ? 'bg-[#1C1917] text-[#FAF8F5]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      Part 91 (Owner / Lease)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Tail Number
                    </label>
                    <input
                      type="text"
                      value={tailInput}
                      onChange={(e) => setTailInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono font-medium uppercase text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Aircraft Model
                    </label>
                    <input
                      type="text"
                      value={aircraftType}
                      onChange={(e) => setAircraftType(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Fleet Selector */}
                <div className="flex flex-wrap gap-1.5">
                  {quickSampleButtons.map((plane) => (
                    <button
                      key={plane.tailNumber}
                      type="button"
                      onClick={() => {
                        setTailInput(plane.tailNumber)
                        setAircraftType(plane.aircraftType)
                      }}
                      className={`ui-btn text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${
                        plane.operatingPart === 'part_91'
                          ? 'bg-[#EFECE6] hover:bg-[#E5DFD5] text-[#1C1917] border-[#CFC6B8]'
                          : 'bg-white hover:bg-[#EFECE6] text-[#57534E] border-[#DDD6CC]'
                      }`}
                    >
                      {plane.tailNumber} (
                      {plane.operatingPart === 'part_91' ? 'P91' : plane.homeBaseIcao})
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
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
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono uppercase text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      {operatingPart === 'part_91'
                        ? 'Direct Trip / Lease Cost'
                        : 'Operator Quote (USD)'}
                    </label>
                    <input
                      type="number"
                      value={operatorQuoteUsd}
                      onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>
                </div>

                {operatingPart === 'part_135' && (
                  <label className="flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taxesIncluded}
                      onChange={(e) => setTaxesIncluded(e.target.checked)}
                      className="rounded border-[#CFC6B8] text-[#1C1917]"
                    />
                    Operator quote already includes federal taxes (reverse-calculate base)
                  </label>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      {operatingPart === 'part_91' ? 'Mgmt Fee %' : 'Markup %'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={brokerMarkupPercent}
                      onChange={(e) =>
                        setBrokerMarkupPercent(Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Passengers
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="19"
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Segments
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={segmentCount}
                      onChange={(e) => setSegmentCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>
                </div>

                {operatingPart === 'part_135' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                        2026 IRS Tax Regime
                      </label>
                      <select
                        value={taxRegime}
                        onChange={(e) =>
                          setTaxRegime(e.target.value as TripTaxRegime)
                        }
                        className="mt-1 w-full rounded-lg border border-[#D6CEC2] px-3 py-1.5 text-xs bg-white text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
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
                        <label className="flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isRuralExempt}
                            onChange={(e) => setIsRuralExempt(e.target.checked)}
                            className="rounded border-[#CFC6B8] text-[#1C1917]"
                          />
                          Rural airport segment exemption
                        </label>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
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
                          className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-sm font-mono tabular-nums focus:border-[#1C1917] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#44403C] bg-[#F3EFEA] border border-[#DDD6CC] rounded-xl px-3.5 py-2.5 leading-relaxed">
                    Part 91 non-commercial mode active: IRC § 4261 commercial 7.5% FET and segment fees are set to $0.00 (fuel excise taxes apply at the pump).
                  </p>
                )}

                {operatingPart === 'part_135' && routeFlag.isLikelyBahamas225Zone && (
                  <p className="text-xs text-[#6E5338] bg-[#F3EFEA] border border-[#D6CEC2] rounded-xl px-3.5 py-2.5 leading-relaxed">
                    Bahamas routing detected: flights within 225 miles of the US border generally remain subject to domestic 7.5% FET under IRC § 4262(a).
                  </p>
                )}

                <hr className="border-[#E5DFD5]" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Brokerage / Desk Name
                    </label>
                    <input
                      type="text"
                      value={brokerName}
                      onChange={(e) => setBrokerName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-xs text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      14 CFR § 295.24 Capacity
                    </label>
                    <select
                      value={capacity}
                      disabled={operatingPart === 'part_91'}
                      onChange={(e) =>
                        setCapacity(e.target.value as BrokerCapacity)
                      }
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] px-3 py-1.5 text-xs bg-white text-[#1C1917] disabled:bg-[#EFECE6] disabled:text-[#A8A29E] focus:border-[#1C1917] focus:outline-none"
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
                    <label className="flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carriesInsurance}
                        onChange={(e) => setCarriesInsurance(e.target.checked)}
                        className="rounded border-[#CFC6B8] text-[#1C1917]"
                      />
                      Broker liability policy active
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasRelationship}
                        onChange={(e) => setHasRelationship(e.target.checked)}
                        className="rounded border-[#CFC6B8] text-[#1C1917]"
                      />
                      Carrier corporate affiliation
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Broker Insurance Limit
                    </label>
                    <input
                      type="text"
                      disabled={!carriesInsurance}
                      value={insuranceLimit}
                      onChange={(e) => setInsuranceLimit(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D6CEC2] bg-white px-3 py-1.5 text-xs font-mono disabled:bg-[#EFECE6] disabled:text-[#A8A29E]"
                    />
                  </div>
                </div>
              </div>

              {/* Right Card: Itemized Ledger & Regulatory Verification */}
              <div className="bg-[#FAF8F5] rounded-2xl border border-[#DDD6CC] p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8A6A4B]">
                      03 ✦ Audit & Ledger
                    </p>
                    <h2 className="font-display mt-0.5 text-xl font-semibold tracking-tight text-[#1C1917]">
                      Pricing Ledger & Compliance
                    </h2>
                  </div>

                  {/* Save to Option 1 / 2 / 3 Action Bar */}
                  <div className="rounded-xl bg-[#F3EFEA] border border-[#DDD6CC] p-3.5 space-y-2.5">
                    <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                      Save quote to comparison deck:
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 3] as const).map((slotNum) => {
                        const isOccupied = Boolean(slots[slotNum - 1])
                        return (
                          <button
                            key={slotNum}
                            type="button"
                            onClick={() => handleSaveToSlot(slotNum)}
                            className={`ui-btn text-xs font-medium py-1.5 px-2 rounded-full ${
                              isOccupied
                                ? 'bg-white hover:bg-[#EFECE6] text-[#1C1917] border border-[#D6CEC2]'
                                : 'bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5]'
                            }`}
                          >
                            {isOccupied
                              ? `Update Option ${slotNum}`
                              : `Save Option 0${slotNum}`}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* 2026 IRS Tax Summary Card */}
                  <div className="rounded-xl bg-white border border-[#E5DFD5] p-4 space-y-2 text-xs tabular-nums">
                    <div className="flex justify-between text-[#57534E]">
                      <span>
                        {operatingPart === 'part_91'
                          ? 'Direct Trip / Dry-Lease Base'
                          : 'Net Operator Base Charter'}
                      </span>
                      <span className="font-mono text-[#1C1917]">
                        {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>
                        {operatingPart === 'part_91'
                          ? `Coordination / Mgmt Fee (${brokerMarkupPercent}%)`
                          : `Broker Service Fee (${brokerMarkupPercent}%)`}
                      </span>
                      <span className="font-mono text-[#1C1917]">
                        {formatUsd(taxBreakdown.brokerMarkupUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-[#1C1917] border-t border-[#EFECE6] pt-2">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        {formatUsd(taxBreakdown.taxableCharterSubtotalUsd)}
                      </span>
                    </div>

                    {operatingPart === 'part_91' ? (
                      <div className="flex justify-between text-[#57534E]">
                        <span>Commercial FET & Segment Fees (Part 91 Exempt)</span>
                        <span className="font-mono text-[#1C1917]">$0.00</span>
                      </div>
                    ) : taxRegime === 'domestic_or_225_zone' ? (
                      <>
                        <div className="flex justify-between text-[#57534E]">
                          <span>2026 US Federal Excise Tax (7.5%)</span>
                          <span className="font-mono text-[#1C1917]">
                            {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#57534E]">
                          <span>
                            2026 Domestic Segment Tax ({passengerCount} pax ×{' '}
                            {isRuralExempt ? 0 : segmentCount} seg × $5.30)
                          </span>
                          <span className="font-mono text-[#1C1917]">
                            {formatUsd(taxBreakdown.domesticSegmentTaxUsd)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-[#57534E]">
                        <span>
                          2026 Intl Air Travel Facilities Tax ({passengerCount} pax ×{' '}
                          {intlDeparturesArrivals} × $23.40)
                        </span>
                        <span className="font-mono text-[#1C1917]">
                          {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm font-semibold text-[#1C1917] border-t border-[#DDD6CC] pt-2.5">
                      <span>Client All-In Total</span>
                      <span className="font-mono text-[#1C1917]">
                        {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                      </span>
                    </div>
                  </div>

                  {/* Regulatory Badge */}
                  {operatingPart === 'part_91' ? (
                    <div className="rounded-xl bg-[#F3EFEA] border border-[#D6CEC2] p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1C1917]">
                          14 CFR Part 91 — Non-Commercial Flight
                        </span>
                        <span className="text-[11px] font-medium text-[#57534E]">
                          Owner / Dry Lease
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#1C1917]">
                        {complianceResult.aircraft?.carrierLegalName ||
                          'Lessee / Owner Operational Control'}
                      </p>
                      <p className="text-xs text-[#57534E] mt-0.5">
                        Exempt from commercial 7.5% FET · Subject to 14 CFR § 91.23 dry-lease rules
                      </p>
                      {complianceResult.warnings.length > 0 && (
                        <p className="mt-2 text-xs text-[#6E5338] bg-white border border-[#D6CEC2] rounded-lg p-2">
                          {complianceResult.warnings[0]}
                        </p>
                      )}
                    </div>
                  ) : complianceResult.isVerifiedPart135 &&
                    complianceResult.aircraft ? (
                    <div className="rounded-xl bg-emerald-950/[0.04] border border-emerald-800/20 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-900">
                          Verified Part 135 OpSpecs D085
                        </span>
                        <span className="text-[11px] font-medium text-emerald-800">
                          {complianceResult.aircraft.safetyRating}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#1C1917]">
                        {complianceResult.aircraft.carrierLegalName}
                      </p>
                      <p className="text-xs text-[#57534E] mt-0.5">
                        Cert #{complianceResult.aircraft.certificateDesignator} ·{' '}
                        {complianceResult.aircraft.aircraftType}
                        {complianceResult.aircraft.serialNumber
                          ? ` · S/N ${complianceResult.aircraft.serialNumber}`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-red-950/[0.04] border border-red-800/25 p-3.5 space-y-2.5">
                      <div>
                        <span className="text-xs font-semibold text-red-900">
                          {complianceResult.aircraft?.operatingPart === 'part_91'
                            ? 'Illegal Charter Guardrail — Part 91 Aircraft'
                            : 'Compliance Alert — Part 135 Unverified'}
                        </span>
                        <p className="mt-1 text-xs text-red-950 leading-relaxed">
                          {complianceResult.warnings[0]}
                        </p>
                      </div>

                      {complianceResult.aircraft?.operatingPart === 'part_91' && (
                        <button
                          type="button"
                          onClick={() => setOperatingPart('part_91')}
                          className="ui-btn text-xs font-medium px-3.5 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5]"
                        >
                          Switch to Part 91 Owner / Dry Lease Mode
                        </button>
                      )}
                    </div>
                  )}

                  {/* Regulatory Disclosure Block */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534E]">
                        {operatingPart === 'part_91'
                          ? '14 CFR Part 91 Operational Control Notice'
                          : '14 CFR § 295.24 Mandatory Disclosure'}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="ui-btn text-xs font-medium px-3 py-1 rounded-full bg-white hover:bg-[#EFECE6] text-[#1C1917] border border-[#D6CEC2]"
                      >
                        {copied ? 'Copied' : 'Copy Text'}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-white border border-[#E5DFD5] rounded-xl p-3.5 text-[#44403C]">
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