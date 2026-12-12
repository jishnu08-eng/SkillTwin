import { ArrowRight, BookOpen, Briefcase, CheckCircle2, Compass, FileCheck2, GitBranch, Layers, ShieldCheck } from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
  onLogin: () => void;
  onDemoLogin: (kind: 'student' | 'professional') => void;
}

export function LandingPage({ onGetStarted, onLogin, onDemoLogin }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAFBFD]/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
            SkillTwin
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#career-twin" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Career Twin
            </a>
            <a href="#experiences" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Two Workspaces
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={onGetStarted}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <p className="text-sm font-medium text-blue-700 tracking-tight">
                  Career Intelligence · Skill Verification · Opportunity Discovery
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
                >
                  A living Career Twin that maps where you stand and what unlocks next.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                  SkillTwin is a complete career intelligence ecosystem—not merely a resume template. It connects your
                  verified certificates, GitHub codebases, resume evidence, and structured learning progress to match
                  you transparently with real internships and live industry roles.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={onGetStarted}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Create Free Account
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={onLogin}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                  <span>Judge quick access:</span>
                  <button
                    onClick={() => onDemoLogin('student')}
                    className="font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Launch Student Demo
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    onClick={() => onDemoLogin('professional')}
                    className="font-semibold text-slate-800 hover:underline cursor-pointer"
                  >
                    Launch Professional Demo
                  </button>
                </div>
              </div>
            </div>

            {/* Architectural Career Twin Schematic (Bespoke inline SVG + structured metrics) */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Central Intelligence Model</p>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">Continuous Career Twin Loop</h2>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">Evidence-Driven</span>
              </div>

              <div className="py-6">
                <svg viewBox="0 0 380 230" className="w-full h-auto" role="img" aria-label="Career Twin evidence and opportunity loop">
                  <defs>
                    <marker id="arrowHead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                      <path d="M0,0 L6,3 L0,6 Z" fill="#64748B" />
                    </marker>
                  </defs>
                  {/* Input Nodes */}
                  <rect x="8" y="12" width="128" height="42" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
                  <text x="20" y="31" fontSize="11" fontWeight="600" fill="#0F172A">Certificates &amp; Docs</text>
                  <text x="20" y="45" fontSize="9.5" fill="#64748B">AI-reviewed status</text>

                  <rect x="8" y="68" width="128" height="42" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
                  <text x="20" y="87" fontSize="11" fontWeight="600" fill="#0F172A">GitHub Repositories</text>
                  <text x="20" y="101" fontSize="9.5" fill="#64748B">Code &amp; README audit</text>

                  <rect x="8" y="124" width="128" height="42" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
                  <text x="20" y="143" fontSize="11" fontWeight="600" fill="#0F172A">Resume &amp; Experience</text>
                  <text x="20" y="157" fontSize="9.5" fill="#64748B">Dual score analysis</text>

                  <rect x="8" y="180" width="128" height="42" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
                  <text x="20" y="199" fontSize="11" fontWeight="600" fill="#0F172A">Learning Tasks</text>
                  <text x="20" y="213" fontSize="9.5" fill="#64748B">Recorded completions</text>

                  {/* Connectors to Center */}
                  <line x1="136" y1="33" x2="178" y2="95" stroke="#94A3B8" strokeWidth="1.4" markerEnd="url(#arrowHead)" />
                  <line x1="136" y1="89" x2="178" y2="108" stroke="#94A3B8" strokeWidth="1.4" markerEnd="url(#arrowHead)" />
                  <line x1="136" y1="145" x2="178" y2="122" stroke="#94A3B8" strokeWidth="1.4" markerEnd="url(#arrowHead)" />
                  <line x1="136" y1="201" x2="178" y2="136" stroke="#94A3B8" strokeWidth="1.4" markerEnd="url(#arrowHead)" />

                  {/* Central Twin */}
                  <rect x="182" y="68" width="96" height="94" rx="12" fill="#0F172A" />
                  <text x="230" y="104" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">Career Twin</text>
                  <text x="230" y="121" textAnchor="middle" fontSize="9.5" fill="#93C5FD">Skills &amp; Gaps</text>
                  <text x="230" y="135" textAnchor="middle" fontSize="9.5" fill="#CBD5E1">Change History</text>

                  {/* Output Connectors */}
                  <line x1="278" y1="96" x2="306" y2="62" stroke="#2563EB" strokeWidth="1.5" markerEnd="url(#arrowHead)" />
                  <line x1="278" y1="134" x2="306" y2="168" stroke="#0D9488" strokeWidth="1.5" markerEnd="url(#arrowHead)" />

                  {/* Outputs */}
                  <rect x="284" y="16" width="90" height="44" rx="8" fill="#EFF6FF" stroke="#BFDBFE" />
                  <text x="329" y="35" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1E3A8A">Ready Now</text>
                  <text x="329" y="48" textAnchor="middle" fontSize="9" fill="#3B82F6">Jobs &amp; Interns</text>

                  <rect x="284" y="170" width="90" height="44" rx="8" fill="#F0FDFA" stroke="#99F6E4" />
                  <text x="329" y="189" textAnchor="middle" fontSize="10" fontWeight="600" fill="#134E4A">Gap Roadmap</text>
                  <text x="329" y="202" textAnchor="middle" fontSize="9" fill="#0F766E">Free Courses</text>
                </svg>
              </div>

              <div className="border-t border-slate-100 pt-4 grid grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="text-slate-500">Scoring</p>
                  <p className="font-semibold text-slate-900 mt-0.5">Transparent math</p>
                </div>
                <div>
                  <p className="text-slate-500">Verification</p>
                  <p className="font-semibold text-slate-900 mt-0.5">Honest labels</p>
                </div>
                <div>
                  <p className="text-slate-500">Operating Cost</p>
                  <p className="font-semibold text-slate-900 mt-0.5 font-mono tabular-nums">₹0 Free-First</p>
                </div>
              </div>
            </div>
          </div>

          {/* Grounded 9 Questions Strip */}
          <div id="career-twin" className="mt-16 border-t border-slate-200 pt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="text-xs font-mono text-slate-500 tabular-nums">01 / Capabilities</p>
              <p className="text-sm font-semibold text-slate-900 mt-1">What skills do you actually have?</p>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Distinguishes user-entered skills, AI-extracted resume evidence, and verified GitHub or certificate artifacts.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-slate-500 tabular-nums">02 / Readiness</p>
              <p className="text-sm font-semibold text-slate-900 mt-1">What can you apply for today?</p>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Separates immediate opportunities from stretch roles that require closing specific missing skills first.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-slate-500 tabular-nums">03 / Acquisition</p>
              <p className="text-sm font-semibold text-slate-900 mt-1">How do you close each gap?</p>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Generates staged Beginner, Intermediate, and Advanced roadmaps backed by free tutorials and hands-on tasks.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-slate-500 tabular-nums">04 / Evolution</p>
              <p className="text-sm font-semibold text-slate-900 mt-1">What unlocks as you grow?</p>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Every completed task, repo check, or resume update logs history in your Career Twin and recalculates eligibility.
              </p>
            </div>
          </div>
        </section>

        {/* Two Completely Separate Experiences */}
        <section id="experiences" className="bg-white border-y border-slate-200 py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-slate-500">Dual Architecture</p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 mt-2">
                Two dedicated workspaces built for distinct career stages.
              </h2>
              <p className="text-slate-600 mt-3 text-base">
                Students and working professionals face completely different decisions. SkillTwin routes each account to
                its own tailored dashboard, workflows, and visual design.
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              {/* Student Card */}
              <div className="border border-slate-200 rounded-xl p-8 bg-[#F8FAFF] flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
                      <BookOpen className="w-4 h-4" />
                      Student / Intern Workspace
                    </span>
                    <span className="text-xs text-slate-500">12 Focused Modules</span>
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900">
                    Learn skills, verify projects, and unlock internships step by step.
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Designed for B.Tech., B.E., B.Sc., BCA, MCA, Diploma, and university learners building foundational
                    proof and searching transparently for internships.
                  </p>
                  <ul className="space-y-2.5 pt-2 text-sm text-slate-700">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>Certificate upload &amp; honest AI consistency review with skill extraction</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>Live public GitHub repository inspection (README, languages &amp; code structure)</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>All 4 independent Application Fee × Stipend internship filters with legitimacy warnings</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>AI Learning Monitor &amp; persistent session progress with learning status control</span>
                    </li>
                  </ul>
                </div>
                <div className="pt-4 border-t border-blue-100 flex flex-wrap items-center gap-3">
                  <button
                    onClick={onGetStarted}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Start as Student
                  </button>
                  <button
                    onClick={() => onDemoLogin('student')}
                    className="px-4 py-2 text-sm font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                  >
                    Try Student Demo
                  </button>
                </div>
              </div>

              {/* Professional Card */}
              <div className="border border-slate-800 rounded-xl p-8 bg-slate-900 text-slate-100 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-400">
                      <Briefcase className="w-4 h-4" />
                      Working Professional Workspace
                    </span>
                    <span className="text-xs text-slate-400">Executive Intelligence</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white">
                    Resume intelligence, explainable job matching, and career growth analytics.
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Built for experienced engineers, analysts, and specialists—supporting fractional experience
                    (e.g., 1.5, 3.5, 5.5 years) and non-fabricating resume optimization.
                  </p>
                  <ul className="space-y-2.5 pt-2 text-sm text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>PDF &amp; DOCX resume extraction with full manual editing and confirm-before-apply suggestions</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>Two separate scores: Resume Completeness Score vs. Job Role Compatibility Score</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>Live Discover Jobs feed (Remotive, Arbeitnow, optional Adzuna) with source attribution</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>Personalized Job Marketplace separating ready-now matches from future upskilling targets</span>
                    </li>
                  </ul>
                </div>
                <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-3">
                  <button
                    onClick={onGetStarted}
                    className="px-4 py-2 text-sm font-medium text-slate-900 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    Start as Professional
                  </button>
                  <button
                    onClick={() => onDemoLogin('professional')}
                    className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    Try Professional Demo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-[1200px] mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-slate-500">Workflow</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 mt-2">
              From initial evidence to verified opportunity readiness.
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01.',
                title: 'Select Your Track',
                desc: 'Register with OTP verification or Google Sign-In, then choose the Student / Intern or Working Professional workspace.',
              },
              {
                num: '02.',
                title: 'Provide Real Evidence',
                desc: 'Upload PDF/DOCX resumes or certificates, link public GitHub repos, or enter fractional experience manually.',
              },
              {
                num: '03.',
                title: 'Inspect Gaps Honestly',
                desc: 'Review transparent compatibility breakdowns, mandatory vs. optional missing skills, and free learning roadmaps.',
              },
              {
                num: '04.',
                title: 'Evolve Your Career Twin',
                desc: 'Track completed learning tasks, update your Career Twin history, and apply directly to matched roles.',
              },
            ].map((step) => (
              <div key={step.num} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                <p className="text-sm font-mono font-semibold text-blue-600">{step.num}</p>
                <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Bento */}
        <section id="capabilities" className="bg-white border-t border-slate-200 py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-slate-500">Core Capabilities</p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 mt-2">
                Built on transparent AI reasoning and free-first public integrations.
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-2 border border-slate-200 rounded-xl p-6 bg-slate-50/70 space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <FileCheck2 className="w-5 h-5 text-blue-600" />
                  <span>Honest Credential &amp; Resume Intelligence</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  SkillTwin never invents job titles, degrees, or verification claims. Certificates clearly distinguish
                  AI-reviewed content from external source checks, and resume improvements only refine phrasing supported
                  by your actual history.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 bg-white space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <GitBranch className="w-5 h-5 text-teal-600" />
                  <span>Live GitHub Code Review</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Inspects public repository languages, file trees, and READMEs via GitHub API to substantiate technical skills.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 bg-white space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <Compass className="w-5 h-5 text-blue-600" />
                  <span>Live Job &amp; Internship Matching</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Connects to authorized public job feeds (Remotive, Arbeitnow, optional Adzuna) with explicit match math and source links.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 bg-white space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <Layers className="w-5 h-5 text-amber-600" />
                  <span>Website-Bound AI Assistant</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Context-aware guidance grounded in your account type, profile data, and current page inside SkillTwin.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 bg-white space-y-3">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>Privacy &amp; Free-Tier Safe</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Server-side AI keys, per-user isolated storage, explicit document consent, and ₹0 free-tier compatibility.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-[#FAFBFD] py-10">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-900 font-display text-sm">SkillTwin</span>
            <span aria-hidden="true">·</span>
            <span>AI Career Intelligence &amp; Opportunity Ecosystem</span>
          </div>
          <div className="flex items-center gap-5">
            <button onClick={onLogin} className="hover:text-slate-900 cursor-pointer">
              Sign In
            </button>
            <button onClick={onGetStarted} className="hover:text-slate-900 cursor-pointer">
              Register
            </button>
            <button onClick={() => onDemoLogin('student')} className="hover:text-slate-900 cursor-pointer">
              Student Demo
            </button>
            <button onClick={() => onDemoLogin('professional')} className="hover:text-slate-900 cursor-pointer">
              Professional Demo
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
