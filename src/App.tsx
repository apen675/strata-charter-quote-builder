import { useEffect, useState } from 'react'
import ClientProposalSheet from './components/ClientProposalSheet'
import FaaRegistryBar from './components/FaaRegistryBar'
import FleetSearchBar from './components/FleetSearchBar'
import ProposalComparisonDeck from './components/ProposalComparisonDeck'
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
const MAX_SAVED_QUOTES = 15

// Full-bleed dark aviation backgrounds for Intake, Quote Builder, and Compare Jets
const INTAKE_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1540962351504-03099e0a754b?fm=jpg&q=85&w=3000&auto=format&fit=crop'

const WORKBENCH_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?fm=jpg&q=85&w=3000&auto=format&fit=crop'

const COMPARE_BG_IMAGE_URL =
  'https://images.unsplash.com/photo-1585916788784-64aa099fec1f?fm=jpg&q=85&w=3000&auto=format&fit=crop'

interface SavedQuoteRecord {
  id: string
  savedAt: string
  clientName: string
  tripDate: string
  brokerName: string
  brokerContact: string
  capacity: BrokerCapacity
  hasRelationship: boolean
  carriesInsurance: boolean
  insuranceLimit: string
  slots: Array<ProposalOption | null>
}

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
    'welcome' | 'intake' | 'workbench' | 'compare' | 'preview' | 'registry'
  >('welcome')
  const [showDisclosureText, setShowDisclosureText] = useState(false)
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false)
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

  // Active Workbench State — Completely Blank by Default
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

  // Broker & 14 CFR Part 295 Controls — Blank by Default
  const [brokerName, setBrokerName] = useState('')
  const [brokerContact, setBrokerContact] = useState('')
  const [capacity, setCapacity] = useState<BrokerCapacity>('agent_of_charterer')
  const [hasRelationship, setHasRelationship] = useState(false)
  const [carriesInsurance, setCarriesInsurance] = useState(false)
  const [insuranceLimit, setInsuranceLimit] = useState('')
  const [copied, setCopied] = useState(false)

  // 3-Option Client Proposal Deck State — Blank by Default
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

    setShowHistoryDrawer(false)
    setViewMode('compare')
  }

  const handleDeleteQuoteFromHistory = (id: string) => {
    setSavedQuotes((prev) => {
      const updated = prev.filter((item) => item.id !== id)
      try {
        localStorage.setItem(QUOTE_HISTORY_STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // Ignore storage errors
      }
      return updated
    })
    if (activeQuoteId === id) {
      setActiveQuoteId(null)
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
    setShowHistoryDrawer(false)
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

  const applyParsedEmail = (emailText: string, advanceToBuilder = false) => {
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
    if (parsed.routeDisplay) {
      syncRouteTaxDefaults(parsed.routeDisplay)
    }
    setParseNotes(parsed.confidenceNotes)
    setEmailStatus(
      `Examined quote${parsed.tailNumber ? `: ${parsed.tailNumber}` : ''}${parsed.aircraftType ? ` · ${parsed.aircraftType}` : ''}${parsed.routeDisplay ? ` · ${parsed.routeDisplay}` : ''}${parsed.basePriceUsd > 0 ? ` (${formatUsd(parsed.basePriceUsd)})` : ''}`
    )
    if (advanceToBuilder) {
      setViewMode('workbench')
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
        onOpenSampleProposal={() => setViewMode('preview')}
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
          : null

  return (
    <div className="min-h-screen bg-black print:bg-white text-zinc-100 print:text-zinc-950 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="print:hidden bg-black/95 border-b border-white/10 sticky top-0 z-20 backdrop-blur-md">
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

          <nav className="flex flex-wrap items-center gap-5 text-xs">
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
              onClick={() => setViewMode('preview')}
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
              onClick={() => setShowHistoryDrawer((prev) => !prev)}
              className={`pb-1 transition-colors ${
                showHistoryDrawer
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

      {/* Saved Quote History Vault Drawer (Solid Black) */}
      {showHistoryDrawer && (
        <div className="print:hidden border-b border-white/15 bg-black relative z-20">
          <div className="max-w-7xl mx-auto px-6 sm:px-10 py-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-zinc-500">
                  Local browser vault · Auto-saved quotes
                </span>
                <h2 className="text-base font-medium text-white">
                  Recent Client Proposals ({savedQuotes.length}/{MAX_SAVED_QUOTES})
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleStartNewQuote}
                  className="aero-btn px-3.5 py-1.5 bg-white text-black text-xs font-medium hover:bg-transparent hover:text-white border border-white"
                >
                  + New Blank Quote
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                >
                  Close
                </button>
              </div>
            </div>

            {savedQuotes.length === 0 ? (
              <p className="text-xs text-zinc-400 border border-white/10 bg-black p-4">
                No saved quotes yet. Save an aircraft to Option 01, 02, or 03 and it will automatically appear here so you can reload it anytime.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedQuotes.map((item) => {
                  const activeOpts = item.slots.filter(Boolean) as ProposalOption[]
                  const tailsSummary = activeOpts
                    .map((o) => o.tailNumber)
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <div
                      key={item.id}
                      className={`bg-black border p-4 flex flex-col justify-between space-y-3 ${
                        item.id === activeQuoteId
                          ? 'border-white/50'
                          : 'border-white/15'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                          <span>{item.savedAt}</span>
                          <span>{activeOpts.length}/3 options</span>
                        </div>
                        <p className="text-sm font-medium text-white truncate">
                          {item.clientName}
                        </p>
                        <p className="font-mono text-xs text-zinc-400 truncate">
                          {item.tripDate} · {tailsSummary || 'No tails saved'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => handleLoadQuoteFromHistory(item)}
                          className="aero-btn px-3 py-1.5 bg-white text-black text-xs font-medium hover:bg-transparent hover:text-white border border-white"
                        >
                          Load Quote →
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuoteFromHistory(item.id)}
                          className="text-xs text-zinc-500 hover:text-red-400"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Workspace Body (Full-bleed background on Intake, Quote Builder & Compare Jets; solid black on Client PDF & FAA Registry) */}
      <div className="relative flex-1 flex flex-col overflow-hidden bg-black print:bg-white">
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
          /* ==============================================================
             PAGE 1: OPERATOR EMAIL INTAKE (SOLID BLACK BOX OVER BACKGROUND)
             ============================================================== */
          <section className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-14">
            <div className="w-full max-w-3xl bg-black border border-white/15 p-7 sm:p-10 shadow-2xl space-y-6">
              <div className="border-b border-white/10 pb-5 space-y-1">
                <span className="font-mono text-xs text-zinc-500">
                  01 · Operator quote intake
                </span>
                <h1 className="text-2xl font-medium tracking-[-0.025em] text-white">
                  Paste operator quote email
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Paste a quote email from Avinode or a direct operator below to extract the tail number, aircraft, route, and base rate.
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
                    onClick={() => setViewMode('workbench')}
                    className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                  >
                    Skip &amp; enter manually
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => applyParsedEmail(rawEmail, true)}
                  className="aero-btn px-6 py-3 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium"
                >
                  Examine Email &amp; Continue →
                </button>
              </div>
            </div>
          </section>
        ) : (
          <main className="relative z-10 max-w-7xl w-full mx-auto px-6 sm:px-10 py-10 sm:py-12 print:p-0">
            {viewMode === 'preview' ? (
              /* ==============================================================
                 PAGE 4: CLIENT PDF (NO BACKGROUND IMAGE — SOLID BLACK / PRINT WHITE)
                 ============================================================== */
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
              /* ==============================================================
                 PAGE 3: COMPARE JETS (SOLID BLACK CARDS OVER BACKGROUND)
                 ============================================================== */
              <div className="view-transition space-y-8">
                <div className="bg-black border border-white/15 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="text-xs text-zinc-500">
                      Side-by-side comparison
                    </div>
                    <h1 className="mt-1 text-2xl font-medium tracking-[-0.025em] text-white">
                      Compare aircraft options &amp; prepare proposal
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setViewMode('workbench')}
                      className="aero-btn px-4 py-2.5 text-xs font-medium text-zinc-300 hover:text-white border border-white/20"
                    >
                      ← Add Another Jet
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyClientEmail}
                      className="aero-btn px-4 py-2.5 bg-black hover:bg-white hover:text-black text-white border border-white/30 text-xs font-medium"
                    >
                      {emailCopied ? 'Email Copied ✓' : 'Copy Client Email'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className="aero-btn px-5 py-2.5 bg-white text-black text-xs font-medium hover:bg-transparent hover:text-white border border-white"
                    >
                      Open Client PDF →
                    </button>
                  </div>
                </div>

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
                  onOpenPreview={() => setViewMode('preview')}
                />
              </div>
            ) : viewMode === 'registry' ? (
              /* ==============================================================
                 STAFF PORTAL: FAA REGISTRY (NO BACKGROUND IMAGE — SOLID BLACK)
                 ============================================================== */
              <StaffRegistryGate onBackToWorkbench={() => setViewMode('workbench')}>
                {(onLock) => (
                  <div className="view-transition space-y-8">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-6">
                      <div>
                        <p className="text-xs text-emerald-400">
                          Staff mode active · Ctrl+Shift+S to hide tab
                        </p>
                        <h2 className="mt-1 text-2xl font-medium tracking-[-0.025em] text-white">
                          FAA Part 135 Fleet &amp; Registry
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
                        <span className="mt-1 block font-mono text-2xl font-medium text-white">
                          {registryMeta.totalAircraftCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="border-l border-white/15 pl-4">
                        <span className="block text-zinc-500">
                          Active air carriers
                        </span>
                        <span className="mt-1 block font-mono text-2xl font-medium text-white">
                          {registryMeta.totalOperatorCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="border-l border-white/15 pl-4">
                        <span className="block text-zinc-500">
                          Database source
                        </span>
                        <span className="mt-1 block font-mono text-sm font-medium text-emerald-400">
                          {registryMeta.sourceLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </StaffRegistryGate>
            ) : (
              /* ==============================================================
                 PAGE 2: QUOTE BUILDER (SOLID BLACK PANELS OVER COCKPIT BACKGROUND)
                 ============================================================== */
              <div className="view-transition space-y-8">
                {parseNotes.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-black border border-white/15 px-5 py-3 text-xs text-zinc-300">
                    <span>Examined email: {parseNotes.join(' · ')}</span>
                    <button
                      type="button"
                      onClick={() => setViewMode('intake')}
                      className="text-zinc-400 hover:text-white underline underline-offset-4"
                    >
                      Edit pasted email
                    </button>
                  </div>
                )}

                {/* Live Route Map */}
                <RouteMapCard
                  routeInput={routeInput}
                  aircraftType={aircraftType}
                  tailNumber={tailInput}
                />

                {/* Main Two-Column Workbench */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column (7 cols): Tail Number, Route, Pricing & Broker */}
                  <div className="lg:col-span-7 bg-black border border-white/15 p-6 sm:p-8 space-y-7 shadow-2xl">
                    {/* Tail Number & Aircraft */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs text-zinc-500">
                            Aircraft &amp; tail verification
                          </span>
                          <h2 className="text-lg font-medium text-white">
                            Tail number &amp; operating authority
                          </h2>
                        </div>
                        {activeEditingSlot && (
                          <span className="font-mono text-xs px-2.5 py-1 bg-white text-black font-medium">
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
                            className="w-full bg-black border border-white/30 px-4 py-2.5 font-mono text-base font-semibold uppercase text-white placeholder-zinc-600 focus:border-white focus:outline-none"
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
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

                    {/* Route & Pricing */}
                    <div className="space-y-4">
                      <span className="block text-xs text-zinc-500">
                        Route, quote &amp; 2026 IRS taxes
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-mono text-sm font-medium uppercase text-white placeholder-zinc-600 focus:border-white focus:outline-none"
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-mono text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-mono text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-mono text-sm text-white placeholder-zinc-600 focus:border-white focus:outline-none"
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-mono text-sm text-white focus:border-white focus:outline-none"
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
                            className="w-full bg-black border border-white/15 px-4 py-2.5 font-mono text-sm text-white focus:border-white focus:outline-none"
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
                                className="w-full bg-black border border-white/15 px-3.5 py-2.5 font-mono text-xs text-white"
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

                    {/* Broker Identity */}
                    <div className="space-y-4">
                      <span className="block text-xs text-zinc-500">
                        Broker desk &amp; DOT role
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                  {/* Right Column (5 cols): Live Total, Part 135 Verification & Stage Slots */}
                  <div className="lg:col-span-5 bg-black border border-white/15 p-6 sm:p-8 space-y-6 shadow-2xl">
                    {/* Live Client Total */}
                    <div className="bg-black border border-white/20 p-6 space-y-4">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-zinc-400">
                          Client all-in total
                        </span>
                        <span className="text-xs text-zinc-500">
                          {operatingPart === 'part_91' ? 'Part 91' : '2026 IRS incl.'}
                        </span>
                      </div>
                      <div className="font-mono text-3xl sm:text-4xl font-medium text-white">
                        {formatUsd(taxBreakdown.clientGrandTotalUsd)}
                      </div>

                      <div className="space-y-2 border-t border-white/10 pt-4 text-xs">
                        <div className="flex justify-between text-zinc-400">
                          <span>Operator base</span>
                          <span className="font-mono text-zinc-100">
                            {formatUsd(taxBreakdown.netOperatorBaseUsd)}
                          </span>
                        </div>
                        <div className="flex justify-between text-zinc-400">
                          <span>Broker fee ({brokerMarkupPercent}%)</span>
                          <span className="font-mono text-zinc-100">
                            {formatUsd(taxBreakdown.brokerMarkupUsd)}
                          </span>
                        </div>
                        {taxBreakdown.passThroughExtrasUsd > 0 && (
                          <div className="flex justify-between text-zinc-400">
                            <span>Pass-through extras (0% fee)</span>
                            <span className="font-mono text-zinc-100">
                              {formatUsd(taxBreakdown.passThroughExtrasUsd)}
                            </span>
                          </div>
                        )}
                        {operatingPart === 'part_91' ? (
                          <div className="flex justify-between text-zinc-400">
                            <span>Commercial FET &amp; segment fees</span>
                            <span className="font-mono text-zinc-100">$0.00 (Exempt)</span>
                          </div>
                        ) : taxRegime === 'domestic_or_225_zone' ? (
                          <>
                            <div className="flex justify-between text-zinc-400">
                              <span>2026 Federal Excise Tax (7.5%)</span>
                              <span className="font-mono text-zinc-100">
                                {formatUsd(taxBreakdown.fetPercentageTaxUsd)}
                              </span>
                            </div>
                            <div className="flex justify-between text-zinc-400">
                              <span>
                                2026 Segment tax ({passengerCount} ×{' '}
                                {isRuralExempt ? 0 : segmentCount} × $5.30)
                              </span>
                              <span className="font-mono text-zinc-100">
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
                            <span className="font-mono text-zinc-100">
                              {formatUsd(taxBreakdown.internationalFacilityTaxUsd)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* FAA Part 135 Verification Badge */}
                    {!tailInput.trim() ? (
                      <div className="bg-black border border-white/15 p-5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-zinc-300">
                            FAA Part 135 OpSpecs Verification
                          </span>
                          <span className="font-mono text-zinc-500">Awaiting tail</span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          Enter a tail number or paste an operator quote email to verify active Part 135 commercial operating authority.
                        </p>
                      </div>
                    ) : operatingPart === 'part_91' ? (
                      <div className="bg-black border border-white/15 p-5 space-y-1.5">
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
                      <div className="bg-emerald-500/[0.05] border border-emerald-500/35 p-5 space-y-1.5">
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
                        <p className="font-mono text-xs text-zinc-400">
                          Cert #{complianceResult.aircraft.certificateDesignator} ·{' '}
                          {complianceResult.aircraft.aircraftType}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-red-500/[0.07] border border-red-500/35 p-5 space-y-3">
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

                    {/* Save to Proposal Option Slots */}
                    <div className="bg-black border border-white/15 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-white">
                          Save aircraft to proposal
                        </span>
                        <span className="text-xs text-zinc-500">
                          {populatedCount}/3 saved
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {([1, 2, 3] as const).map((slotNum) => {
                          const isOccupied = Boolean(slots[slotNum - 1])
                          return (
                            <button
                              key={slotNum}
                              type="button"
                              onClick={() => handleSaveToSlot(slotNum)}
                              className={`aero-btn text-xs font-medium py-2.5 px-2 border ${
                                isOccupied
                                  ? 'bg-zinc-900 hover:bg-white hover:text-black text-zinc-200 border-white/25'
                                  : 'bg-white hover:bg-transparent hover:text-white text-black border-white'
                              }`}
                            >
                              {isOccupied ? `Update 0${slotNum}` : `Option 0${slotNum}`}
                            </button>
                          )
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleCopyClientEmail}
                          className="aero-btn py-2.5 px-3 bg-black hover:bg-white hover:text-black text-zinc-200 border border-white/25 text-xs font-medium"
                        >
                          {emailCopied ? 'Email Copied ✓' : 'Copy Client Email'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (populatedCount === 0 && tailInput.trim()) {
                              handleSaveToSlot(1)
                            }
                            setViewMode('compare')
                          }}
                          className="aero-btn py-2.5 px-3 bg-transparent hover:bg-white hover:text-black text-white border border-white/30 text-xs font-medium"
                        >
                          Compare &amp; Export →
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Mandatory DOT Disclosures */}
                    <div className="space-y-2">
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
                          className="aero-btn text-xs px-2.5 py-1 bg-black hover:bg-white hover:text-black text-zinc-300 border border-white/20"
                        >
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>

                      {showDisclosureText && (
                        <div className="bg-black border border-white/15 p-4 space-y-2.5 text-xs leading-relaxed text-zinc-300">
                          {disclosureParagraphs.map((paragraph, idx) => (
                            <p
                              key={idx}
                              className={idx === 0 ? 'font-medium text-white' : ''}
                            >
                              {paragraph}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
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