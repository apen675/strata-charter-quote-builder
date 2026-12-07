import type { ParsedOperatorQuote } from '../types/charter'
import { findPart135Aircraft, normalizeTailNumber } from './part135Lookup'

const AIRCRAFT_CATALOG: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bphenom\s*300e?\b/i, label: 'Embraer Phenom 300E' },
  { pattern: /\bphenom\s*100\b/i, label: 'Embraer Phenom 100' },
  { pattern: /\bpraetor\s*600\b/i, label: 'Embraer Praetor 600' },
  { pattern: /\bpraetor\s*500\b/i, label: 'Embraer Praetor 500' },
  { pattern: /\blegacy\s*6[05]0\b/i, label: 'Embraer Legacy 650' },
  { pattern: /\bking\s*air\s*350i?\b/i, label: 'Beechcraft King Air 350i' },
  { pattern: /\bking\s*air\s*200\b/i, label: 'Beechcraft King Air 200' },
  { pattern: /\bcitation\s*xls\+?\b/i, label: 'Cessna Citation XLS+' },
  { pattern: /\bcitation\s*cj4\b/i, label: 'Cessna Citation CJ4' },
  { pattern: /\bcitation\s*cj3\+?\b/i, label: 'Cessna Citation CJ3+' },
  { pattern: /\bcitation\s*cj2\+?\b/i, label: 'Cessna Citation CJ2+' },
  { pattern: /\bcitation\s*latitude\b/i, label: 'Cessna Citation Latitude' },
  { pattern: /\bcitation\s*longitude\b/i, label: 'Cessna Citation Longitude' },
  { pattern: /\bcitation\s*sovereign\b/i, label: 'Cessna Citation Sovereign' },
  { pattern: /\bcitation\s*x\b/i, label: 'Cessna Citation X' },
  { pattern: /\bchallenger\s*350\b/i, label: 'Bombardier Challenger 350' },
  { pattern: /\bchallenger\s*300\b/i, label: 'Bombardier Challenger 300' },
  { pattern: /\bchallenger\s*60[45]\b/i, label: 'Bombardier Challenger 605' },
  { pattern: /\bglobal\s*(?:express|6000|6500|7500)\b/i, label: 'Bombardier Global 6000' },
  { pattern: /\bgulfstream\s*g?450\b|\bg450\b/i, label: 'Gulfstream G450' },
  { pattern: /\bgulfstream\s*g?550\b|\bg550\b/i, label: 'Gulfstream G550' },
  { pattern: /\bgulfstream\s*g?650(?:er)?\b|\bg650\b/i, label: 'Gulfstream G650' },
  { pattern: /\bgulfstream\s*g?280\b|\bg280\b/i, label: 'Gulfstream G280' },
  { pattern: /\blear(?:jet)?\s*75\b/i, label: 'Bombardier Learjet 75' },
  { pattern: /\blear(?:jet)?\s*60(?:xr)?\b/i, label: 'Bombardier Learjet 60XR' },
  { pattern: /\bhawker\s*800(?:xp)?\b/i, label: 'Hawker 800XP' },
  { pattern: /\bfalcon\s*2000\b/i, label: 'Dassault Falcon 2000' },
  { pattern: /\bfalcon\s*900\b/i, label: 'Dassault Falcon 900' },
  { pattern: /\bfalcon\s*7x\b/i, label: 'Dassault Falcon 7X' },
  { pattern: /\bpilatus\s*pc-?12(?:\s*ngx)?\b|\bpc-?12\b/i, label: 'Pilatus PC-12 NGX' },
  { pattern: /\bcaravan\b|\bc208b?\b/i, label: 'Cessna 208B Grand Caravan EX' },
]

