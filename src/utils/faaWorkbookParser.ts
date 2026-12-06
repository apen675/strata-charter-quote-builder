import * as XLSX from 'xlsx'
import defaultFleet from '../data/part135Fleet.json'
import type {
  CabinClass,
  Part135AircraftRecord,
  RegistryMetadata,
} from '../types/charter'
import { normalizeTailNumber } from './part135Lookup'

const FAA_TYPE_MAP: Array<{
  pattern: RegExp
  label: string
  cabinClass: CabinClass
  pax: number
}> = [
  { pattern: /^EMB-?505/i, label: 'Embraer Phenom 300 (EMB-505)', cabinClass: 'Light Jet', pax: 7 },
  { pattern: /^EMB-?500/i, label: 'Embraer Phenom 100 (EMB-500)', cabinClass: 'Light Jet', pax: 4 },
  { pattern: /^EMB-?550/i, label: 'Embraer Praetor 600 / Legacy 500', cabinClass: 'Super-Midsize Jet', pax: 9 },
  { pattern: /^EMB-?545/i, label: 'Embraer Praetor 500 / Legacy 450', cabinClass: 'Midsize Jet', pax: 8 },
  { pattern: /^EMB-?135/i, label: 'Embraer Legacy 600/650 (EMB-135)', cabinClass: 'Heavy Jet', pax: 13 },
  { pattern: /^CE-?560XL/i, label: 'Cessna Citation Excel / XLS+ (CE-560XL)', cabinClass: 'Midsize Jet', pax: 8 },
  { pattern: /^CE-?560/i, label: 'Cessna Citation V / Ultra / Encore (CE-560)', cabinClass: 'Light Jet', pax: 7 },
  { pattern: /^CE-?525C/i, label: 'Cessna Citation CJ4 (CE-525C)', cabinClass: 'Light Jet', pax: 8 },
  { pattern: /^CE-?525B/i, label: 'Cessna Citation CJ3 / CJ3+ (CE-525B)', cabinClass: 'Light Jet', pax: 7 },
  { pattern: /^CE-?525A/i, label: 'Cessna Citation CJ2 / CJ2+ (CE-525A)', cabinClass: 'Light Jet', pax: 6 },
  { pattern: /^CE-?525/i, label: 'Cessna Citation CJ1 / M2 (CE-525)', cabinClass: 'Light Jet', pax: 5 },
  { pattern: /^CE-?680A/i, label: 'Cessna Citation Latitude (CE-680A)', cabinClass: 'Super-Midsize Jet', pax: 9 },
  { pattern: /^CE-?680/i, label: 'Cessna Citation Sovereign (CE-680)', cabinClass: 'Midsize Jet', pax: 9 },
  { pattern: /^CE-?750/i, label: 'Cessna Citation X (CE-750)', cabinClass: 'Super-Midsize Jet', pax: 8 },
  { pattern: /^CE-?700/i, label: 'Cessna Citation Longitude (CE-700)', cabinClass: 'Super-Midsize Jet', pax: 9 },
  { pattern: /^CE-?208/i, label: 'Cessna 208 Caravan (CE-208)', cabinClass: 'Turboprop', pax: 9 },
  { pattern: /^BD-?100-?1A10/i, label: 'Bombardier Challenger 300/350 (BD-100)', cabinClass: 'Super-Midsize Jet', pax: 9 },
  { pattern: /^CL-?600/i, label: 'Bombardier Challenger 604/605/650 (CL-600)', cabinClass: 'Heavy Jet', pax: 12 },
  { pattern: /^BD-?700/i, label: 'Bombardier Global Express / 6000 (BD-700)', cabinClass: 'Heavy Jet', pax: 14 },
  { pattern: /^LR-?45|^LR-?75/i, label: 'Bombardier Learjet 45 / 75', cabinClass: 'Light Jet', pax: 8 },
  { pattern: /^LR-?60/i, label: 'Bombardier Learjet 60 / 60XR', cabinClass: 'Midsize Jet', pax: 7 },
  { pattern: /^G-?IV|^GIV/i, label: 'Gulfstream G450 / G-IV', cabinClass: 'Heavy Jet', pax: 14 },
  { pattern: /^GV-?SP|^G-?V\b/i, label: 'Gulfstream G550 / G-V', cabinClass: 'Heavy Jet', pax: 16 },
  { pattern: /^GVI\b|^G650/i, label: 'Gulfstream G650 / G650ER', cabinClass: 'Heavy Jet', pax: 16 },
  { pattern: /^G280/i, label: 'Gulfstream G280', cabinClass: 'Super-Midsize Jet', pax: 10 },
  { pattern: /^BE-?300/i, label: 'Beechcraft King Air 350 (BE-300)', cabinClass: 'Turboprop', pax: 8 },
  { pattern: /^BE-?200/i, label: 'Beechcraft King Air 200 (BE-200)', cabinClass: 'Turboprop', pax: 7 },
  { pattern: /^BE-?400/i, label: 'Beechcraft Beechjet 400A / Hawker 400XP', cabinClass: 'Light Jet', pax: 7 },
  { pattern: /^HAWKER\s*800|^HS-?125/i, label: 'Hawker 800XP / 850XP / 900XP', cabinClass: 'Midsize Jet', pax: 8 },
  { pattern: /^PC-?12/i, label: 'Pilatus PC-12', cabinClass: 'Turboprop', pax: 8 },
  { pattern: /^PC-?24/i, label: 'Pilatus PC-24', cabinClass: 'Light Jet', pax: 8 },
  { pattern: /FALCON.*7X|FA7X/i, label: 'Dassault Falcon 7X', cabinClass: 'Heavy Jet', pax: 14 },
  { pattern: /FALCON.*900|DA-?900/i, label: 'Dassault Falcon 900', cabinClass: 'Heavy Jet', pax: 12 },
  { pattern: /FALCON.*2000|DA-?2000/i, label: 'Dassault Falcon 2000', cabinClass: 'Super-Midsize Jet', pax: 10 },
]

