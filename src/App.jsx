import { useState } from "react";
/* WORDEN UNIVERSITY — Contractor Training & Certification */

const TRACKS = [
  {
    id: "classification",
    icon: "⚖️",
    title: "Worker Classification",
    sub: "Employee vs. Contractor vs. Day Labor",
    price: "$99",
    hours: "2.5",
    modules: 6,
    cert: true,
    desc: "The #1 mistake that puts contractors out of business. Learn the IRS 20-Factor Test, the ABC Test, state-specific rules, and day labor laws. One wrong classification can cost $50,000+ in penalties.",
    topics: ["IRS 20-Factor Test", "ABC Test by state", "Day labor regulations", "1099 vs W-2 documentation", "Real case studies — what went wrong", "Contracts that protect you"],
    audience: "All trades · All states",
  },
  {
    id: "licensing",
    icon: "📋",
    title: "51-State Contractor Licensing",
    sub: "Requirements, Bonds, Reciprocity",
    price: "$99",
    hours: "3",
    modules: 8,
    cert: true,
    desc: "Every state has different rules. Some require a license for any job over $500. Some have no state license at all. Know exactly what you need before you cross a state line.",
    topics: ["State license types and thresholds", "Bond requirements by state", "Insurance minimums", "Reciprocity agreements", "CE requirements", "Application walkthroughs", "Multi-state operations", "Renewal tracking"],
    audience: "All trades · Multi-state contractors",
  },
  {
    id: "lien",
    icon: "🔒",
    title: "Mechanics Lien Law",
    sub: "Protect Your Right to Payment",
    price: "$99",
    hours: "2",
    modules: 5,
    cert: true,
    desc: "You did the work. You deserve to get paid. Learn how to file mechanics liens, serve preliminary notices, and protect your payment rights in every state.",
    topics: ["Lien rights by state", "Preliminary notice requirements", "Filing deadlines — miss one and you lose everything", "Bond claims for public projects", "Lien waiver types", "Step-by-step filing walkthrough"],
    audience: "All trades · Subs & suppliers",
  },
  {
    id: "osha",
    icon: "🦺",
    title: "OSHA Construction Safety",
    sub: "Compliance, Documentation, Prevention",
    price: "$149",
    hours: "4",
    modules: 10,
    cert: true,
    desc: "OSHA fines start at $16,131 per violation. Willful violations hit $161,323. This course covers every required safety program for construction and how to document compliance.",
    topics: ["Hazard Communication (HazCom)", "Fall Protection standards", "PPE requirements", "Silica exposure — the new enforcement priority", "Trenching and excavation", "Traffic control zones", "Heat illness prevention", "Tailgate safety meetings", "OSHA 300 log management", "Inspection preparation"],
    audience: "All trades · Foremen & safety officers",
  },
  {
    id: "estimating",
    icon: "📐",
    title: "Worden-Standard Estimating",
    sub: "The Math That Protects Your Margins",
    price: "$99",
    hours: "2",
    modules: 5,
    cert: true,
    desc: "Most contractors guess. Worden-Standard contractors calculate. Learn the tonnage formula, density tables, binder index, machine health surcharge, and the 35% margin floor that keeps you profitable.",
    topics: ["Tonnage formula: T = (sqft/9 × depth × density) / 24,000", "Residential vs. industrial density", "Binder index application", "Machine health surcharge ($0.08/ton)", "35% net margin floor — why and how", "Emergency threshold protocols"],
    audience: "Paving · Concrete · Sitework",
  },
  {
    id: "contracts",
    icon: "📝",
    title: "Construction Contract Law",
    sub: "Read It Before You Sign It",
    price: "$99",
    hours: "2.5",
    modules: 6,
    cert: true,
    desc: "Contracts protect you or they bury you. Learn how to read, write, and negotiate construction contracts. Scope of work, change orders, payment terms, dispute resolution.",
    topics: ["Essential contract clauses", "Scope of work — how to write one that protects you", "Change order procedures", "Payment terms and retainage", "Dispute resolution — mediation vs. arbitration vs. litigation", "State-specific contract requirements"],
    audience: "All trades · Business owners",
  },
  {
    id: "drone",
    icon: "🛩️",
    title: "Drone Operations for Construction",
    sub: "FAA Part 107 · Site Mapping · Scanning",
    price: "$199",
    hours: "5",
    modules: 8,
    cert: true,
    desc: "Drones are the future of site documentation. Learn FAA Part 107 exam prep, construction-specific flight operations, site mapping, measurement verification, and as-built documentation.",
    topics: ["FAA Part 107 exam preparation", "Airspace classifications and restrictions", "Construction site flight planning", "Orthomosaic mapping techniques", "Area measurement and verification", "Elevation and drainage analysis", "Pre-construction vs. post-construction documentation", "Safety and liability"],
    audience: "All trades · Site supervisors",
  },
  {
    id: "compaction",
    icon: "🌡️",
    title: "Compaction Testing & QA",
    sub: "Density, Temperature, Documentation",
    price: "$149",
    hours: "3",
    modules: 6,
    cert: true,
    desc: "Compaction determines whether pavement lasts 5 years or 25. Learn nuclear density gauge operation, mat temperature monitoring, core sampling, and how to build a quality assurance record that protects you legally.",
    topics: ["Nuclear density gauge operation and safety", "NRC radiation safety requirements", "Mat temperature monitoring", "Rolling patterns and pass counts", "Core sampling procedures", "Dynamic Cone Penetrometer (DCP)", "Marshall stability — 96% density target", "Documentation that wins disputes"],
    audience: "Paving · Concrete · Sitework",
  },
  {
    id: "business",
    icon: "💼",
    title: "Contractor Business Operations",
    sub: "Cash Flow, Crew, Growth",
    price: "$99",
    hours: "3",
    modules: 7,
    cert: true,
    desc: "You're great at your trade. Running the business is different. Cash flow management, crew hiring, equipment decisions, insurance, and scaling without breaking.",
    topics: ["Cash flow forecasting", "Crew hiring and retention", "Equipment buy vs. lease vs. rent", "Insurance — what you need and what you're overpaying for", "Job costing — know your real margins", "Scaling: when to add crews", "Collections — getting paid on time"],
    audience: "All trades · Business owners",
  },
  {
    id: "platform",
    icon: "⚡",
    title: "Worden Standard Platform Training",
    sub: "Required for Licensees",
    price: "Included",
    hours: "1.5",
    modules: 4,
    cert: true,
    desc: "Master The Worden Standard platform. Jarvis AI commands, estimator workflows, job board management, crew app deployment, and autonomy mode configuration. Required before full platform access is granted.",
    topics: ["Jarvis command interface", "Estimator configuration for your trade", "Job board and pipeline management", "Crew app setup and deployment"],
    audience: "Worden Standard licensees",
  },
];

