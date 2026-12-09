import StrataLogo from './StrataLogo'

interface WelcomePageProps {
  totalAircraftCount: number
  onEnterWorkbench: () => void
  onOpenSampleProposal: () => void
}

const BOARDING_SEQUENCE = [
  {
    index: '01',
    title: 'Operator intake',
    description:
      'Drop in raw pricing emails from Avinode or direct carriers. Strata extracts the tail number, airframe, routing, and base charter rate.',
  },
  {
    index: '02',
    title: 'Part 135 verification',
    description:
      'Cross-checks every tail number against active FAA OpSpecs D085 records to confirm commercial authority and flag Part 91 aircraft.',
  },
  {
    index: '03',
    title: '2026 IRS tax engine',
    description:
      'Applies your broker margin and computes 2026 Federal Excise Taxes (7.5%), domestic segment fees ($5.30), or international head taxes.',
  },
  {
    index: '04',
    title: 'Client proposal deck',
    description:
      'Stages up to three jets side by side and generates a print-ready client proposal with mandatory 14 CFR § 295.24 DOT disclosures.',
  },
]

// Top Hero: Crisp 3000px nose-on dark hangar private jet photo
const TOP_HERO_IMAGE_URL =
  'https://images.unsplash.com/photo-1585916788784-64aa099fec1f?fm=jpg&q=85&w=3000&auto=format&fit=crop'

// Second Section: Crisp 3000px dark night tarmac private jet photo
const DISPATCH_SECTION_IMAGE_URL =
  'https://images.unsplash.com/photo-1767491629883-1fbacccb1829?fm=jpg&q=85&w=3000&auto=format&fit=crop'

// Third Section: Crisp 3000px private jet wing & night clouds photo
const PROTOCOL_SECTION_IMAGE_URL =
  'https://images.unsplash.com/photo-1767473860953-c56c5ba9ebac?fm=jpg&q=85&w=3000&auto=format&fit=crop'

