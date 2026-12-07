import StrataLogo from './StrataLogo'

interface WelcomePageProps {
  totalAircraftCount: number
  onEnterWorkbench: () => void
  onOpenSampleProposal: () => void
}

export default function WelcomePage({
  totalAircraftCount,
  onEnterWorkbench,
  onOpenSampleProposal,
}: WelcomePageProps) {
  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col justify-between">
      {/* Minimal Top Bar */}
      <header className="border-b border-white/[0.08] bg-[#09090B]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-6 flex items-center justify-between gap-4">
          <StrataLogo size="md" className="text-white" />

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#121216] border border-white/10 px-3.5 py-1.5 text-xs text-zinc-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {totalAircraftCount.toLocaleString()} FAA Part 135 Tails Live
            </span>

            <button
              type="button"
              onClick={onEnterWorkbench}
              className="aero-btn rounded-xl px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors"
            >
              Open Quote Builder →
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero & Feature Highlights */}
      <main className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-24 space-y-20">
        {/* Centered Hero Section */}
        <section className="max-w-3xl mx-auto text-center space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#141418] border border-white/10 px-4 py-1.5 text-xs font-medium text-zinc-300">
            Private Aviation Quoting & Regulatory Compliance
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight text-white leading-[1.12]">
            Charter quotes built for speed and precision.
          </h1>

          <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-2xl mx-auto">
            Turn raw operator emails into verified Part 135 proposals. Automatically check FAA operating authority, calculate 2026 IRS aviation taxes, and generate client-ready PDFs with mandatory DOT disclosures.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={onEnterWorkbench}
              className="aero-btn w-full sm:w-auto rounded-xl px-7 py-3.5 bg-zinc-100 hover:bg-white text-zinc-950 text-sm font-semibold transition-colors"
            >
              Open Quote Builder →
            </button>

            <button
              type="button"
              onClick={onOpenSampleProposal}
              className="aero-btn w-full sm:w-auto rounded-xl px-7 py-3.5 bg-[#141418] hover:bg-[#1C1C22] text-zinc-200 border border-white/10 text-sm font-medium transition-colors"
            >
              View Sample Client Proposal
            </button>
          </div>
        </section>

        {/* Three Core Capabilities */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 space-y-3">
            <span className="inline-block rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium px-3 py-1">
              FAA Registry Lookup
            </span>
            <h2 className="text-lg font-semibold text-white">
              Part 135 & Part 91 Guardrails
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Search {totalAircraftCount.toLocaleString()} commercial aircraft by tail number, operator, or model. Instant alerts flag non-commercial Part 91 aircraft before a quote goes out.
            </p>
          </div>

          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 space-y-3">
            <span className="inline-block rounded-lg bg-white/[0.06] border border-white/10 text-zinc-200 text-xs font-medium px-3 py-1">
              2026 IRC § 4261
            </span>
            <h2 className="text-lg font-semibold text-white">
              Automated Aviation Taxes
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Calculates your broker commission alongside 7.5% Federal Excise Tax, $5.30 domestic segment fees, 225-mile Bahamas zone rules, and $23.40 international arrival/departure taxes.
            </p>
          </div>

          <div className="rounded-2xl bg-[#111114] border border-white/[0.08] p-8 space-y-3">
            <span className="inline-block rounded-lg bg-white/[0.06] border border-white/10 text-zinc-200 text-xs font-medium px-3 py-1">
              14 CFR § 295.24
            </span>
            <h2 className="text-lg font-semibold text-white">
              3-Option Client Proposals
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Compare up to three jets side by side with full DOT broker capacity, carrier operational control, and liability insurance disclosures formatted for clean PDF export.
            </p>
          </div>
        </section>
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-white/[0.08] py-6 px-6 sm:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <span>Strata · Private Aviation Quoting Desk</span>
          <span>14 CFR Part 135 · Part 91 · 2026 IRS Compliant</span>
        </div>
      </footer>
    </div>
  )
}
