import { useState } from 'react'
import fleetData from './data/part135Fleet.json'
import type { BrokerCapacity, Part135AircraftRecord } from './types/charter'
import { verifyAndBuildPart295Disclosure } from './utils/part135Lookup'
import { parseOperatorEmail, SAMPLE_OPERATOR_EMAILS } from './utils/quoteParser'

const sampleFleet = fleetData as Part135AircraftRecord[]

export default function App() {
  const [rawEmail, setRawEmail] = useState(SAMPLE_OPERATOR_EMAILS[0].text)
  const [parseNotes, setParseNotes] = useState<string[]>([])

  const [tailInput, setTailInput] = useState('N128BC')
  const [aircraftType, setAircraftType] = useState('Embraer Phenom 300E')
  const [routeInput, setRouteInput] = useState('KBCT -> KTEB')
  const [quotedTotal, setQuotedTotal] = useState(18400)
  const [taxesIncluded, setTaxesIncluded] = useState(false)

  const [brokerName, setBrokerName] = useState('South Florida Air Charter Group')
  const [capacity, setCapacity] = useState<BrokerCapacity>('agent_of_charterer')
  const [hasRelationship, setHasRelationship] = useState(false)
  const [carriesInsurance, setCarriesInsurance] = useState(true)
  const [insuranceLimit, setInsuranceLimit] = useState('$50,000,000 CSL')
  const [copied, setCopied] = useState(false)

  const applyParsedEmail = (emailText: string) => {
    const parsed = parseOperatorEmail(emailText)
    setTailInput(parsed.tailNumber)
    setAircraftType(parsed.aircraftType)
    setRouteInput(parsed.routeDisplay)
    setQuotedTotal(parsed.basePriceUsd)
    setTaxesIncluded(parsed.taxesIncluded)
    setParseNotes(parsed.confidenceNotes)
  }

  const handleLoadSample = (sampleText: string) => {
    setRawEmail(sampleText)
    applyParsedEmail(sampleText)
  }

  const result = verifyAndBuildPart295Disclosure({
    tailNumber: tailInput,
    brokerCompanyName: brokerName,
    brokerCapacity: capacity,
    hasCarrierRelationship: hasRelationship,
    carriesBrokerLiabilityInsurance: carriesInsurance,
    brokerLiabilityLimit: insuranceLimit,
    quotedTotalUsd: quotedTotal,
    taxesIncluded,
  })

  const handleCopy = () => {
    navigator.clipboard.writeText(result.disclosureText)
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
            Paste-to-Quote Extractor, Part 135 Verification &amp; 14 CFR § 295.24 Compliance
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
                Drop in an email from Avinode or a direct operator to extract tail, aircraft, route, and base rate.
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

        {/* Bottom Grid: Extracted Quote Fields + Part 135 & Part 295 Output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Card: Extracted & Editable Quote Fields */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              2. Verify Extracted Quote &amp; Broker Settings
            </h2>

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
                  Extracted Route
                </label>
                <input
                  type="text"
                  value={routeInput}
                  onChange={(e) => setRouteInput(e.target.value)}
                  placeholder="e.g., KFXE -> KTEB"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Operator Base Quote (USD)
                </label>
                <input
                  type="number"
                  value={quotedTotal}
                  onChange={(e) => setQuotedTotal(Number(e.target.value))}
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
              Operator quote is all-in (7.5% FET &amp; segment fees already included)
            </label>

            <hr className="border-slate-200" />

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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={carriesInsurance}
                  onChange={(e) => setCarriesInsurance(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Broker carries independent liability coverage
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={hasRelationship}
                  onChange={(e) => setHasRelationship(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Broker has corporate/financial affiliation with carrier
              </label>
            </div>
          </div>

          {/* Right Card: Verification Badge & Generated 14 CFR Part 295 Block */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                3. Part 135 &amp; 14 CFR Part 295 Compliance Output
              </h2>

              {result.isVerifiedPart135 && result.aircraft ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Verified Part 135 OpSpecs D085
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                      {result.aircraft.safetyRating}
                    </span>
                  </div>
                  <p className="mt-1.5 font-bold text-slate-900">
                    {result.aircraft.carrierLegalName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Cert #{result.aircraft.certificateDesignator} •{' '}
                    {result.aircraft.aircraftType} ({result.aircraft.maxPassengers} pax) • Base:{' '}
                    {result.aircraft.homeBaseIcao}
                  </p>
                </div>
              ) : (
                <div className="rounded-lg bg-red-50 border border-red-200 p-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-red-800">
                    Compliance Alert — Part 135 Unverified
                  </span>
                  <p className="mt-1 text-sm text-red-900">
                    {result.warnings[0]}
                  </p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Generated Client Proposal Disclosure
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="text-xs font-semibold px-3 py-1 rounded bg-slate-900 text-white hover:bg-slate-800"
                  >
                    {copied ? 'Copied!' : 'Copy Disclosure'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-800">
                  {result.disclosureText}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}