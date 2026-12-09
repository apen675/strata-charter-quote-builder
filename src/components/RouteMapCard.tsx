import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  analyzeRouteBriefing,
  ensureGlobalAirportsLoaded,
  getAircraftCabinSpecs,
} from '../utils/flightIntelligence'

interface RouteMapCardProps {
  routeInput: string
  aircraftType: string
  tailNumber: string
}

function getGreatCirclePoints(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  steps = 48
): Array<[number, number]> {
  const toRad = (d: number) => (d * Math.PI) / 180
  const toDeg = (r: number) => (r * 180) / Math.PI

  const φ1 = toRad(lat1)
  const λ1 = toRad(lon1)
  const φ2 = toRad(lat2)
  const λ2 = toRad(lon2)

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((φ2 - φ1) / 2) ** 2 +
          Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2
      )
    )

  if (d === 0) return [[lat1, lon1]]

  const points: Array<[number, number]> = []
  for (let i = 0; i <= steps; i++) {
    const f = i / steps
    const A = Math.sin((1 - f) * d) / Math.sin(d)
    const B = Math.sin(f * d) / Math.sin(d)
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2)
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2)
    const z = A * Math.sin(φ1) + B * Math.sin(φ2)
    const φi = Math.atan2(z, Math.sqrt(x * x + y * y))
    const λi = Math.atan2(y, x)
    points.push([toDeg(φi), toDeg(λi)])
  }
  return points
}

function getInitialBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const toDeg = (r: number) => (r * 180) / Math.PI
  const φ1 = toRad(lat1)
  const φ2 = toRad(lat2)
  const Δλ = toRad(lon2 - lon1)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

function LeafletRouteViewport({
  routeInput,
  aircraftType,
  isFullscreen,
  directoryVersion,
}: {
  routeInput: string
  aircraftType: string
  isFullscreen: boolean
  directoryVersion: number
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const routeLayerRef = useRef<L.LayerGroup | null>(null)

  const briefing = analyzeRouteBriefing(routeInput, aircraftType)

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [33.5, -84.0],
      zoom: 4,
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: isFullscreen,
    })

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 16,
      }
    ).addTo(map)

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 16,
        opacity: 0.75,
      }
    ).addTo(map)

    routeLayerRef.current = L.layerGroup().addTo(map)
    mapInstanceRef.current = map

    const resizeTimer = setTimeout(() => {
      map.invalidateSize()
    }, 50)

    return () => {
      clearTimeout(resizeTimer)
      map.remove()
      mapInstanceRef.current = null
      routeLayerRef.current = null
    }
  }, [isFullscreen])

  useEffect(() => {
    const map = mapInstanceRef.current
    const layerGroup = routeLayerRef.current
    if (!map || !layerGroup) return

    layerGroup.clearLayers()

    if (!briefing.origin || !briefing.destination) {
      map.setView([33.5, -84.0], 4)
      return
    }

    const stops =
      briefing.waypoints.length >= 2
        ? briefing.waypoints
        : [briefing.origin, briefing.destination]

    const allArcPoints: Array<[number, number]> = []

    for (let i = 0; i < stops.length - 1; i++) {
      const legStart = stops[i]
      const legEnd = stops[i + 1]
      const legPoints = getGreatCirclePoints(
        legStart.lat,
        legStart.lon,
        legEnd.lat,
        legEnd.lon
      )
      allArcPoints.push(...legPoints)

      L.polyline(legPoints, {
        color: '#38BDF8',
        weight: 6,
        opacity: 0.16,
      }).addTo(layerGroup)

      L.polyline(legPoints, {
        color: '#38BDF8',
        weight: 2,
        opacity: 0.9,
        dashArray: '6, 6',
      }).addTo(layerGroup)
    }

    stops.forEach((stop, idx) => {
      const isLast = idx === stops.length - 1
      const markerIcon = L.divIcon({
        className: '',
        html: `<div style="display:flex;align-items:center;gap:6px;transform:translate(-6px,-6px);">
          <span style="width:12px;height:12px;border-radius:9999px;background:${isLast ? '#38BDF8' : '#09090B'};border:2.5px solid ${isLast ? '#09090B' : '#FFFFFF'};box-shadow:0 0 10px rgba(0,0,0,0.8);"></span>
          <span style="background:#09090B;color:#FFFFFF;border:1px solid ${isLast ? 'rgba(56,189,248,0.4)' : 'rgba(255,255,255,0.18)'};padding:2px 6px;border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;white-space:nowrap;">${stop.icao}</span>
        </div>`,
        iconSize: [0, 0],
      })
      L.marker([stop.lat, stop.lon], { icon: markerIcon }).addTo(layerGroup)
    })

    if (allArcPoints.length >= 2) {
      const midIndex = Math.floor(allArcPoints.length / 2)
      const midPt = allArcPoints[midIndex]
      const nextPt = allArcPoints[Math.min(allArcPoints.length - 1, midIndex + 1)]
      const heading = getInitialBearing(midPt[0], midPt[1], nextPt[0], nextPt[1])

      const planeIcon = L.divIcon({
        className: '',
        html: `<div style="transform:translate(-14px,-14px) rotate(${heading - 90}deg);width:28px;height:28px;border-radius:9999px;background:#09090B;border:1px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.65);">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#FFFFFF">
            <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" transform="rotate(90 12 12)"/>
          </svg>
        </div>`,
        iconSize: [28, 28],
      })

      L.marker(midPt, { icon: planeIcon }).addTo(layerGroup)

      const bounds = L.latLngBounds(allArcPoints)
      map.fitBounds(bounds, {
        padding: isFullscreen ? [90, 90] : [55, 55],
        maxZoom: isFullscreen ? 8 : 7,
      })
    }
  }, [briefing, isFullscreen, directoryVersion])

  return <div ref={mapContainerRef} className="h-full w-full" />
}

