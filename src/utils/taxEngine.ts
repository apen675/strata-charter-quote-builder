import type {
  TaxCalculationBreakdown,
  TaxCalculationInput,
} from '../types/charter'

const FET_RATE_2026 = 0.075
const DOMESTIC_SEGMENT_FEE_2026 = 5.3
const INTERNATIONAL_ARRIVAL_DEPARTURE_FEE_2026 = 23.4

function roundUsd(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function calculate2026CharterTaxes(
  input: TaxCalculationInput
): TaxCalculationBreakdown {
  const safeQuote = Math.max(0, Number(input.operatorQuoteUsd) || 0)
  const safeExtras = Math.max(0, Number(input.passThroughExtrasUsd) || 0)
  const safeMarkupPct = Math.max(0, Number(input.brokerMarkupPercent) || 0)
  const safePax = Math.max(0, Math.floor(Number(input.passengerCount) || 0))
  const safeSegments = Math.max(0, Math.floor(Number(input.segmentCount) || 0))
  const safeIntlLegs = Math.max(
    0,
    Math.floor(Number(input.internationalArrivalsAndDepartures) || 0)
  )

  if (input.operatingPart === 'part_91') {
    const netOperatorBaseUsd = roundUsd(safeQuote)
    const passThroughExtrasUsd = roundUsd(safeExtras)
    const brokerMarkupUsd = roundUsd(netOperatorBaseUsd * (safeMarkupPct / 100))
    const commissionableSubtotalUsd = roundUsd(
      netOperatorBaseUsd + brokerMarkupUsd
    )
    const clientGrandTotalUsd = roundUsd(
      commissionableSubtotalUsd + passThroughExtrasUsd
    )

    return {
      netOperatorBaseUsd,
      passThroughExtrasUsd,
      brokerMarkupUsd,
      commissionableSubtotalUsd,
      taxableCharterSubtotalUsd: commissionableSubtotalUsd,
      fetPercentageTaxUsd: 0,
      domesticSegmentTaxUsd: 0,
      internationalFacilityTaxUsd: 0,
      totalFederalTaxesUsd: 0,
      totalIrsTaxesUsd: 0,
      clientGrandTotalUsd,
    }
  }

  const effectiveSegments = input.isRuralAirportExempt ? 0 : safeSegments
  const domesticSegmentTaxUsd =
    input.taxRegime === 'domestic_or_225_zone'
      ? roundUsd(safePax * effectiveSegments * DOMESTIC_SEGMENT_FEE_2026)
      : 0

  const internationalFacilityTaxUsd =
    input.taxRegime === 'international'
      ? roundUsd(safePax * safeIntlLegs * INTERNATIONAL_ARRIVAL_DEPARTURE_FEE_2026)
      : 0

  let netOperatorBaseUsd = safeQuote
  if (input.operatorQuoteIncludesTax) {
    if (input.taxRegime === 'domestic_or_225_zone') {
      const stripped = Math.max(0, safeQuote - domesticSegmentTaxUsd)
      netOperatorBaseUsd = stripped / (1 + FET_RATE_2026)
    } else {
      netOperatorBaseUsd = Math.max(0, safeQuote - internationalFacilityTaxUsd)
    }
  }
  netOperatorBaseUsd = roundUsd(netOperatorBaseUsd)

  const passThroughExtrasUsd = roundUsd(safeExtras)

  // Broker markup applies ONLY to the charter rate, never to pass-through extras
  const brokerMarkupUsd = roundUsd(netOperatorBaseUsd * (safeMarkupPct / 100))
  const commissionableSubtotalUsd = roundUsd(
    netOperatorBaseUsd + brokerMarkupUsd
  )

  const fetPercentageTaxUsd =
    input.taxRegime === 'domestic_or_225_zone'
      ? roundUsd(commissionableSubtotalUsd * FET_RATE_2026)
      : 0

  const totalFederalTaxesUsd = roundUsd(
    fetPercentageTaxUsd + domesticSegmentTaxUsd + internationalFacilityTaxUsd
  )

  const clientGrandTotalUsd = roundUsd(
    commissionableSubtotalUsd + passThroughExtrasUsd + totalFederalTaxesUsd
  )

  return {
    netOperatorBaseUsd,
    passThroughExtrasUsd,
    brokerMarkupUsd,
    commissionableSubtotalUsd,
    taxableCharterSubtotalUsd: commissionableSubtotalUsd,
    fetPercentageTaxUsd,
    domesticSegmentTaxUsd,
    internationalFacilityTaxUsd,
    totalFederalTaxesUsd,
    totalIrsTaxesUsd: totalFederalTaxesUsd,
    clientGrandTotalUsd,
  }
}

export function countSegmentsFromRoute(routeInput: string): number {
  const tokens = routeInput
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((token) => token.length >= 3 && token.length <= 4)

  if (tokens.length <= 1) return 1
  return Math.max(1, tokens.length - 1)
}

export function detectInternationalRoute(routeInput: string): {
  hasNonUsAirport: boolean
  isLikelyBahamas225Zone: boolean
} {
  const tokens = routeInput
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((token) => token.length === 4)

  const nonUs = tokens.filter((code) => !code.startsWith('K'))
  const bahamasPrefixes = ['MYNN', 'MYGF', 'MYEM', 'MYAM', 'MYAT', 'MYSM', 'MYEG']
  const isLikelyBahamas225Zone = nonUs.some((code) =>
    bahamasPrefixes.includes(code)
  )

  return {
    hasNonUsAirport: nonUs.length > 0,
    isLikelyBahamas225Zone,
  }
}