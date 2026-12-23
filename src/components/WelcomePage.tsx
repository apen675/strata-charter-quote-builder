import { useState } from 'react'
import StrataLogo from './StrataLogo'

interface WelcomePageProps {
  totalAircraftCount: number
  onEnterWorkbench: () => void
  onOpenSampleProposal: () => void
}

const SLIDES = [
  {
    id: 'overview',
    label: '01 · Overview',
    title: 'Private charter quoting, built for Part 135 desks.',
    description:
      'Turn raw operator emails into verified, tax-accurate client proposals in seconds. Strata keeps every quote compliant with 14 CFR Part 295 and 2026 IRS Federal Excise Tax rules.',
    primaryAction: 'Start a Quote',
    secondaryAction: 'Preview Client PDF',
    imageUrl:
      'https://images.unsplash.com/photo-1540962351504-03099e0a754b?fm=jpg&q=85&w=3000&auto=format&fit=crop',
  },
  {
    id: 'workflow',
    label: '02 · Automated Workflow',
    title: 'Paste the email. Verify the tail. Price the trip.',
    description:
      'Extract tail numbers, aircraft models, city routes, passenger counts, dates, and base rates automatically. Check active FAA Part 135 OpSpecs D085 authority and calculate 7.5% FET plus segment fees without a spreadsheet.',
    primaryAction: 'Open Email Intake',
    secondaryAction: 'Preview Client PDF',
    imageUrl:
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?fm=jpg&q=85&w=3000&auto=format&fit=crop',
  },
  {
    id: 'proposals',
    label: '03 · Client Delivery',
    title: 'Side-by-side comparisons and clean PDF briefs.',
    description:
      'Stage up to three aircraft options for your client, compare all-in totals clearly, and export a minimalist, print-ready proposal complete with mandatory U.S. DOT broker disclosures.',
    primaryAction: 'Enter Quote Desk',
    secondaryAction: 'Preview Client PDF',
    imageUrl:
      'https://images.unsplash.com/photo-1585916788784-64aa099fec1f?fm=jpg&q=85&w=3000&auto=format&fit=crop',
  },
] as const

export default function WelcomePage({
  totalAircraftCount,
  onEnterWorkbench,
  onOpenSampleProposal,
}: WelcomePageProps) {
  const [activeSlideIndex, setActiveSlideIndex] = useState(0)
  const slide = SLIDES[activeSlideIndex]

  const goToPrev = () => {
    setActiveSlideIndex((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1))
  }

  const goToNext = () => {
    setActiveSlideIndex((prev) => (prev === SLIDES.length - 1 ? 0 : prev + 1))
  }

  return (
    <div className="min-h-screen bg-black text-white font-sans flex flex-col relative overflow-hidden">
      {/* Background Image */}
      <img
        src={slide.imageUrl}
        alt="Private aviation jet"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center grayscale contrast-115 brightness-75 opacity-45 transition-opacity duration-500"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/80 via-black/55 to-black/90"
      />

      {/* Top Header */}
      <header className="relative z-10 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-5 flex items-center justify-between gap-4">
          <div className="text-white">
            <StrataLogo size="md" />
          </div>

          <div className="flex items-center gap-6 text-xs font-sans">
            <span className="hidden sm:inline text-zinc-400">
              {totalAircraftCount > 0
                ? `${totalAircraftCount.toLocaleString()} Part 135 aircraft indexed`
                : 'FAA Part 135 & 2026 IRS Ready'}
            </span>
            <button
              type="button"
              onClick={onEnterWorkbench}
              className="aero-btn px-4 py-2 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium font-sans"
            >
              Launch App
            </button>
          </div>
        </div>
      </header>

      {/* Main Slide Content (Identical Typography Across All 3 Slides) */}
      <main className="relative z-10 flex-1 flex items-center">
        <div className="max-w-7xl w-full mx-auto px-6 sm:px-10 py-16 sm:py-24">
          <div className="max-w-2xl space-y-6 font-sans">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400 font-sans">
              {slide.label}
            </p>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.03em] leading-[1.08] text-white font-sans">
              {slide.title}
            </h1>

            <p className="text-base sm:text-lg font-normal leading-relaxed text-zinc-300 font-sans">
              {slide.description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2 font-sans">
              <button
                type="button"
                onClick={onEnterWorkbench}
                className="aero-btn px-6 py-3 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium font-sans"
              >
                {slide.primaryAction} →
              </button>

              <button
                type="button"
                onClick={onOpenSampleProposal}
                className="aero-btn px-6 py-3 bg-black/60 hover:bg-white hover:text-black text-white border border-white/25 text-xs font-medium font-sans"
              >
                {slide.secondaryAction}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Slide Controls Footer */}
      <footer className="relative z-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-5 flex items-center justify-between gap-4 font-sans">
          <div className="flex items-center gap-3">
            {SLIDES.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSlideIndex(idx)}
                className={`h-1.5 transition-all ${
                  idx === activeSlideIndex
                    ? 'w-10 bg-white'
                    : 'w-4 bg-white/30 hover:bg-white/60'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-sans">
            <button
              type="button"
              onClick={goToPrev}
              className="px-3.5 py-2 border border-white/20 text-zinc-300 hover:text-white hover:border-white transition-colors font-sans"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={goToNext}
              className="px-3.5 py-2 border border-white/20 text-zinc-300 hover:text-white hover:border-white transition-colors font-sans"
            >
              Next →
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}