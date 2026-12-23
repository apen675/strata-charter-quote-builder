import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import {
  analyzeRouteBriefing,
  ensureGlobalAirportsLoaded,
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

export default function RouteMapCard({
  routeInput,
  aircraftType,
}: RouteMapCardProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const routeLayerRef = useRef<L.LayerGroup | null>(null)
  const [directoryVersion, setDirectoryVersion] = useState(0)

  const briefing = analyzeRouteBriefing(routeInput, aircraftType)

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
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [33.5, -84.0],
      zoom: 4,
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: true,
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

    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })
    if (wrapperRef.current) {
      observer.observe(wrapperRef.current)
    }

    const resizeTimer = setTimeout(() => {
      map.invalidateSize()
    }, 100)

    return () => {
      clearTimeout(resizeTimer)
      observer.disconnect()
      map.remove()
      mapInstanceRef.current = null
      routeLayerRef.current = null
    }
  }, [])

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
          <span style="background:#09090B;color:#FFFFFF;border:1px solid ${isLast ? 'rgba(56,189,248,0.4)' : 'rgba(255,255,255,0.18)'};padding:2px 7px;border-radius:6px;font-family:inherit;font-size:11px;font-weight:600;white-space:nowrap;">${stop.icao}</span>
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

      map.invalidateSize()
      const bounds = L.latLngBounds(allArcPoints)
      map.fitBounds(bounds, {
        padding: [90, 90],
        maxZoom: 8,
      })
    }
  }, [routeInput, aircraftType, directoryVersion])

  return (
    <div
      ref={wrapperRef}
      className="relative w-full flex-1 min-h-[calc(100vh-148px)] bg-[#09090B] overflow-hidden"
    >
      <div ref={mapContainerRef} className="absolute inset-0" />
    </div>
  )
}