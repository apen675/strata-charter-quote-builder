import { useRef, useState } from 'react'
import type { RegistryMetadata } from '../types/charter'
import { parseFaaPart135Workbook } from '../utils/faaWorkbookParser'
import {
  clearBrowserRegistry,
  saveRegistryToBrowser,
} from '../utils/fleetStorage'
import {
  getAllActiveFleetRecords,
  resetToBundledFleet,
  setActiveFleetRegistry,
} from '../utils/part135Lookup'

interface FaaRegistryBarProps {
  meta: RegistryMetadata
  onRegistryUpdated: (nextMeta: RegistryMetadata) => void
}

const OFFICIAL_FAA_PART135_URL =
  'https://www.faa.gov/about/officeorg/headquartersoffices/avs/faa-certificated-aircraft-operators-legal-part-135-holders'

export default function FaaRegistryBar({
  meta,
  onRegistryUpdated,
}: FaaRegistryBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [showInstructions, setShowInstructions] = useState(false)

  const isFullRegistryLoaded = meta.totalAircraftCount > 50

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file) return

    setIsImporting(true)
    setErrorMsg(null)

    try {
      const buffer = await file.arrayBuffer()
      const parsed = parseFaaPart135Workbook(buffer, file.name)
      setActiveFleetRegistry(parsed.records, parsed.meta)
      await saveRegistryToBrowser(parsed.records, parsed.meta)
      onRegistryUpdated(parsed.meta)
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to read the FAA spreadsheet.'
      )
    } finally {
      setIsImporting(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleExportJson = () => {
    const records = getAllActiveFleetRecords()
    const blob = new Blob([JSON.stringify(records, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'part135Fleet.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleReset = async () => {
    await clearBrowserRegistry()
    resetToBundledFleet()
    const { getActiveRegistryMeta } = await import('../utils/part135Lookup')
    onRegistryUpdated(getActiveRegistryMeta())
    setErrorMsg(null)
  }

  return (
    <section className="bg-[#FAF8F5] rounded-2xl border border-[#DDD6CC] px-5 py-3.5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 font-medium px-3 py-1 rounded-full border ${
              isFullRegistryLoaded
                ? 'bg-emerald-950/[0.05] text-emerald-900 border-emerald-800/25'
                : 'bg-[#EFECE6] text-[#57534E] border-[#D6CEC2]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isFullRegistryLoaded ? 'bg-emerald-700' : 'bg-[#8A6A4B]'
              }`}
            />
            {isFullRegistryLoaded
              ? 'Full US FAA Part 135 Registry'
              : 'Starter Fleet Sample (6 Part 135)'}
          </span>

          <span className="font-mono text-[#1C1917] font-medium">
            {meta.totalAircraftCount.toLocaleString()} Aircraft ·{' '}
            {meta.totalOperatorCount.toLocaleString()} Operators
          </span>

          <span className="text-[#A8A29E] hidden sm:inline">✦</span>

          <span className="text-[#78716C]">
            {meta.sourceLabel} (Rev {meta.faaUpdatedDate})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowInstructions((prev) => !prev)}
            className="ui-btn text-xs font-medium px-3 py-1.5 rounded-full bg-white hover:bg-[#EFECE6] text-[#57534E] border border-[#D6CEC2]"
          >
            {showInstructions ? 'Hide Guide' : 'FAA File Guide'}
          </button>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="ui-btn text-xs font-medium px-4 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5]"
          >
            {isImporting
              ? 'Importing Registry...'
              : 'Import FAA Workbook (.xlsx)'}
          </button>

          {isFullRegistryLoaded && (
            <>
              <button
                type="button"
                onClick={handleExportJson}
                className="ui-btn text-xs font-medium px-3.5 py-1.5 rounded-full bg-white hover:bg-[#EFECE6] text-[#1C1917] border border-[#D6CEC2]"
              >
                Download JSON for Repo
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="ui-btn text-xs font-medium px-3 py-1.5 rounded-full bg-white hover:bg-red-50 text-[#78716C] hover:text-red-800 border border-[#D6CEC2]"
              >
                Reset
              </button>
            </>
          )}
        </div>
      </div>

      {showInstructions && (
        <div className="rounded-xl bg-[#F3EFEA] border border-[#DDD6CC] p-4 text-xs text-[#44403C] space-y-1.5 leading-relaxed">
          <p className="font-semibold text-[#1C1917]">
            Load all 11,500+ FAA-certificated Part 135 aircraft once:
          </p>
          <ol className="list-decimal list-inside space-y-1">
            <li>
              Download <code className="font-mono">Part_135_Operator_and_Aircraft.xlsx</code> from the{' '}
              <a
                href={OFFICIAL_FAA_PART135_URL}
                target="_blank"
                rel="noreferrer"
                className="underline font-medium text-[#1C1917] hover:text-[#8A6A4B]"
              >
                FAA Legal Part 135 Holders page
              </a>
              .
            </li>
            <li>
              Click <strong>Import FAA Workbook (.xlsx)</strong> above and select that file.
            </li>
            <li>
              Click <strong>Download JSON for Repo</strong> and replace <code className="font-mono">src/data/part135Fleet.json</code> so the entire US registry is baked into your website permanently.
            </li>
          </ol>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-900 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2">
          {errorMsg}
        </p>
      )}
    </section>
  )
}