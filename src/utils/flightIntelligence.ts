export interface AirportInfo {
  icao: string
  iata: string
  name: string
  city: string
  lat: number
  lon: number
}

export interface RouteBriefing {
  origin: AirportInfo | null
  destination: AirportInfo | null
  waypoints: AirportInfo[]
  distanceNm: number | null
  estimatedFlightTime: string | null
  summaryLabel: string
  isLoadingGlobalDirectory?: boolean
}

export interface AircraftCabinSpecs {
  category: string
  maxPassengers: number
  rangeNm: number
  cruiseKts: number
  cabinHeightFt: string
  baggageCuFt: number
}

// Fast synchronous core of major executive, FBO & international charter hubs
const CORE_AIRPORTS: Record<string, AirportInfo> = {
  // South Florida & Florida
  KBCT: { icao: 'KBCT', iata: 'BCT', name: 'Boca Raton Airport', city: 'Boca Raton, FL', lat: 26.3785, lon: -80.1077 },
  KFXE: { icao: 'KFXE', iata: 'FXE', name: 'Fort Lauderdale Executive', city: 'Fort Lauderdale, FL', lat: 26.1973, lon: -80.1707 },
  KFLL: { icao: 'KFLL', iata: 'FLL', name: 'Fort Lauderdale-Hollywood Intl', city: 'Fort Lauderdale, FL', lat: 26.0726, lon: -80.1527 },
  KOPF: { icao: 'KOPF', iata: 'OPF', name: 'Miami-Opa Locka Executive', city: 'Opa-locka, FL', lat: 25.907, lon: -80.2784 },
  KMIA: { icao: 'KMIA', iata: 'MIA', name: 'Miami International', city: 'Miami, FL', lat: 25.7959, lon: -80.287 },
  KTMB: { icao: 'KTMB', iata: 'TMB', name: 'Miami Executive Airport', city: 'Miami, FL', lat: 25.6479, lon: -80.4328 },
  KPBI: { icao: 'KPBI', iata: 'PBI', name: 'Palm Beach International', city: 'West Palm Beach, FL', lat: 26.6832, lon: -80.0956 },
  KSUA: { icao: 'KSUA', iata: 'SUA', name: 'Witham Field', city: 'Stuart, FL', lat: 27.1817, lon: -80.2211 },
  KHWO: { icao: 'KHWO', iata: 'HWO', name: 'North Perry Airport', city: 'Hollywood, FL', lat: 26.0012, lon: -80.2407 },
  KEYW: { icao: 'KEYW', iata: 'EYW', name: 'Key West International', city: 'Key West, FL', lat: 24.5561, lon: -81.7596 },
  KAPF: { icao: 'KAPF', iata: 'APF', name: 'Naples Municipal Airport', city: 'Naples, FL', lat: 26.1526, lon: -81.7753 },
  KRSW: { icao: 'KRSW', iata: 'RSW', name: 'Southwest Florida Intl', city: 'Fort Myers, FL', lat: 26.5362, lon: -81.7552 },
  KSRQ: { icao: 'KSRQ', iata: 'SRQ', name: 'Sarasota-Bradenton Intl', city: 'Sarasota, FL', lat: 27.3954, lon: -82.5544 },
  KTPA: { icao: 'KTPA', iata: 'TPA', name: 'Tampa International', city: 'Tampa, FL', lat: 27.9755, lon: -82.5332 },
  KMCO: { icao: 'KMCO', iata: 'MCO', name: 'Orlando International', city: 'Orlando, FL', lat: 28.4294, lon: -81.3089 },
  KORL: { icao: 'KORL', iata: 'ORL', name: 'Orlando Executive', city: 'Orlando, FL', lat: 28.5455, lon: -81.3329 },
  KJAX: { icao: 'KJAX', iata: 'JAX', name: 'Jacksonville International', city: 'Jacksonville, FL', lat: 30.4941, lon: -81.6879 },

  // US Northeast, Mid-Atlantic & Midwest
  KTEB: { icao: 'KTEB', iata: 'TEB', name: 'Teterboro Airport', city: 'Teterboro / NYC, NJ', lat: 40.8501, lon: -74.0608 },
  KHPN: { icao: 'KHPN', iata: 'HPN', name: 'Westchester County', city: 'White Plains, NY', lat: 41.067, lon: -73.7076 },
  KFRG: { icao: 'KFRG', iata: 'FRG', name: 'Republic Airport', city: 'Farmingdale, NY', lat: 40.7288, lon: -73.4134 },
  KMMU: { icao: 'KMMU', iata: 'MMU', name: 'Morristown Municipal', city: 'Morristown, NJ', lat: 40.7994, lon: -74.4149 },
  KJFK: { icao: 'KJFK', iata: 'JFK', name: 'John F. Kennedy Intl', city: 'New York, NY', lat: 40.6413, lon: -73.7781 },
  KBED: { icao: 'KBED', iata: 'BED', name: 'Laurence G. Hanscom Field', city: 'Bedford / Boston, MA', lat: 42.47, lon: -71.289 },
  KBOS: { icao: 'KBOS', iata: 'BOS', name: 'Boston Logan Intl', city: 'Boston, MA', lat: 42.3656, lon: -71.0096 },
  KACK: { icao: 'KACK', iata: 'ACK', name: 'Nantucket Memorial', city: 'Nantucket, MA', lat: 41.2531, lon: -70.0602 },
  KMVY: { icao: 'KMVY', iata: 'MVY', name: "Martha's Vineyard", city: 'Vineyard Haven, MA', lat: 41.3931, lon: -70.6143 },
  KIAD: { icao: 'KIAD', iata: 'IAD', name: 'Washington Dulles Intl', city: 'Washington, DC', lat: 38.9531, lon: -77.4565 },
  KDCA: { icao: 'KDCA', iata: 'DCA', name: 'Reagan National', city: 'Washington, DC', lat: 38.8512, lon: -77.0402 },
  KATL: { icao: 'KATL', iata: 'ATL', name: 'Hartsfield-Jackson Atlanta', city: 'Atlanta, GA', lat: 33.6407, lon: -84.4277 },
  KPDK: { icao: 'KPDK', iata: 'PDK', name: 'DeKalb-Peachtree', city: 'Atlanta, GA', lat: 33.8756, lon: -84.302 },
  KCLT: { icao: 'KCLT', iata: 'CLT', name: 'Charlotte Douglas Intl', city: 'Charlotte, NC', lat: 35.214, lon: -80.9431 },
  KBNA: { icao: 'KBNA', iata: 'BNA', name: 'Nashville International', city: 'Nashville, TN', lat: 36.1263, lon: -86.6774 },
  KMDW: { icao: 'KMDW', iata: 'MDW', name: 'Chicago Midway', city: 'Chicago, IL', lat: 41.7868, lon: -87.7522 },
  KPWK: { icao: 'KPWK', iata: 'PWK', name: 'Chicago Executive', city: 'Wheeling, IL', lat: 42.1142, lon: -87.9015 },
  KORD: { icao: 'KORD', iata: 'ORD', name: "O'Hare International", city: 'Chicago, IL', lat: 41.9742, lon: -87.9073 },
  KDAL: { icao: 'KDAL', iata: 'DAL', name: 'Dallas Love Field', city: 'Dallas, TX', lat: 32.8471, lon: -96.8518 },
  KADS: { icao: 'KADS', iata: 'ADS', name: 'Addison Airport', city: 'Dallas, TX', lat: 32.9686, lon: -96.8364 },
  KHOU: { icao: 'KHOU', iata: 'HOU', name: 'William P. Hobby', city: 'Houston, TX', lat: 29.6454, lon: -95.2789 },
  KAUS: { icao: 'KAUS', iata: 'AUS', name: 'Austin-Bergstrom Intl', city: 'Austin, TX', lat: 30.1975, lon: -97.6664 },

  // US Mountain & West Coast
  KASE: { icao: 'KASE', iata: 'ASE', name: 'Aspen/Pitkin County', city: 'Aspen, CO', lat: 39.2232, lon: -106.8688 },
  KEGE: { icao: 'KEGE', iata: 'EGE', name: 'Eagle County Regional', city: 'Vail / Gypsum, CO', lat: 39.6426, lon: -106.9177 },
  KAPA: { icao: 'KAPA', iata: 'APA', name: 'Centennial Airport', city: 'Denver, CO', lat: 39.5701, lon: -104.8493 },
  KJAC: { icao: 'KJAC', iata: 'JAC', name: 'Jackson Hole Airport', city: 'Jackson, WY', lat: 43.6073, lon: -110.7377 },
  KSUN: { icao: 'KSUN', iata: 'SUN', name: 'Friedman Memorial', city: 'Sun Valley, ID', lat: 43.5044, lon: -114.2962 },
  KSDL: { icao: 'KSDL', iata: 'SDL', name: 'Scottsdale Airport', city: 'Scottsdale, AZ', lat: 33.6229, lon: -111.9105 },
  KLAS: { icao: 'KLAS', iata: 'LAS', name: 'Harry Reid Intl', city: 'Las Vegas, NV', lat: 36.084, lon: -115.1537 },
  KHND: { icao: 'KHND', iata: 'HND', name: 'Henderson Executive', city: 'Las Vegas, NV', lat: 35.9728, lon: -115.1344 },
  KVNY: { icao: 'KVNY', iata: 'VNY', name: 'Van Nuys Airport', city: 'Los Angeles, CA', lat: 34.2098, lon: -118.4898 },
  KLAX: { icao: 'KLAX', iata: 'LAX', name: 'Los Angeles International', city: 'Los Angeles, CA', lat: 33.9416, lon: -118.4085 },
  KSNA: { icao: 'KSNA', iata: 'SNA', name: 'John Wayne Airport', city: 'Orange County, CA', lat: 33.6757, lon: -117.8682 },
  KPSP: { icao: 'KPSP', iata: 'PSP', name: 'Palm Springs Intl', city: 'Palm Springs, CA', lat: 33.8303, lon: -116.5067 },
  KSAN: { icao: 'KSAN', iata: 'SAN', name: 'San Diego International', city: 'San Diego, CA', lat: 32.7338, lon: -117.1933 },
  KOAK: { icao: 'KOAK', iata: 'OAK', name: 'Oakland International', city: 'San Francisco Bay, CA', lat: 37.7213, lon: -122.2208 },
  KSJC: { icao: 'KSJC', iata: 'SJC', name: 'San Jose International', city: 'San Jose, CA', lat: 37.3639, lon: -121.9289 },
  KBFI: { icao: 'KBFI', iata: 'BFI', name: 'Boeing Field / King County', city: 'Seattle, WA', lat: 47.53, lon: -122.3019 },

  // Bahamas, Caribbean & Latin America
  MYNN: { icao: 'MYNN', iata: 'NAS', name: 'Lynden Pindling Intl', city: 'Nassau, Bahamas', lat: 25.039, lon: -77.4662 },
  MYEH: { icao: 'MYEH', iata: 'ELH', name: 'North Eleuthera', city: 'Eleuthera, Bahamas', lat: 25.4749, lon: -76.6835 },
  MYAM: { icao: 'MYAM', iata: 'MHH', name: 'Marsh Harbour', city: 'Abaco, Bahamas', lat: 26.5114, lon: -77.0835 },
  MYEF: { icao: 'MYEF', iata: 'GGT', name: 'Exuma International', city: 'Great Exuma, Bahamas', lat: 23.5626, lon: -75.878 },
  MYGF: { icao: 'MYGF', iata: 'FPO', name: 'Grand Bahama Intl', city: 'Freeport, Bahamas', lat: 26.5587, lon: -78.6956 },
  MBPV: { icao: 'MBPV', iata: 'PLS', name: 'Providenciales Intl', city: 'Turks & Caicos', lat: 21.7736, lon: -72.2659 },
  TNCM: { icao: 'TNCM', iata: 'SXM', name: 'Princess Juliana Intl', city: 'St. Maarten', lat: 18.041, lon: -63.1089 },
  TFFJ: { icao: 'TFFJ', iata: 'SBH', name: 'Gustaf III Airport', city: 'St. Barthélemy', lat: 17.9044, lon: -62.8436 },
  TJSJ: { icao: 'TJSJ', iata: 'SJU', name: 'Luis Muñoz Marín Intl', city: 'San Juan, PR', lat: 18.4394, lon: -66.0018 },
  TISX: { icao: 'TISX', iata: 'STX', name: 'Henry E. Rohlsen', city: 'St. Croix, USVI', lat: 17.7019, lon: -64.7986 },
  TIST: { icao: 'TIST', iata: 'STT', name: 'Cyril E. King Airport', city: 'St. Thomas, USVI', lat: 18.3373, lon: -64.9734 },
  MMUN: { icao: 'MMUN', iata: 'CUN', name: 'Cancún International', city: 'Cancún, Mexico', lat: 21.0365, lon: -86.8771 },
  MMSD: { icao: 'MMSD', iata: 'SJD', name: 'Los Cabos International', city: 'San José del Cabo, Mexico', lat: 23.1518, lon: -109.721 },
  MROC: { icao: 'MROC', iata: 'SJO', name: 'Juan Santamaría Intl', city: 'San José, Costa Rica', lat: 9.9939, lon: -84.2088 },

  // Europe & International Hubs
  EGGW: { icao: 'EGGW', iata: 'LTN', name: 'London Luton Airport', city: 'London, UK', lat: 51.8747, lon: -0.3683 },
  EGLF: { icao: 'EGLF', iata: 'FAB', name: 'Farnborough Airport', city: 'London / Farnborough, UK', lat: 51.2758, lon: -0.7763 },
  EGLL: { icao: 'EGLL', iata: 'LHR', name: 'London Heathrow', city: 'London, UK', lat: 51.47, lon: -0.4543 },
  LFPB: { icao: 'LFPB', iata: 'LBG', name: 'Paris-Le Bourget', city: 'Paris, France', lat: 48.9694, lon: 2.4414 },
  LFMN: { icao: 'LFMN', iata: 'NCE', name: 'Nice Côte d’Azur', city: 'Nice, France', lat: 43.6584, lon: 7.2159 },
  LSGG: { icao: 'LSGG', iata: 'GVA', name: 'Geneva Airport', city: 'Geneva, Switzerland', lat: 46.2381, lon: 6.1089 },
  LSZH: { icao: 'LSZH', iata: 'ZRH', name: 'Zurich Airport', city: 'Zurich, Switzerland', lat: 47.4647, lon: 8.5492 },
  LIML: { icao: 'LIML', iata: 'LIN', name: 'Milan Linate Airport', city: 'Milan, Italy', lat: 45.4451, lon: 9.2767 },
  LEMD: { icao: 'LEMD', iata: 'MAD', name: 'Adolfo Suárez Madrid-Barajas', city: 'Madrid, Spain', lat: 40.4983, lon: -3.5676 },
  LEIB: { icao: 'LEIB', iata: 'IBZ', name: 'Ibiza Airport', city: 'Ibiza, Spain', lat: 38.8729, lon: 1.3731 },
  OMDB: { icao: 'OMDB', iata: 'DXB', name: 'Dubai International', city: 'Dubai, UAE', lat: 25.2532, lon: 55.3657 },
  RJTT: { icao: 'RJTT', iata: 'HND', name: 'Tokyo Haneda Airport', city: 'Tokyo, Japan', lat: 35.5494, lon: 139.7798 },
}

