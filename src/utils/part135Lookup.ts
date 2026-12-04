import fleetData from '../data/part135Fleet.json'
import type {
  BrokerCapacity,
  Part135AircraftRecord,
  Part295DisclosureInput,
  TailVerificationResult,
} from '../types/charter'

const part135Fleet = fleetData as Part135AircraftRecord[]

/**
 * Cleans pasted tail numbers (removes spaces/hyphens, uppercases, adds leading 'N' for US numeric starts).
 */
export function normalizeTailNumber(rawInput: string): string {
  const cleaned = rawInput.trim().toUpperCase().replace(/[\s-]+/g, '')
  if (!cleaned) return ''

  // If someone pasted "350FX" without the N prefix, prepend N
  if (/^[1-9][0-9A-Z]{1,4}$/.test(cleaned)) {
    return `N${cleaned}`
  }

  return cleaned
}

/**
 * Looks up a normalized tail number in the local FAA Part 135 fleet JSON.
 */
export function findPart135Aircraft(
  rawTail: string
): Part135AircraftRecord | null {
  const normalized = normalizeTailNumber(rawTail)
  if (!normalized) return null

  return (
    part135Fleet.find(
      (record) => record.tailNumber.toUpperCase() === normalized
    ) ?? null
  )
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

/**
 * Verifies Part 135 status and generates mandatory 14 CFR § 295.24 written disclosures.
 */
export function verifyAndBuildPart295Disclosure(
  input: Part295DisclosureInput
): TailVerificationResult {
  const normalizedTail = normalizeTailNumber(input.tailNumber)
  const aircraft = findPart135Aircraft(normalizedTail)
  const warnings: string[] = []

  if (!normalizedTail) {
    warnings.push('Enter an aircraft tail number to verify Part 135 operational control.')
  } else if (!aircraft) {
    warnings.push(
      `UNVERIFIED TAIL (${normalizedTail}): Not found in the Part 135 OpSpecs D085 database. Verify air carrier certificate before quoting to avoid illegal Part 91 charter exposure.`
    )
  } else if (!aircraft.d085Verified) {
    warnings.push(
      `Tail ${normalizedTail} is listed under ${aircraft.carrierLegalName}, but OpSpecs D085 authorization is marked pending.`
    )
  }

  const isVerifiedPart135 = Boolean(aircraft && aircraft.d085Verified)

  const carrierLine = aircraft
    ? `${aircraft.carrierLegalName}${aircraft.dbaName ? ` (d/b/a ${aircraft.dbaName})` : ''} — FAA Part 135 Certificate #${aircraft.certificateDesignator} | Aircraft: ${aircraft.aircraftType} (${aircraft.tailNumber})`
    : `[UNVERIFIED CARRIER — DO NOT EXECUTE CONTRACT UNTIL PART 135 CERTIFICATE FOR ${normalizedTail || 'TAIL'} IS CONFIRMED]`

  const relationshipLine = input.hasCarrierRelationship
    ? `Business Relationship: ${input.relationshipDetails?.trim() || 'Affiliated business relationship exists between broker and direct air carrier.'}`
    : `Business Relationship: ${input.brokerCompanyName} has no corporate or financial affiliation with the direct air carrier operating this flight.`

  const insuranceLine = input.carriesBrokerLiabilityInsurance
    ? `Liability Insurance: ${input.brokerCompanyName} maintains non-owned/charter broker liability insurance (${input.brokerLiabilityLimit?.trim() || 'coverage limit on file'}) in addition to the direct air carrier's primary aviation liability policy.`
    : `Liability Insurance: ${input.brokerCompanyName} does not carry separate broker aviation liability insurance; passenger and third-party liability coverage is provided solely by the direct air carrier in operational control.`

  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(input.quotedTotalUsd || 0)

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
    aircraft,
    warnings,
    disclosureText,
  }
}
