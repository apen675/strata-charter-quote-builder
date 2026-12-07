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
    <section className="bg-[#111114] border border-[#26262B] px-5 py-3.5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-2 font-medium uppercase tracking-[0.12em] px-2.5 py-1 border ${
              isFullRegistryLoaded
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 ${
                isFullRegistryLoaded ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {isFullRegistryLoaded
              ? 'FAA Part 135 Registry Online'
              : 'Sample Fleet Loaded (6 Tails)'}
          </span>

          <span className="text-zinc-200 font-medium tabular-nums">
            {meta.totalAircraftCount.toLocaleString()} Aircraft ·{' '}
            {meta.totalOperatorCount.toLocaleString()} Operators
          </span>

          <span className="text-zinc-600 hidden sm:inline">·</span>

          <span className="text-zinc-400">
            {meta.sourceLabel} (Rev {meta.faaUpdatedDate})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xlxs,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowInstructions((prev) => !prev)}
            className="aero-btn text-xs font-medium px-3 py-1.5 bg-[#18181C] hover:bg-[#222228] text-zinc-300 border border-[#2E2E34]"
          >
            {showInstructions ? 'Close Guide' : 'FAA Data Guide →'}
          </button>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="aero-btn text-xs font-medium px-3.5 py-1.5 bg-zinc-100 hover:bg-white text-zinc-950"
          >
            {isImporting ? 'Importing...' : 'Import FAA Spreadsheet →'}
          </button>

          {isFullRegistryLoaded && (
            <>
              <button
                type="button"
                onClick={handleExportJson}
                className="aero-btn text-xs font-medium px-3 py-1.5 bg-[#18181C] hover:bg-[#222228] text-zinc-200 border border-[#2E2E34]"
              >
                Download JSON
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="aero-btn text-xs font-medium px-2.5 py-1.5 bg-transparent hover:bg-red-950/40 text-zinc-400 hover:text-red-300 border border-[#26262B]"
              >
                Reset
              </button>
            </>
          )}
        </div>
      </div>

      {showInstructions && (
        <div className="bg-[#09090B] border border-[#26262B] p-4 text-xs text-zinc-300 space-y-1.5 leading-relaxed">
          <p className="font-semibold text-white">
            Load the complete FAA Part 135 registry (11,500+ aircraft):
          </p>
          <ol className="list-decimal list-inside space-y-1 text-zinc-400">
            <li>
              Download the Excel spreadsheet from the{' '}
              <a
                href={OFFICIAL_FAA_PART135_URL}
                target="_blank"
                rel="noreferrer"
                className="underline text-zinc-200 hover:text-white"
              >
                FAA Legal Part 135 Holders page ↗
              </a>
              .
            </li>
            <li>
              Click <strong className="text-zinc-200">Import FAA Spreadsheet →</strong> and select the downloaded file.
            </li>
            <li>
              Click <strong className="text-zinc-200">Download JSON</strong> and save it over{' '}
              <span className="text-zinc-200">src/data/part135Fleet.json</span> in VS Code so the full US fleet is permanently built into your site.
            </li>
          </ol>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-300 bg-red-950/40 border border-red-800/50 px-3.5 py-2">
          {errorMsg}
        </p>
      )}
    </section>
  )
}