const GLOBAL_CACHE_KEY = 'strata_global_airports_v1'
let globalAirportsMap: Record<string, AirportInfo> = { ...CORE_AIRPORTS }
let globalIataIndex: Record<string, string> = {}
let globalFetchPromise: Promise<void> | null = null
let isGlobalLoaded = false

function rebuildIataIndex() {
  const nextIndex: Record<string, string> = {}
  for (const [icao, info] of Object.entries(globalAirportsMap)) {
    if (info.iata && info.iata.length === 3) {
      nextIndex[info.iata.toUpperCase()] = icao
    }
  }
  globalIataIndex = nextIndex
}

rebuildIataIndex()

// Hydrate cached global airport database from localStorage if previously downloaded
try {
  if (typeof window !== 'undefined') {
    const cachedRaw = window.localStorage.getItem(GLOBAL_CACHE_KEY)
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as Record<string, AirportInfo>
      globalAirportsMap = { ...parsed, ...CORE_AIRPORTS }
      rebuildIataIndex()
      isGlobalLoaded = true
    }
  }
} catch {
  // Ignore storage read errors
}

interface RawGlobalAirportEntry {
  icao?: string
  iata?: string
  name?: string
  city?: string
  state?: string
  country?: string
  lat?: number
  lon?: number
}

