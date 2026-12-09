import type { ParsedOperatorQuote } from '../types/charter'
import { verifyAndBuildPart295Disclosure } from './part135Lookup'

const KNOWN_AIRFRAME_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(PHENOM\s*300E?)\b/i, label: 'Embraer Phenom 300E' },
  { pattern: /\b(PHENOM\s*100E?V?)\b/i, label: 'Embraer Phenom 100EV' },
  { pattern: /\b(PRAETOR\s*600)\b/i, label: 'Embraer Praetor 600' },
  { pattern: /\b(PRAETOR\s*500)\b/i, label: 'Embraer Praetor 500' },
  { pattern: /\b(LEGACY\s*500)\b/i, label: 'Embraer Legacy 500' },
  { pattern: /\b(LEGACY\s*600)\b/i, label: 'Embraer Legacy 600' },
  { pattern: /\b(CHALLENGER\s*3500?)\b/i, label: 'Bombardier Challenger 350' },
  { pattern: /\b(CHALLENGER\s*300)\b/i, label: 'Bombardier Challenger 300' },
  { pattern: /\b(CHALLENGER\s*604)\b/i, label: 'Bombardier Challenger 604' },
  { pattern: /\b(CHALLENGER\s*605)\b/i, label: 'Bombardier Challenger 605' },
  { pattern: /\b(CHALLENGER\s*650)\b/i, label: 'Bombardier Challenger 650' },
  { pattern: /\b(GLOBAL\s*6000)\b/i, label: 'Bombardier Global 6000' },
  { pattern: /\b(GLOBAL\s*7500)\b/i, label: 'Bombardier Global 7500' },
  { pattern: /\b(LEARJET\s*75)\b/i, label: 'Bombardier Learjet 75' },
  { pattern: /\b(LEARJET\s*60X?R?)\b/i, label: 'Bombardier Learjet 60XR' },
  { pattern: /\b(CITATION\s*XLS\+?)\b/i, label: 'Cessna Citation XLS+' },
  { pattern: /\b(CITATION\s*X\+?)\b/i, label: 'Cessna Citation X' },
  { pattern: /\b(CITATION\s*CJ4)\b/i, label: 'Cessna Citation CJ4' },
  { pattern: /\b(CITATION\s*CJ3\+?)\b/i, label: 'Cessna Citation CJ3+' },
  { pattern: /\b(CITATION\s*CJ2\+?)\b/i, label: 'Cessna Citation CJ2+' },
  { pattern: /\b(CITATION\s*LATITUDE)\b/i, label: 'Cessna Citation Latitude' },
  { pattern: /\b(CITATION\s*LONGITUDE)\b/i, label: 'Cessna Citation Longitude' },
  { pattern: /\b(CITATION\s*SOVEREIGN\+?)\b/i, label: 'Cessna Citation Sovereign' },
  { pattern: /\b(HAWKER\s*800XP)\b/i, label: 'Hawker 800XP' },
  { pattern: /\b(HAWKER\s*900XP)\b/i, label: 'Hawker 900XP' },
  { pattern: /\b(HAWKER\s*400XP)\b/i, label: 'Hawker 400XP' },
  { pattern: /\b(GULFSTREAM\s*G650E?R?)\b/i, label: 'Gulfstream G650ER' },
  { pattern: /\b(GULFSTREAM\s*G550)\b/i, label: 'Gulfstream G550' },
  { pattern: /\b(GULFSTREAM\s*G450)\b/i, label: 'Gulfstream G450' },
  { pattern: /\b(GULFSTREAM\s*G280)\b/i, label: 'Gulfstream G280' },
  { pattern: /\b(GULFSTREAM\s*G200)\b/i, label: 'Gulfstream G200' },
  { pattern: /\b(GULFSTREAM\s*GIV-?SP|G4)\b/i, label: 'Gulfstream GIV-SP' },
  { pattern: /\b(FALCON\s*2000L?X?S?)\b/i, label: 'Dassault Falcon 2000LXS' },
  { pattern: /\b(FALCON\s*900L?X?)\b/i, label: 'Dassault Falcon 900LX' },
  { pattern: /\b(FALCON\s*7X)\b/i, label: 'Dassault Falcon 7X' },
  { pattern: /\b(FALCON\s*8X)\b/i, label: 'Dassault Falcon 8X' },
  { pattern: /\b(KING\s*AIR\s*350i?)\b/i, label: 'Beechcraft King Air 350i' },
  { pattern: /\b(KING\s*AIR\s*250)\b/i, label: 'Beechcraft King Air 250' },
  { pattern: /\b(PILATUS\s*PC-?12|PC-?12)\b/i, label: 'Pilatus PC-12 NGX' },
  { pattern: /\b(PILATUS\s*PC-?24|PC-?24)\b/i, label: 'Pilatus PC-24' },
]