const CITY_AIRPORT_ALIASES: Array<{ phrase: string; icao: string; label: string }> = [
  // South Florida
  { phrase: 'fort lauderdale executive', icao: 'KFXE', label: 'Fort Lauderdale Exec' },
  { phrase: 'ft lauderdale executive', icao: 'KFXE', label: 'Fort Lauderdale Exec' },
  { phrase: 'ft. lauderdale executive', icao: 'KFXE', label: 'Fort Lauderdale Exec' },
  { phrase: 'fort lauderdale', icao: 'KFLL', label: 'Fort Lauderdale' },
  { phrase: 'ft lauderdale', icao: 'KFLL', label: 'Fort Lauderdale' },
  { phrase: 'ft. lauderdale', icao: 'KFLL', label: 'Fort Lauderdale' },
  { phrase: 'boca raton', icao: 'KBCT', label: 'Boca Raton' },
  { phrase: 'boca', icao: 'KBCT', label: 'Boca Raton' },
  { phrase: 'opa-locka', icao: 'KOPF', label: 'Opa-locka' },
  { phrase: 'opa locka', icao: 'KOPF', label: 'Opa-locka' },
  { phrase: 'opalocka', icao: 'KOPF', label: 'Opa-locka' },
  { phrase: 'miami executive', icao: 'KTMB', label: 'Miami Executive' },
  { phrase: 'tamiami', icao: 'KTMB', label: 'Miami Executive' },
  { phrase: 'miami', icao: 'KMIA', label: 'Miami' },
  { phrase: 'west palm beach', icao: 'KPBI', label: 'West Palm Beach' },
  { phrase: 'palm beach', icao: 'KPBI', label: 'Palm Beach' },
  { phrase: 'north perry', icao: 'KHWO', label: 'North Perry' },
  { phrase: 'pembroke pines', icao: 'KHWO', label: 'Pembroke Pines' },
  { phrase: 'naples', icao: 'KAPF', label: 'Naples' },
  { phrase: 'key west', icao: 'KEYW', label: 'Key West' },
  { phrase: 'stuart', icao: 'KSUA', label: 'Stuart' },

  // New York / Tri-State Metro
  { phrase: 'teterboro', icao: 'KTEB', label: 'Teterboro' },
  { phrase: 'white plains', icao: 'KHPN', label: 'White Plains' },
  { phrase: 'westchester', icao: 'KHPN', label: 'Westchester' },
  { phrase: 'farmingdale', icao: 'KFRG', label: 'Farmingdale' },
  { phrase: 'republic airport', icao: 'KFRG', label: 'Republic' },
  { phrase: 'morristown', icao: 'KMMU', label: 'Morristown' },
  { phrase: 'islip', icao: 'KISP', label: 'Islip' },
  { phrase: 'macarthur', icao: 'KISP', label: 'Islip MacArthur' },
  { phrase: 'new york city', icao: 'KTEB', label: 'NYC (Teterboro)' },
  { phrase: 'new york', icao: 'KTEB', label: 'New York (Teterboro)' },
  { phrase: 'manhattan', icao: 'KTEB', label: 'Manhattan (Teterboro)' },
  { phrase: 'nyc', icao: 'KTEB', label: 'NYC (Teterboro)' },
  { phrase: 'newark', icao: 'KEWR', label: 'Newark' },

  // Frequent Charter Hubs
  { phrase: 'aspen', icao: 'KASE', label: 'Aspen' },
  { phrase: 'van nuys', icao: 'KVNY', label: 'Van Nuys' },
  { phrase: 'nassau', icao: 'MYNN', label: 'Nassau' },
  { phrase: 'bimini', icao: 'MYBS', label: 'Bimini' },
]

