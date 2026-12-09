import type { ParsedOperatorQuote } from '../types/charter'
import { verifyAndBuildPart295Disclosure } from './part135Lookup'

const KNOWN_AIRFRAME_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(PHENOM\s*300E?)\b/i, label: 'Embraer Phenom 300E' },
  { pattern: /\b(PHENOM\s*100E?V?)\b/i, label: 'Embraer Phenom 100EV' },
  { pattern: /\b(PRAETOR\s*600)\b/i, label: 'Embraer Praetor 600' },
  { pattern: /\b(PRAETOR\s*500)\b/i, label: 'Embraer Praetor 500' },
  { pattern: /\b(LEGACY\s*450)\b/i, label: 'Embraer Legacy 450' },
  { pattern: /\b(LEGACY\s*500)\b/i, label: 'Embraer Legacy 500' },
  { pattern: /\b(LEGACY\s*600)\b/i, label: 'Embraer Legacy 600' },
  { pattern: /\b(LEGACY\s*650E?)\b/i, label: 'Embraer Legacy 650' },
  { pattern: /\b(CHALLENGER\s*3500)\b/i, label: 'Bombardier Challenger 3500' },
  { pattern: /\b(CHALLENGER\s*350)\b/i, label: 'Bombardier Challenger 350' },
  { pattern: /\b(CHALLENGER\s*300)\b/i, label: 'Bombardier Challenger 300' },
  { pattern: /\b(CHALLENGER\s*601)\b/i, label: 'Bombardier Challenger 601' },
  { pattern: /\b(CHALLENGER\s*604)\b/i, label: 'Bombardier Challenger 604' },
  { pattern: /\b(CHALLENGER\s*605)\b/i, label: 'Bombardier Challenger 605' },
  { pattern: /\b(CHALLENGER\s*650)\b/i, label: 'Bombardier Challenger 650' },
  { pattern: /\b(GLOBAL\s*5000)\b/i, label: 'Bombardier Global 5000' },
  { pattern: /\b(GLOBAL\s*5500)\b/i, label: 'Bombardier Global 5500' },
  { pattern: /\b(GLOBAL\s*6000)\b/i, label: 'Bombardier Global 6000' },
  { pattern: /\b(GLOBAL\s*6500)\b/i, label: 'Bombardier Global 6500' },
  { pattern: /\b(GLOBAL\s*7500)\b/i, label: 'Bombardier Global 7500' },
  { pattern: /\b(LEARJET\s*75|LEAR\s*75)\b/i, label: 'Bombardier Learjet 75' },
  { pattern: /\b(LEARJET\s*60X?R?|LEAR\s*60X?R?)\b/i, label: 'Bombardier Learjet 60XR' },
  { pattern: /\b(LEARJET\s*45X?R?|LEAR\s*45X?R?)\b/i, label: 'Bombardier Learjet 45XR' },
  { pattern: /\b(CITATION\s*XLS\+?)\b/i, label: 'Cessna Citation XLS+' },
  { pattern: /\b(CITATION\s*EXCEL)\b/i, label: 'Cessna Citation Excel' },
  { pattern: /\b(CITATION\s*X\+?)\b/i, label: 'Cessna Citation X' },
  { pattern: /\b(CITATION\s*CJ4)\b/i, label: 'Cessna Citation CJ4' },
  { pattern: /\b(CITATION\s*CJ3\+?)\b/i, label: 'Cessna Citation CJ3+' },
  { pattern: /\b(CITATION\s*CJ2\+?)\b/i, label: 'Cessna Citation CJ2+' },
  { pattern: /\b(CITATION\s*CJ1\+?)\b/i, label: 'Cessna Citation CJ1+' },
  { pattern: /\b(CITATION\s*MUSTANG)\b/i, label: 'Cessna Citation Mustang' },
  { pattern: /\b(CITATION\s*M2)\b/i, label: 'Cessna Citation M2' },
  { pattern: /\b(CITATION\s*LATITUDE)\b/i, label: 'Cessna Citation Latitude' },
  { pattern: /\b(CITATION\s*LONGITUDE)\b/i, label: 'Cessna Citation Longitude' },
  { pattern: /\b(CITATION\s*SOVEREIGN\+?)\b/i, label: 'Cessna Citation Sovereign' },
  { pattern: /\b(CITATION\s*ULTRA)\b/i, label: 'Cessna Citation Ultra' },
  { pattern: /\b(CITATION\s*ENCORE\+?)\b/i, label: 'Cessna Citation Encore+' },
  { pattern: /\b(BEECHJET\s*400A?|400XP)\b/i, label: 'Beechjet 400A / Hawker 400XP' },
  { pattern: /\b(HAWKER\s*800XP)\b/i, label: 'Hawker 800XP' },
  { pattern: /\b(HAWKER\s*850XP)\b/i, label: 'Hawker 850XP' },
  { pattern: /\b(HAWKER\s*900XP)\b/i, label: 'Hawker 900XP' },
  { pattern: /\b(HAWKER\s*400XP)\b/i, label: 'Hawker 400XP' },
  { pattern: /\b(GULFSTREAM\s*G-?700)\b/i, label: 'Gulfstream G700' },
  { pattern: /\b(GULFSTREAM\s*G-?650E?R?|G-?650E?R?)\b/i, label: 'Gulfstream G650ER' },
  { pattern: /\b(GULFSTREAM\s*G-?550|G-?550)\b/i, label: 'Gulfstream G550' },
  { pattern: /\b(GULFSTREAM\s*G-?500|G-?500)\b/i, label: 'Gulfstream G500' },
  { pattern: /\b(GULFSTREAM\s*G-?450|G-?450)\b/i, label: 'Gulfstream G450' },
  { pattern: /\b(GULFSTREAM\s*G-?280|G-?280)\b/i, label: 'Gulfstream G280' },
  { pattern: /\b(GULFSTREAM\s*G-?200|G-?200)\b/i, label: 'Gulfstream G200' },
  { pattern: /\b(GULFSTREAM\s*G-?150|G-?150)\b/i, label: 'Gulfstream G150' },
  { pattern: /\b(GULFSTREAM\s*G-?IV-?SP|G-?4-?SP)\b/i, label: 'Gulfstream GIV-SP' },
  { pattern: /\b(GULFSTREAM\s*G-?IV|G-?IV|G-?4)\b/i, label: 'Gulfstream G-IV' },
  { pattern: /\b(GULFSTREAM\s*G-?V|G-?5)\b/i, label: 'Gulfstream GV' },
  { pattern: /\b(FALCON\s*2000L?X?S?)\b/i, label: 'Dassault Falcon 2000LXS' },
  { pattern: /\b(FALCON\s*900L?X?E?X?)\b/i, label: 'Dassault Falcon 900LX' },
  { pattern: /\b(FALCON\s*50E?X?)\b/i, label: 'Dassault Falcon 50EX' },
  { pattern: /\b(FALCON\s*7X)\b/i, label: 'Dassault Falcon 7X' },
  { pattern: /\b(FALCON\s*8X)\b/i, label: 'Dassault Falcon 8X' },
  { pattern: /\b(KING\s*AIR\s*350i?|B350)\b/i, label: 'Beechcraft King Air 350i' },
  { pattern: /\b(KING\s*AIR\s*250|B200)\b/i, label: 'Beechcraft King Air 250' },
  { pattern: /\b(PILATUS\s*PC-?12|PC-?12)\b/i, label: 'Pilatus PC-12 NGX' },
  { pattern: /\b(PILATUS\s*PC-?24|PC-?24)\b/i, label: 'Pilatus PC-24' },
  { pattern: /\b(HONDA\s*JET|HONDAJET|HA-?420)\b/i, label: 'HondaJet Elite' },
  { pattern: /\b(TBM\s*9[0-9]{2}|TBM\s*850)\b/i, label: 'Daher TBM 940' },
  { pattern: /\b(CARAVAN|C208B?)\b/i, label: 'Cessna Grand Caravan EX' },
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
  'EST',
  'JET',
  'AIR',
  'FLY',
  'VIA',
  'ALL',
  'INC',
  'NET',
  'DUE',
  'DAY',
  'HRS',
  'MIN',
  'ETA',
  'ETD',
  'UTC',
  'EDT',
  'PST',
  'PDT',
  'CST',
  'CDT',
  'FAA',
  'DOT',
  'FBO',
  'VIP',
  'TBD',
  'TBA',
  'ASAP',
  'AVINODE',
  'QUOTE',
  'CHARTER',
  'FLIGHT',
  'TOTAL',
  'PRICE',
  'AIRCRAFT',
  'PART',
  'CERT',
  'LOCK',
])