/**
 * Lazily downloads and caches the open-source global airport registry (~29,000+ ICAO/IATA airports)
 * whenever the user types an airport code outside the instant core list.
 */
export async function ensureGlobalAirportsLoaded(): Promise<boolean> {
  if (isGlobalLoaded) return true
  if (globalFetchPromise) {
    await globalFetchPromise
    return isGlobalLoaded
  }

  globalFetchPromise = (async () => {
    try {
      const response = await fetch(
        'https://raw.githubusercontent.com/mwgg/Airports/master/airports.json'
      )
      if (!response.ok) return

      const rawData = (await response.json()) as Record<
        string,
        RawGlobalAirportEntry
      >

      const hydrated: Record<string, AirportInfo> = {}
      for (const [code, entry] of Object.entries(rawData)) {
        if (
          typeof entry.lat === 'number' &&
          typeof entry.lon === 'number' &&
          entry.name
        ) {
          const icao = (entry.icao || code).toUpperCase()
          const iata = (entry.iata || '').toUpperCase()
          const region = [entry.city, entry.state || entry.country]
            .filter(Boolean)
            .join(', ')

          hydrated[icao] = {
            icao,
            iata,
            name: entry.name,
            city: region || icao,
            lat: entry.lat,
            lon: entry.lon,
          }
        }
      }

      globalAirportsMap = { ...hydrated, ...CORE_AIRPORTS }
      rebuildIataIndex()
      isGlobalLoaded = true

      try {
        window.localStorage.setItem(
          GLOBAL_CACHE_KEY,
          JSON.stringify(hydrated)
        )
      } catch {
        // Ignore quota limits if browser storage is restricted
      }
    } catch {
      // Silently keep core airports if offline
    } finally {
      globalFetchPromise = null
    }
  })()

  await globalFetchPromise
  return isGlobalLoaded
}

