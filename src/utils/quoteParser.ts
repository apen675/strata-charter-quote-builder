import type { ParsedOperatorQuote } from '../types/charter'
import { findPart135Aircraft, normalizeTailNumber } from './part135Lookup'

const AIRCRAFT_CATALOG: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bphenom\s*300e?\b/i, label: 'Embraer Phenom 300E' },
  { pattern: /\bphenom\s*100\b/i, label: 'Embraer Phenom 100' },
  { pattern: /\bking\s*air\s*350i?\b/i, label: 'Beechcraft King Air 350i' },
  { pattern: /\bking\s*air\s*200\b/i, label: 'Beechcraft King Air 200' },
  { pattern: /\bcitation\s*xls\+?\b/i, label: 'Cessna Citation XLS+' },
  { pattern: /\bcitation\s*cj4\b/i, label: 'Cessna Citation CJ4' },
  { pattern: /\bcitation\s*cj3\+?\b/i, label: 'Cessna Citation CJ3+' },
  { pattern: /\bcitation\s*latitude\b/i, label: 'Cessna Citation Latitude' },
  { pattern: /\bcitation\s*sovereign\b/i, label: 'Cessna Citation Sovereign' },
  { pattern: /\bcitation\s*x\b/i, label: 'Cessna Citation X' },
  { pattern: /\bchallenger\s*350\b/i, label: 'Bombardier Challenger 350' },
  { pattern: /\bchallenger\s*300\b/i, label: 'Bombardier Challenger 300' },
  { pattern: /\bchallenger\s*60[45]\b/i, label: 'Bombardier Challenger 605' },
  { pattern: /\bgulfstream\s*g?450\b|\bg450\b/i, label: 'Gulfstream G450' },
  { pattern: /\bgulfstream\s*g?550\b|\bg550\b/i, label: 'Gulfstream G550' },
  { pattern: /\bgulfstream\s*g?280\b|\bg280\b/i, label: 'Gulfstream G280' },
  { pattern: /\blear(?:jet)?\s*75\b/i, label: 'Bombardier Learjet 75' },
  { pattern: /\blear(?:jet)?\s*60(?:xr)?\b/i, label: 'Bombardier Learjet 60XR' },
  { pattern: /\bhawker\s*800(?:xp)?\b/i, label: 'Hawker 800XP' },
  { pattern: /\bpilatus\s*pc-?12\b|\bpc-?12\b/i, label: 'Pilatus PC-12' },
  { pattern: /\bcaravan\b|\bc208b?\b/i, label: 'Cessna 208B Grand Caravan EX' },
]

function extractTailNumber(text: string): string {
  // Check explicit labels first (e.g., "Tail: N128BC" or "Reg # N350FX")
  const labeledMatch = text.match(
    /(?:tail|reg(?:istration)?|aircraft\s*id)\s*[:#-]?\s*(N?[1-9][0-9A-Z]{1,4})\b/i
  )
  if (labeledMatch?.[1]) {
    return normalizeTailNumber(labeledMatch[1])
  }

  // Fallback: scan for standalone US N-numbers (excluding "N/A")
  const nNumberMatches = text.match(/\bN[1-9][0-9A-Z]{1,4}\b/gi)
  if (nNumberMatches && nNumberMatches.length > 0) {
    return normalizeTailNumber(nNumberMatches[0])
  }

  return ''
}

function extractRouteLegs(text: string): string[] {
  // Match chains of 3-4 letter airport codes separated by -, ->, →, /, or "to"
  const routeChainRegex =
    /\b([A-Z]{3,4})(?:\s*(?:->|→|–|—|-|\/|\bto\b)\s*([A-Z]{3,4}))+\b/gi

  const matches = [...text.matchAll(routeChainRegex)]
  const stopWords = new Set(['USD', 'FET', 'PAX', 'FAA', 'DOT', 'CFR', 'MAX', 'MIN', 'EST'])

  for (const match of matches) {
    const rawChain = match[0]
    const tokens = rawChain
      .split(/\s*(?:->|→|–|—|-|\/|\bto\b)\s*/i)
      .map((code) => code.trim().toUpperCase())
      .filter((code) => /^[A-Z]{3,4}$/.test(code) && !stopWords.has(code))

    if (tokens.length >= 2) {
      return tokens
    }
  }

  return []
}

function extractBasePrice(text: string): number {
  const moneyRegex = /\$\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?|[0-9]{4,6}(?:\.[0-9]{2})?)/g
  const candidates: Array<{ amount: number; priority: number }> = []

  for (const match of text.matchAll(moneyRegex)) {
    const numericValue = Number(match[1].replace(/,/g, ''))
    // Ignore tiny segment fees (< $500) and insurance limits (>= $1,000,000)
    if (Number.isNaN(numericValue) || numericValue < 500 || numericValue >= 1_000_000) {
      continue
    }

    const startIndex = Math.max(0, (match.index ?? 0) - 35)
    const endIndex = Math.min(text.length, (match.index ?? 0) + match[0].length + 25)
    const contextWindow = text.slice(startIndex, endIndex).toLowerCase()

    let priority = 1
    if (/(?:base|net|charter|quote|rate|price|total|all-in)/.test(contextWindow)) {
      priority = 3
    }

    candidates.push({ amount: numericValue, priority })
  }

  if (candidates.length === 0) return 0

  candidates.sort((a, b) => b.priority - a.priority || b.amount - a.amount)
  return candidates[0].amount
}

function detectTaxesIncluded(text: string): boolean {
  if (/(?:\+\s*fet|\bplus\s+fet\b|\+\s*tax|\bplus\s+tax(?:es)?\b|\bbase\s+(?:rate|price|quote)\b)/i.test(text)) {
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

/**
 * Parses a raw pasted operator email into structured charter quote fields.
 */
export function parseOperatorEmail(rawText: string): ParsedOperatorQuote {
  const notes: string[] = []
  const tailNumber = extractTailNumber(rawText)
  const fleetMatch = tailNumber ? findPart135Aircraft(tailNumber) : null

  let aircraftType = ''
  if (fleetMatch) {
    aircraftType = fleetMatch.aircraftType
    notes.push(`Matched ${tailNumber} in Part 135 database (${aircraftType}).`)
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

  const routeLegs = extractRouteLegs(rawText)
  const routeDisplay = routeLegs.length >= 2 ? routeLegs.join(' -> ') : ''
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
    label: 'Sample 1: Phenom 300E (KBCT)',
    text: `Hi Abraham,\n\nWe can offer our 2022 Embraer Phenom 300E (Tail: N128BC) for your client's trip KBCT - KTEB on Dec 19 for 6 pax.\nBase charter rate: $18,400 + FET and segment fees.\n\nLet me know if you'd like us to place a soft hold.\nBest,\nGold Coast Dispatch`,
  },
  {
    label: 'Sample 2: Multi-Leg Challenger 350',
    text: `Quote Ref #8841 - Palm Beach Flight Ops\nAircraft: Bombardier Challenger 350 / Reg N350PB\nRouting: KPBI -> KASE -> KPBI (8 passengers)\nNet Operator Quote: $36,500.00 plus applicable federal excise taxes.`,
  },
  {
    label: 'Sample 3: Unverified Tail Trap',
    text: `Hey, we have a Citation XLS+ (N882TX) positioning through KOPF that can run KOPF to MYNN for $9,200 all-in. Wire today to lock it in.`,
  },
]