const IATA_TO_ICAO: Record<string, string> = {
  OPF: 'KOPF',
  FXE: 'KFXE',
  MIA: 'KMIA',
  FLL: 'KFLL',
  PBI: 'KPBI',
  BCT: 'KBCT',
  HWO: 'KHWO',
  APF: 'KAPF',
  RSW: 'KRSW',
  EYW: 'KEYW',
  TPA: 'KTPA',
  MCO: 'KMCO',
  ORL: 'KORL',
  JAX: 'KJAX',
  SRQ: 'KSRQ',
  TEB: 'KTEB',
  HPN: 'KHPN',
  FRG: 'KFRG',
  ISP: 'KISP',
  EWR: 'KEWR',
  JFK: 'KJFK',
  LGA: 'KLGA',
  MMU: 'KMMU',
  BED: 'KBED',
  BOS: 'KBOS',
  ACK: 'KACK',
  MVY: 'KMVY',
  HYA: 'KHYA',
  IAD: 'KIAD',
  DCA: 'KDCA',
  BWI: 'KBWI',
  PHL: 'KPHL',
  ATL: 'KATL',
  PDK: 'KPDK',
  FTY: 'KFTY',
  CLT: 'KCLT',
  BNA: 'KBNA',
  ORD: 'KORD',
  MDW: 'KMDW',
  PWK: 'KPWK',
  DPA: 'KDPA',
  DAL: 'KDAL',
  DFW: 'KDFW',
  ADS: 'KADS',
  HOU: 'KHOU',
  IAH: 'KIAH',
  AUS: 'KAUS',
  SAT: 'KSAT',
  DEN: 'KDEN',
  APA: 'KAPA',
  BJC: 'KBJC',
  ASE: 'KASE',
  EGE: 'KEGE',
  RIL: 'KRIL',
  JAC: 'KJAC',
  SUN: 'KSUN',
  SLC: 'KSLC',
  PHX: 'KPHX',
  SDL: 'KSDL',
  LAS: 'KLAS',
  HND: 'KHND',
  VNY: 'KVNY',
  BUR: 'KBUR',
  LAX: 'KLAX',
  SNA: 'KSNA',
  SAN: 'KSAN',
  CRQ: 'KCRQ',
  PSP: 'KPSP',
  TRM: 'KTRM',
  SFO: 'KSFO',
  OAK: 'KOAK',
  SJC: 'KSJC',
  MRY: 'KMRY',
  SEA: 'KSEA',
  BFI: 'KBFI',
  NAS: 'MYNN',
  FPO: 'MYGF',
  ELH: 'MYEH',
  GHB: 'MYEM',
  MHH: 'MYAM',
  TCB: 'MYAT',
  GGT: 'MYEF',
  BIM: 'MYBS',
  SXM: 'TNCM',
  STT: 'TIST',
  SJU: 'TJSJ',
  CUN: 'MMUN',
  SJD: 'MMSD',
  PVR: 'MMPR',
}