const NON_AIRPORT_WORDS = new Set([
  'FROM',
  'DATE',
  'TAIL',
  'RATE',
  'BASE',
  'COST',
  'FEES',
  'PLUS',
  'WITH',
  'ONLY',
  'BEST',
  'DEAR',
  'TEAM',
  'CREW',
  'TRIP',
  'LEGS',
  'INFO',
  'SEND',
  'HERE',
  'THIS',
  'THAT',
  'HAVE',
  'WILL',
  'YOUR',
  'USD',
  'FET',
  'TAX',
  'PAX',
])

export function parseOperatorEmail(rawText: string): ParsedOperatorQuote {
  const confidenceNotes: string[] = []
  const cleanedText = rawText.trim()

  // 1. Extract Tail Number
  const tailMatch = cleanedText.match(
    /\bN[1-9][0-9]{0,4}[A-Z]{0,2}\b|\bC-[FG][A-Z]{3}\b|\b[A-Z]{1,2}-[A-Z]{3,4}\b/i
  )
  const tailNumber = tailMatch ? tailMatch[0].toUpperCase() : ''
  if (tailNumber) {
    confidenceNotes.push(`Tail ${tailNumber}`)
  }

  // 2. Extract Aircraft Type (fallback to FAA registry record if tail matched)
  let aircraftType = ''
  for (const entry of KNOWN_AIRFRAME_PATTERNS) {
    if (entry.pattern.test(cleanedText)) {
      aircraftType = entry.label
      break
    }
  }
  if (!aircraftType && tailNumber) {
    const check = verifyAndBuildPart295Disclosure({
      tailNumber,
      operatingPart: 'part_135',
      brokerCompanyName: 'Strata',
      brokerCapacity: 'agent_of_charterer',
      hasCarrierRelationship: false,
      carriesBrokerLiabilityInsurance: false,
      quotedTotalUsd: 0,
      taxesIncluded: false,
    })
    if (check.aircraft?.aircraftType) {
      aircraftType = check.aircraft.aircraftType
    }
  }
  if (aircraftType) {
    confidenceNotes.push(aircraftType)
  }

  // 3. Extract Route Legs
  const routeChainMatch = cleanedText.match(
    /\b([A-Z]{3,4})\s*(?:->|→|–|—|-|to)\s*([A-Z]{3,4})(?:\s*(?:->|→|–|—|-|to)\s*([A-Z]{3,4}))?/i
  )

  const routeLegs: string[] = []
  if (routeChainMatch) {
    const candidates = [
      routeChainMatch[1],
      routeChainMatch[2],
      routeChainMatch[3],
    ].filter(Boolean)
    for (const code of candidates) {
      const upper = code.toUpperCase()
      if (!NON_AIRPORT_WORDS.has(upper)) {
        routeLegs.push(upper)
      }
    }
  }

  const routeDisplay = routeLegs.length >= 2 ? routeLegs.join(' -> ') : ''
  if (routeDisplay) {
    confidenceNotes.push(`Route ${routeDisplay}`)
  }

  // 4. Extract Base Price (prioritize labeled charter rate lines, ignore insurance/FBO)
  const lines = cleanedText.split(/\r?\n/)
  let basePriceUsd = 0

  for (const line of lines) {
    if (/insurance|liability|coverage|fbo|handling|de-?ice/i.test(line)) {
      continue
    }
    const labeledPrice = line.match(
      /(?:base|charter|quote|rate|total|price|trip|flight)[^\d$]{0,20}\$?\s*([1-9]\d{2,3}(?:,\d{3})+(?:\.\d{1,2})?|[1-9]\d{3,5}(?:\.\d{1,2})?)/i
    )
    if (labeledPrice) {
      basePriceUsd = Number(labeledPrice[1].replace(/,/g, ''))
      break
    }
  }

  if (basePriceUsd === 0) {
    const dollarMatches = [...cleanedText.matchAll(/\$\s*([1-9]\d{2,3}(?:,\d{3})+)/g)]
    for (const m of dollarMatches) {
      const val = Number(m[1].replace(/,/g, ''))
      if (val >= 1500 && val <= 500000) {
        basePriceUsd = val
        break
      }
    }
  }

  if (basePriceUsd > 0) {
    confidenceNotes.push(`Base $${basePriceUsd.toLocaleString()}`)
  }

  // 5. Detect whether taxes are already included
  const taxesIncluded =
    /(?:taxes?\s*included|all[- ]in|inclusive\s*of\s*(?:fet|taxes?))/i.test(
      cleanedText
    ) && !/(?:\+\s*(?:fet|taxes?)|plus\s*(?:fet|taxes?)|excludes?\s*(?:fet|taxes?))/i.test(
      cleanedText
    )

  // 6. Extract Passenger Count
  const paxMatch = cleanedText.match(/\b([1-9]|1[0-9])\s*(?:pax|passengers?|guests?)\b/i)
  const passengerCount = paxMatch ? Number(paxMatch[1]) : null

  return {
    rawText: cleanedText,
    tailNumber,
    aircraftType,
    routeDisplay,
    routeLegs,
    basePriceUsd,
    taxesIncluded,
    passengerCount,
    confidenceNotes,
  }
}