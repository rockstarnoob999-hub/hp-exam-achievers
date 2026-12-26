"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type FreeMock = {
  id: string;
  title: string;
  exam_name: string | null;
  duration_minutes: number;
  total_marks: number;
  question_count: number;
  attempts: number;
};

type Stats = { students: number; tests: number; mocks: number };

const WHATSAPP_NUMBER = "917559573410";
const WHATSAPP_MESSAGE = "Hello, I want to know about the mock tests on HP Exam Achievers. Please share details.";
const CONTACT_EMAIL = "rulebreakers299@gmail.com";

// Add REAL student reviews here when you have them (with their permission).
// The Reviews section stays hidden while this list is empty.
const REVIEWS: { name: string; place: string; rating: number; text: string }[] = [];

function openWhatsApp() {
  window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(WHATSAPP_MESSAGE), "_blank");
}

function LiveClock({ className }: { className: string }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!now) return <div className={"h-8 " + className} />;

  const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  const date = now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  return (
    <div className={"h-8 items-center justify-center gap-2 px-2 whitespace-nowrap " + className}>
      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
      <span className="text-xs font-mono text-[#6B5B45]">
        <b className="text-[#1F2937]">{time}</b>
        <span className="mx-1.5 text-[#D8CBB0]">|</span>
        {date}
      </span>
    </div>
  );
}

const FEATURES = [
  { title: "Two real exam modes", desc: "Computer CBT with a question palette, or tablet TBT with a tap-and-hold OMR sheet.", span: "md:col-span-2", dark: true },
  { title: "Instant rank", desc: "Score, accuracy and rank the moment you submit.", span: "", dark: false },
  { title: "Hindi and English", desc: "Switch language during the test, where available.", span: "", dark: false },
  { title: "Resume if internet drops", desc: "Your answers and remaining time are restored.", span: "", dark: false },
  { title: "Timer with auto-submit", desc: "The test submits itself when time ends.", span: "", dark: false },
  { title: "Full answer review", desc: "See the correct answer and your answer for every question.", span: "md:col-span-2", dark: false },
  { title: "Leaderboard", desc: "See where you stand among everyone who took the test.", span: "", dark: false },
];

const STEPS = [
  { n: "01", title: "Try a free mock", desc: "No login needed. Enter your name and district, choose CBT or tablet, and start." },
  { n: "02", title: "Create your student ID", desc: "Sign up once. We approve your ID and you can log in." },
  { n: "03", title: "Get full mocks", desc: "Message us on WhatsApp. Full mocks start at Rs 9." },
];

