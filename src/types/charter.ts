export type OperatingPart = 'part_135' | 'part_91'

export type CabinClass =
  | 'Turboprop'
  | 'Light Jet'
  | 'Midsize Jet'
  | 'Super-Midsize Jet'
  | 'Heavy Jet'
  | 'Part 135 Aircraft'

export type SafetyRating =
  | 'ARGUS Platinum'
  | 'ARGUS Gold'
  | 'WYVERN Wingman'
  | 'FAA Part 135 Standard'
  | 'Part 91 Private / Managed'

export type BrokerCapacity =
  | 'agent_of_charterer'
  | 'agent_of_carrier'
  | 'principal_indirect_carrier'

export interface Part135AircraftRecord {
  tailNumber: string
  operatingPart: OperatingPart
  carrierLegalName: string
  dbaName?: string
  certificateDesignator: string
  fsdo: string
  aircraftType: string
  faaMakeModel?: string
  serialNumber?: string
  cabinClass: CabinClass
  maxPassengers: number
  homeBaseIcao: string
  safetyRating: SafetyRating
  d085Verified: boolean
  lastVerifiedDate: string
}

export interface RegistryMetadata {
  sourceLabel: string
  faaUpdatedDate: string
  importedAt: string
  totalAircraftCount: number
  totalOperatorCount: number
}

export interface Part295DisclosureInput {
  tailNumber: string
  operatingPart: OperatingPart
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
  isPart91Aircraft: boolean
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
  operatingPart: OperatingPart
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
  operatingPart: OperatingPart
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