import { useState } from 'react'
import fleetData from './data/part135Fleet.json'
import type { BrokerCapacity, Part135AircraftRecord } from './types/charter'
import { verifyAndBuildPart295Disclosure } from './utils/part135Lookup'

const sampleFleet = fleetData as Part135AircraftRecord[]

export default function App() {
  const [tailInput, setTailInput] = useState('N128BC')
  const [brokerName, setBrokerName] = useState('South Florida Air Charter Group')
  const [capacity, setCapacity] = useState<BrokerCapacity>('agent_of_charterer')
  const [hasRelationship, setHasRelationship] = useState(false)
  const [carriesInsurance, setCarriesInsurance] = useState(true)
  const [insuranceLimit, setInsuranceLimit] = useState('$50,000,000 CSL')
  const [quotedTotal, setQuotedTotal] = useState(14850)
  const [copied, setCopied] = useState(false)

  const result = verifyAndBuildPart295Disclosure({
    tailNumber: tailInput,
    brokerCompanyName: brokerName,
    brokerCapacity: capacity,
    hasCarrierRelationship: hasRelationship,
    carriesBrokerLiabilityInsurance: carriesInsurance,
    brokerLiabilityLimit: insuranceLimit,
    quotedTotalUsd: quotedTotal,
    taxesIncluded: true,
  })

  const handleCopy = () => {
    navigator.clipboard.writeText(result.disclosureText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Charter Quote Builder
          </h1>
          <p className="mt-1 text-slate-600">
            FAA Part 135 Tail Verification &amp; 14 CFR § 295.24 Disclosure Generator
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Card: Inputs & Quick Tail Selector */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Aircraft Tail Number
              </label>
              <input
                type="text"
                value={tailInput}
                onChange={(e) => setTailInput(e.target.value)}
                placeholder="e.g., N128BC or N999P9"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-lg font-mono uppercase focus:border-blue-600 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {sampleFleet.map((plane) => (
                  <button
                    key={plane.tailNumber}
                    type="button"
                    onClick={() => setTailInput(plane.tailNumber)}
                    className="text-xs font-mono px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300"
                  >
                    {plane.tailNumber} ({plane.homeBaseIcao})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTailInput('N999P9')}
                  className="text-xs font-mono px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300"
                >
                  N999P9 (Unverified)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700">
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
              <label className="block text-sm font-semibold text-slate-700">
                14 CFR § 295.24 Broker Capacity
              </label>
              <select
                value={capacity}
                onChange={(e) => setCapacity(e.target.value as BrokerCapacity)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-600 focus:outline-none"
              >
                <option value="agent_of_charterer">Agent of the Charterer (Client)</option>
                <option value="agent_of_carrier">Agent of the Direct Air Carrier</option>
                <option value="principal_indirect_carrier">
                  Principal / Indirect Air Carrier
                </option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Total Quote (USD)
                </label>
                <input
                  type="number"
                  value={quotedTotal}
                  onChange={(e) => setQuotedTotal(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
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

            <div className="space-y-2 pt-1">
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