// The picture of the exam screen in the top section. It is only an illustration.
function ExamPreview() {
  const [mode, setMode] = useState<"cbt" | "tbt">("cbt");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setMode((m) => (m === "cbt" ? "tbt" : "cbt")), 4000);
    return () => clearInterval(t);
  }, [touched]);

  return (
    <div className="w-full max-w-md mx-auto lg:ml-auto">
      <div className="flex justify-center mb-4">
        <div className="inline-flex p-1 rounded-full bg-white border border-[#E8DCC6] shadow-sm">
          {(["cbt", "tbt"] as const).map((m) => (
            <button key={m} onClick={() => { setMode(m); setTouched(true); }} aria-pressed={mode === m}
              className={"px-5 py-1.5 rounded-full text-xs font-bold transition " +
                (mode === m ? "bg-[#0F766E] text-white" : "text-[#6B5B45]")}>
              {m === "cbt" ? "Computer" : "Tablet"}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-[2rem] bg-[#12312E] p-2.5 shadow-[0_40px_80px_-30px_rgba(15,118,110,0.55)]">
        <div className="rounded-[1.5rem] bg-white overflow-hidden h-[360px] flex flex-col select-none" aria-hidden="true">
          <div className="bg-[#0F766E] text-white px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold">Exam preview</span>
            <span className="font-mono text-xs font-bold bg-white text-[#0F766E] rounded px-2 py-0.5">00:45:00</span>
          </div>
          {mode === "cbt" ? (
            <div className="flex-1 flex flex-col p-4">
              <p className="text-[11px] text-[#9A8B72] mb-1">Question 3</p>
              <p className="text-sm font-semibold mb-3">What is the capital of Himachal Pradesh?</p>
              <div className="space-y-2 text-xs">
                {["Mandi", "Shimla", "Solan", "Kullu"].map((o) => (
                  <div key={o} className={"flex items-center gap-2 rounded-lg border px-3 py-2 " +
                    (o === "Shimla" ? "border-[#0F766E] bg-teal-50" : "border-gray-200")}>
                    <span className={"w-3 h-3 rounded-full border-2 " + (o === "Shimla" ? "border-[#0F766E] bg-[#0F766E]" : "border-gray-300")}></span>
                    {o}
                  </div>
                ))}
              </div>
              <div className="mt-auto flex gap-1.5">
                {["bg-green-500", "bg-green-500", "bg-green-500", "bg-purple-600", "bg-red-500", "bg-gray-200", "bg-gray-200"].map((c, i) => (
                  <span key={i} className={"flex-1 h-6 rounded " + c}></span>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="p-4">
                <p className="text-sm font-semibold">3. What is the capital of Himachal Pradesh?</p>
                <p className="text-xs text-gray-600 mt-2">(a) Mandi &nbsp; (b) Shimla &nbsp; (c) Solan &nbsp; (d) Kullu</p>
              </div>
              <div className="h-4 bg-[#2b59c3] flex items-center justify-center gap-1">
                {[0, 1, 2].map((i) => <span key={i} className="w-1.5 h-1.5 bg-white rounded-full"></span>)}
              </div>
              <div className="flex-1 bg-[#fdf2fa] px-4 py-3">
                <p className="font-extrabold text-[#c026a3] text-sm mb-2">ANSWERS</p>
                {[[1, 2], [2, 0], [3, 1], [4, -1], [5, -1]].map(([n, chosen]) => (
                  <div key={n} className="flex items-center gap-3 py-1">
                    <span className="w-6 text-xs font-bold text-gray-700">{n}</span>
                    {["A", "B", "C", "D"].map((l, i) => (
                      <span key={l} className={"w-6 h-6 rounded-full border-2 text-[10px] font-bold flex items-center justify-center " +
                        (i === chosen ? "bg-gray-900 border-gray-900 text-white" : "border-[#e879c0] text-[#9d174d] bg-white")}>
                        {l}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FreeCard({ m }: { m: FreeMock }) {
  return (
    <div className="rounded-3xl bg-white text-[#1F2937] p-5 flex flex-col hover:-translate-y-1 transition-transform duration-300">
      <p className="text-xs font-semibold text-[#0F766E] mb-1">{m.exam_name || "Free mock"}</p>
      <h3 className="font-display text-xl font-bold leading-snug">{m.title}</h3>
      <p className="text-xs text-[#9A8B72] mt-2">
        {m.question_count} questions · {m.duration_minutes} min · {m.total_marks} marks
      </p>
      <p className="text-xs text-[#9A8B72] mb-5">
        {m.attempts > 0 ? m.attempts + " people have taken this" : "Be the first to try this"}
      </p>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Link href={"/free/" + m.id + "?mode=cbt"}
          className="text-center py-2.5 rounded-xl text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
          Start CBT
        </Link>
        <Link href={"/free/" + m.id + "?mode=tbt"}
          className="text-center py-2.5 rounded-xl text-sm font-semibold text-white bg-[#12312E] hover:bg-black transition">
          Start Tablet
        </Link>
      </div>
      <Link href={"/free/leaderboard/" + m.id} className="text-center mt-3 text-xs font-semibold text-[#0F766E] hover:underline">
        View leaderboard
      </Link>
    </div>
  );
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [freeMocks, setFreeMocks] = useState<FreeMock[]>([]);
  const [freeLoading, setFreeLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/free/mocks")
      .then((r) => r.json())
      .then((d) => setFreeMocks(d.mocks || []))
      .catch(() => {})
      .finally(() => setFreeLoading(false));

    fetch("/api/public-stats")
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => {});
  }, []);

  // The stats strip only appears when the numbers are worth showing. Change these two numbers if you like.
  const showStats = !!stats && (stats.students >= 25 || stats.tests >= 50);

  const links = [["#free", "Free mocks"], ["#features", "Features"], ["#about", "About"]];

  return (
    <div className="bg-[#F6F0E6] min-h-screen overflow-x-hidden text-[#1F2937]">

      {/* NAV */}
      <nav className="fixed top-3 left-3 right-3 z-50">
        <div className="max-w-6xl mx-auto rounded-2xl bg-white/80 backdrop-blur-xl border border-[#E8DCC6] shadow-lg shadow-black/5">
          <div className="h-14 px-3 md:px-4 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2 flex-shrink-0">
              <span className="w-9 h-9 rounded-xl bg-[#0F766E] text-white font-bold flex items-center justify-center">H</span>
              <span className="font-bold text-xs min-[360px]:text-sm sm:text-base whitespace-nowrap">HP <span className="text-[#B7791F]">Exam Achievers</span></span>
            </Link>

            <div className="hidden md:flex items-center gap-5">
              <LiveClock className="hidden xl:flex" />
              {links.map(([href, label]) => (
                <a key={href} href={href} className="text-sm text-[#6B5B45] hover:text-[#0F766E] font-medium transition">{label}</a>
              ))}
              <Link href="/signup" className="text-sm font-semibold text-[#0F766E] hover:underline">Create ID</Link>
              <Link href="/login?role=student" className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#12312E] hover:bg-black transition">
                Login
              </Link>
            </div>

            <div className="flex md:hidden items-center gap-2">
              <Link href="/login?role=student" className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#12312E]">Login</Link>
              <button onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu" aria-expanded={menuOpen}
                className="w-9 h-9 rounded-xl border border-[#E0D2B8] text-lg leading-none">
                {menuOpen ? "✕" : "☰"}
              </button>
            </div>
          </div>

          {/* Live time and date on phones and tablets */}
          <LiveClock className="flex xl:hidden border-t border-[#E8DCC6]" />

          {menuOpen && (
            <div className="md:hidden border-t border-[#E8DCC6] p-3 space-y-1">
              {links.map(([href, label]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm text-[#6B5B45] hover:bg-[#FBF7EE] rounded-xl font-medium">{label}</a>
              ))}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link href="/signup" className="text-center py-3 rounded-xl text-sm font-semibold border border-[#0F766E] text-[#0F766E]">Create ID</Link>
                <Link href="/login?role=teacher" className="text-center py-3 rounded-xl text-sm font-semibold border border-[#E0D2B8] text-[#6B5B45]">Teacher login</Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* HERO */}
      <section className="relative pt-36 pb-16 md:pt-40 md:pb-24 xl:pt-36">
        <div className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: "radial-gradient(#D8CBB0 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to bottom, black, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, black, transparent)",
          }} />
        <div className="pointer-events-none absolute -top-24 right-0 w-[28rem] h-[28rem] rounded-full bg-[#14B8A6]/20 blur-3xl"></div>

        <div className="relative max-w-6xl mx-auto px-4 md:px-6 grid lg:grid-cols-2 gap-12 items-center">
          <div className="text-center lg:text-left">
            <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#D8CBB0] bg-white/70 text-xs font-medium text-[#6B5B45]">
              <span className="w-1.5 h-1.5 bg-[#0F766E] rounded-full animate-pulse"></span>
              Mock tests for Himachal Pradesh exams
            </p>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.02] tracking-tight mt-5">
              Your exam,
              <span className="block italic text-[#0F766E]">rehearsed.</span>
            </h1>
            <p className="text-base md:text-lg text-[#6B5B45] leading-relaxed max-w-lg mx-auto lg:mx-0 mt-5">
              Timed mocks for HPSSC, HPRCA, JOA IT, Patwari and more. Practise on the computer layout or the tablet
              OMR layout, and see your rank as soon as you finish.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-7 justify-center lg:justify-start">
              <a href="#free" className="px-7 py-4 rounded-2xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] hover:shadow-xl transition">
                Try a free mock &rarr;
              </a>
              <Link href="/signup" className="px-7 py-4 rounded-2xl font-semibold bg-white border border-[#E0D2B8] hover:border-[#0F766E] transition">
                Create student ID
              </Link>
            </div>
            <p className="text-sm text-[#9A8B72] mt-5">No login for free mocks · Full mocks from Rs 9</p>
          </div>

          <ExamPreview />
        </div>
      </section>

      {/* FREE MOCKS */}
      <section id="free" className="scroll-mt-28 xl:scroll-mt-20 px-3">
        <div className="max-w-6xl mx-auto rounded-[2rem] bg-[#0F766E] text-white px-4 py-10 md:px-10 md:py-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-8">
            <div>
              <h2 className="font-display text-3xl md:text-4xl font-bold">Take a free mock now</h2>
              <p className="text-teal-50/90 mt-2 text-sm md:text-base">Pick a test, then choose Computer (CBT) or Tablet (TBT).</p>
            </div>
            {freeMocks.length > 0 && (
              <Link href="/free" className="text-sm font-semibold underline underline-offset-4">See all free mocks</Link>
            )}
          </div>

          {freeLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => <div key={i} className="h-60 rounded-3xl bg-white/10 animate-pulse"></div>)}
            </div>
          ) : freeMocks.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-white/40 rounded-3xl">
              <p className="mb-4">New free mocks are coming soon.</p>
              <button onClick={openWhatsApp} className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-white text-[#0F766E]">WhatsApp us</button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {freeMocks.slice(0, 3).map((m) => <FreeCard key={m.id} m={m} />)}
            </div>
          )}
        </div>
      </section>

      {/* STATS (real numbers only, shown when worth showing) */}
      {showStats && stats && (
        <section className="pt-14">
          <div className="max-w-4xl mx-auto px-4 grid grid-cols-3 gap-4 text-center">
            {[[stats.students, "Students"], [stats.tests, "Tests taken"], [stats.mocks, "Mocks"]].map(([v, l]) => (
              <div key={String(l)}>
                <p className="font-display text-3xl sm:text-5xl font-bold text-[#0F766E]">{Number(v).toLocaleString("en-IN")}</p>
                <p className="text-xs sm:text-sm text-[#6B5B45] mt-1">{l}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FEATURES */}
      <section id="features" className="scroll-mt-28 xl:scroll-mt-20 py-16 md:py-24">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-8 max-w-md">Built around the real exam</h2>
          <div className="grid md:grid-cols-3 gap-3">
            {FEATURES.map((f) => (
              <div key={f.title}
                className={"rounded-3xl border p-6 transition hover:-translate-y-1 hover:shadow-xl " + f.span + " " +
                  (f.dark ? "bg-[#12312E] border-[#12312E] text-white" : "bg-white border-[#E8DCC6]")}>
                <h3 className="font-display text-xl font-bold mb-2">{f.title}</h3>
                <p className={"text-sm leading-relaxed " + (f.dark ? "text-teal-50/80" : "text-[#6B5B45]")}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="pb-16 md:pb-24">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-8">How it works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div key={s.n} className="border-t-2 border-[#12312E] pt-4">
                <p className="font-display text-4xl text-[#B7791F]">{s.n}</p>
                <h3 className="font-bold mt-3 mb-1">{s.title}</h3>
                <p className="text-sm text-[#6B5B45] leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REVIEWS (hidden until you add real ones) */}
      {REVIEWS.length > 0 && (
        <section className="py-14 md:py-20">
          <div className="max-w-6xl mx-auto px-4 md:px-6">
            <h2 className="font-display text-3xl md:text-4xl font-bold text-center mb-10">What students say</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {REVIEWS.map((r, i) => (
                <div key={i} className="bg-white rounded-3xl border border-[#E8DCC6] p-5">
                  <p className="text-[#B7791F] mb-3">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                  <p className="text-sm text-[#6B5B45] leading-relaxed mb-4">{r.text}</p>
                  <p className="font-semibold text-sm">{r.name}</p>
                  <p className="text-xs text-[#9A8B72]">{r.place}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* WHATSAPP CTA */}
      <section className="py-14 md:py-20">
        <div className="max-w-3xl mx-auto px-4">
          <div className="rounded-[2rem] bg-[#12312E] text-white text-center p-8 md:p-14 relative overflow-hidden">
            <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10"></div>
            <h2 className="font-display text-3xl md:text-5xl font-bold mb-3 relative">Full mocks start at Rs 9</h2>
            <p className="text-teal-50/90 mb-6 text-sm md:text-base relative">
              Message us on WhatsApp. We will set up your access and share your mock link and password.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center relative">
              <button onClick={openWhatsApp}
                className="px-6 py-3.5 rounded-xl font-semibold bg-[#FBBF24] text-[#12312E] hover:bg-[#FCD34D] transition">
                Message on WhatsApp
              </button>
              <Link href="/login?role=student"
                className="px-6 py-3.5 rounded-xl font-semibold border border-white/50 hover:bg-white/10 transition">
                Already have access? Login
              </Link>
            </div>
            <p className="text-xs text-teal-50/70 mt-4 relative">+91 75595 73410</p>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="scroll-mt-28 xl:scroll-mt-20 pb-14 md:pb-20">
        <div className="max-w-5xl mx-auto px-4 md:px-6">
          <div className="text-center mb-8">
            <h2 className="font-display text-3xl md:text-4xl font-bold">About us</h2>
            <p className="text-[#6B5B45] mt-2 max-w-xl mx-auto text-sm md:text-base">
              We build mock tests for Himachal Pradesh exam aspirants, at a price every student can afford.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl border border-[#E8DCC6] p-6">
              <h3 className="font-bold mb-2">Our mission</h3>
              <p className="text-sm text-[#6B5B45] leading-relaxed">
                Make quality mock test practice reachable for every student in Himachal Pradesh. We support HPSSC, HPRCA,
                JOA IT, Patwari, JEE, NEET and Banking aspirants.
              </p>
            </div>
            <div className="bg-white rounded-3xl border border-[#E8DCC6] p-6">
              <h3 className="font-bold mb-2">Get in touch</h3>
              <p className="text-sm text-[#6B5B45] mb-3">For purchases, questions or support:</p>
              <a href={"mailto:" + CONTACT_EMAIL} className="block text-sm font-medium text-[#0F766E] hover:underline break-all">
                {CONTACT_EMAIL}
              </a>
              <button onClick={openWhatsApp} className="block mt-1 text-sm font-medium text-[#0F766E] hover:underline">
                WhatsApp: +91 75595 73410
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#12312E] text-white py-10">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-8 h-8 rounded-xl bg-[#0F766E] font-bold flex items-center justify-center text-sm">H</span>
                <span className="font-bold text-sm">HP <span className="text-[#FBBF24]">Exam Achievers</span></span>
              </div>
              <p className="text-xs text-teal-50/60 leading-relaxed">Mock tests for Himachal Pradesh exams.</p>
            </div>
            <div>
              <p className="font-semibold text-sm mb-3">Practise</p>
              <div className="space-y-2 text-xs text-teal-50/70">
                <Link href="/free" className="block hover:text-white">Free mocks</Link>
                <Link href="/signup" className="block hover:text-white">Create ID</Link>
                <Link href="/login?role=student" className="block hover:text-white">Student login</Link>
              </div>
            </div>
            <div>
              <p className="font-semibold text-sm mb-3">Teachers</p>
              <div className="space-y-2 text-xs text-teal-50/70">
                <Link href="/login?role=teacher" className="block hover:text-white">Teacher login</Link>
                <a href="#features" className="block hover:text-white">Features</a>
              </div>
            </div>
            <div>
              <p className="font-semibold text-sm mb-3">Contact</p>
              <div className="space-y-2 text-xs text-teal-50/70">
                <a href={"mailto:" + CONTACT_EMAIL} className="block hover:text-white break-all">{CONTACT_EMAIL}</a>
                <button onClick={openWhatsApp} className="block hover:text-white text-left">+91 75595 73410</button>
              </div>
            </div>
          </div>
          <div className="border-t border-white/10 pt-5 flex flex-col sm:flex-row justify-between gap-2">
            <p className="text-xs text-teal-50/50">(c) {new Date().getFullYear()} HP Exam Achievers. All rights reserved.</p>
            <p className="text-xs text-teal-50/40">Made for HP students</p>
          </div>
        </div>
      </footer>
    </div>
  );
}