function extractTailNumber(text: string): string {
  const labeledMatch = text.match(
    /(?:tail|reg(?:istration)?|aircraft\s*id)\s*[:#-]?\s*(N?[1-9][0-9A-Z]{1,4})\b/i
  )
  if (labeledMatch?.[1]) {
    return normalizeTailNumber(labeledMatch[1])
  }

  const nNumberMatches = text.match(/\bN[1-9][0-9A-Z]{1,4}\b/gi)
  if (nNumberMatches && nNumberMatches.length > 0) {
    return normalizeTailNumber(nNumberMatches[0])
  }

  return ''
}

function normalizeCityNamesInText(rawText: string): {
  normalizedText: string
  convertedNotes: string[]
} {
  let working = rawText
  const convertedNotes: string[] = []

  // Sort longest phrase first so "fort lauderdale executive" matches before "fort lauderdale"
  const sortedAliases = [...CITY_AIRPORT_ALIASES].sort(
    (a, b) => b.phrase.length - a.phrase.length
  )

  for (const alias of sortedAliases) {
    const escaped = alias.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi')
    if (regex.test(working)) {
      working = working.replace(regex, alias.icao)
      const note = `${alias.label} → ${alias.icao}`
      if (!convertedNotes.includes(note)) {
        convertedNotes.push(note)
      }
    }
  }

  return { normalizedText: working, convertedNotes }
}

function extractRouteLegs(text: string): {
  legs: string[]
  cityConversionNotes: string[]
} {
  const { normalizedText, convertedNotes } = normalizeCityNamesInText(text)
  const routeChainRegex =
    /\b([A-Z]{3,4})(?:\s*(?:->|→|–|—|-|\/|\bto\b)\s*([A-Z]{3,4}))+\b/gi

  const matches = [...normalizedText.matchAll(routeChainRegex)]
  const stopWords = new Set([
    'USD',
    'FET',
    'PAX',
    'FAA',
    'DOT',
    'CFR',
    'MAX',
    'MIN',
    'EST',
    'NET',
    'ALL',
    'FOR',
    'THE',
    'AND',
  ])

  for (const match of matches) {
    const rawChain = match[0]
    const tokens = rawChain
      .split(/\s*(?:->|→|–|—|-|\/|\bto\b)\s*/i)
      .map((code) => code.trim().toUpperCase())
      .filter((code) => /^[A-Z]{3,4}$/.test(code) && !stopWords.has(code))

    if (tokens.length >= 2) {
      return { legs: tokens, cityConversionNotes: convertedNotes }
    }
  }

  return { legs: [], cityConversionNotes: [] }
}

function extractBasePrice(text: string): number {
  const candidates: Array<{ amount: number; priority: number }> = []
  const priceKeywordRegex =
    /(?:base|net|charter|quote|rate|price|total|all-in|flat|cost|lease|offer|usd|dollars)/

  const aircraftModelPrefixRegex =
    /(?:global|falcon|challenger|citation|learjet|gulfstream|king\s*air|phenom|pilatus|hawker|embraer|bombardier|cessna|beechcraft)\s*$/i

  const nonPricePrefixRegex =
    /(?:ref|cert|part|cfr|serial|s\/n|tail|reg|flight|pax|passengers)\s*[:#-]?\s*$/i

  // 1. Match shorthand "k" amounts with or without "$" (e.g., "18.5k", "$22k", "18,5k")
  const shorthandKRegex = /(\$)?\s*\b([1-9][0-9]{0,2}(?:\.[0-9]{1,2})?)\s*k\b/gi
  for (const match of text.matchAll(shorthandKRegex)) {
    const hasDollar = Boolean(match[1])
    const numericValue = Number(match[2]) * 1000
    if (Number.isNaN(numericValue) || numericValue < 1000 || numericValue >= 1_000_000) {
      continue
    }

    const index = match.index ?? 0
    const beforeText = text.slice(Math.max(0, index - 25), index)
    if (nonPricePrefixRegex.test(beforeText)) continue

    const contextWindow = text
      .slice(Math.max(0, index - 35), Math.min(text.length, index + match[0].length + 25))
      .toLowerCase()

    let priority = hasDollar ? 3 : 2
    if (priceKeywordRegex.test(contextWindow)) {
      priority += 2
    }

    candidates.push({ amount: numericValue, priority })
  }

  // 2. Match standard numbers with or without "$" (e.g., "$18,400", "18,400 flat", "quote 18500")
  const standardNumberRegex =
    /(\$)?\s*\b([1-9][0-9]{0,2}(?:,[0-9]{3})+(?:\.[0-9]{2})?|[1-9][0-9]{3,5}(?:\.[0-9]{2})?)\b/g

  for (const match of text.matchAll(standardNumberRegex)) {
    const hasDollar = Boolean(match[1])
    const rawDigits = match[2]
    const numericValue = Number(rawDigits.replace(/,/g, ''))

    if (Number.isNaN(numericValue) || numericValue < 1000 || numericValue >= 1_000_000) {
      continue
    }

    const index = match.index ?? 0
    const beforeText = text.slice(Math.max(0, index - 25), index)
    const afterText = text.slice(
      index + match[0].length,
      Math.min(text.length, index + match[0].length + 15)
    )

    // Skip aircraft model numbers (e.g., "Global 6000", "Falcon 2000"), serials, and units
    if (aircraftModelPrefixRegex.test(beforeText)) continue
    if (nonPricePrefixRegex.test(beforeText)) continue
    if (/^\s*(?:pax|passengers|hrs|hours|nm|miles|ft)\b/i.test(afterText)) continue

    // Skip calendar years (2020-2035) unless preceded by "$"
    if (!hasDollar && !rawDigits.includes(',') && numericValue >= 2020 && numericValue <= 2035) {
      continue
    }

    const contextWindow = text
      .slice(Math.max(0, index - 35), Math.min(text.length, index + match[0].length + 25))
      .toLowerCase()
    const hasPriceKeyword = priceKeywordRegex.test(contextWindow)

    // Require either "$", a thousands comma ("18,400"), or a nearby pricing keyword
    if (!hasDollar && !rawDigits.includes(',') && !hasPriceKeyword) {
      continue
    }

    let priority = hasDollar ? 3 : rawDigits.includes(',') ? 2 : 1
    if (hasPriceKeyword) {
      priority += 2
    }

    candidates.push({ amount: numericValue, priority })
  }

  if (candidates.length === 0) return 0

  candidates.sort((a, b) => b.priority - a.priority || b.amount - a.amount)
  return candidates[0].amount
}

function detectTaxesIncluded(text: string): boolean {
  if (
    /(?:\+\s*fet|\bplus\s+fet\b|\+\s*tax|\bplus\s+tax(?:es)?\b|\bbase\s+(?:rate|price|quote)\b)/i.test(
      text
    )
  ) {
    return false
  }
  if (/(?:\ball[\s-]?in\b|\binclusive\s+of\s+(?:fet|tax))/i.test(text)) {
    return true
  }
  return false
}

function extractPassengerCount(text: string): number | null {
  const paxMatch = text.match(/\b(\d{1,2})\s*(?:pax|passengers?)\b/i)
  return paxMatch ? Number(paxMatch[1]) : null
}

export function parseOperatorEmail(rawText: string): ParsedOperatorQuote {
  const notes: string[] = []
  const tailNumber = extractTailNumber(rawText)
  const fleetMatch = tailNumber ? findPart135Aircraft(tailNumber) : null

  let aircraftType = ''
  if (fleetMatch) {
    aircraftType = fleetMatch.aircraftType
    if (fleetMatch.operatingPart === 'part_91') {
      notes.push(
        `Matched ${tailNumber} as a 14 CFR Part 91 aircraft (${aircraftType}) — verify Part 91 dry lease vs. Part 135 restriction.`
      )
    } else {
      notes.push(`Matched ${tailNumber} in Part 135 database (${aircraftType}).`)
    }
  } else {
    for (const entry of AIRCRAFT_CATALOG) {
      if (entry.pattern.test(rawText)) {
        aircraftType = entry.label
        break
      }
    }
    if (!aircraftType) {
      notes.push('Aircraft model not recognized automatically — enter manually.')
    }
  }

  if (!tailNumber) {
    notes.push('No N-number found in email — request tail number from operator.')
  }

  const { legs: routeLegs, cityConversionNotes } = extractRouteLegs(rawText)
  const routeDisplay = routeLegs.length >= 2 ? routeLegs.join(' -> ') : ''
  if (cityConversionNotes.length > 0) {
    notes.push(`Mapped city names: ${cityConversionNotes.join(', ')}.`)
  }
  if (routeLegs.length < 2) {
    notes.push('Route legs not detected — verify departure and arrival airports.')
  }

  const basePriceUsd = extractBasePrice(rawText)
  if (basePriceUsd === 0) {
    notes.push('No base charter price detected — enter operator quote amount.')
  }

  const taxesIncluded = detectTaxesIncluded(rawText)
  const passengerCount = extractPassengerCount(rawText)

  return {
    rawText,
    tailNumber,
    aircraftType,
    routeLegs,
    routeDisplay,
    basePriceUsd,
    taxesIncluded,
    passengerCount,
    confidenceNotes: notes,
  }
}

export const SAMPLE_OPERATOR_EMAILS = [
  {
    label: 'Sample 1: Phenom 300E (Part 135)',
    text: `Hi Abraham,\n\nWe can offer our 2022 Embraer Phenom 300E (Tail: N128BC) for your client's trip KBCT - KTEB on Dec 19 for 6 pax.\nBase charter rate: $18,400 + FET and segment fees.\n\nLet me know if you'd like us to place a soft hold.\nBest,\nGold Coast Dispatch`,
  },
  {
    label: 'Sample 2: Shorthand & City Names',
    text: `Hey Abraham,\nCan move your 5 pax from Boca Raton to Teterboro on our Citation XLS+ (N560OP). Looking at 21.5k + FET, or 24,200 all-in if they want White Plains on the return. Let me know.`,
  },
  {
    label: 'Sample 3: Part 91 Managed CJ4',
    text: `Owner / Dry Lease Trip Sheet - Fort Lauderdale Executive\nAircraft: Citation CJ4 (Tail N910FX) based at KFXE.\nRouting: Fort Lauderdale Executive to Teterboro for 5 pax.\nEstimated direct trip / dry-lease cost: 14,200 flat.`,
  },
]