const f = {
  bg: "#08090e",
  sf: "#0c0e15",
  bd: "rgba(255,255,255,0.04)",
  am: "#f5a623",
  amD: "rgba(245,166,35,0.06)",
  tx: "#c9cdd8",
  dm: "rgba(255,255,255,0.25)",
  gh: "rgba(255,255,255,0.08)",
  gn: "#22c55e",
  mn: "'IBM Plex Mono',monospace",
  sr: "'Instrument Serif',Georgia,serif",
};

function CourseCard({ course, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? "rgba(255,255,255,0.02)" : f.sf,
        border: `1px solid ${hov ? "rgba(245,166,35,0.12)" : f.bd}`,
        borderRadius: 8, padding: "24px 20px", cursor: "pointer",
        transition: "all 0.2s", position: "relative",
      }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 14 }}>
        <span style={{ fontSize: 24 }}>{course.icon}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#e0e2e8", marginBottom: 3 }}>{course.title}</div>
          <div style={{ fontSize: 12, color: f.dm }}>{course.sub}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: f.am }}>{course.price}</div>
        </div>
      </div>
      <div style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", lineHeight: 1.8, marginBottom: 14 }}>{course.desc}</div>
      <div style={{ display: "flex", gap: 12, fontSize: 11, color: f.dm }}>
        <span>{course.modules} modules</span>
        <span>·</span>
        <span>{course.hours} hours</span>
        <span>·</span>
        <span>{course.audience}</span>
        {course.cert && <><span>·</span><span style={{ color: f.gn }}>Certificate</span></>}
      </div>
    </div>
  );
}

