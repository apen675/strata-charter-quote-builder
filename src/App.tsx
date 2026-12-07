import { useEffect, useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import FaaRegistryBar from './components/FaaRegistryBar'
import FleetSearchBar from './components/FleetSearchBar'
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

const sampleFleet = (
  Array.isArray(fleetData) ? fleetData : []
) as Part135AircraftRecord[]

// Change this to any 6-digit PIN you want for the FAA Registry tab
const REGISTRY_ADMIN_PIN = '135910'
const MAX_PIN_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 60 * 60 * 1000 // 1 hour
const LOCKOUT_STORAGE_KEY = 'fqd_registry_lockout_until'
const ATTEMPTS_STORAGE_KEY = 'fqd_registry_failed_attempts'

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
  const [viewMode, setViewMode] = useState<'workbench' | 'preview' | 'registry'>(
    'workbench'
  )
  const [isRegistryUnlocked, setIsRegistryUnlocked] = useState<boolean>(() => {
    return sessionStorage.getItem('fqd_registry_unlocked') === 'true'
  })
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState(false)
  const [failedAttempts, setFailedAttempts] = useState<number>(() => {
    const saved = Number(localStorage.getItem(ATTEMPTS_STORAGE_KEY) || '0')
    return Number.isFinite(saved) ? saved : 0
  })
  const [lockoutUntil, setLockoutUntil] = useState<number>(() => {
    const saved = Number(localStorage.getItem(LOCKOUT_STORAGE_KEY) || '0')
    return saved > Date.now() ? saved : 0
  })
  const [nowTick, setNowTick] = useState<number>(() => Date.now())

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

  // Live 1-second countdown timer while the 1-hour lockout is active
  useEffect(() => {
    if (lockoutUntil <= 0) return

    const timer = window.setInterval(() => {
      const current = Date.now()
      setNowTick(current)
      if (current >= lockoutUntil) {
        setLockoutUntil(0)
        setFailedAttempts(0)
        setPinError(false)
        localStorage.removeItem(LOCKOUT_STORAGE_KEY)
        localStorage.removeItem(ATTEMPTS_STORAGE_KEY)
      }
    }, 1000)

    return () => window.clearInterval(timer)
  }, [lockoutUntil])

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

  const isLockedOut = lockoutUntil > nowTick
  const remainingMs = Math.max(0, lockoutUntil - nowTick)
  const remainingMinutes = Math.floor(remainingMs / 60000)
  const remainingSeconds = Math.floor((remainingMs % 60000) / 1000)
  const attemptsRemaining = Math.max(0, MAX_PIN_ATTEMPTS - failedAttempts)

  const handleUnlockRegistry = (e: React.FormEvent) => {
    e.preventDefault()
    if (Date.now() < lockoutUntil) {
      setNowTick(Date.now())
      return
    }

    if (pinInput.trim() === REGISTRY_ADMIN_PIN) {
      setIsRegistryUnlocked(true)
      setPinInput('')
      setPinError(false)
      setFailedAttempts(0)
      setLockoutUntil(0)
      localStorage.removeItem(ATTEMPTS_STORAGE_KEY)
      localStorage.removeItem(LOCKOUT_STORAGE_KEY)
      sessionStorage.setItem('fqd_registry_unlocked', 'true')
      return
    }

    const nextAttempts = failedAttempts + 1
    setPinInput('')
    setPinError(true)

    if (nextAttempts >= MAX_PIN_ATTEMPTS) {
      const unlockTime = Date.now() + LOCKOUT_DURATION_MS
      setFailedAttempts(nextAttempts)
      setLockoutUntil(unlockTime)
      setNowTick(Date.now())
      localStorage.setItem(ATTEMPTS_STORAGE_KEY, String(nextAttempts))
      localStorage.setItem(LOCKOUT_STORAGE_KEY, String(unlockTime))
    } else {
      setFailedAttempts(nextAttempts)
      localStorage.setItem(ATTEMPTS_STORAGE_KEY, String(nextAttempts))
    }
  }

  const handleLockRegistry = () => {
    setIsRegistryUnlocked(false)
    setPinInput('')
    setPinError(false)
    sessionStorage.removeItem('fqd_registry_unlocked')
    setViewMode('workbench')
  }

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

  const disclosureParagraphs = complianceResult.disclosureText
    .split('\n\n')
    .filter(Boolean)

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
    <div className="min-h-screen bg-[#09090B] print:bg-white text-zinc-100 print:text-zinc-950">
      {/* Header Bar */}
      <header className="print:hidden bg-[#09090B]/95 border-b border-[#26262B] sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          {/* Title + Compact Search Trigger Directly Underneath */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
                Charter Quote Desk
              </h1>
              <span className="hidden md:inline-block text-xs text-zinc-500">
                Part 135 &amp; Part 91 · 2026 IRS · 14 CFR § 295.24
              </span>
            </div>

            <div>
              <FleetSearchBar
                totalAircraftCount={registryMeta.totalAircraftCount}
                onSelectAircraft={(record) => {
                  setTailInput(record.tailNumber)
                  setAircraftType(record.aircraftType)
                  setOperatingPart(record.operatingPart)
                  setViewMode('workbench')
                }}
              />
            </div>
          </div>

          {/* Navigation Switcher */}
          <div className="inline-flex bg-[#111114] p-1 border border-[#26262B] self-start">
            <button
              type="button"
              onClick={() => setViewMode('workbench')}
              className={`aero-btn px-4 py-1.5 text-xs font-medium ${
                viewMode === 'workbench'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Workbench
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`aero-btn px-4 py-1.5 text-xs font-medium ${
                viewMode === 'preview'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Client Proposal ({populatedCount}/3)
            </button>
            <button
              type="button"
              onClick={() => {
                setPinError(false)
                setViewMode('registry')
              }}
              className={`aero-btn px-3.5 py-1.5 text-xs font-medium ${
                viewMode === 'registry'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              FAA Registry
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
        ) : viewMode === 'registry' ? (
          !isRegistryUnlocked ? (
            <div className="view-transition max-w-md mx-auto mt-10 bg-[#111114] border border-[#26262B] p-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-zinc-400">
                  Restricted Fleet Database
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
                  Enter 6-Digit PIN
                </h2>
                <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                  Unlock weekly FAA Part 135 spreadsheet uploads and database reset controls.
                </p>
              </div>

              {isLockedOut ? (
                <div className="space-y-4">
                  <div className="bg-red-500/[0.08] border border-red-500/30 p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-red-400">
                      Too Many Incorrect Attempts
                    </p>
                    <p className="text-xs text-red-200 leading-relaxed">
                      FAA Registry access is locked for 1 hour. Try again in{' '}
                      <span className="font-semibold text-white">
                        {remainingMinutes}m {String(remainingSeconds).padStart(2, '0')}s
                      </span>
                      .
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewMode('workbench')}
                    className="aero-btn w-full py-2 px-4 bg-[#18181C] hover:bg-[#222228] text-zinc-200 border border-[#2E2E34] text-xs font-medium"
                  >
                    ← Back to Workbench
                  </button>
                </div>
              ) : (
                <form onSubmit={handleUnlockRegistry} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      6-Digit Admin PIN
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoFocus
                      maxLength={6}
                      value={pinInput}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '')
                        setPinInput(digitsOnly)
                        if (pinError) setPinError(false)
                      }}
                      placeholder="••••••"
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3.5 py-2.5 text-base tracking-[0.35em] text-white placeholder-zinc-600 focus:border-zinc-400 focus:outline-none"
                    />
                    {pinError && (
                      <p className="mt-1.5 text-xs text-red-400">
                        Incorrect PIN. {attemptsRemaining}{' '}
                        {attemptsRemaining === 1 ? 'attempt' : 'attempts'} remaining before 1-hour lockout.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={pinInput.length !== 6}
                      className="aero-btn flex-1 py-2 px-4 bg-zinc-100 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-semibold"
                    >
                      Unlock Registry →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPinInput('')
                        setPinError(false)
                        setViewMode('workbench')
                      }}
                      className="aero-btn py-2 px-4 bg-[#18181C] hover:bg-[#222228] text-zinc-300 border border-[#2E2E34] text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="view-transition space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-400">
                    Fleet Database
                  </p>
                  <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-white">
                    FAA Part 135 Registry
                  </h2>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={handleLockRegistry}
                    className="aero-btn px-3.5 py-2 bg-[#18181C] hover:bg-[#222228] text-zinc-300 border border-[#2E2E34] text-xs font-medium"
                  >
                    Lock Tab
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('workbench')}
                    className="aero-btn px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold"
                  >
                    ← Back to Workbench
                  </button>
                </div>
              </div>

              <FaaRegistryBar
                meta={registryMeta}
                onRegistryUpdated={setRegistryMeta}
              />

              <div className="bg-[#111114] border border-[#26262B] p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="block text-zinc-400">
                    Verified Part 135 Aircraft
                  </span>
                  <span className="mt-1 block text-lg font-semibold text-white">
                    {registryMeta.totalAircraftCount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-400">
                    Active Air Carriers
                  </span>
                  <span className="mt-1 block text-lg font-semibold text-white">
                    {registryMeta.totalOperatorCount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-400">
                    Database Source
                  </span>
                  <span className="mt-1 block text-sm font-medium text-emerald-400">
                    {registryMeta.sourceLabel}
                  </span>
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="view-transition space-y-6">
            {/* Operator Quote Intake */}
            <section className="bg-[#111114] border border-[#26262B] p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-400">
                    Operator Intake
                  </p>
                  <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-white">
                    Quote Email Extraction
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_OPERATOR_EMAILS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleLoadSample(sample.text)}
                      className="aero-btn text-xs font-medium px-3 py-1.5 bg-[#18181C] hover:bg-[#222228] text-zinc-300 border border-[#2E2E34]"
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
                className="w-full bg-[#09090B] border border-[#2E2E34] p-3.5 text-sm leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-zinc-400 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-zinc-400 space-y-0.5">
                  {parseNotes.map((note, idx) => (
                    <p key={idx}>· {note}</p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail)}
                  className="aero-btn px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold"
                >
                  Extract Quote Details →
                </button>
              </div>
            </section>

            {/* Middle Grid: Flight Parameters & Pricing Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card: Aircraft, Regulatory Mode & Tax Inputs */}
              <div className="bg-[#111114] border border-[#26262B] p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-zinc-400">
                      Flight &amp; Authority
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-white">
                      Aircraft &amp; Tax Parameters
                    </h2>
                  </div>
                  {activeEditingSlot && (
                    <span className="text-xs font-medium px-2.5 py-1 bg-amber-500/10 text-amber-300 border border-amber-500/30">
                      Editing Option 0{activeEditingSlot}
                    </span>
                  )}
                </div>

                {/* Part 135 vs Part 91 Operating Rules Selector */}
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Operating Authority
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-[#09090B] p-1 border border-[#26262B]">
                    <button
                      type="button"
                      onClick={() => setOperatingPart('part_135')}
                      className={`aero-btn py-1.5 px-3 text-xs font-medium ${
                        operatingPart === 'part_135'
                          ? 'bg-zinc-100 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Part 135 (Commercial)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOperatingPart('part_91')}
                      className={`aero-btn py-1.5 px-3 text-xs font-medium ${
                        operatingPart === 'part_91'
                          ? 'bg-zinc-100 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Part 91 (Owner / Lease)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Tail Number
                    </label>
                    <input
                      type="text"
                      value={tailInput}
                      onChange={(e) => setTailInput(e.target.value)}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm font-semibold uppercase text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Aircraft Model
                    </label>
                    <input
                      type="text"
                      value={aircraftType}
                      onChange={(e) => setAircraftType(e.target.value)}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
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
                      className={`aero-btn text-xs font-medium px-2.5 py-1 border ${
                        plane.operatingPart === 'part_91'
                          ? 'bg-[#18181C] hover:bg-[#222228] text-zinc-200 border-[#3F3F46]'
                          : 'bg-[#09090B] hover:bg-[#18181C] text-zinc-400 hover:text-zinc-200 border-[#26262B]'
                      }`}
                    >
                      {plane.tailNumber} ·{' '}
                      {plane.operatingPart === 'part_91' ? 'P91' : plane.homeBaseIcao}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Routing
                    </label>
                    <input
                      type="text"
                      value={routeInput}
                      onChange={(e) => {
                        setRouteInput(e.target.value)
                        syncRouteTaxDefaults(e.target.value)
                      }}
                      placeholder="KFXE -> KTEB"
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm font-medium uppercase text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      {operatingPart === 'part_91'
                        ? 'Direct Trip / Lease Cost'
                        : 'Operator Quote (USD)'}
                    </label>
                    <input
                      type="number"
                      value={operatorQuoteUsd}
                      onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>
                </div>

                {operatingPart === 'part_135' && (
                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taxesIncluded}
                      onChange={(e) => setTaxesIncluded(e.target.checked)}
                      className="border-zinc-600 bg-[#09090B] text-zinc-100"
                    />
                    Operator quote already includes federal taxes (reverse-calculate base)
                  </label>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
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
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Passengers
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="19"
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(Number(e.target.value))}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Segments
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={segmentCount}
                      onChange={(e) => setSegmentCount(Number(e.target.value))}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>
                </div>

                {operatingPart === 'part_135' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400">
                        2026 IRS Tax Regime
                      </label>
                      <select
                        value={taxRegime}
                        onChange={(e) =>
                          setTaxRegime(e.target.value as TripTaxRegime)
                        }
                        className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-xs text-white focus:border-zinc-400 focus:outline-none"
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
                        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isRuralExempt}
                            onChange={(e) => setIsRuralExempt(e.target.checked)}
                            className="border-zinc-600 bg-[#09090B]"
                          />
                          Rural airport segment exemption
                        </label>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-zinc-400">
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
                          className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-sm text-white focus:border-zinc-400 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-300 bg-[#09090B] border border-[#26262B] px-3.5 py-2.5 leading-relaxed">
                    Part 91 non-commercial mode active: IRC § 4261 commercial 7.5% FET and segment fees are set to $0.00 (fuel excise taxes apply at the pump).
                  </p>
                )}

                {operatingPart === 'part_135' && routeFlag.isLikelyBahamas225Zone && (
                  <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 leading-relaxed">
                    Bahamas routing detected: flights within 225 miles of the US border generally remain subject to domestic 7.5% FET under IRC § 4262(a).
                  </p>
                )}

                <hr className="border-[#26262B]" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Brokerage / Desk Name
                    </label>
                    <input
                      type="text"
                      value={brokerName}
                      onChange={(e) => setBrokerName(e.target.value)}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-xs text-white focus:border-zinc-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      14 CFR § 295.24 Capacity
                    </label>
                    <select
                      value={capacity}
                      disabled={operatingPart === 'part_91'}
                      onChange={(e) =>
                        setCapacity(e.target.value as BrokerCapacity)
                      }
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-xs text-white disabled:bg-[#18181C] disabled:text-zinc-600 focus:border-zinc-400 focus:outline-none"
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
                    <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carriesInsurance}
                        onChange={(e) => setCarriesInsurance(e.target.checked)}
                        className="border-zinc-600 bg-[#09090B]"
                      />
                      Broker liability policy active
                    </label>
                    <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasRelationship}
                        onChange={(e) => setHasRelationship(e.target.checked)}
                        className="border-zinc-600 bg-[#09090B]"
                      />
                      Carrier corporate affiliation
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400">
                      Broker Insurance Limit
                    </label>
                    <input
                      type="text"
                      disabled={!carriesInsurance}
                      value={insuranceLimit}
                      onChange={(e) => setInsuranceLimit(e.target.value)}
                      className="mt-1 w-full bg-[#09090B] border border-[#2E2E34] px-3 py-2 text-xs text-white disabled:bg-[#18181C] disabled:text-zinc-600"
                    />
                  </div>
                </div>
              </div>

              {/* Right Card: Pricing Ledger & Regulatory Output */}
              <div className="bg-[#111114] border border-[#26262B] p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-zinc-400">
                      Audit &amp; Compliance
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-white">
                      Pricing Ledger &amp; Disclosures
                    </h2>
                  </div>

                  {/* Save to Option 01 / 02 / 03 Action Bar */}
                  <div className="bg-[#09090B] border border-[#26262B] p-3.5 space-y-2.5">
                    <span className="block text-xs font-medium text-zinc-400">
                      Assign to proposal comparison slot
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 3] as const).map((slotNum) => {
                        const isOccupied = Boolean(slots[slotNum - 1])
                        return (
                          <button
                            key={slotNum}
                            type="button"
                            onClick={() => handleSaveToSlot(slotNum)}
                            className={`aero-btn text-xs font-medium py-2 px-2 ${
                              isOccupied
                                ? 'bg-[#18181C] hover:bg-[#222228] text-zinc-200 border border-[#2E2E34]'
                                : 'bg-zinc-100 hover:bg-white text-zinc-950 font-semibold'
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
                  <div className="bg-[#09090B] border border-[#26262B] p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>
                        {operatingPart === 'part_91'
                          ? 'Direct Trip / Dry-Lease Base'
                          : 'Net Operator Base Charter'}
                      </span>
                      <span className="font-medium text-zinc-200">
                        {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>
                        {operatingPart === 'part_91'
                          ? `Coordination / Mgmt Fee (${brokerMarkupPercent}%)`
                          : `Broker Service Fee (${brokerMarkupPercent}%)`}
                      </span>
                      <span className="font-medium text-zinc-200">
                        {formatUsd(taxBreakdown.brokerMarkupUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-zinc-200 border-t border-[#26262B] pt-2">
                      <span>Subtotal</span>
                      <span>
                        {formatUsd(taxBreakdown.taxableCharterSubtotalUsd)}
                      </span>
                    </div>

                    {operatingPart === 'part_91' ? (
                      <div className="flex justify-between text-zinc-400">
                        <span>Commercial FET &amp; Segment Fees (Part 91 Exempt)</span>
                        <span className="font-medium text-zinc-200">$0.00</span>
                      </div>
                    ) : taxRegime === 'domestic_or_225_zone' ? (
                      <>
                        <div className="flex justify-between text-zinc-400">
                          <span>2026 US Federal Excise Tax (7.5%)</span>
                          <span className="font-medium text-zinc-200">
                            {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>
                            2026 Domestic Segment Tax ({passengerCount} pax ×{' '}
                            {isRuralExempt ? 0 : segmentCount} seg × $5.30)
                          </span>
                          <span className="font-medium text-zinc-200">
                            {formatUsd(taxBreakdown.domesticSegmentTaxUsd)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-zinc-400">
                        <span>
                          2026 Intl Air Travel Facilities Tax ({passengerCount} pax ×{' '}
                          {intlDeparturesArrivals} × $23.40)
                        </span>
                        <span className="font-medium text-zinc-200">
                          {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm font-semibold text-white border-t border-[#2E2E34] pt-2.5">
                      <span>Client All-In Total</span>
                      <span>
                        {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                      </span>
                    </div>
                  </div>

                  {/* Regulatory Badge */}
                  {operatingPart === 'part_91' ? (
                    <div className="bg-[#18181C] border border-[#2E2E34] p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">
                          14 CFR Part 91 — Non-Commercial Flight
                        </span>
                        <span className="text-xs text-zinc-400">
                          Owner / Dry Lease
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-zinc-200">
                        {complianceResult.aircraft?.carrierLegalName ||
                          'Lessee / Owner Operational Control'}
                      </p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Exempt from commercial 7.5% FET · Subject to 14 CFR § 91.23 dry-lease rules
                      </p>
                      {complianceResult.warnings.length > 0 && (
                        <p className="mt-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 p-2">
                          {complianceResult.warnings[0]}
                        </p>
                      )}
                    </div>
                  ) : complianceResult.isVerifiedPart135 &&
                    complianceResult.aircraft ? (
                    <div className="bg-emerald-500/[0.06] border border-emerald-500/25 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-400">
                          Verified Part 135 OpSpecs D085
                        </span>
                        <span className="text-xs font-medium text-emerald-300">
                          {complianceResult.aircraft.safetyRating}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-white">
                        {complianceResult.aircraft.carrierLegalName}
                      </p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Cert #{complianceResult.aircraft.certificateDesignator} ·{' '}
                        {complianceResult.aircraft.aircraftType}
                        {complianceResult.aircraft.serialNumber
                          ? ` · S/N ${complianceResult.aircraft.serialNumber}`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-red-500/[0.08] border border-red-500/30 p-3.5 space-y-2.5">
                      <div>
                        <span className="text-xs font-semibold text-red-400">
                          {complianceResult.aircraft?.operatingPart === 'part_91'
                            ? 'Illegal Charter Guardrail — Part 91 Aircraft'
                            : 'Compliance Alert — Part 135 Unverified'}
                        </span>
                        <p className="mt-1 text-xs text-red-200 leading-relaxed">
                          {complianceResult.warnings[0]}
                        </p>
                      </div>

                      {complianceResult.aircraft?.operatingPart === 'part_91' && (
                        <button
                          type="button"
                          onClick={() => setOperatingPart('part_91')}
                          className="aero-btn text-xs font-semibold px-3.5 py-1.5 bg-zinc-100 hover:bg-white text-zinc-950"
                        >
                          Switch to Part 91 Owner / Dry Lease Mode →
                        </button>
                      )}
                    </div>
                  )}

                  {/* Clean Structured Regulatory Disclosure */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-zinc-400">
                        {operatingPart === 'part_91'
                          ? '14 CFR Part 91 Operational Control Notice'
                          : '14 CFR § 295.24 Mandatory Disclosure'}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="aero-btn text-xs font-medium px-3 py-1 bg-[#18181C] hover:bg-[#222228] text-zinc-200 border border-[#2E2E34]"
                      >
                        {copied ? 'Copied' : 'Copy Text'}
                      </button>
                    </div>
                    <div className="bg-[#09090B] border border-[#26262B] p-4 space-y-2.5 text-xs leading-relaxed text-zinc-300">
                      {disclosureParagraphs.map((paragraph, idx) => (
                        <p
                          key={idx}
                          className={
                            idx === 0
                              ? 'font-semibold text-zinc-100 text-xs'
                              : ''
                          }
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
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