export default function RouteMapCard({
  routeInput,
  aircraftType,
  tailNumber,
}: RouteMapCardProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [directoryVersion, setDirectoryVersion] = useState(0)

  const briefing = analyzeRouteBriefing(routeInput, aircraftType)
  const cabin = getAircraftCabinSpecs(aircraftType)
  const hasCoordinates = Boolean(briefing.origin && briefing.destination)

  // Automatically fetch the global 29,000+ airport dataset if an unknown code is entered
  useEffect(() => {
    if (briefing.isLoadingGlobalDirectory) {
      ensureGlobalAirportsLoaded().then((loaded) => {
        if (loaded) {
          setDirectoryVersion((v) => v + 1)
        }
      })
    }
  }, [briefing.isLoadingGlobalDirectory, routeInput])

  useEffect(() => {
    if (!isFullscreen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false)
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isFullscreen])

  const renderCardContent = (fullscreenMode: boolean) => (
    <section
      className={
        fullscreenMode
          ? 'fixed inset-0 z-[99999] bg-[#09090B] flex flex-col'
          : 'rounded-2xl bg-[#111114] border border-white/[0.08] overflow-hidden'
      }
    >
      {/* Header Strip */}
      <div className="px-6 sm:px-8 py-5 border-b border-white/[0.08] bg-[#111114] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
        <div>
          <span className="text-xs font-medium text-zinc-400">
            Flight Routing &amp; Performance
          </span>
          <h2 className="mt-0.5 text-lg font-semibold text-white">
            {hasCoordinates
              ? briefing.summaryLabel
              : briefing.isLoadingGlobalDirectory
                ? 'Loading Global Airport Directory...'
                : 'Live Great-Circle Route Map'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="rounded-lg bg-[#09090B] border border-white/10 px-3 py-1.5 font-mono text-zinc-200">
            {tailNumber.trim().toUpperCase() || 'TAIL'} ·{' '}
            {aircraftType || 'Aircraft'}
          </span>
          {hasCoordinates && briefing.distanceNm && (
            <>
              <span className="rounded-lg bg-[#09090B] border border-white/10 px-3 py-1.5 font-mono text-zinc-200 tabular-nums">
                {briefing.distanceNm.toLocaleString()} nm
              </span>
              <span className="rounded-lg bg-sky-500/10 border border-sky-500/25 px-3 py-1.5 font-mono text-sky-300 tabular-nums">
                Est. {briefing.estimatedFlightTime}
              </span>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen(!fullscreenMode)}
            aria-label={fullscreenMode ? 'Exit full screen' : 'Expand map'}
            title={fullscreenMode ? 'Exit full screen (Esc)' : 'Expand map'}
            className="aero-btn inline-flex items-center justify-center rounded-lg bg-[#18181D] hover:bg-[#222229] text-zinc-200 border border-white/15 p-2 transition-colors cursor-pointer"
          >
            {fullscreenMode ? (
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="4 14 10 14 10 20" />
                <polyline points="20 10 14 10 14 4" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            ) : (
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Dark-Mode Map Viewport */}
      <div
        className={
          fullscreenMode
            ? 'relative flex-1 w-full bg-[#09090B] overflow-hidden'
            : 'relative h-72 sm:h-80 w-full bg-[#09090B] overflow-hidden'
        }
      >
        <LeafletRouteViewport
          key={fullscreenMode ? 'fullscreen-map' : 'inline-map'}
          routeInput={routeInput}
          aircraftType={aircraftType}
          isFullscreen={fullscreenMode}
          directoryVersion={directoryVersion}
        />
      </div>

      {/* Bottom Airport & Aircraft Performance Bar */}
      <div className="px-6 sm:px-8 py-4 bg-[#0D0D11] border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs tabular-nums shrink-0">
        <div>
          <span className="block text-zinc-500">Departure</span>
          <span className="mt-0.5 block font-medium text-zinc-200">
            {briefing.origin
              ? `${briefing.origin.name} (${briefing.origin.icao})`
              : 'Enter origin ICAO/IATA'}
          </span>
        </div>

        <div>
          <span className="block text-zinc-500">Arrival</span>
          <span className="mt-0.5 block font-medium text-zinc-200">
            {briefing.destination
              ? `${briefing.destination.name} (${briefing.destination.icao})`
              : 'Enter destination ICAO/IATA'}
          </span>
        </div>

        <div>
          <span className="block text-zinc-500">Aircraft Cruise &amp; Range</span>
          <span className="mt-0.5 block font-mono text-zinc-200">
            {cabin.cruiseKts} kts · {cabin.rangeNm.toLocaleString()} nm max
          </span>
        </div>

        <div>
          <span className="block text-zinc-500">Range Feasibility</span>
          <span
            className={`mt-0.5 block font-medium ${
              briefing.distanceNm && briefing.distanceNm > cabin.rangeNm
                ? 'text-zinc-300'
                : 'text-emerald-400'
            }`}
          >
            {briefing.distanceNm
              ? briefing.distanceNm <= cabin.rangeNm
                ? `Nonstop Capable (${Math.round((briefing.distanceNm / cabin.rangeNm) * 100)}% of range)`
                : 'Tech Stop Required (Exceeds max range)'
              : 'Awaiting valid route'}
          </span>
        </div>
      </div>
    </section>
  )

  return (
    <>
      {!isFullscreen && renderCardContent(false)}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(renderCardContent(true), document.body)}
    </>
  )
}