function CourseDetail({ course, onBack }) {
  return (
    <div style={{ maxWidth: 640 }}>
      <button onClick={onBack} style={{
        fontFamily: f.mn, fontSize: 11, color: f.dm, background: "none",
        border: "none", cursor: "pointer", marginBottom: 20, padding: 0,
      }}>← Back to courses</button>

      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 24 }}>
        <span style={{ fontSize: 32 }}>{course.icon}</span>
        <div>
          <div style={{ fontSize: 22, fontWeight: 600, color: "#e0e2e8", fontFamily: f.sr }}>{course.title}</div>
          <div style={{ fontSize: 13, color: f.dm, marginTop: 2 }}>{course.sub}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 1, background: "rgba(255,255,255,0.02)", borderRadius: 8, overflow: "hidden", marginBottom: 24 }}>
        <div style={{ flex: 1, padding: "16px", background: f.bg, textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: f.am }}>{course.price}</div>
          <div style={{ fontSize: 10, color: f.dm, marginTop: 4 }}>Per student</div>
        </div>
        <div style={{ flex: 1, padding: "16px", background: f.bg, textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#e0e2e8" }}>{course.hours} hrs</div>
          <div style={{ fontSize: 10, color: f.dm, marginTop: 4 }}>Total content</div>
        </div>
        <div style={{ flex: 1, padding: "16px", background: f.bg, textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#e0e2e8" }}>{course.modules}</div>
          <div style={{ fontSize: 10, color: f.dm, marginTop: 4 }}>Modules</div>
        </div>
        <div style={{ flex: 1, padding: "16px", background: f.bg, textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: f.gn }}>✓</div>
          <div style={{ fontSize: 10, color: f.dm, marginTop: 4 }}>Certificate</div>
        </div>
      </div>

      <div style={{ fontSize: 14, color: "rgba(255,255,255,0.4)", lineHeight: 1.9, marginBottom: 28 }}>{course.desc}</div>

      <div style={{ fontSize: 11, fontWeight: 600, color: f.dm, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>What You'll Learn</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 28 }}>
        {course.topics.map((t, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "flex-start", gap: 10,
            padding: "10px 12px", borderRadius: 6,
            background: "rgba(255,255,255,0.015)",
            borderLeft: "2px solid rgba(245,166,35,0.12)",
          }}>
            <span style={{ fontSize: 11, color: f.am, fontWeight: 700, minWidth: 20 }}>{String(i + 1).padStart(2, "0")}</span>
            <span style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", lineHeight: 1.6 }}>{t}</span>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 11, fontWeight: 600, color: f.dm, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>Course Format</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 28 }}>
        {[
          "Video lessons — real contractor instruction, not corporate slides",
          "Required watch time — you cannot skip ahead",
          "Knowledge checks after each module",
          "Final certification exam — 80% to pass",
          "Certificate issued upon completion",
          "Annual recertification available",
        ].map((item, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "rgba(255,255,255,0.35)" }}>
            <span style={{ color: f.gn, fontSize: 10 }}>✓</span> {item}
          </div>
        ))}
      </div>

      <button style={{
        width: "100%", padding: "14px 0", background: f.am, color: f.bg,
        fontFamily: f.mn, fontSize: 13, fontWeight: 700, border: "none",
        borderRadius: 6, cursor: "pointer", letterSpacing: "0.04em",
      }}>
        Enroll Now — {course.price}
      </button>
      <div style={{ fontSize: 10, color: f.dm, textAlign: "center", marginTop: 8 }}>
        {course.price === "Included" ? "Included with Worden Standard subscription" : "One-time payment · Lifetime access · Certificate included"}
      </div>
    </div>
  );
}

export default function App() {
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");

  const filtered = filter === "all" ? TRACKS :
    filter === "required" ? TRACKS.filter(t => t.id === "platform" || t.id === "classification" || t.id === "osha") :
    filter === "paving" ? TRACKS.filter(t => ["estimating", "compaction", "platform"].includes(t.id)) :
    filter === "legal" ? TRACKS.filter(t => ["classification", "licensing", "lien", "contracts"].includes(t.id)) :
    TRACKS;

  const course = selected ? TRACKS.find(t => t.id === selected) : null;

  return (
    <div style={{ minHeight: "100vh", background: f.bg, color: f.tx, fontFamily: f.mn }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700;800&family=Instrument+Serif&display=swap');
        *{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:rgba(245,166,35,0.15);color:#f5a623}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.05);border-radius:2px}
        .wu-btn:hover{background:rgba(255,255,255,0.04)!important}
        @keyframes wuFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
      `}</style>

      {/* NAV */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 100,
        background: f.bg + "e8", backdropFilter: "blur(16px)",
        borderBottom: `1px solid ${f.bd}`,
        padding: "0 24px", height: 48,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.16em", color: f.am }}>WORDEN UNIVERSITY</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <a href="https://thewordenstandard.com" style={{ fontSize: 11, color: f.dm, textDecoration: "none" }}>The Worden Standard →</a>
        </div>
      </nav>

      <div style={{ maxWidth: 800, margin: "0 auto", padding: "0 24px" }}>

        {/* HERO */}
        {!selected && (
          <div style={{ padding: "60px 0 48px", animation: "wuFade 0.5s ease-out" }}>
            <div style={{ fontFamily: f.sr, fontSize: "clamp(2rem, 5vw, 3.2rem)", color: "#e0e2e8", fontWeight: 400, lineHeight: 1.1, marginBottom: 12 }}>
              Worden <span style={{ color: f.am }}>University</span>
            </div>
            <div style={{ fontSize: 14, color: f.dm, lineHeight: 1.8, maxWidth: 520, marginBottom: 32 }}>
              Contractor training built by a contractor. Worker classification, licensing, lien law, OSHA, estimating, drone operations, and platform certification. Every course ends with a test and a certificate.
            </div>

            {/* Stats */}
            <div style={{ display: "flex", gap: 24, marginBottom: 36 }}>
              {[
                { v: TRACKS.length, l: "Courses" },
                { v: TRACKS.reduce((s, t) => s + t.modules, 0), l: "Modules" },
                { v: TRACKS.reduce((s, t) => s + parseFloat(t.hours), 0), l: "Hours" },
                { v: "51", l: "States" },
              ].map((m, i) => (
                <div key={i}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: f.am }}>{m.v}</div>
                  <div style={{ fontSize: 10, color: f.dm }}>{m.l}</div>
                </div>
              ))}
            </div>

            {/* Filters */}
            <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
              {[
                { id: "all", l: "All Courses" },
                { id: "required", l: "Required" },
                { id: "legal", l: "Legal & Compliance" },
                { id: "paving", l: "Paving" },
              ].map(fl => (
                <button key={fl.id} onClick={() => setFilter(fl.id)} className="wu-btn"
                  style={{
                    fontFamily: f.mn, fontSize: 11, padding: "6px 14px", borderRadius: 5,
                    border: "none", cursor: "pointer", transition: "all 0.15s",
                    background: filter === fl.id ? "rgba(255,255,255,0.06)" : "transparent",
                    color: filter === fl.id ? "#e0e2e8" : f.dm,
                  }}>
                  {fl.l}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* COURSE LIST */}
        {!selected && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingBottom: 60, animation: "wuFade 0.5s ease-out" }}>
            {filtered.map(c => (
              <CourseCard key={c.id} course={c} onClick={() => { setSelected(c.id); window.scrollTo(0, 0); }} />
            ))}
          </div>
        )}

        {/* COURSE DETAIL */}
        {selected && course && (
          <div style={{ padding: "32px 0 60px", animation: "wuFade 0.4s ease-out" }}>
            <CourseDetail course={course} onBack={() => setSelected(null)} />
          </div>
        )}
      </div>

      {/* BOTTOM SECTION */}
      {!selected && (
        <div style={{ borderTop: `1px solid ${f.bd}`, padding: "48px 24px" }}>
          <div style={{ maxWidth: 800, margin: "0 auto" }}>
            <div style={{ fontFamily: f.sr, fontSize: 22, color: "#e0e2e8", marginBottom: 12 }}>
              Built by a contractor who's done the work
            </div>
            <div style={{ fontSize: 13, color: f.dm, lineHeight: 1.9, maxWidth: 560, marginBottom: 24 }}>
              Worden University isn't a law school, a textbook, or a slide deck someone downloaded from the internet. Every course is written from 40 years of real jobs, real disputes, real mistakes, and real wins. Gene George — 4th generation contractor, 100+ QSR locations across 12 states — built this because nobody taught him. He had to learn everything the hard way. You don't have to.
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {[
                "Video lessons with required watch time",
                "Testing after every module",
                "80% pass rate for certification",
                "Annual recertification available",
                "CE credit partnerships",
                "All 51 states covered",
              ].map((item, i) => (
                <span key={i} style={{
                  fontSize: 11, color: f.dm, padding: "6px 12px",
                  background: "rgba(255,255,255,0.02)",
                  border: `1px solid ${f.bd}`, borderRadius: 5,
                }}>
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer style={{
        borderTop: `1px solid ${f.bd}`, padding: "20px 24px",
        textAlign: "center", fontSize: 10, color: "rgba(255,255,255,0.1)",
      }}>
        <div>© 2026 Worden University · <a href="https://thewordenstandard.com" style={{ color: f.am, textDecoration: "none" }}>The Worden Standard</a> · <a href="https://jwordenasphaltpaving.com" style={{ color: "rgba(255,255,255,0.15)", textDecoration: "none" }}>J. Worden & Sons</a></div>
        <div style={{ marginTop: 6 }}>Educational information based on public law. Not legal advice. Consult a licensed attorney for your specific situation.</div>
      </footer>
    </div>
  );
}
