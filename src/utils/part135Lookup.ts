import defaultFleetData from '../data/part135Fleet.json'
import type {
  BrokerCapacity,
  Part135AircraftRecord,
  Part295DisclosureInput,
  RegistryMetadata,
  TailVerificationResult,
} from '../types/charter'

const bundledRecords = defaultFleetData as Part135AircraftRecord[]

let activeFleetMap = new Map<string, Part135AircraftRecord>(
  bundledRecords.map((rec) => [rec.tailNumber.toUpperCase(), rec])
)

let activeRegistryMeta: RegistryMetadata = {
  sourceLabel:
    bundledRecords.length > 20
      ? 'Bundled FAA Part 135 Fleet'
      : 'South Florida Starter Sample',
  faaUpdatedDate: bundledRecords[0]?.lastVerifiedDate || '2026-12-01',
  importedAt: bundledRecords[0]?.lastVerifiedDate || '2026-12-01',
  totalAircraftCount: bundledRecords.filter((r) => r.operatingPart === 'part_135').length,
  totalOperatorCount: new Set(
    bundledRecords
      .filter((r) => r.operatingPart === 'part_135')
      .map((r) => r.certificateDesignator)
  ).size,
}

export function setActiveFleetRegistry(
  records: Part135AircraftRecord[],
  meta: RegistryMetadata
): void {
  activeFleetMap = new Map(
    records.map((rec) => [rec.tailNumber.toUpperCase(), rec])
  )
  activeRegistryMeta = meta
}

export function resetToBundledFleet(): void {
  activeFleetMap = new Map(
    bundledRecords.map((rec) => [rec.tailNumber.toUpperCase(), rec])
  )
  activeRegistryMeta = {
    sourceLabel:
      bundledRecords.length > 20
        ? 'Bundled FAA Part 135 Fleet'
        : 'South Florida Starter Sample',
    faaUpdatedDate: bundledRecords[0]?.lastVerifiedDate || '2026-12-01',
    importedAt: bundledRecords[0]?.lastVerifiedDate || '2026-12-01',
    totalAircraftCount: bundledRecords.filter((r) => r.operatingPart === 'part_135').length,
    totalOperatorCount: new Set(
      bundledRecords
        .filter((r) => r.operatingPart === 'part_135')
        .map((r) => r.certificateDesignator)
    ).size,
  }
}

export function getActiveRegistryMeta(): RegistryMetadata {
  return activeRegistryMeta
}

export function getAllActiveFleetRecords(): Part135AircraftRecord[] {
  return Array.from(activeFleetMap.values())
}

export function normalizeTailNumber(rawInput: string): string {
  const cleaned = rawInput.trim().toUpperCase().replace(/[\s-]+/g, '')
  if (!cleaned) return ''

  if (/^[1-9][0-9A-Z]{1,4}$/.test(cleaned)) {
    return `N${cleaned}`
  }

  return cleaned
}

export function findPart135Aircraft(
  rawTail: string
): Part135AircraftRecord | null {
  const normalized = normalizeTailNumber(rawTail)
  if (!normalized) return null

  return activeFleetMap.get(normalized) ?? null
}

export function searchActiveFleet(
  rawQuery: string,
  limit = 12
): Part135AircraftRecord[] {
  const cleaned = rawQuery.trim().toLowerCase()
  if (!cleaned) return []

  const tokens = cleaned.split(/\s+/).filter(Boolean)
  const upperQuery = cleaned.toUpperCase()
  const scoredMatches: Array<{ record: Part135AircraftRecord; score: number }> = []

  for (const record of activeFleetMap.values()) {
    const searchableText = [
      record.tailNumber,
      record.carrierLegalName,
      record.dbaName ?? '',
      record.aircraftType,
      record.faaMakeModel ?? '',
      record.certificateDesignator,
      record.homeBaseIcao,
      record.fsdo,
    ]
      .join(' ')
      .toLowerCase()

    const matchesAllTokens = tokens.every((token) =>
      searchableText.includes(token)
    )
    if (!matchesAllTokens) continue

    let score = 1
    if (record.tailNumber === upperQuery) {
      score = 100
    } else if (record.tailNumber.startsWith(upperQuery)) {
      score = 50
    } else if (record.carrierLegalName.toLowerCase().startsWith(cleaned)) {
      score = 30
    } else if (record.aircraftType.toLowerCase().includes(cleaned)) {
      score = 20
    }

    scoredMatches.push({ record, score })
  }

  scoredMatches.sort(
    (a, b) =>
      b.score - a.score ||
      a.record.carrierLegalName.localeCompare(b.record.carrierLegalName) ||
      a.record.tailNumber.localeCompare(b.record.tailNumber)
  )

  return scoredMatches.slice(0, limit).map((entry) => entry.record)
}