function mapFaaMakeModel(rawCode: string): {
  aircraftType: string
  cabinClass: CabinClass
  maxPassengers: number
} {
  const cleaned = rawCode.trim()
  if (!cleaned) {
    return {
      aircraftType: 'Part 135 Authorized Aircraft',
      cabinClass: 'Part 135 Aircraft',
      maxPassengers: 8,
    }
  }

  for (const entry of FAA_TYPE_MAP) {
    if (entry.pattern.test(cleaned)) {
      return {
        aircraftType: entry.label,
        cabinClass: entry.cabinClass,
        maxPassengers: entry.pax,
      }
    }
  }

  return {
    aircraftType: cleaned,
    cabinClass: 'Part 135 Aircraft',
    maxPassengers: 8,
  }
}

function extractAirportFromFsdo(fsdoText: string): string {
  const match = fsdoText.match(/\(([A-Z]{3,4})\)/)
  if (!match?.[1]) return 'USA'
  const code = match[1].toUpperCase()
  return code.length === 3 ? `K${code}` : code
}

export function parseFaaPart135Workbook(
  buffer: ArrayBuffer,
  fileName: string
): {
  records: Part135AircraftRecord[]
  meta: RegistryMetadata
} {
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]
  const worksheet = workbook.Sheets[firstSheetName]

  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
  })

  // Scan top rows for the FAA "UPDATED:" date and the column header row
  let faaUpdatedDate = ''
  let headerRowIndex = -1

  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const rowCells = rows[i].map((cell) => String(cell ?? '').trim())
    const joined = rowCells.join(' ')

    const dateMatch = joined.match(/updated\s*[:\-]?\s*([0-9]{1,2}\/[0-9]{1,2}\/[0-9]{2,4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/i)
    if (dateMatch?.[1]) {
      faaUpdatedDate = dateMatch[1]
    }

    const hasRegCol = rowCells.some((c) =>
      /registration|n-?number|tail/i.test(c)
    )
    const hasHolderCol = rowCells.some((c) =>
      /certificate\s*holder|operator|carrier/i.test(c)
    )

    if (hasRegCol && hasHolderCol) {
      headerRowIndex = i
      break
    }
  }

  if (headerRowIndex === -1) {
    throw new Error(
      'Could not find the FAA Part 135 column headers (Certificate Holder Name & Registration Number). Make sure you selected the official FAA Part_135_Operator_and_Aircraft.xlsx file.'
    )
  }

  const headers = rows[headerRowIndex].map((h) =>
    String(h ?? '').trim().toLowerCase()
  )

  const colIdx = {
    holder: headers.findIndex((h) => /certificate\s*holder|operator/i.test(h)),
    designator: headers.findIndex((h) => /designator|cert.*num/i.test(h)),
    fsdo: headers.findIndex((h) => /district\s*office|fsdo|chdo/i.test(h)),
    registration: headers.findIndex((h) => /registration|n-?number|tail/i.test(h)),
    serial: headers.findIndex((h) => /serial/i.test(h)),
    makeModel: headers.findIndex((h) => /make|model|series/i.test(h)),
  }

  const todayIso = new Date().toISOString().slice(0, 10)
  const dedupedByTail = new Map<string, Part135AircraftRecord>()
  const uniqueOperators = new Set<string>()

  for (let r = headerRowIndex + 1; r < rows.length; r++) {
    const row = rows[r]
    if (!row || row.length === 0) continue

    const rawTail = String(row[colIdx.registration] ?? '').trim()
    const normalizedTail = normalizeTailNumber(rawTail)
    if (!normalizedTail || normalizedTail.length < 3) continue

    const holderName = String(row[colIdx.holder] ?? '').trim()
    if (!holderName) continue

    const designator =
      colIdx.designator >= 0
        ? String(row[colIdx.designator] ?? '').trim().toUpperCase()
        : 'PART135'
    const fsdo =
      colIdx.fsdo >= 0 ? String(row[colIdx.fsdo] ?? '').trim() : 'FAA FSDO'
    const serialNumber =
      colIdx.serial >= 0 ? String(row[colIdx.serial] ?? '').trim() : ''
    const rawMakeModel =
      colIdx.makeModel >= 0 ? String(row[colIdx.makeModel] ?? '').trim() : ''

    const mappedModel = mapFaaMakeModel(rawMakeModel)
    uniqueOperators.add(`${holderName}|${designator}`)

    dedupedByTail.set(normalizedTail, {
      tailNumber: normalizedTail,
      operatingPart: 'part_135',
      carrierLegalName: holderName,
      certificateDesignator: designator || 'ON-FILE',
      fsdo: fsdo || 'FAA FSDO',
      aircraftType: mappedModel.aircraftType,
      faaMakeModel: rawMakeModel,
      serialNumber,
      cabinClass: mappedModel.cabinClass,
      maxPassengers: mappedModel.maxPassengers,
      homeBaseIcao: extractAirportFromFsdo(fsdo),
      safetyRating: 'FAA Part 135 Standard',
      d085Verified: true,
      lastVerifiedDate: faaUpdatedDate || todayIso,
    })
  }

  if (dedupedByTail.size === 0) {
    throw new Error(
      'No valid aircraft tail numbers were found in that spreadsheet.'
    )
  }

  // Keep sample Part 91 tails in the map so illegal-charter guardrails continue working
  const bundledSamples = defaultFleet as Part135AircraftRecord[]
  for (const sample of bundledSamples) {
    if (sample.operatingPart === 'part_91' && !dedupedByTail.has(sample.tailNumber)) {
      dedupedByTail.set(sample.tailNumber, sample)
    }
  }

  const records = Array.from(dedupedByTail.values())
  const meta: RegistryMetadata = {
    sourceLabel: fileName,
    faaUpdatedDate: faaUpdatedDate || todayIso,
    importedAt: todayIso,
    totalAircraftCount: records.filter((r) => r.operatingPart === 'part_135').length,
    totalOperatorCount: uniqueOperators.size,
  }

  return { records, meta }
}