function normalizeAirportCode(rawCode: string): string {
  const upper = rawCode.trim().toUpperCase()
  if (upper.length === 4) return upper
  if (upper.length === 3 && IATA_TO_ICAO[upper]) {
    return IATA_TO_ICAO[upper]
  }
  return upper
}

function parseShorthandAmount(rawStr: string): number {
  const cleaned = rawStr.replace(/[$,\s]/g, '').toLowerCase()
  if (cleaned.endsWith('k')) {
    const num = parseFloat(cleaned.slice(0, -1))
    return Number.isFinite(num) ? Math.round(num * 1000) : 0
  }
  const num = parseFloat(cleaned)
  return Number.isFinite(num) ? num : 0
}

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

  // 2. Extract Aircraft Type
  let aircraftType = ''
  for (const entry of KNOWN_AIRFRAME_PATTERNS) {
    if (entry.pattern.test(cleanedText)) {
      aircraftType = entry.label
      break
    }
  }
  if (!aircraftType) {
    const aircraftLineMatch = cleanedText.match(
      /^aircraft\s*(?:type|model)?\s*:\s*(.+)$/im
    )
    if (aircraftLineMatch) {
      aircraftType = aircraftLineMatch[1].trim()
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
  const routeLegs: string[] = []
  const textWithoutCityParens = cleanedText.replace(/\([^()]{2,40}\)/g, ' ')

  const chainRegex =
    /\b([A-Z]{3,4})\b\s*(?:->|→|–|—|-|\/|\bto\b)\s*\b([A-Z]{3,4})\b(?:\s*(?:->|→|–|—|-|\/|\bto\b)\s*\b([A-Z]{3,4})\b)?/gi

  let chainMatch: RegExpExecArray | null
  while ((chainMatch = chainRegex.exec(textWithoutCityParens)) !== null) {
    const rawCandidates = [chainMatch[1], chainMatch[2], chainMatch[3]].filter(
      Boolean
    )

    const validCodes = rawCandidates
      .map((c) => c.toUpperCase())
      .filter(
        (c) =>
          !NON_AIRPORT_WORDS.has(c) &&
          (c.length === 4 || Boolean(IATA_TO_ICAO[c]))
      )

    if (validCodes.length >= 2) {
      for (const code of validCodes) {
        routeLegs.push(normalizeAirportCode(code))
      }
      break
    }
  }

  if (routeLegs.length < 2) {
    const routeLineMatch = cleanedText.match(/^route\s*:\s*(.+)$/im)
    if (routeLineMatch) {
      const tokens = routeLineMatch[1].toUpperCase().match(/\b[A-Z]{3,4}\b/g) || []
      const codes = tokens.filter(
        (c) =>
          !NON_AIRPORT_WORDS.has(c) &&
          (c.length === 4 || Boolean(IATA_TO_ICAO[c]))
      )
      if (codes.length >= 2) {
        for (const code of codes) {
          routeLegs.push(normalizeAirportCode(code))
        }
      }
    }
  }

  if (routeLegs.length < 2) {
    const depMatch = cleanedText.match(
      /(?:from|dep(?:arture)?|origin)\s*:?\s*(?:[A-Za-z\s.-]{0,25}\()?([A-Z]{3,4})\)?/i
    )
    const arrMatch = cleanedText.match(
      /(?:to|arr(?:ival)?|dest(?:ination)?)\s*:?\s*(?:[A-Za-z\s.-]{0,25}\()?([A-Z]{3,4})\)?/i
    )
    if (depMatch && arrMatch) {
      const dep = depMatch[1].toUpperCase()
      const arr = arrMatch[1].toUpperCase()
      if (
        !NON_AIRPORT_WORDS.has(dep) &&
        !NON_AIRPORT_WORDS.has(arr) &&
        (dep.length === 4 || Boolean(IATA_TO_ICAO[dep])) &&
        (arr.length === 4 || Boolean(IATA_TO_ICAO[arr]))
      ) {
        routeLegs.push(normalizeAirportCode(dep), normalizeAirportCode(arr))
      }
    }
  }

  if (routeLegs.length < 2) {
    const icaoTokens = cleanedText.match(/\b[KMT][A-Z]{3}\b/g) || []
    const uniqueIcao: string[] = []
    for (const token of icaoTokens) {
      const up = token.toUpperCase()
      if (!NON_AIRPORT_WORDS.has(up) && uniqueIcao[uniqueIcao.length - 1] !== up) {
        uniqueIcao.push(up)
      }
    }
    if (uniqueIcao.length >= 2) {
      routeLegs.push(...uniqueIcao.slice(0, 4))
    }
  }

  const routeDisplay = routeLegs.length >= 2 ? routeLegs.join(' -> ') : ''
  if (routeDisplay) {
    confidenceNotes.push(`Route ${routeDisplay}`)
  }

  // 4. Extract Base Price
  const lines = cleanedText.split(/\r?\n/)
  let basePriceUsd = 0

  for (const line of lines) {
    if (/insurance|liability|coverage|fbo|handling|de-?ice|catering/i.test(line)) {
      continue
    }
    const labeledPrice = line.match(
      /(?:base|charter|quote|rate|total|price|trip|flight|amount|cost)[^\d$]{0,25}(\$?\s*[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{1,2})?|\$?\s*[1-9]\d{3,5}(?:\.\d{1,2})?|\$?\s*[1-9]\d{0,2}(?:\.\d+)?k)\b/i
    )
    if (labeledPrice) {
      const parsedVal = parseShorthandAmount(labeledPrice[1])
      if (parsedVal >= 1000 && parsedVal <= 1000000) {
        basePriceUsd = parsedVal
        break
      }
    }
  }

  if (basePriceUsd === 0) {
    const dollarMatches = [
      ...cleanedText.matchAll(
        /(?:\$\s*([1-9]\d{0,2}(?:,\d{3})+(?:\.\d{1,2})?|[1-9]\d{3,5}(?:\.\d{1,2})?|[1-9]\d{0,2}(?:\.\d+)?k)|\b([1-9]\d{0,2}(?:,\d{3})+)\s*USD\b)/gi
      ),
    ]
    for (const m of dollarMatches) {
      const rawNum = m[1] || m[2]
      if (!rawNum) continue
      const val = parseShorthandAmount(rawNum)
      if (val >= 1000 && val <= 1000000) {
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
    ) &&
    !/(?:\+\s*(?:fet|taxes?)|plus\s*(?:fet|taxes?)|excludes?\s*(?:fet|taxes?))/i.test(
      cleanedText
    )

  // 6. Extract Passenger Count
  const paxBeforeMatch = cleanedText.match(
    /\b([1-9]|1[0-9])\s*(?:pax|passengers?|guests?)\b/i
  )
  const paxAfterMatch = cleanedText.match(
    /\b(?:pax|passengers?|guests?)\s*:?\s*([1-9]|1[0-9])\b/i
  )
  const passengerCount = paxBeforeMatch
    ? Number(paxBeforeMatch[1])
    : paxAfterMatch
      ? Number(paxAfterMatch[1])
      : null

  // 7. Extract Trip Date (handles "Date: January 20, 2027", "Travel Date: 01/20/2027", etc.)
  let tripDate: string | null = null
  const labeledDateMatch = cleanedText.match(
    /^(?:trip\s*|travel\s*|flight\s*|departure\s*)?date\s*:\s*([^\r\n]+)$/im
  )
  if (labeledDateMatch) {
    tripDate = labeledDateMatch[1].trim()
  } else {
    const monthDateMatch = cleanedText.match(
      /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+20\d{2})\b/i
    )
    if (monthDateMatch) {
      tripDate = monthDateMatch[1].trim()
    }
  }
  if (tripDate) {
    confidenceNotes.push(`Date ${tripDate}`)
  }

  return {
    rawText: cleanedText,
    tailNumber,
    aircraftType,
    routeDisplay,
    routeLegs,
    basePriceUsd,
    taxesIncluded,
    passengerCount,
    tripDate,
    confidenceNotes,
  }
}