function formatCapacityStatement(
  brokerName: string,
  capacity: BrokerCapacity
): string {
  switch (capacity) {
    case 'agent_of_charterer':
      return `${brokerName} is acting solely as an authorized agent of the charterer (client) in arranging this air transportation and is not a direct air carrier.`
    case 'agent_of_carrier':
      return `${brokerName} is acting as an authorized agent of the direct air carrier in arranging this air transportation.`
    case 'principal_indirect_carrier':
      return `${brokerName} is acting as a principal and indirect air carrier in contracting for this air transportation; actual flight operations are conducted by the direct air carrier named above.`
  }
}

export function verifyAndBuildPart295Disclosure(
  input: Part295DisclosureInput
): TailVerificationResult {
  const normalizedTail = normalizeTailNumber(input.tailNumber)
  const aircraft = findPart135Aircraft(normalizedTail)
  const warnings: string[] = []

  const isPart91Aircraft = Boolean(
    aircraft?.operatingPart === 'part_91' || input.operatingPart === 'part_91'
  )

  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(input.quotedTotalUsd || 0)

  if (input.operatingPart === 'part_91') {
    if (aircraft && aircraft.operatingPart === 'part_135') {
      warnings.push(
        `${normalizedTail} is listed on an active FAA Part 135 certificate (${aircraft.carrierLegalName}). Verify whether this flight is a true Part 91 owner/dry-lease trip or should be quoted under Part 135 with 7.5% FET.`
      )
    }

    const ownerLine = aircraft
      ? `${aircraft.carrierLegalName} | Aircraft: ${aircraft.aircraftType} (${aircraft.tailNumber})`
      : `Aircraft Tail: ${normalizedTail || 'TBD'} (Private / Non-Commercial Part 91 Registry)`

    const disclosureText = [
      '14 CFR PART 91 NON-COMMERCIAL OPERATIONAL CONTROL NOTICE',
      `1. Registered Owner / Lessee Aircraft: ${ownerLine}`,
      `2. Operational Control (14 CFR § 91.3 / § 91.23): This flight is conducted strictly under 14 CFR Part 91 non-commercial operating rules. Full operational control rests exclusively with the aircraft owner or dry lessee—not ${input.brokerCompanyName} or any Part 135 direct air carrier.`,
      `3. Prohibition on Common Carriage: No commercial air transportation ("holding out" for compensation or hire) is being offered or sold. Any dry-lease arrangement must comply with 14 CFR § 91.23 Truth-in-Leasing requirements, and flight crew must be engaged independently by the lessee.`,
      `4. 2026 Federal Tax Treatment (IRC § 4261): Estimated Trip / Dry-Lease Cost is ${formattedPrice}. Because this is a non-commercial Part 91 operation, commercial 7.5% Federal Excise Tax and domestic segment fees do not apply (non-commercial aviation fuel taxes apply at the pump).`,
    ].join('\n\n')

    return {
      normalizedTail,
      isVerifiedPart135: false,
      isPart91Aircraft: true,
      aircraft,
      warnings,
      disclosureText,
    }
  }

  if (!normalizedTail) {
    warnings.push('Enter an aircraft tail number to verify Part 135 operational control.')
  } else if (aircraft && aircraft.operatingPart === 'part_91') {
    warnings.push(
      `ILLEGAL CHARTER ALERT (${normalizedTail}): Listed as a 14 CFR Part 91 non-commercial aircraft under ${aircraft.carrierLegalName}. Brokers cannot legally sell Part 91 flights as commercial charter. Switch to a verified Part 135 tail or change mode to Part 91 Owner / Dry Lease.`
    )
  } else if (!aircraft) {
    warnings.push(
      `UNVERIFIED TAIL (${normalizedTail}): Not found in the loaded FAA Part 135 database (${activeRegistryMeta.totalAircraftCount.toLocaleString()} tails loaded). Confirm the operator's Part 135 certificate or import the latest FAA spreadsheet.`
    )
  } else if (!aircraft.d085Verified) {
    warnings.push(
      `Tail ${normalizedTail} is listed under ${aircraft.carrierLegalName}, but OpSpecs D085 authorization is marked pending.`
    )
  }

  const isVerifiedPart135 = Boolean(
    aircraft && aircraft.operatingPart === 'part_135' && aircraft.d085Verified
  )

  const carrierLine =
    aircraft && aircraft.operatingPart === 'part_135'
      ? `${aircraft.carrierLegalName}${aircraft.dbaName ? ` (d/b/a ${aircraft.dbaName})` : ''} — FAA Part 135 Certificate #${aircraft.certificateDesignator} | Aircraft: ${aircraft.aircraftType} (${aircraft.tailNumber})`
      : `[UNVERIFIED PART 135 CARRIER — DO NOT EXECUTE CHARTER CONTRACT UNTIL PART 135 CERTIFICATE FOR ${normalizedTail || 'TAIL'} IS CONFIRMED]`

  const relationshipLine = input.hasCarrierRelationship
    ? `Business Relationship: ${input.relationshipDetails?.trim() || 'Affiliated business relationship exists between broker and direct air carrier.'}`
    : `Business Relationship: ${input.brokerCompanyName} has no corporate or financial affiliation with the direct air carrier operating this flight.`

  const insuranceLine = input.carriesBrokerLiabilityInsurance
    ? `Liability Insurance: ${input.brokerCompanyName} maintains non-owned/charter broker liability insurance (${input.brokerLiabilityLimit?.trim() || 'coverage limit on file'}) in addition to the direct air carrier's primary aviation liability policy.`
    : `Liability Insurance: ${input.brokerCompanyName} does not carry separate broker aviation liability insurance; passenger and third-party liability coverage is provided solely by the direct air carrier in operational control.`

  const priceLine = input.taxesIncluded
    ? `Total Quoted Price: ${formattedPrice} (inclusive of 7.5% U.S. Federal Excise Tax and applicable domestic segment fees). Additional post-flight charges may apply only for client-requested extras or weather/operational contingencies (such as de-icing, hangarage, international overflight/handling fees, Wi-Fi usage, or bespoke catering).`
    : `Base Quoted Price: ${formattedPrice} (plus applicable 7.5% U.S. Federal Excise Tax, domestic segment fees, and any client-requested extras or weather contingencies such as de-icing, hangarage, Wi-Fi, or bespoke catering).`

  const disclosureText = [
    'MANDATORY AIR CHARTER BROKER DISCLOSURES (14 CFR § 295.24)',
    `1. Direct Air Carrier in Operational Control: ${carrierLine}`,
    `2. Broker Role & Capacity: ${formatCapacityStatement(input.brokerCompanyName, input.brokerCapacity)}`,
    `3. Carrier Affiliation: ${relationshipLine}`,
    `4. Insurance Coverage: ${insuranceLine}`,
    `5. Pricing & Potential Variable Charges: ${priceLine}`,
  ].join('\n\n')

  return {
    normalizedTail,
    isVerifiedPart135,
    isPart91Aircraft,
    aircraft,
    warnings,
    disclosureText,
  }
}