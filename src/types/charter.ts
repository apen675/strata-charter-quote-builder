export type OperatingPart = 'part_135' | 'part_91'

export type TripTaxRegime = 'domestic_or_225_zone' | 'international'

export type BrokerCapacity =
  | 'agent_of_charterer'
  | 'agent_of_carrier'
  | 'principal_indirect_carrier'

export type CabinClass =
  | 'Turboprop'
  | 'Very Light Jet'
  | 'Light Jet'
  | 'Midsize Jet'
  | 'Super-Midsize Jet'
  | 'Heavy Jet'
  | 'Ultra-Long Range'
  | string

export interface Part135AircraftRecord {
  tailNumber: string
  serialNumber?: string
  aircraftType: string
  faaMakeModel?: string
  operatingPart: OperatingPart
  carrierLegalName: string
  dbaName?: string
  certificateDesignator: string
  d085Verified: boolean
  safetyRating?: string
  fsdo?: string
  homeBaseIcao?: string
  seatCount?: number
  maxPassengers?: number
  cabinClass?: CabinClass
  lastVerifiedDate?: string
}

export interface RegistryMetadata {
  totalAircraftCount: number
  totalOperatorCount: number
  lastUpdatedIso?: string
  faaUpdatedDate?: string
  importedAt?: string
  sourceLabel: string
}

export interface ParsedOperatorQuote {
  rawText?: string
  tailNumber: string
  aircraftType: string
  routeDisplay: string
  routeLegs?: string[]
  basePriceUsd: number
  taxesIncluded: boolean
  passengerCount?: number | null
  tripDate?: string | null
  confidenceNotes: string[]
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
  normalizedTail?: string
  isVerifiedPart135: boolean
  isPart91Aircraft?: boolean
  aircraft: Part135AircraftRecord | null
  warnings: string[]
  disclosureText: string
}

export interface TaxCalculationInput {
  operatingPart: OperatingPart
  operatorQuoteUsd: number
  passThroughExtrasUsd?: number
  operatorQuoteIncludesTax: boolean
  brokerMarkupPercent: number
  passengerCount: number
  segmentCount: number
  taxRegime: TripTaxRegime
  isRuralAirportExempt: boolean
  internationalArrivalsAndDepartures: number
}

export interface TaxCalculationBreakdown {
  netOperatorBaseUsd: number
  passThroughExtrasUsd: number
  brokerMarkupUsd: number
  commissionableSubtotalUsd: number
  taxableCharterSubtotalUsd: number
  fetPercentageTaxUsd: number
  domesticSegmentTaxUsd: number
  internationalFacilityTaxUsd: number
  totalFederalTaxesUsd: number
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
  passThroughExtrasUsd?: number
  taxesIncluded: boolean
  brokerMarkupPercent: number
  passengerCount: number
  segmentCount: number
  taxRegime: TripTaxRegime
  isRuralExempt: boolean
  intlDeparturesArrivals: number
  taxBreakdown: TaxCalculationBreakdown
}