export default function WelcomePage({
  totalAircraftCount,
  onEnterWorkbench,
  onOpenSampleProposal,
}: WelcomePageProps) {
  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col justify-between selection:bg-white selection:text-black">
      {/* Minimalist Top Bar */}
      <header className="w-full border-b border-white/10 bg-black/85 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <StrataLogo size="md" />
            <nav className="hidden md:flex items-center gap-6 text-xs text-zinc-400">
              <button
                type="button"
                onClick={onEnterWorkbench}
                className="hover:text-white transition-colors"
              >
                <span className="font-mono text-[11px] text-zinc-600 mr-1.5">
                  1.1
                </span>
                Dispatch console →
              </button>
              <button
                type="button"
                onClick={onOpenSampleProposal}
                className="hover:text-white transition-colors"
              >
                <span className="font-mono text-[11px] text-zinc-600 mr-1.5">
                  1.2
                </span>
                Client dossier →
              </button>
              <a
                href="#mission-feature"
                className="hover:text-white transition-colors"
              >
                <span className="font-mono text-[11px] text-zinc-600 mr-1.5">
                  1.3
                </span>
                Overview →
              </a>
            </nav>
          </div>

          <button
            type="button"
            onClick={onEnterWorkbench}
            className="aero-btn border border-white bg-white text-black px-5 py-2 text-xs font-medium hover:bg-transparent hover:text-white"
          >
            Board console →
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* 1. FIRST VIEW: Full-Bleed Dark Hangar Jet Background + Foreground Opening Text */}
        <section className="relative min-h-[85vh] flex flex-col justify-between overflow-hidden border-b border-white/10 bg-black">
          <img
            src={TOP_HERO_IMAGE_URL}
            alt="Nose-on view of a private business jet inside a dark hangar"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center grayscale contrast-110 brightness-90 opacity-60"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/30"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/65"
          />

          <div className="relative z-10 max-w-7xl mx-auto w-full px-6 sm:px-10 my-auto py-24">
            <div className="max-w-3xl space-y-6">
              <div className="inline-flex items-center gap-2.5 font-mono text-xs text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Private aviation dispatch · {totalAircraftCount.toLocaleString()} Part 135 airframes
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-medium tracking-[-0.03em] leading-[1.06] text-white">
                Step aboard private charter quoting, built for precision.
              </h1>

              <p className="max-w-xl text-sm sm:text-base text-zinc-300 leading-relaxed font-normal">
                From raw operator email to verified FAA Part 135 compliance, 2026 IRS excise tax calculation, and a client-ready proposal dossier.
              </p>

              <div className="pt-4 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onEnterWorkbench}
                  className="aero-btn border border-white bg-white px-7 py-3 text-xs font-medium text-black hover:bg-transparent hover:text-white"
                >
                  Enter quote builder →
                </button>

                <button
                  type="button"
                  onClick={onOpenSampleProposal}
                  className="aero-btn border border-white/30 bg-black/40 backdrop-blur-sm px-7 py-3 text-xs font-medium text-zinc-100 hover:border-white hover:bg-white hover:text-black"
                >
                  Preview client proposal →
                </button>
              </div>
            </div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto w-full px-6 sm:px-10 pb-8 flex items-center justify-between text-xs text-zinc-400">
            <a
              href="#mission-feature"
              className="font-mono hover:text-white transition-colors"
            >
              Scroll to explore ↓
            </a>
            <span className="font-mono hidden sm:inline">
              14 CFR PART 135 · 2026 IRS FET · § 295.24
            </span>
          </div>
        </section>

        {/* 2. SECOND VIEW: Full-Bleed Night Tarmac Jet Background + Foreground Text */}
        <section
          id="mission-feature"
          className="relative min-h-[78vh] flex items-center overflow-hidden border-b border-white/10 bg-black"
        >
          <img
            src={DISPATCH_SECTION_IMAGE_URL}
            alt="Black private jet parked on a dark night tarmac"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center grayscale contrast-110 brightness-90 opacity-60"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/30"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/70"
          />

          <div className="relative z-10 max-w-7xl mx-auto w-full px-6 sm:px-10 py-24 sm:py-32">
            <div className="max-w-xl space-y-6">
              <div className="font-mono text-xs text-zinc-400">
                01 · Fleet & tax telemetry
              </div>

              <h2 className="text-3xl sm:text-5xl font-medium tracking-[0.14em] uppercase leading-[1.15] text-white">
                CHARTER DISPATCH
              </h2>

              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed font-normal">
                Strata verifies active FAA Part 135 air carrier certificates in real time, flags unauthorized Part 91 dry-lease tails, and computes exact 2026 Federal Excise Taxes before a single quote reaches your client.
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onEnterWorkbench}
                  className="aero-btn border border-white/70 bg-transparent px-8 py-3.5 text-xs font-medium tracking-[0.18em] uppercase text-white hover:bg-white hover:text-black hover:border-white"
                >
                  LAUNCH CONSOLE
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. THIRD VIEW: Full-Bleed Aerial Wing & Night Clouds Background + 4-Step Protocol */}
        <section
          id="flight-sequence"
          className="relative overflow-hidden bg-black border-b border-white/10 py-20 sm:py-28"
        >
          <img
            src={PROTOCOL_SECTION_IMAGE_URL}
            alt="Private jet wing cruising above dark night clouds"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center grayscale contrast-110 brightness-90 opacity-50"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/85 via-black/75 to-black/95"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 space-y-12">
            <div className="max-w-2xl space-y-3">
              <div className="font-mono text-xs text-zinc-400">
                02 · Dispatch protocol
              </div>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-white">
                From operator email to client-ready dossier.
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Built for charter desks to eliminate manual excise tax math, prevent unauthorized Part 91 bookings, and present clean proposals.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-white/15">
              {BOARDING_SEQUENCE.map((item) => (
                <div
                  key={item.index}
                  className="bg-black/70 backdrop-blur-sm border-r border-b border-white/15 p-7 sm:p-8 flex flex-col justify-between space-y-5 hover:bg-black/90 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="font-mono text-xs text-zinc-400">
                      {item.index} · Phase
                    </div>
                    <h3 className="text-base font-medium tracking-[-0.015em] text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-normal">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Telemetry Strip */}
      <footer className="bg-black">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="border-l border-white/15 pl-4">
            <span className="block font-mono text-xs text-zinc-500">
              Verified fleet registry
            </span>
            <span className="mt-1 block font-mono text-xl sm:text-2xl font-medium text-white">
              {totalAircraftCount.toLocaleString()}
            </span>
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="block font-mono text-xs text-zinc-500">
              2026 IRS excise engine
            </span>
            <span className="mt-1 block font-mono text-xl sm:text-2xl font-medium text-white">
              7.5% + $5.30
            </span>
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="block font-mono text-xs text-zinc-500">
              DOT disclosure standard
            </span>
            <span className="mt-1 block font-mono text-xl sm:text-2xl font-medium text-white">
              14 CFR § 295
            </span>
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="block font-mono text-xs text-zinc-500">
              Charter guardrail
            </span>
            <span className="mt-1 block font-mono text-xl sm:text-2xl font-medium text-white">
              Part 91 / 135
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}