export function resolveAirport(code: string): AirportInfo | null {
  const clean = code.trim().toUpperCase()
  if (!clean) return null

  if (globalAirportsMap[clean]) return globalAirportsMap[clean]

  // Try US FAA 3-letter code with K prefix (e.g. "BCT" -> "KBCT")
  if (clean.length === 3 && globalAirportsMap[`K${clean}`]) {
    return globalAirportsMap[`K${clean}`]
  }

  const mappedIcao = globalIataIndex[clean]
  return mappedIcao ? globalAirportsMap[mappedIcao] : null
}

function haversineNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R_NM = 3440.065
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R_NM * c)
}

export function getAircraftCabinSpecs(aircraftModel: string): AircraftCabinSpecs {
  const m = aircraftModel.toLowerCase()

  if (m.includes('pc-12') || m.includes('pilatus') || m.includes('king air') || m.includes('tbm')) {
    return {
      category: 'Executive Turboprop',
      maxPassengers: 8,
      rangeNm: 1800,
      cruiseKts: 290,
      cabinHeightFt: '4 ft 10 in',
      baggageCuFt: 40,
    }
  }

  if (m.includes('phenom 100') || m.includes('mustang') || m.includes('m2') || m.includes('vision jet')) {
    return {
      category: 'Very Light Jet',
      maxPassengers: 5,
      rangeNm: 1178,
      cruiseKts: 406,
      cabinHeightFt: '4 ft 11 in',
      baggageCuFt: 55,
    }
  }

  if (m.includes('phenom 300') || m.includes('cj3') || m.includes('cj4') || m.includes('learjet 45') || m.includes('learjet 75')) {
    return {
      category: 'Light Jet',
      maxPassengers: 8,
      rangeNm: 2010,
      cruiseKts: 453,
      cabinHeightFt: '4 ft 11 in',
      baggageCuFt: 84,
    }
  }

  if (m.includes('xls') || m.includes('excel') || m.includes('hawker 800') || m.includes('hawker 900') || m.includes('latitude') || m.includes('learjet 60')) {
    return {
      category: 'Midsize Jet',
      maxPassengers: 9,
      rangeNm: 2700,
      cruiseKts: 446,
      cabinHeightFt: '5 ft 8 in',
      baggageCuFt: 90,
    }
  }

  if (m.includes('challenger 300') || m.includes('challenger 350') || m.includes('praetor 600') || m.includes('g280') || m.includes('sovereign') || m.includes('longitude')) {
    return {
      category: 'Super-Midsize Jet',
      maxPassengers: 9,
      rangeNm: 3200,
      cruiseKts: 470,
      cabinHeightFt: '6 ft 0 in',
      baggageCuFt: 106,
    }
  }

  if (m.includes('gulfstream') || m.includes('g450') || m.includes('g550') || m.includes('g650') || m.includes('global') || m.includes('falcon 900') || m.includes('falcon 7x') || m.includes('challenger 604') || m.includes('challenger 605')) {
    return {
      category: 'Heavy / Ultra-Long Range',
      maxPassengers: 14,
      rangeNm: 5500,
      cruiseKts: 488,
      cabinHeightFt: '6 ft 2 in',
      baggageCuFt: 175,
    }
  }

  return {
    category: 'Business Jet',
    maxPassengers: 8,
    rangeNm: 2200,
    cruiseKts: 445,
    cabinHeightFt: '5 ft 6 in',
    baggageCuFt: 80,
  }
}

