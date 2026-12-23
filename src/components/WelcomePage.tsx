import StrataLogo from './StrataLogo'

interface WelcomePageProps {
  totalAircraftCount: number
  onEnterWorkbench: () => void
  onOpenSampleProposal: () => void
}

const SECTIONS = [
  {
    id: 'overview',
    label: '01 · Overview',
    title: 'Private charter quoting, built for Part 135 desks.',
    description:
      'Turn raw operator emails into verified, tax-accurate client proposals in seconds. Strata keeps every quote compliant with 14 CFR Part 295 and 2026 IRS Federal Excise Tax rules.',
    primaryAction: 'Start a Quote',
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
    imageUrl:
      'https://images.unsplash.com/photo-1585916788784-64aa099fec1f?fm=jpg&q=85&w=3000&auto=format&fit=crop',
  },
] as const

export default function WelcomePage({
  totalAircraftCount,
  onEnterWorkbench,
}: WelcomePageProps) {
  return (
    <div className="min-h-screen bg-black text-white font-sans flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-black/85 backdrop-blur-md border-b border-white/10">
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

      {/* Scrollable Vertical Sections */}
      <main className="flex-1">
        {SECTIONS.map((section, idx) => (
          <section
            key={section.id}
            id={section.id}
            className="relative min-h-[calc(100vh-73px)] flex items-center border-b border-white/10 last:border-b-0 overflow-hidden bg-black"
          >
            <img
              src={section.imageUrl}
              alt={section.title}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center grayscale contrast-115 brightness-75 opacity-45"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/50 to-black/85"
            />

            <div className="relative z-10 max-w-7xl w-full mx-auto px-6 sm:px-10 py-20 sm:py-28">
              <div className="max-w-2xl space-y-6 font-sans">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400 font-sans">
                  {section.label}
                </p>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.03em] leading-[1.08] text-white font-sans">
                  {section.title}
                </h1>

                <p className="text-base sm:text-lg font-normal leading-relaxed text-zinc-300 font-sans">
                  {section.description}
                </p>

                <div className="pt-2 font-sans">
                  <button
                    type="button"
                    onClick={onEnterWorkbench}
                    className="aero-btn px-6 py-3 bg-white hover:bg-transparent hover:text-white text-black border border-white text-xs font-medium font-sans"
                  >
                    {section.primaryAction} →
                  </button>
                </div>

                {idx === 0 && (
                  <p className="pt-6 text-xs font-normal text-zinc-500 font-sans">
                    Scroll down to explore ↓
                  </p>
                )}
              </div>
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}