import { useEffect, useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import FaaRegistryBar from './components/FaaRegistryBar'
import FleetSearchBar from './components/FleetSearchBar'
import ProposalComparisonDeck from './components/ProposalComparisonDeck'
import StrataLogo from './components/StrataLogo'
import WelcomePage from './components/WelcomePage'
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
  const [viewMode, setViewMode] = useState<
    'welcome' | 'workbench' | 'preview' | 'registry'
  >('welcome')
  const [showGuide, setShowGuide] = useState(false)
  const [showDisclosureText, setShowDisclosureText] = useState(true)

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

  // Broker & 14 CFR Part 295 Controls (starts empty by default)
  const [brokerName, setBrokerName] = useState('')
  const [brokerContact, setBrokerContact] = useState('')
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
  const quickSampleButtons = sampleFleet.slice(0, 6)
  const resolvedBrokerName = brokerName.trim() || 'Charter Broker'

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
    brokerCompanyName: resolvedBrokerName,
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

  if (viewMode === 'welcome') {
    return (
      <WelcomePage
        totalAircraftCount={registryMeta.totalAircraftCount}
        onEnterWorkbench={() => setViewMode('workbench')}
        onOpenSampleProposal={() => {
          handleLoadDemoProposal()
          setViewMode('preview')
        }}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#09090B] print:bg-white text-zinc-100 print:text-zinc-950">
      {/* Spacious Top Navigation Header */}
      <header className="print:hidden bg-[#09090B]/95 border-b border-white/[0.08] sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-6 flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          {/* Strata Vector Logo + Compact Search Trigger Directly Underneath */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setViewMode('welcome')}
                title="Back to Strata Home"
                className="text-white hover:opacity-85 transition-opacity text-left"
              >
                <StrataLogo size="md" />
              </button>
              <span className="hidden lg:inline-block text-xs text-zinc-500 border-l border-white/10 pl-4">
                Private Aviation Quoting · Part 135 & 2026 IRS Compliance
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <FleetSearchBar
                totalAircraftCount={registryMeta.totalAircraftCount}
                onSelectAircraft={(record) => {
                  setTailInput(record.tailNumber)
                  setAircraftType(record.aircraftType)
                  setOperatingPart(record.operatingPart)
                  setViewMode('workbench')
                }}
              />

              <button
                type="button"
                onClick={() => setShowGuide((prev) => !prev)}
                className={`aero-btn rounded-xl px-3.5 py-2 text-xs font-medium border transition-colors ${
                  showGuide
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold'
                    : 'bg-[#141418] hover:bg-[#1B1B20] text-zinc-300 border-white/10'
                }`}
              >
                {showGuide ? 'Hide Guide' : 'How It Works'}
              </button>
            </div>
          </div>

          {/* Segmented Page Switcher */}
          <div className="inline-flex rounded-xl bg-[#111114] p-1.5 border border-white/[0.08] self-start">
            <button
              type="button"
              onClick={() => setViewMode('workbench')}
              className={`aero-btn rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                viewMode === 'workbench'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Quote Builder
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`aero-btn rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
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
              className={`aero-btn rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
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
      <main className="max-w-7xl mx-auto px-6 sm:px-10 py-10 sm:py-12 print:p-0">
        {/* Optional Beginner Walkthrough Guide */}
        {showGuide && viewMode === 'workbench' && (
          <section className="mb-12 rounded-2xl bg-[#121216] border border-white/10 p-8 sm:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.08] pb-5">
              <div>
                <span className="text-xs font-medium text-emerald-400">
                  Quick Broker Guide
                </span>
                <h2 className="mt-1 text-xl font-semibold text-white">
                  How to Build & Send a Charter Quote in 4 Steps
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="aero-btn rounded-xl px-3.5 py-2 bg-[#1A1A20] hover:bg-[#22222A] text-xs font-medium text-zinc-300 border border-white/10 self-start sm:self-auto"
              >
                Close Guide
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="rounded-xl bg-[#0B0B0E] border border-white/[0.06] p-5 space-y-2">
                <span className="inline-block rounded-full bg-white/10 text-white text-xs font-semibold px-2.5 py-0.5">
                  Step 1
                </span>
                <h3 className="text-sm font-semibold text-white">
                  Import Operator Quote
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Paste the email you received from a charter operator in Section 1 and click Extract Quote Details, or press Ctrl+K to pick any jet from the FAA fleet.
                </p>
              </div>

              <div className="rounded-xl bg-[#0B0B0E] border border-white/[0.06] p-5 space-y-2">
                <span className="inline-block rounded-full bg-white/10 text-white text-xs font-semibold px-2.5 py-0.5">
                  Step 2
                </span>
                <h3 className="text-sm font-semibold text-white">
                  Verify Part 135 & Markup
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Confirm the green Part 135 badge appears on the right (so you never sell an illegal private plane), then enter your commission % and your own desk name.
                </p>
              </div>

              <div className="rounded-xl bg-[#0B0B0E] border border-white/[0.06] p-5 space-y-2">
                <span className="inline-block rounded-full bg-white/10 text-white text-xs font-semibold px-2.5 py-0.5">
                  Step 3
                </span>
                <h3 className="text-sm font-semibold text-white">
                  Compare Up to 3 Jets
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click Option 01 to store your first aircraft, then repeat with a second or third aircraft so your client can compare cabins side by side.
                </p>
              </div>

              <div className="rounded-xl bg-[#0B0B0E] border border-white/[0.06] p-5 space-y-2">
                <span className="inline-block rounded-full bg-white/10 text-white text-xs font-semibold px-2.5 py-0.5">
                  Step 4
                </span>
                <h3 className="text-sm font-semibold text-white">
                  Export Client PDF
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click Client Proposal in the top menu to view the clean white quote sheet with all-in totals and DOT disclosures, then print or save as a PDF.
                </p>
              </div>
            </div>
          </section>
        )}

        {viewMode === 'preview' ? (
          <ClientProposalSheet
            brokerName={brokerName.trim() || 'Strata'}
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
            <div className="view-transition max-w-md mx-auto my-12 rounded-2xl bg-[#111114] border border-white/10 p-8 sm:p-10 space-y-6">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-zinc-400">
                  Restricted Fleet Database
                </p>
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Enter 6-Digit PIN
                </h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Unlock weekly FAA Part 135 spreadsheet uploads and database reset controls.
                </p>
              </div>

              {isLockedOut ? (
                <div className="space-y-5">
                  <div className="rounded-xl bg-red-500/[0.08] border border-red-500/25 p-5 space-y-1.5">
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
                    className="aero-btn rounded-xl w-full py-2.5 px-4 bg-[#18181D] hover:bg-[#222229] text-zinc-200 border border-white/10 text-xs font-medium"
                  >
                    ← Back to Quote Builder
                  </button>
                </div>
              ) : (
                <form onSubmit={handleUnlockRegistry} className="space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-2">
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
                      className="w-full rounded-xl bg-[#09090B] border border-white/15 px-4 py-3 text-base tracking-[0.35em] text-white placeholder-zinc-600 focus:border-zinc-400 focus:outline-none"
                    />
                    {pinError && (
                      <p className="mt-2 text-xs text-red-400">
                        Incorrect PIN. {attemptsRemaining}{' '}
                        {attemptsRemaining === 1 ? 'attempt' : 'attempts'} remaining before 1-hour lockout.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={pinInput.length !== 6}
                      className="aero-btn rounded-xl flex-1 py-2.5 px-4 bg-zinc-100 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-semibold"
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
                      className="aero-btn rounded-xl py-2.5 px-4 bg-[#18181D] hover:bg-[#222229] text-zinc-300 border border-white/10 text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="view-transition space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-zinc-400">
                    Fleet Database
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
                    FAA Part 135 Registry
                  </h2>
                </div>
                <div className="flex items-center gap-3 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={handleLockRegistry}
                    className="aero-btn rounded-xl px-4 py-2.5 bg-[#18181D] hover:bg-[#222229] text-zinc-300 border border-white/10 text-xs font-medium"
                  >
                    Lock Tab
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('workbench')}
                    className="aero-btn rounded-xl px-4 py-2.5 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold"
                  >
                    ← Back to Quote Builder
                  </button>
                </div>
              </div>

              <FaaRegistryBar
                meta={registryMeta}
                onRegistryUpdated={setRegistryMeta}
              />

              <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
                <div>
                  <span className="block text-zinc-400">
                    Verified Part 135 Aircraft
                  </span>
                  <span className="mt-1.5 block text-2xl font-semibold text-white">
                    {registryMeta.totalAircraftCount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-400">
                    Active Air Carriers
                  </span>
                  <span className="mt-1.5 block text-2xl font-semibold text-white">
                    {registryMeta.totalOperatorCount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-400">
                    Database Source
                  </span>
                  <span className="mt-1.5 block text-base font-medium text-emerald-400">
                    {registryMeta.sourceLabel}
                  </span>
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="view-transition space-y-12">
            {/* Section 1: Operator Quote Intake */}
            <section className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 sm:p-10 space-y-6">
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-medium text-zinc-400">
                    Step 1 · Operator Intake
                  </span>
                  <h2 className="text-xl font-semibold tracking-tight text-white">
                    Paste Operator Quote Email
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Paste a raw quote email below to auto-fill the aircraft, route, and price, or click a sample email to test.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SAMPLE_OPERATOR_EMAILS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleLoadSample(sample.text)}
                      className="aero-btn rounded-xl text-xs font-medium px-3.5 py-2 bg-[#18181D] hover:bg-[#222229] text-zinc-300 border border-white/10 transition-colors"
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
                className="w-full rounded-xl bg-[#09090B] border border-white/10 p-4 text-sm leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-zinc-400 focus:outline-none"
              />

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
                <div className="text-xs text-zinc-400 space-y-1">
                  {parseNotes.length > 0 ? (
                    parseNotes.map((note, idx) => <p key={idx}>· {note}</p>)
                  ) : (
                    <p className="text-zinc-500">
                      Tip: Press Ctrl + K anytime to search all {registryMeta.totalAircraftCount.toLocaleString()} FAA aircraft directly.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail)}
                  className="aero-btn rounded-xl px-5 py-2.5 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold shrink-0 self-start sm:self-auto"
                >
                  Extract Quote Details →
                </button>
              </div>
            </section>

            {/* Section 2: Spacious Two-Column Workbench */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Left Column (7 cols): Flight, Pricing & Broker Details */}
              <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.08] p-8 sm:p-10 space-y-8">
                {/* Sub-block A: Aircraft & Operating Authority */}
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-medium text-zinc-400">
                        Step 2 · Aircraft & Authority
                      </span>
                      <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
                        Aircraft & Operating Rules
                      </h2>
                    </div>
                    {activeEditingSlot && (
                      <span className="rounded-full text-xs font-medium px-3 py-1 bg-amber-500/10 text-amber-300 border border-amber-500/25">
                        Editing Option 0{activeEditingSlot}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300">
                      Operating Authority
                    </label>
                    <p className="text-xs text-zinc-500 mt-0.5 mb-2.5">
                      Use Part 135 for commercial charter flights. Switch to Part 91 only for private owner or dry-lease flights.
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#09090B] p-1.5 border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setOperatingPart('part_135')}
                        className={`aero-btn rounded-lg py-2.5 px-3 text-xs font-medium transition-colors ${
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
                        className={`aero-btn rounded-lg py-2.5 px-3 text-xs font-medium transition-colors ${
                          operatingPart === 'part_91'
                            ? 'bg-zinc-100 text-zinc-950 font-semibold'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Part 91 (Owner / Lease)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Tail Number
                      </label>
                      <input
                        type="text"
                        value={tailInput}
                        onChange={(e) => setTailInput(e.target.value)}
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm font-semibold uppercase text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Aircraft Model
                      </label>
                      <input
                        type="text"
                        value={aircraftType}
                        onChange={(e) => setAircraftType(e.target.value)}
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs text-zinc-500 mb-2">
                      Quick test tails:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {quickSampleButtons.map((plane) => (
                        <button
                          key={plane.tailNumber}
                          type="button"
                          onClick={() => {
                            setTailInput(plane.tailNumber)
                            setAircraftType(plane.aircraftType)
                          }}
                          className={`aero-btn rounded-lg text-xs font-medium px-3 py-1.5 border transition-colors ${
                            plane.operatingPart === 'part_91'
                              ? 'bg-[#18181D] hover:bg-[#222229] text-zinc-200 border-white/15'
                              : 'bg-[#09090B] hover:bg-[#18181D] text-zinc-400 hover:text-zinc-200 border-white/[0.08]'
                          }`}
                        >
                          {plane.tailNumber} ·{' '}
                          {plane.operatingPart === 'part_91' ? 'P91' : plane.homeBaseIcao}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <hr className="border-white/[0.08]" />

                {/* Sub-block B: Route, Pricing & Taxes */}
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Route, Pricing & Taxes
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Enter the airports, operator price, and your broker commission percentage.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Routing (ICAO / IATA)
                      </label>
                      <input
                        type="text"
                        value={routeInput}
                        onChange={(e) => {
                          setRouteInput(e.target.value)
                          syncRouteTaxDefaults(e.target.value)
                        }}
                        placeholder="KFXE -> KTEB"
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm font-medium uppercase text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        {operatingPart === 'part_91'
                          ? 'Direct Trip / Lease Cost (USD)'
                          : 'Operator Quote (USD)'}
                      </label>
                      <input
                        type="number"
                        value={operatorQuoteUsd}
                        onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {operatingPart === 'part_135' && (
                    <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={taxesIncluded}
                        onChange={(e) => setTaxesIncluded(e.target.checked)}
                        className="rounded border-zinc-600 bg-[#09090B] text-zinc-100"
                      />
                      Operator quote already includes federal taxes (reverse-calculate base)
                    </label>
                  )}

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        {operatingPart === 'part_91' ? 'Mgmt Fee %' : 'Your Markup %'}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={brokerMarkupPercent}
                        onChange={(e) =>
                          setBrokerMarkupPercent(Number(e.target.value))
                        }
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Passengers
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="19"
                        value={passengerCount}
                        onChange={(e) => setPassengerCount(Number(e.target.value))}
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Flight Legs
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={segmentCount}
                        onChange={(e) => setSegmentCount(Number(e.target.value))}
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm text-white focus:border-zinc-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {operatingPart === 'part_135' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                          2026 IRS Tax Regime
                        </label>
                        <select
                          value={taxRegime}
                          onChange={(e) =>
                            setTaxRegime(e.target.value as TripTaxRegime)
                          }
                          className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-xs text-white focus:border-zinc-400 focus:outline-none"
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
                        <div className="flex items-end pb-2.5">
                          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isRuralExempt}
                              onChange={(e) => setIsRuralExempt(e.target.checked)}
                              className="rounded border-zinc-600 bg-[#09090B]"
                            />
                            Rural airport segment exemption
                          </label>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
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
                            className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-sm text-white focus:border-zinc-400 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-xl text-xs text-zinc-300 bg-[#09090B] border border-white/[0.08] px-4 py-3 leading-relaxed">
                      Part 91 non-commercial mode active: IRC § 4261 commercial 7.5% FET and segment fees are set to $0.00 (fuel excise taxes apply at the pump).
                    </p>
                  )}

                  {operatingPart === 'part_135' && routeFlag.isLikelyBahamas225Zone && (
                    <p className="rounded-xl text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 px-4 py-3 leading-relaxed">
                      Bahamas routing detected: flights within 225 miles of the US border generally remain subject to domestic 7.5% FET under IRC § 4262(a).
                    </p>
                  )}
                </div>

                <hr className="border-white/[0.08]" />

                {/* Sub-block C: Your Broker Identity & DOT Disclosure Settings */}
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Your Desk & DOT Disclosure Settings
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      This identifies you as the broker on the client proposal and mandatory DOT notices.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Your Brokerage / Desk Name
                      </label>
                      <input
                        type="text"
                        value={brokerName}
                        onChange={(e) => setBrokerName(e.target.value)}
                        placeholder="Your name or charter desk"
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:border-zinc-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Broker Role (14 CFR § 295.24)
                      </label>
                      <select
                        value={capacity}
                        disabled={operatingPart === 'part_91'}
                        onChange={(e) =>
                          setCapacity(e.target.value as BrokerCapacity)
                        }
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-xs text-white disabled:bg-[#18181D] disabled:text-zinc-600 focus:border-zinc-400 focus:outline-none"
                      >
                        <option value="agent_of_charterer">
                          Agent of the Charterer (Client)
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center pt-1">
                    <div className="space-y-2.5">
                      <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={carriesInsurance}
                          onChange={(e) => setCarriesInsurance(e.target.checked)}
                          className="rounded border-zinc-600 bg-[#09090B]"
                        />
                        Broker liability policy active
                      </label>
                      <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hasRelationship}
                          onChange={(e) => setHasRelationship(e.target.checked)}
                          className="rounded border-zinc-600 bg-[#09090B]"
                        />
                        Carrier corporate affiliation
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Broker Insurance Limit
                      </label>
                      <input
                        type="text"
                        disabled={!carriesInsurance}
                        value={insuranceLimit}
                        onChange={(e) => setInsuranceLimit(e.target.value)}
                        className="w-full rounded-xl bg-[#09090B] border border-white/10 px-4 py-2.5 text-xs text-white disabled:bg-[#18181D] disabled:text-zinc-600"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column (5 cols): Live Price Summary, Verification & Proposal Slots */}
              <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.08] p-8 sm:p-10 space-y-7">
                <div>
                  <span className="text-xs font-medium text-zinc-400">
                    Step 3 · Review & Save
                  </span>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
                    Client Quote Summary
                  </h2>
                </div>

                {/* Hero All-In Client Total */}
                <div className="rounded-2xl bg-[#09090B] border border-white/10 p-6 space-y-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-400">
                      Client All-In Total
                    </span>
                    <span className="text-xs text-zinc-500">
                      {operatingPart === 'part_91' ? 'Part 91' : 'Includes 2026 IRS Taxes'}
                    </span>
                  </div>
                  <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                    {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                  </div>

                  <div className="space-y-2.5 border-t border-white/[0.08] pt-4 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>
                        {operatingPart === 'part_91'
                          ? 'Direct Trip / Dry-Lease Base'
                          : 'Operator Base Charter'}
                      </span>
                      <span className="font-medium text-zinc-200">
                        {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>
                        {operatingPart === 'part_91'
                          ? `Coordination / Mgmt Fee (${brokerMarkupPercent}%)`
                          : `Your Broker Fee (${brokerMarkupPercent}%)`}
                      </span>
                      <span className="font-medium text-zinc-200">
                        {formatUsd(taxBreakdown.brokerMarkupUsd)}
                      </span>
                    </div>

                    {operatingPart === 'part_91' ? (
                      <div className="flex justify-between text-zinc-400">
                        <span>Commercial FET & Segment Fees</span>
                        <span className="font-medium text-zinc-200">$0.00 (Exempt)</span>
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
                            2026 Segment Tax ({passengerCount} pax ×{' '}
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
                          2026 Intl Facility Tax ({passengerCount} pax ×{' '}
                          {intlDeparturesArrivals} × $23.40)
                        </span>
                        <span className="font-medium text-zinc-200">
                          {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* FAA Part 135 Verification Card */}
                {operatingPart === 'part_91' ? (
                  <div className="rounded-2xl bg-[#16161B] border border-white/10 p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        14 CFR Part 91 — Non-Commercial Flight
                      </span>
                      <span className="text-xs text-zinc-400">
                        Owner / Dry Lease
                      </span>
                    </div>
                    <p className="text-sm font-medium text-zinc-200 pt-0.5">
                      {complianceResult.aircraft?.carrierLegalName ||
                        'Lessee / Owner Operational Control'}
                    </p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Exempt from commercial 7.5% FET · Subject to 14 CFR § 91.23 dry-lease rules
                    </p>
                    {complianceResult.warnings.length > 0 && (
                      <p className="mt-2 rounded-xl text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 p-3 leading-relaxed">
                        {complianceResult.warnings[0]}
                      </p>
                    )}
                  </div>
                ) : complianceResult.isVerifiedPart135 &&
                  complianceResult.aircraft ? (
                  <div className="rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/25 p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-400">
                        Verified Part 135 OpSpecs D085
                      </span>
                      <span className="text-xs font-medium text-emerald-300">
                        {complianceResult.aircraft.safetyRating}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white pt-0.5">
                      {complianceResult.aircraft.carrierLegalName}
                    </p>
                    <p className="text-xs text-zinc-400">
                      Cert #{complianceResult.aircraft.certificateDesignator} ·{' '}
                      {complianceResult.aircraft.aircraftType}
                      {complianceResult.aircraft.serialNumber
                        ? ` · S/N ${complianceResult.aircraft.serialNumber}`
                        : ''}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-red-500/[0.08] border border-red-500/25 p-5 space-y-3">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-red-400">
                        {complianceResult.aircraft?.operatingPart === 'part_91'
                          ? 'Illegal Charter Guardrail — Part 91 Aircraft'
                          : 'Compliance Alert — Part 135 Unverified'}
                      </span>
                      <p className="text-xs text-red-200 leading-relaxed">
                        {complianceResult.warnings[0]}
                      </p>
                    </div>

                    {complianceResult.aircraft?.operatingPart === 'part_91' && (
                      <button
                        type="button"
                        onClick={() => setOperatingPart('part_91')}
                        className="aero-btn rounded-xl text-xs font-semibold px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950"
                      >
                        Switch to Part 91 Owner / Dry Lease Mode →
                      </button>
                    )}
                  </div>
                )}

                {/* Save to Proposal Option Slots */}
                <div className="rounded-2xl bg-[#09090B] border border-white/[0.08] p-5 space-y-3">
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Save to Client Comparison Deck
                    </span>
                    <span className="block text-xs text-zinc-500 mt-0.5">
                      Store up to 3 aircraft options to compare side by side.
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {([1, 2, 3] as const).map((slotNum) => {
                      const isOccupied = Boolean(slots[slotNum - 1])
                      return (
                        <button
                          key={slotNum}
                          type="button"
                          onClick={() => handleSaveToSlot(slotNum)}
                          className={`aero-btn rounded-xl text-xs font-medium py-2.5 px-2 transition-colors ${
                            isOccupied
                              ? 'bg-[#18181D] hover:bg-[#222229] text-zinc-200 border border-white/15'
                              : 'bg-zinc-100 hover:bg-white text-zinc-950 font-semibold'
                          }`}
                        >
                          {isOccupied ? `Update 0${slotNum}` : `Option 0${slotNum}`}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Mandatory DOT Disclosures */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDisclosureText((prev) => !prev)}
                      className="text-xs font-medium text-zinc-400 hover:text-zinc-200 text-left"
                    >
                      {operatingPart === 'part_91'
                        ? '14 CFR Part 91 Notice'
                        : '14 CFR § 295.24 Mandatory Disclosure'}{' '}
                      ({showDisclosureText ? 'Hide' : 'Show'})
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="aero-btn rounded-lg text-xs font-medium px-3 py-1.5 bg-[#18181D] hover:bg-[#222229] text-zinc-200 border border-white/10"
                    >
                      {copied ? 'Copied' : 'Copy Text'}
                    </button>
                  </div>

                  {showDisclosureText && (
                    <div className="rounded-xl bg-[#09090B] border border-white/[0.08] p-5 space-y-3 text-xs leading-relaxed text-zinc-300">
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
                  )}
                </div>
              </div>
            </div>

            {/* Section 3: 3-Option Side-by-Side Proposal Comparison Deck */}
            <div className="pt-2">
              <ProposalComparisonDeck
                clientName={clientName}
                onClientNameChange={setClientName}
                tripDate={tripDate}
                onTripDateChange={setTripDate}
                slots={slots}
                activeEditingSlot={activeEditingSlot}
                brokerName={brokerName.trim() || 'Strata'}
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
          </div>
        )}
      </main>
    </div>
  )
}