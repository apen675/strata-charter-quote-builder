import { useEffect, useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import FaaRegistryBar from './components/FaaRegistryBar'
import FleetSearchBar from './components/FleetSearchBar'
import ProposalComparisonDeck from './components/ProposalComparisonDeck'
import QuoteHistoryPage, {
  type SavedQuoteRecord,
} from './components/QuoteHistoryPage'
import RouteMapCard from './components/RouteMapCard'
import StaffRegistryGate, {
  useStaffTabVisibility,
} from './components/StaffRegistryGate'
import StrataLogo from './components/StrataLogo'
import WelcomePage from './components/WelcomePage'
import type {
  BrokerCapacity,
  OperatingPart,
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
import { parseOperatorEmail } from './utils/quoteParser'
import {
  calculate2026CharterTaxes,
  countSegmentsFromRoute,
  detectInternationalRoute,
} from './utils/taxEngine'

const DEFAULT_TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Option 01',
  2: 'Option 02',
  3: 'Option 03',
}

const QUOTE_HISTORY_STORAGE_KEY = 'strata_saved_quotes_v1'
const MAX_SAVED_QUOTES = 25

const INTAKE_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1540962351504-03099e0a754b?fm=jpg&q=85&w=3000&auto=format&fit=crop'

const WORKBENCH_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?fm=jpg&q=85&w=3000&auto=format&fit=crop'

const COMPARE_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1585916788784-64aa099fec1f?fm=jpg&q=85&w=3000&auto=format&fit=crop'

const HISTORY_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1474302770737-173ee21bab63?fm=jpg&q=85&w=3000&auto=format&fit=crop'

function loadSavedQuoteHistory(): SavedQuoteRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(QUOTE_HISTORY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

export default function App() {
  const [viewMode, setViewMode] = useState<
    | 'welcome'
    | 'intake'
    | 'map'
    | 'workbench'
    | 'compare'
    | 'preview'
    | 'history'
    | 'registry'
  >('welcome')
  const [showDisclosureText, setShowDisclosureText] = useState(false)
  const [emailCopied, setEmailCopied] = useState(false)
  const showStaffTab = useStaffTabVisibility()

  const [registryMeta, setRegistryMeta] = useState<RegistryMetadata>(() =>
    getActiveRegistryMeta()
  )
  const [rawEmail, setRawEmail] = useState('')
  const [parseNotes, setParseNotes] = useState<string[]>([])
  const [emailStatus, setEmailStatus] = useState<string>('')

  useEffect(() => {
    loadRegistryFromBrowser().then((stored) => {
      if (stored && stored.records.length > 0) {
        setActiveFleetRegistry(stored.records, stored.meta)
        setRegistryMeta(stored.meta)
      }
    })
  }, [])

  useEffect(() => {
    if (!showStaffTab && viewMode === 'registry') {
      setViewMode('workbench')
    }
  }, [showStaffTab, viewMode])

  // Active Workbench State
  const [operatingPart, setOperatingPart] = useState<OperatingPart>('part_135')
  const [tailInput, setTailInput] = useState('')
  const [aircraftType, setAircraftType] = useState('')
  const [routeInput, setRouteInput] = useState('')
  const [operatorQuoteUsd, setOperatorQuoteUsd] = useState(0)
  const [passThroughExtrasUsd, setPassThroughExtrasUsd] = useState(0)
  const [taxesIncluded, setTaxesIncluded] = useState(false)

  // 2026 IRS Tax & Margin Controls
  const [brokerMarkupPercent, setBrokerMarkupPercent] = useState(0)
  const [passengerCount, setPassengerCount] = useState(1)
  const [segmentCount, setSegmentCount] = useState(1)
  const [taxRegime, setTaxRegime] = useState<TripTaxRegime>('domestic_or_225_zone')
  const [isRuralExempt, setIsRuralExempt] = useState(false)
  const [intlDeparturesArrivals, setIntlDeparturesArrivals] = useState(2)

  // Broker & 14 CFR Part 295 Controls
  const [brokerName, setBrokerName] = useState('')
  const [brokerContact, setBrokerContact] = useState('')
  const [capacity, setCapacity] = useState<BrokerCapacity>('agent_of_charterer')
  const [hasRelationship, setHasRelationship] = useState(false)
  const [carriesInsurance, setCarriesInsurance] = useState(false)
  const [insuranceLimit, setInsuranceLimit] = useState('')
  const [copied, setCopied] = useState(false)

  // 3-Option Client Proposal Deck State
  const [clientName, setClientName] = useState('')
  const [tripDate, setTripDate] = useState('')
  const [slots, setSlots] = useState<Array<ProposalOption | null>>([
    null,
    null,
    null,
  ])
  const [activeEditingSlot, setActiveEditingSlot] = useState<1 | 2 | 3 | null>(
    null
  )

  // Saved Quote History Vault
  const [savedQuotes, setSavedQuotes] = useState<SavedQuoteRecord[]>(() =>
    loadSavedQuoteHistory()
  )
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null)

  const persistQuoteSnapshot = (
    nextSlots: Array<ProposalOption | null>,
    nextClient = clientName,
    nextTripDate = tripDate
  ) => {
    if (!nextSlots.some(Boolean)) return
    const id = activeQuoteId || `quote_${Date.now()}`
    if (!activeQuoteId) setActiveQuoteId(id)

    const record: SavedQuoteRecord = {
      id,
      savedAt: new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
      clientName: nextClient.trim() || 'Untitled Client',
      tripDate: nextTripDate.trim() || 'TBD',
      brokerName,
      brokerContact,
      capacity,
      hasRelationship,
      carriesInsurance,
      insuranceLimit,
      slots: nextSlots,
    }

    setSavedQuotes((prev) => {
      const filtered = prev.filter((item) => item.id !== id)
      const updated = [record, ...filtered].slice(0, MAX_SAVED_QUOTES)
      try {
        localStorage.setItem(QUOTE_HISTORY_STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // Ignore storage quota errors
      }
      return updated
    })
  }

  const handleLoadQuoteFromHistory = (record: SavedQuoteRecord) => {
    setActiveQuoteId(record.id)
    setClientName(record.clientName)
    setTripDate(record.tripDate)
    setBrokerName(record.brokerName)
    setBrokerContact(record.brokerContact)
    setCapacity(record.capacity)
    setHasRelationship(record.hasRelationship)
    setCarriesInsurance(record.carriesInsurance)
    setInsuranceLimit(record.insuranceLimit)
    setSlots(record.slots)

    const firstPopulated = record.slots.find(Boolean)
    if (firstPopulated) {
      setActiveEditingSlot(firstPopulated.slotNumber)
      setOperatingPart(firstPopulated.operatingPart)
      setTailInput(firstPopulated.tailNumber)
      setAircraftType(firstPopulated.aircraftType)
      setRouteInput(firstPopulated.routeInput)
      setOperatorQuoteUsd(firstPopulated.operatorQuoteUsd)
      setPassThroughExtrasUsd(firstPopulated.passThroughExtrasUsd ?? 0)
      setTaxesIncluded(firstPopulated.taxesIncluded)
      setBrokerMarkupPercent(firstPopulated.brokerMarkupPercent)
      setPassengerCount(firstPopulated.passengerCount)
      setSegmentCount(firstPopulated.segmentCount)
      setTaxRegime(firstPopulated.taxRegime)
      setIsRuralExempt(firstPopulated.isRuralExempt)
      setIntlDeparturesArrivals(firstPopulated.intlDeparturesArrivals)
    }

    setViewMode('compare')
  }

  const handleDeleteSelectedHistory = (idsToDelete: string[]) => {
    const deleteSet = new Set(idsToDelete)
    setSavedQuotes((prev) => {
      const updated = prev.filter((item) => !deleteSet.has(item.id))
      try {
        localStorage.setItem(QUOTE_HISTORY_STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // Ignore storage errors
      }
      return updated
    })
    if (activeQuoteId && deleteSet.has(activeQuoteId)) {
      setActiveQuoteId(null)
    }
  }

  const handleClearAllHistory = () => {
    setSavedQuotes([])
    setActiveQuoteId(null)
    try {
      localStorage.removeItem(QUOTE_HISTORY_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  const handleStartNewQuote = () => {
    setActiveQuoteId(null)
    setActiveEditingSlot(null)
    setSlots([null, null, null])
    setTailInput('')
    setAircraftType('')
    setRouteInput('')
    setOperatorQuoteUsd(0)
    setPassThroughExtrasUsd(0)
    setBrokerMarkupPercent(0)
    setPassengerCount(1)
    setSegmentCount(1)
    setTaxesIncluded(false)
    setClientName('')
    setTripDate('')
    setRawEmail('')
    setParseNotes([])
    setEmailStatus('')
    setViewMode('intake')
  }

  const populatedCount = slots.filter(Boolean).length
  const resolvedBrokerName = brokerName.trim() || 'Charter Broker'

  const syncRouteTaxDefaults = (nextRoute: string) => {
    setSegmentCount(countSegmentsFromRoute(nextRoute))
    const intlCheck = detectInternationalRoute(nextRoute)
    if (intlCheck.hasNonUsAirport && !intlCheck.isLikelyBahamas225Zone) {
      setTaxRegime('international')
    } else {
      setTaxRegime('domestic_or_225_zone')
    }
  }

  const applyParsedEmail = (emailText: string, advanceToMap = false) => {
    if (!emailText.trim()) {
      setEmailStatus('Paste an operator quote email first to extract its details.')
      return
    }
    const parsed = parseOperatorEmail(emailText)
    setActiveEditingSlot(null)
    setTailInput(parsed.tailNumber)
    setAircraftType(parsed.aircraftType)
    setRouteInput(parsed.routeDisplay)
    setOperatorQuoteUsd(parsed.basePriceUsd)
    setPassThroughExtrasUsd(0)
    setTaxesIncluded(parsed.taxesIncluded)
    if (parsed.passengerCount) {
      setPassengerCount(parsed.passengerCount)
    }
    if (parsed.tripDate) {
      setTripDate(parsed.tripDate)
    }
    if (parsed.routeDisplay) {
      syncRouteTaxDefaults(parsed.routeDisplay)
    }
    setParseNotes(parsed.confidenceNotes)
    setEmailStatus(
      `Examined quote${parsed.tailNumber ? `: ${parsed.tailNumber}` : ''}${parsed.aircraftType ? ` · ${parsed.aircraftType}` : ''}${parsed.routeDisplay ? ` · ${parsed.routeDisplay}` : ''}${parsed.basePriceUsd > 0 ? ` (${formatUsd(parsed.basePriceUsd)})` : ''}`
    )
    if (advanceToMap) {
      setViewMode('map')
    }
  }

  const handleClearEmail = () => {
    setRawEmail('')
    setParseNotes([])
    setEmailStatus('')
  }

  const routeFlag = detectInternationalRoute(routeInput)

  const taxBreakdown = calculate2026CharterTaxes({
    operatingPart,
    operatorQuoteUsd,
    passThroughExtrasUsd,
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

  const disclosureParagraphs: string[] = (
    complianceResult.disclosureText || ''
  )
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
      passThroughExtrasUsd,
      taxesIncluded,
      brokerMarkupPercent,
      passengerCount,
      segmentCount,
      taxRegime,
      isRuralExempt,
      intlDeparturesArrivals,
      taxBreakdown,
    }

    const updatedSlots = [...slots]
    updatedSlots[slotNumber - 1] = nextOption
    setSlots(updatedSlots)
    setActiveEditingSlot(slotNumber)
    persistQuoteSnapshot(updatedSlots)
  }

  const handleOpenClientPdf = () => {
    if (
      populatedCount === 0 &&
      (tailInput.trim() ||
        aircraftType.trim() ||
        routeInput.trim() ||
        operatorQuoteUsd > 0)
    ) {
      handleSaveToSlot(1)
    }
    setViewMode('preview')
  }

  const handleLoadSlotToEditor = (option: ProposalOption) => {
    setActiveEditingSlot(option.slotNumber)
    setOperatingPart(option.operatingPart)
    setTailInput(option.tailNumber)
    setAircraftType(option.aircraftType)
    setRouteInput(option.routeInput)
    setOperatorQuoteUsd(option.operatorQuoteUsd)
    setPassThroughExtrasUsd(option.passThroughExtrasUsd ?? 0)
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
    const updatedSlots = [...slots]
    updatedSlots[slotNumber - 1] = null
    setSlots(updatedSlots)
    if (activeEditingSlot === slotNumber) {
      setActiveEditingSlot(null)
    }
    persistQuoteSnapshot(updatedSlots)
  }

  const handleUpdateTierLabel = (slotNumber: 1 | 2 | 3, label: string) => {
    const updatedSlots = [...slots]
    const current = updatedSlots[slotNumber - 1]
    if (current) {
      updatedSlots[slotNumber - 1] = { ...current, tierLabel: label }
      setSlots(updatedSlots)
      persistQuoteSnapshot(updatedSlots)
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(complianceResult.disclosureText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopyClientEmail = () => {
    const activeOptions = slots.filter(Boolean) as ProposalOption[]
    const deskTitle = brokerName.trim() || 'Strata Charter Desk'
    const resolvedClient = clientName.trim() || 'Client'
    const resolvedDate = tripDate.trim() || 'Upcoming Charter'

    const optionsToFormat: ProposalOption[] =
      activeOptions.length > 0
        ? activeOptions
        : [
            {
              slotNumber: 1,
              tierLabel: 'Charter Aircraft Option',
              operatingPart,
              tailNumber: tailInput.trim().toUpperCase() || 'TBD',
              aircraftType: aircraftType.trim() || 'Aircraft TBD',
              routeInput: routeInput.trim().toUpperCase() || 'Route TBD',
              operatorQuoteUsd,
              passThroughExtrasUsd,
              taxesIncluded,
              brokerMarkupPercent,
              passengerCount,
              segmentCount,
              taxRegime,
              isRuralExempt,
              intlDeparturesArrivals,
              taxBreakdown,
            },
          ]

    const optionLines = optionsToFormat.map((opt, index) => {
      const verification = verifyAndBuildPart295Disclosure({
        tailNumber: opt.tailNumber,
        operatingPart: opt.operatingPart,
        brokerCompanyName: resolvedBrokerName,
        brokerCapacity: capacity,
        hasCarrierRelationship: hasRelationship,
        carriesBrokerLiabilityInsurance: carriesInsurance,
        brokerLiabilityLimit: insuranceLimit,
        quotedTotalUsd: opt.taxBreakdown.clientGrandTotalUsd,
        taxesIncluded: true,
      })

      const carrierLine =
        opt.operatingPart === 'part_91'
          ? 'Operating Authority: 14 CFR Part 91 (Non-Commercial Owner / Dry Lease)'
          : verification.aircraft
            ? `Direct Air Carrier: ${verification.aircraft.carrierLegalName} (Part 135 Cert #${verification.aircraft.certificateDesignator})`
            : 'Operating Authority: 14 CFR Part 135 Commercial Charter'

      const extrasNote =
        opt.taxBreakdown.passThroughExtrasUsd > 0
          ? ` + ${formatUsd(opt.taxBreakdown.passThroughExtrasUsd)} Pass-Through Catering/Handling`
          : ''

      const taxNote =
        opt.operatingPart === 'part_91'
          ? `Part 91 Exempt ($0.00 Commercial FET)${extrasNote}`
          : `Includes 2026 IRS Taxes (${formatUsd(
              opt.taxBreakdown.totalFederalTaxesUsd
            )})${extrasNote}`

      return [
        `OPTION 0${index + 1} — ${opt.tierLabel.toUpperCase()}`,
        `Aircraft: ${opt.aircraftType} (Tail ${opt.tailNumber})`,
        `Routing: ${opt.routeInput} · ${opt.passengerCount} Passengers`,
        carrierLine,
        `All-In Client Total: ${formatUsd(opt.taxBreakdown.clientGrandTotalUsd)} (${taxNote})`,
      ].join('\n')
    })

    const emailBody = [
      `Subject: Private Charter Proposal — ${resolvedClient} (${resolvedDate})`,
      '',
      `Hello ${resolvedClient},`,
      '',
      `Please find your private aviation charter options below for ${resolvedDate}, prepared by ${deskTitle}:`,
      '',
      '------------------------------------------------------------',
      optionLines.join('\n\n------------------------------------------------------------\n'),
      '------------------------------------------------------------',
      '',
      'REGULATORY & DOT DISCLOSURES (14 CFR § 295.24):',
      complianceResult.disclosureText,
      '',
      'Please let me know which aircraft option you would like to secure and I will issue the charter agreement right away.',
      '',
      'Best regards,',
      deskTitle,
      brokerContact.trim() ? brokerContact.trim() : '',
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n')

    navigator.clipboard.writeText(emailBody)
    setEmailCopied(true)
    setTimeout(() => setEmailCopied(false), 2500)
  }

  if (viewMode === 'welcome') {
    return (
      <WelcomePage
        totalAircraftCount={registryMeta.totalAircraftCount}
        onEnterWorkbench={() => setViewMode('intake')}
        onOpenSampleProposal={handleOpenClientPdf}
      />
    )
  }

  const activeBackgroundUrl =
    viewMode === 'intake'
      ? INTAKE_BG_IMAGE_URL
      : viewMode === 'workbench'
        ? WORKBENCH_BG_IMAGE_URL
        : viewMode === 'compare'
          ? COMPARE_BG_IMAGE_URL
          : viewMode === 'history'
            ? HISTORY_BG_IMAGE_URL
            : null

  return (
    <div className="min-h-screen bg-black print:bg-white text-zinc-100 print:text-zinc-950 font-sans flex flex-col">
      {/* Top Navigation Bar */}
      <header className="print:hidden bg-black/95 border-b border-white/10 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setViewMode('welcome')}
              title="Back to Strata Home"
              className="text-white hover:opacity-80 transition-opacity text-left"
            >
              <StrataLogo size="md" />
            </button>

            <div className="rounded-search overflow-hidden">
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

          <nav className="flex flex-wrap items-center gap-5 text-xs font-sans">
            <button
              type="button"
              onClick={() => setViewMode('welcome')}
              className="pb-1 text-zinc-400 hover:text-white transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setViewMode('intake')}
              className={`pb-1 transition-colors ${
                viewMode === 'intake'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Email Intake
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`pb-1 transition-colors ${
                viewMode === 'map'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Route Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('workbench')}
              className={`pb-1 transition-colors ${
                viewMode === 'workbench'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Quote Builder
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`pb-1 transition-colors ${
                viewMode === 'compare'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Compare Jets ({populatedCount}/3)
            </button>
            <button
              type="button"
              onClick={handleOpenClientPdf}
              className={`pb-1 transition-colors ${
                viewMode === 'preview'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Client PDF
            </button>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className={`pb-1 transition-colors ${
                viewMode === 'history'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              History ({savedQuotes.length})
            </button>
            {showStaffTab && (
              <button
                type="button"
                onClick={() => setViewMode('registry')}
                className={`pb-1 transition-colors ${
                  viewMode === 'registry'
                    ? 'text-emerald-400 font-medium border-b border-emerald-400'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                FAA Registry
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Workspace Body */}
      <div className="relative flex-1 flex flex-col overflow-hidden print:overflow-visible print:block bg-black print:bg-white">
        {activeBackgroundUrl && (
          <>
            <img
              src={activeBackgroundUrl}
              alt="Private aviation background"
              className="print:hidden pointer-events-none fixed inset-0 h-full w-full object-cover object-center grayscale contrast-115 brightness-90 opacity-40"
            />
            <div
              aria-hidden="true"
              className="print:hidden pointer-events-none fixed inset-0 bg-gradient-to-b from-black/75 via-black/50 to-black/85"
            />
          </>
        )}

        {viewMode === 'intake' ? (
          <section className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-14">
            <div className="w-full max-w-3xl bg-black border border-white/15 p-7 sm:p-10 shadow-2xl space-y-6">
              <div className="border-b border-white/10 pb-5 space-y-1">
                <span className="text-xs text-zinc-500">
                  01 · Operator quote intake
                </span>
                <h1 className="text-2xl font-medium tracking-[-0.025em] text-white">
                  Paste operator quote email
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Paste a quote email from Avinode or a direct operator below to extract the tail number, aircraft, route, date, and base rate.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-zinc-400">
                    Operator message
                  </label>
                  {rawEmail.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearEmail}
                      className="text-xs text-red-400 hover:text-red-300 underline underline-offset-4"
                    >
                      Delete / Clear Email
                    </button>
                  )}
                </div>

                <textarea
                  rows={9}
                  value={rawEmail}
                  onChange={(e) => {
                    setRawEmail(e.target.value)
                    if (emailStatus) setEmailStatus('')
                  }}
                  placeholder="Paste operator email text here..."
                  className="w-full bg-black border border-white/20 p-4 text-sm leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-white focus:outline-none"
                />
              </div>

              {emailStatus && (
                <div className="bg-black border border-white/15 px-4 py-3 text-xs text-emerald-400">
                  {emailStatus}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-white/10">
                <div className="flex items-center gap-3">
                  {rawEmail.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearEmail}
                      className="aero-btn px-4 py-2.5 bg-black hover:bg-red-500/15 text-zinc-300 hover:text-red-300 border border-white/15 hover:border-red-500/40 text-xs font-medium"
                    >
                      Delete Email
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                  >
                    Skip to route map
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail, true)}
                  className="aero-btn px-6 py-3 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
                >
                  Examine Email & View Map →
                </button>
              </div>
            </div>
          </section>
        ) : viewMode === 'map' ? (
          /* DEDICATED FULL-SCREEN ROUTE MAP VIEW */
          <section className="relative z-10 flex-1 w-full min-h-[calc(100vh-73px)] flex flex-col justify-between bg-black">
            <div className="w-full flex-1 flex flex-col [&>*]:flex-1 [&>*]:w-full [&>*]:border-0 [&>*]:rounded-none [&>*]:shadow-none">
              <RouteMapCard
                routeInput={routeInput}
                aircraftType={aircraftType}
                tailNumber={tailInput}
              />
            </div>

            {/* Bottom Navigation & Quick Route Controls */}
            <div className="relative z-20 w-full bg-black/95 backdrop-blur-md border-t border-white/15 px-6 sm:px-10 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="sr-only" htmlFor="map-route-input">
                    Route
                  </label>
                  <input
                    id="map-route-input"
                    type="text"
                    value={routeInput}
                    onChange={(e) => {
                      setRouteInput(e.target.value)
                      syncRouteTaxDefaults(e.target.value)
                    }}
                    placeholder="Route (e.g. KTEB -> KPBI)"
                    className="w-56 bg-black border border-white/25 px-3.5 py-2 font-sans text-xs font-medium uppercase text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="sr-only" htmlFor="map-tail-input">
                    Tail Number
                  </label>
                  <input
                    id="map-tail-input"
                    type="text"
                    value={tailInput}
                    onChange={(e) => setTailInput(e.target.value)}
                    placeholder="Tail (e.g. N770PA)"
                    className="w-36 bg-black border border-white/20 px-3.5 py-2 font-sans text-xs uppercase text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="sr-only" htmlFor="map-aircraft-input">
                    Aircraft Model
                  </label>
                  <input
                    id="map-aircraft-input"
                    type="text"
                    value={aircraftType}
                    onChange={(e) => setAircraftType(e.target.value)}
                    placeholder="Aircraft model"
                    className="w-48 bg-black border border-white/20 px-3.5 py-2 font-sans text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('intake')}
                  className="aero-btn px-4 py-2.5 bg-black hover:bg-white hover:text-black text-zinc-200 border border-white/25 text-xs font-medium"
                >
                  ← Email Intake
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('workbench')}
                  className="aero-btn px-6 py-2.5 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
                >
                  Continue to Quote Builder →
                </button>
              </div>
            </div>
          </section>
        ) : (
          <main className="relative z-10 max-w-7xl w-full mx-auto px-6 sm:px-10 py-10 sm:py-12 print:p-0">
            {viewMode === 'history' ? (
              <QuoteHistoryPage
                savedQuotes={savedQuotes}
                activeQuoteId={activeQuoteId}
                onLoadQuote={handleLoadQuoteFromHistory}
                onDeleteSelected={handleDeleteSelectedHistory}
                onClearAll={handleClearAllHistory}
                onStartNewQuote={handleStartNewQuote}
              />
            ) : viewMode === 'preview' ? (
              <div className="space-y-4">
                <div className="print:hidden flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleCopyClientEmail}
                    className="aero-btn px-4 py-2.5 bg-black hover:bg-white hover:text-black text-white border border-white/30 text-xs font-medium"
                  >
                    {emailCopied
                      ? 'Client Email Copied to Clipboard ✓'
                      : 'Copy Client Email Summary'}
                  </button>
                </div>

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
                  onLoadDemoProposal={() => setViewMode('workbench')}
                />
              </div>
            ) : viewMode === 'compare' ? (
              <div className="view-transition space-y-6">
                <ProposalComparisonDeck
                  clientName={clientName}
                  onClientNameChange={(val) => {
                    setClientName(val)
                    persistQuoteSnapshot(slots, val, tripDate)
                  }}
                  tripDate={tripDate}
                  onTripDateChange={(val) => {
                    setTripDate(val)
                    persistQuoteSnapshot(slots, clientName, val)
                  }}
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
                  onLoadDemoProposal={() => setViewMode('workbench')}
                  onOpenPreview={handleOpenClientPdf}
                  onCopyClientEmail={handleCopyClientEmail}
                  emailCopied={emailCopied}
                />
              </div>
            ) : viewMode === 'registry' ? (
              <StaffRegistryGate onBackToWorkbench={() => setViewMode('workbench')}>
                {(onLock) => (
                  <div className="view-transition space-y-8">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-6">
                      <div>
                        <p className="text-xs text-emerald-400">
                          Staff mode active · Ctrl+Shift+S to hide tab
                        </p>
                        <h2 className="mt-1 text-2xl font-medium tracking-[-0.025em] text-white">
                          FAA Part 135 Fleet & Registry
                        </h2>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={onLock}
                          className="aero-btn px-4 py-2 bg-transparent hover:bg-white hover:text-black text-zinc-300 border border-white/25 text-xs font-medium"
                        >
                          Lock portal
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('workbench')}
                          className="aero-btn px-4 py-2 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
                        >
                          ← Back to quote builder
                        </button>
                      </div>
                    </div>

                    <FaaRegistryBar
                      meta={registryMeta}
                      onRegistryUpdated={setRegistryMeta}
                    />

                    <div className="bg-[#060608] border border-white/10 p-8 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
                      <div className="border-l border-white/15 pl-4">
                        <span className="block text-zinc-500">
                          Verified Part 135 aircraft
                        </span>
                        <span className="mt-1 block font-sans tabular-nums text-2xl font-medium text-white">
                          {registryMeta.totalAircraftCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="border-l border-white/15 pl-4">
                        <span className="block text-zinc-500">
                          Active air carriers
                        </span>
                        <span className="mt-1 block font-sans tabular-nums text-2xl font-medium text-white">
                          {registryMeta.totalOperatorCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="border-l border-white/15 pl-4">
                        <span className="block text-zinc-500">
                          Database source
                        </span>
                        <span className="mt-1 block text-sm font-medium text-emerald-400">
                          {registryMeta.sourceLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </StaffRegistryGate>
            ) : (
              /* QUOTE BUILDER (Map removed — clean inputs & numbers only) */
              <div className="view-transition space-y-6">
                {parseNotes.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-black border border-white/15 px-5 py-3 text-xs text-zinc-300">
                    <span>Examined email: {parseNotes.join(' · ')}</span>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setViewMode('map')}
                        className="text-zinc-300 hover:text-white underline underline-offset-4"
                      >
                        Open full-screen map
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('intake')}
                        className="text-zinc-400 hover:text-white underline underline-offset-4"
                      >
                        Edit pasted email
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Inputs */}
                  <div className="lg:col-span-7 bg-black border border-white/15 p-6 sm:p-8 space-y-7 shadow-2xl">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs text-zinc-500">
                            Aircraft & tail verification
                          </span>
                          <h2 className="text-lg font-medium text-white">
                            Tail number & operating authority
                          </h2>
                        </div>
                        {activeEditingSlot && (
                          <span className="text-xs px-2.5 py-1 bg-white text-black font-medium tabular-nums">
                            Option 0{activeEditingSlot}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Tail number
                          </label>
                          <input
                            type="text"
                            value={tailInput}
                            onChange={(e) => setTailInput(e.target.value)}
                            placeholder="Enter tail number (e.g. N123AB)"
                            className="w-full bg-black border border-white/30 px-4 py-2.5 font-sans text-base font-medium uppercase tracking-wide text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Aircraft model
                          </label>
                          <input
                            type="text"
                            value={aircraftType}
                            onChange={(e) => setAircraftType(e.target.value)}
                            placeholder="Enter aircraft model"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 bg-black border border-white/15">
                        <button
                          type="button"
                          onClick={() => setOperatingPart('part_135')}
                          className={`aero-btn py-2.5 px-3 text-xs font-medium border-r border-white/15 ${
                            operatingPart === 'part_135'
                              ? 'bg-white text-black'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          Part 135 (Commercial)
                        </button>
                        <button
                          type="button"
                          onClick={() => setOperatingPart('part_91')}
                          className={`aero-btn py-2.5 px-3 text-xs font-medium ${
                            operatingPart === 'part_91'
                              ? 'bg-white text-black'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          Part 91 (Owner / Lease)
                        </button>
                      </div>
                    </div>

                    <hr className="border-white/10" />

                    <div className="space-y-4">
                      <span className="block text-xs text-zinc-500">
                        Route, quote & 2026 IRS taxes
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Route (ICAO / IATA)
                          </label>
                          <input
                            type="text"
                            value={routeInput}
                            onChange={(e) => {
                              setRouteInput(e.target.value)
                              syncRouteTaxDefaults(e.target.value)
                            }}
                            placeholder="Origin -> Dest"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans text-sm font-medium uppercase text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            {operatingPart === 'part_91'
                              ? 'Direct trip cost (USD)'
                              : 'Operator quote (USD)'}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={operatorQuoteUsd || ''}
                            onChange={(e) => setOperatorQuoteUsd(Number(e.target.value))}
                            placeholder="0"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans tabular-nums text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Pass-through extras (0% fee)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={passThroughExtrasUsd || ''}
                            onChange={(e) =>
                              setPassThroughExtrasUsd(Number(e.target.value))
                            }
                            placeholder="0"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans tabular-nums text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            {operatingPart === 'part_91' ? 'Mgmt fee %' : 'Markup %'}
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={brokerMarkupPercent || ''}
                            onChange={(e) =>
                              setBrokerMarkupPercent(Number(e.target.value))
                            }
                            placeholder="0"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans tabular-nums text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Passengers
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="19"
                            value={passengerCount}
                            onChange={(e) => setPassengerCount(Number(e.target.value))}
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans tabular-nums text-sm text-white focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Flight legs
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="10"
                            value={segmentCount}
                            onChange={(e) => setSegmentCount(Number(e.target.value))}
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-sans tabular-nums text-sm text-white focus:border-white focus:outline-none"
                          />
                        </div>
                      </div>

                      {operatingPart === 'part_135' && (
                        <div className="space-y-3 pt-1">
                          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={taxesIncluded}
                              onChange={(e) => setTaxesIncluded(e.target.checked)}
                              className="border-zinc-600 bg-black"
                            />
                            Operator quote already includes federal taxes
                          </label>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <select
                              value={taxRegime}
                              onChange={(e) =>
                                setTaxRegime(e.target.value as TripTaxRegime)
                              }
                              className="w-full bg-black border border-white/15 px-3.5 py-2.5 text-xs text-white focus:border-white focus:outline-none"
                            >
                              <option value="domestic_or_225_zone">
                                Domestic / 225-mi zone (7.5% + $5.30/seg)
                              </option>
                              <option value="international">
                                International ($23.40/pax arr/dep)
                              </option>
                            </select>

                            {taxRegime === 'domestic_or_225_zone' ? (
                              <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isRuralExempt}
                                  onChange={(e) => setIsRuralExempt(e.target.checked)}
                                  className="border-zinc-600 bg-black"
                                />
                                Rural airport segment exemption
                              </label>
                            ) : (
                              <input
                                type="number"
                                min="1"
                                max="4"
                                value={intlDeparturesArrivals}
                                onChange={(e) =>
                                  setIntlDeparturesArrivals(Number(e.target.value))
                                }
                                placeholder="US intl arrivals + departures"
                                className="w-full bg-black border border-white/15 px-3.5 py-2.5 font-sans tabular-nums text-xs text-white"
                              />
                            )}
                          </div>

                          {routeFlag.isLikelyBahamas225Zone && (
                            <p className="text-xs text-zinc-300 bg-black border border-white/15 px-3.5 py-2.5">
                              Bahamas 225-mile zone detected: domestic 7.5% FET applies under IRC § 4262(a).
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <hr className="border-white/10" />

                    <div className="space-y-4">
                      <span className="block text-xs text-zinc-500">
                        Broker desk, trip date & DOT role
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Brokerage / desk name
                          </label>
                          <input
                            type="text"
                            value={brokerName}
                            onChange={(e) => setBrokerName(e.target.value)}
                            placeholder="Enter brokerage or desk name"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Trip date
                          </label>
                          <input
                            type="text"
                            value={tripDate}
                            onChange={(e) => setTripDate(e.target.value)}
                            placeholder="e.g. January 20, 2027"
                            className="w-full bg-black border border-white/15 px-4 py-2.5 text-xs text-white placeholder-zinc-600 focus:border-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-zinc-400 mb-1.5">
                            Broker role (14 CFR § 295.24)
                          </label>
                          <select
                            value={capacity}
                            disabled={operatingPart === 'part_91'}
                            onChange={(e) =>
                              setCapacity(e.target.value as BrokerCapacity)
                            }
                            className="w-full bg-black border border-white/15 px-3.5 py-2.5 text-xs text-white disabled:text-zinc-600 focus:border-white focus:outline-none"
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
                    </div>
                  </div>

                  {/* Right Column: Clean Numbers & Verification */}
                  <div className="lg:col-span-5 bg-black border border-white/15 p-6 sm:p-8 space-y-6 shadow-2xl">
                    <div className="space-y-4">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-zinc-400">
                          Client all-in total
                        </span>
                        <span className="text-xs text-zinc-500">
                          {operatingPart === 'part_91' ? 'Part 91' : '2026 IRS incl.'}
                        </span>
                      </div>
                      <div className="font-sans tabular-nums text-4xl sm:text-5xl font-medium tracking-[-0.03em] text-white">
                        {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                      </div>

                      <div className="space-y-2.5 border-t border-white/10 pt-4 text-xs">
                        <div className="flex justify-between text-zinc-400">
                          <span>Operator base</span>
                          <span className="font-sans tabular-nums font-medium text-zinc-100">
                            {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Broker fee ({brokerMarkupPercent}%)</span>
                          <span className="font-sans tabular-nums font-medium text-zinc-100">
                            {formatUsd(taxBreakdown.brokerMarkupUsd)}
                          </span>
                        </div>
                        {taxBreakdown.passThroughExtrasUsd > 0 && (
                          <div className="flex justify-between text-zinc-400">
                            <span>Pass-through extras (0% fee)</span>
                            <span className="font-sans tabular-nums font-medium text-zinc-100">
                              {formatUsd(taxBreakdown.passThroughExtrasUsd)}
                            </span>
                          </div>
                        )}
                        {operatingPart === 'part_91' ? (
                          <div className="flex justify-between text-zinc-400">
                            <span>Commercial FET & segment fees</span>
                            <span className="font-sans tabular-nums font-medium text-zinc-100">
                              $0.00 (Exempt)
                            </span>
                          </div>
                        ) : taxRegime === 'domestic_or_225_zone' ? (
                          <>
                            <div className="flex justify-between text-zinc-400">
                              <span>2026 Federal Excise Tax (7.5%)</span>
                              <span className="font-sans tabular-nums font-medium text-zinc-100">
                                {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                              </span>
                            </div>
                            <div className="flex justify-between text-zinc-400">
                              <span>
                                2026 Segment tax ({passengerCount} ×{' '}
                                {isRuralExempt ? 0 : segmentCount} × $5.30)
                              </span>
                              <span className="font-sans tabular-nums font-medium text-zinc-100">
                                {formatUsd(taxBreakdown.domesticSegmentTaxUsd)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between text-zinc-400">
                            <span>
                              2026 Intl facility tax ({passengerCount} ×{' '}
                              {intlDeparturesArrivals} × $23.40)
                            </span>
                            <span className="font-sans tabular-nums font-medium text-zinc-100">
                              {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <hr className="border-white/10" />

                    {!tailInput.trim() ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-zinc-300">
                            FAA Part 135 Verification
                          </span>
                          <span className="text-zinc-500">Awaiting tail</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          Enter a tail number or paste an operator quote email to verify active Part 135 commercial operating authority.
                        </p>
                      </div>
                    ) : operatingPart === 'part_91' ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-white">
                            14 CFR Part 91 · Non-commercial
                          </span>
                          <span className="text-zinc-500">Owner / Lease</span>
                        </div>
                        <p className="text-sm font-medium text-zinc-200">
                          {complianceResult.aircraft?.carrierLegalName ||
                            'Lessee / Owner Operational Control'}
                        </p>
                      </div>
                    ) : complianceResult.isVerifiedPart135 &&
                      complianceResult.aircraft ? (
                      <div className="bg-emerald-500/[0.06] border border-emerald-500/30 p-4 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-emerald-400">
                            Verified Part 135 OpSpecs D085
                          </span>
                          <span className="text-emerald-300">
                            {complianceResult.aircraft.safetyRating}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-white">
                          {complianceResult.aircraft.carrierLegalName}
                        </p>
                        <p className="font-sans tabular-nums text-xs text-zinc-400">
                          Cert #{complianceResult.aircraft.certificateDesignator} ·{' '}
                          {complianceResult.aircraft.aircraftType}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-red-500/[0.07] border border-red-500/30 p-4 space-y-3">
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-red-400">
                            {complianceResult.aircraft?.operatingPart === 'part_91'
                              ? 'Illegal charter guardrail · Part 91 aircraft'
                              : 'Compliance alert · Part 135 unverified'}
                          </span>
                          <p className="text-xs text-red-200 leading-relaxed">
                            {complianceResult.warnings[0]}
                          </p>
                        </div>

                        {complianceResult.aircraft?.operatingPart === 'part_91' && (
                          <button
                            type="button"
                            onClick={() => setOperatingPart('part_91')}
                            className="aero-btn text-xs font-medium px-3.5 py-2 bg-white hover:bg-transparent hover:text-white text-black border border-white"
                          >
                            Switch to Part 91 mode →
                          </button>
                        )}
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setShowDisclosureText((prev) => !prev)}
                          className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                        >
                          {showDisclosureText
                            ? 'Hide DOT disclosure text'
                            : 'Show DOT disclosure text'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCopy}
                          className="text-xs text-zinc-400 hover:text-white transition-colors"
                        >
                          {copied ? 'Copied' : 'Copy text'}
                        </button>
                      </div>

                      {showDisclosureText && (
                        <div className="bg-white/[0.03] border border-white/10 p-4 space-y-2 text-xs leading-relaxed text-zinc-300">
                          {disclosureParagraphs.map(
                            (paragraph: string, idx: number) => (
                              <p
                                key={idx}
                                className={idx === 0 ? 'font-medium text-white' : ''}
                              >
                                {paragraph}
                              </p>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Clean Separate Bottom Bar: Save & Export */}
                <div className="bg-black border border-white/15 px-6 py-5 sm:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
                  <div>
                    <p className="text-sm font-medium text-white">
                      Save to Proposal
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                      {populatedCount} of 3 aircraft options saved
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {([1, 2, 3] as const).map((slotNum) => {
                      const isOccupied = Boolean(slots[slotNum - 1])
                      return (
                        <button
                          key={slotNum}
                          type="button"
                          onClick={() => handleSaveToSlot(slotNum)}
                          className={`aero-btn text-xs font-medium py-2.5 px-4 border transition-colors ${
                            isOccupied
                              ? 'bg-zinc-900 hover:bg-white hover:text-black text-zinc-100 border-white/25'
                              : 'bg-white hover:bg-transparent hover:text-white text-black border-white'
                          }`}
                        >
                          {isOccupied ? `Update 0${slotNum}` : `Save Option 0${slotNum}`}
                        </button>
                      )
                    })}

                    <button
                      type="button"
                      onClick={handleCopyClientEmail}
                      className="aero-btn py-2.5 px-4 bg-black hover:bg-white hover:text-black text-zinc-200 border border-white/25 text-xs font-medium"
                    >
                      {emailCopied ? 'Email Copied' : 'Copy Email'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (populatedCount === 0 && tailInput.trim()) {
                          handleSaveToSlot(1)
                        }
                        setViewMode('compare')
                      }}
                      className="aero-btn py-2.5 px-4 bg-black hover:bg-white hover:text-black text-white border border-white/40 text-xs font-medium"
                    >
                      Compare Jets →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
        )}
      </div>
    </div>
  )
}