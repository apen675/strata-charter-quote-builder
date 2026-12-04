export type CabinClass =
  | 'Turboprop'
  | 'Light Jet'
  | 'Midsize Jet'
  | 'Super-Midsize Jet'
  | 'Heavy Jet'

export type SafetyRating =
  | 'ARGUS Platinum'
  | 'ARGUS Gold'
  | 'WYVERN Wingman'
  | 'FAA Part 135 Standard'

export type BrokerCapacity =
  | 'agent_of_charterer'
  | 'agent_of_carrier'
  | 'principal_indirect_carrier'

export interface Part135AircraftRecord {
  tailNumber: string
  carrierLegalName: string
  dbaName?: string
  certificateDesignator: string
  fsdo: string
  aircraftType: string
  cabinClass: CabinClass
  maxPassengers: number
  homeBaseIcao: string
  safetyRating: SafetyRating
  d085Verified: boolean
  lastVerifiedDate: string
}

export interface Part295DisclosureInput {
  tailNumber: string
  brokerCompanyName: string
  brokerCapacity: BrokerCapacity
  hasCarrierRelationship: boolean
  relationshipDetails?: string
  carriesBrokerLiabilityInsurance: boolean
  brokerLiabilityLimit?: string
  quotedTotalUsd: number
  taxesIncluded: boolean
}

export interface TailVerificationResult {
  normalizedTail: string
  isVerifiedPart135: boolean
  aircraft: Part135AircraftRecord | null
  warnings: string[]
  disclosureText: string
}
export interface ParsedOperatorQuote {
  rawText: string
  tailNumber: string
  aircraftType: string
  routeLegs: string[]
  routeDisplay: string
  basePriceUsd: number
  taxesIncluded: boolean
  passengerCount: number | null
  confidenceNotes: string[]
}
export type TripTaxRegime = 'domestic_or_225_zone' | 'international'

export interface TaxCalculationInput {
  operatorQuoteUsd: number
  operatorQuoteIncludesTax: boolean
  brokerMarkupPercent: number
  passengerCount: number
  segmentCount: number
  taxRegime: TripTaxRegime
  isRuralAirportExempt: boolean
  internationalArrivalsAndDepartures: number
}

export interface TaxBreakdownResult {
  netOperatorBaseUsd: number
  brokerMarkupUsd: number
  taxableCharterSubtotalUsd: number
  fetPercentageTaxUsd: number
  domesticSegmentTaxUsd: number
  internationalFacilityTaxUsd: number
  totalIrsTaxesUsd: number
  clientGrandTotalUsd: number
}
export interface ProposalOption {
  slotNumber: 1 | 2 | 3
  tierLabel: string
  tailNumber: string
  aircraftType: string
  routeInput: string
  operatorQuoteUsd: number
  taxesIncluded: boolean
  brokerMarkupPercent: number
  passengerCount: number
  segmentCount: number
  taxRegime: TripTaxRegime
  isRuralExempt: boolean
  intlDeparturesArrivals: number
  taxBreakdown: TaxBreakdownResult
}