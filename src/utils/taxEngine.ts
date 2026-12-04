import type {
  TaxBreakdownResult,
  TaxCalculationInput,
  TripTaxRegime,
} from '../types/charter'

export const IRS_2026_RATES = {
  domesticFetRate: 0.075,
  domesticSegmentFeePerPax: 5.3,
  alaskaHawaiiDepartureFeePerPax: 11.7,
  internationalFacilityFeePerPax: 23.4,
} as const

function roundCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100
}

export function countSegmentsFromRoute(routeText: string): number {
  const airports = routeText
    .split(/\s*(?:->|→|–|—|-|\/|\bto\b)\s*/i)
    .map((code) => code.trim().toUpperCase())
    .filter((code) => /^[A-Z]{3,4}$/.test(code))

  return airports.length >= 2 ? airports.length - 1 : 1
}

export function detectInternationalRoute(routeText: string): {
  hasNonUsAirport: boolean
  isLikelyBahamas225Zone: boolean
} {
  const airports = routeText
    .split(/\s*(?:->|→|–|—|-|\/|\bto\b)\s*/i)
    .map((code) => code.trim().toUpperCase())
    .filter((code) => /^[A-Z]{4}$/.test(code))

  const nonUsAirports = airports.filter((code) => !code.startsWith('K'))
  const hasNonUsAirport = nonUsAirports.length > 0
  const isLikelyBahamas225Zone =
    hasNonUsAirport && nonUsAirports.every((code) => code.startsWith('MY'))

  return { hasNonUsAirport, isLikelyBahamas225Zone }
}

export function calculate2026CharterTaxes(
  input: TaxCalculationInput
): TaxBreakdownResult {
  const safeQuote = Math.max(0, input.operatorQuoteUsd || 0)
  const pax = Math.max(1, Math.floor(input.passengerCount || 1))
  const segments = Math.max(1, Math.floor(input.segmentCount || 1))
  const markupRate = Math.max(0, input.brokerMarkupPercent || 0) / 100

  // Part 91 non-commercial owner/dry-lease flights are exempt from IRC § 4261 commercial FET & segment fees
  if (input.operatingPart === 'part_91') {
    const netOperatorBaseUsd = roundCents(safeQuote)
    const brokerMarkupUsd = roundCents(netOperatorBaseUsd * markupRate)
    const taxableCharterSubtotalUsd = roundCents(
      netOperatorBaseUsd + brokerMarkupUsd
    )

    return {
      netOperatorBaseUsd,
      brokerMarkupUsd,
      taxableCharterSubtotalUsd,
      fetPercentageTaxUsd: 0,
      domesticSegmentTaxUsd: 0,
      internationalFacilityTaxUsd: 0,
      totalIrsTaxesUsd: 0,
      clientGrandTotalUsd: taxableCharterSubtotalUsd,
    }
  }

  const effectiveSegments = input.isRuralAirportExempt ? 0 : segments
  const regime: TripTaxRegime = input.taxRegime

  let netOperatorBaseUsd = safeQuote
  if (input.operatorQuoteIncludesTax && safeQuote > 0) {
    if (regime === 'domestic_or_225_zone') {
      const embeddedSegmentTax =
        effectiveSegments * pax * IRS_2026_RATES.domesticSegmentFeePerPax
      netOperatorBaseUsd = Math.max(
        0,
        (safeQuote - embeddedSegmentTax) / (1 + IRS_2026_RATES.domesticFetRate)
      )
    } else {
      const intlEvents = Math.max(1, input.internationalArrivalsAndDepartures || 1)
      const embeddedIntlTax =
        intlEvents * pax * IRS_2026_RATES.internationalFacilityFeePerPax
      netOperatorBaseUsd = Math.max(0, safeQuote - embeddedIntlTax)
    }
  }

  const brokerMarkupUsd = roundCents(netOperatorBaseUsd * markupRate)
  const taxableCharterSubtotalUsd = roundCents(
    netOperatorBaseUsd + brokerMarkupUsd
  )

  let fetPercentageTaxUsd = 0
  let domesticSegmentTaxUsd = 0
  let internationalFacilityTaxUsd = 0

  if (regime === 'domestic_or_225_zone') {
    fetPercentageTaxUsd = roundCents(
      taxableCharterSubtotalUsd * IRS_2026_RATES.domesticFetRate
    )
    domesticSegmentTaxUsd = roundCents(
      effectiveSegments * pax * IRS_2026_RATES.domesticSegmentFeePerPax
    )
  } else {
    const intlEvents = Math.max(1, input.internationalArrivalsAndDepartures || 1)
    internationalFacilityTaxUsd = roundCents(
      intlEvents * pax * IRS_2026_RATES.internationalFacilityFeePerPax
    )
  }

  const totalIrsTaxesUsd = roundCents(
    fetPercentageTaxUsd + domesticSegmentTaxUsd + internationalFacilityTaxUsd
  )
  const clientGrandTotalUsd = roundCents(
    taxableCharterSubtotalUsd + totalIrsTaxesUsd
  )

  return {
    netOperatorBaseUsd: roundCents(netOperatorBaseUsd),
    brokerMarkupUsd,
    taxableCharterSubtotalUsd,
    fetPercentageTaxUsd,
    domesticSegmentTaxUsd,
    internationalFacilityTaxUsd,
    totalIrsTaxesUsd,
    clientGrandTotalUsd,
  }
}