export function analyzeRouteBriefing(
  routeInput: string,
  aircraftModel = 'Phenom 300E'
): RouteBriefing {
  const codes = routeInput
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((token) => token.length === 3 || token.length === 4)

  if (codes.length < 2) {
    return {
      origin: null,
      destination: null,
      waypoints: [],
      distanceNm: null,
      estimatedFlightTime: null,
      summaryLabel: routeInput.trim().toUpperCase() || 'Custom Routing',
    }
  }

  const origin = resolveAirport(codes[0])
  const destination = resolveAirport(codes[codes.length - 1])
  const resolvedWaypoints = codes
    .map((c) => resolveAirport(c))
    .filter((a): a is AirportInfo => a !== null)

  if (!origin || !destination) {
    return {
      origin,
      destination,
      waypoints: resolvedWaypoints,
      distanceNm: null,
      estimatedFlightTime: null,
      summaryLabel: `${codes[0]} → ${codes[codes.length - 1]}`,
      isLoadingGlobalDirectory: !isGlobalLoaded,
    }
  }

  let totalNm = 0
  let allLegsResolved = true
  for (let i = 0; i < codes.length - 1; i++) {
    const a = resolveAirport(codes[i])
    const b = resolveAirport(codes[i + 1])
    if (a && b) {
      totalNm += haversineNm(a.lat, a.lon, b.lat, b.lon)
    } else {
      allLegsResolved = false
    }
  }

  if (!allLegsResolved || totalNm === 0) {
    totalNm = haversineNm(origin.lat, origin.lon, destination.lat, destination.lon)
  }

  const specs = getAircraftCabinSpecs(aircraftModel)
  const legCount = Math.max(1, codes.length - 1)
  const totalHours = totalNm / specs.cruiseKts + legCount * 0.3
  const hrs = Math.floor(totalHours)
  const mins = Math.round((totalHours - hrs) * 60)
  const flightTime = `${hrs}h ${String(mins).padStart(2, '0')}m`

  return {
    origin,
    destination,
    waypoints: resolvedWaypoints,
    distanceNm: totalNm,
    estimatedFlightTime: flightTime,
    summaryLabel: `${origin.city} (${origin.icao}) → ${destination.city} (${destination.icao})`,
  }
}