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

const FEATURES = [
  { icon: "⏱️", title: "Timer with auto-submit", desc: "The test submits itself when time ends, just like the real exam." },
  { icon: "🖥️", title: "Real exam layouts", desc: "Practise in the computer CBT layout or the HPRCA tablet OMR layout." },
  { icon: "📊", title: "Instant results", desc: "Score, accuracy, rank and a full answer review the moment you submit." },
  { icon: "🇮🇳", title: "Hindi and English", desc: "Switch between Hindi and English during the test, where available." },
  { icon: "🔄", title: "Resume if internet drops", desc: "Close the tab by mistake? Your answers and remaining time are restored." },
  { icon: "🏆", title: "Leaderboard", desc: "See where you stand among everyone who took the same test." },
];

const STEPS = [
  { n: "1", title: "Try a free mock", desc: "No login needed. Enter your name and district and start." },
  { n: "2", title: "Create your student ID", desc: "Sign up once. We approve your ID and you can log in." },
  { n: "3", title: "Get full mocks", desc: "Message us on WhatsApp. Full mocks start at Rs 9." },
];

function openWhatsApp() {
  window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(WHATSAPP_MESSAGE), "_blank");
}

function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!now) return <div className="hidden lg:block w-52 h-8" />;

  const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  const date = now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="hidden lg:flex items-center gap-2 bg-white/80 border border-[#E8DCC6] rounded-xl px-3 py-1.5">
      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
      <span className="text-xs font-mono text-[#6B5B45]">
        <b className="text-[#1F2937]">{time}</b>
        <span className="mx-1.5 text-[#D8CBB0]">|</span>
        {date}
      </span>
    </div>
  );
}

function FreeCard({ m }: { m: FreeMock }) {
  return (
    <div className="bg-white rounded-3xl border border-[#E8DCC6] p-5 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col">
      {m.exam_name && (
        <span className="self-start text-xs font-medium text-[#0F766E] bg-[#D5F2EC] px-2.5 py-0.5 rounded-full mb-2">
          {m.exam_name}
        </span>
      )}
      <h3 className="font-bold text-[#1F2937] mb-3">{m.title}</h3>
      <div className="grid grid-cols-3 gap-2 text-center text-xs mb-3">
        <div className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
          <p className="text-[#9A8B72]">Questions</p>
          <p className="font-bold text-[#1F2937]">{m.question_count}</p>
        </div>
        <div className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
          <p className="text-[#9A8B72]">Minutes</p>
          <p className="font-bold text-[#1F2937]">{m.duration_minutes}</p>
        </div>
        <div className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
          <p className="text-[#9A8B72]">Marks</p>
          <p className="font-bold text-[#1F2937]">{m.total_marks}</p>
        </div>
      </div>
      <p className="text-xs text-[#9A8B72] mb-4">
        {m.attempts > 0 ? m.attempts + " people have taken this" : "Be the first to try this"}
      </p>
      <div className="mt-auto flex gap-2">
        <Link href={"/free/" + m.id}
          className="flex-1 text-center py-2.5 rounded-xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
          Start free test
        </Link>
        <Link href={"/free/leaderboard/" + m.id}
          className="px-3 py-2.5 rounded-xl text-sm font-semibold border border-[#0F766E] text-[#0F766E] hover:bg-teal-50 transition">
          Leaderboard
        </Link>
      </div>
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

  return (
    <div className="bg-[#F6F0E6] min-h-screen overflow-x-hidden text-[#1F2937]">

      {/* NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#F6F0E6]/90 backdrop-blur-xl border-b border-[#E8DCC6]">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <span className="w-9 h-9 rounded-xl bg-[#0F766E] text-white font-bold flex items-center justify-center">H</span>
            <span className="font-bold text-sm sm:text-base">
              HP <span className="text-[#B7791F]">Exam Achievers</span>
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-5">
            <LiveClock />
            <a href="#free" className="text-sm text-[#6B5B45] hover:text-[#0F766E] font-medium transition">Free mocks</a>
            <a href="#features" className="text-sm text-[#6B5B45] hover:text-[#0F766E] font-medium transition">Features</a>
            <a href="#about" className="text-sm text-[#6B5B45] hover:text-[#0F766E] font-medium transition">About</a>
            <Link href="/signup"
              className="px-4 py-2 rounded-xl text-sm font-semibold border border-[#0F766E] text-[#0F766E] hover:bg-teal-50 transition">
              Create ID
            </Link>
            <Link href="/login?role=student"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
              Login
            </Link>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <Link href="/login?role=student"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#0F766E]">
              Login
            </Link>
            <button onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu"
              className="w-9 h-9 flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E0D2B8] bg-white/70">
              <span className={"w-4 h-0.5 bg-[#1F2937] transition-all duration-300 " + (menuOpen ? "rotate-45 translate-y-1.5" : "")}></span>
              <span className={"w-4 h-0.5 bg-[#1F2937] transition-all duration-300 " + (menuOpen ? "opacity-0" : "")}></span>
              <span className={"w-4 h-0.5 bg-[#1F2937] transition-all duration-300 " + (menuOpen ? "-rotate-45 -translate-y-1.5" : "")}></span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-[#F6F0E6] border-t border-[#E8DCC6] px-4 py-4 space-y-1 shadow-lg">
            {[["#free", "Free mocks"], ["#features", "Features"], ["#about", "About"]].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)}
                className="block px-3 py-2.5 text-sm text-[#6B5B45] hover:bg-white rounded-xl font-medium">
                {label}
              </a>
            ))}
            <div className="pt-2 grid grid-cols-2 gap-2">
              <Link href="/signup" onClick={() => setMenuOpen(false)}
                className="text-center px-3 py-3 rounded-xl text-sm font-semibold border border-[#0F766E] text-[#0F766E]">
                Create ID
              </Link>
              <Link href="/login?role=teacher" onClick={() => setMenuOpen(false)}
                className="text-center px-3 py-3 rounded-xl text-sm font-semibold border border-[#E0D2B8] text-[#6B5B45] bg-white">
                Teacher login
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* HERO */}
      <section className="relative pt-28 pb-14 md:pt-36 md:pb-20 overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -left-20 w-80 h-80 rounded-full bg-[#14B8A6]/15 blur-3xl"></div>
        <div className="pointer-events-none absolute bottom-0 right-0 w-96 h-96 rounded-full bg-[#E9D8B8]/80 blur-3xl"></div>

        <div className="relative max-w-6xl mx-auto px-4 md:px-6 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#D8CBB0] bg-white/70">
              <span className="w-1.5 h-1.5 bg-[#0F766E] rounded-full animate-pulse"></span>
              <span className="text-xs font-medium text-[#6B5B45]">Mock tests for Himachal Pradesh exams</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight">
              Practise like it is
              <span className="block text-[#0F766E]">the real exam.</span>
            </h1>

            <p className="text-base md:text-lg text-[#6B5B45] leading-relaxed max-w-lg">
              Timed mock tests for HPSSC, HPRCA, JOA IT, Patwari and more. Computer and tablet exam layouts,
              instant results, Hindi support and a leaderboard. Start free, no login needed.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <a href="#free"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] hover:shadow-lg transition">
                Try a free mock <span aria-hidden="true">&rarr;</span>
              </a>
              <Link href="/signup"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-semibold border border-[#0F766E] text-[#0F766E] hover:bg-teal-50 transition">
                Create student ID
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-8 gap-y-3 pt-1">
              {[["Rs 9", "Full mocks from"], ["Hindi + English", "Bilingual"], ["Instant", "Results and rank"]].map(([v, l]) => (
                <div key={l}>
                  <p className="font-bold text-lg">{v}</p>
                  <p className="text-xs text-[#9A8B72]">{l}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Portal card */}
          <div className="w-full max-w-md mx-auto lg:ml-auto">
            <div className="bg-white/90 backdrop-blur rounded-3xl border border-[#E8DCC6] shadow-[0_24px_60px_-24px_rgba(15,118,110,0.35)] p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="font-bold">HP Exam Achievers</p>
                  <p className="text-xs text-[#9A8B72] mt-0.5">Choose where to go</p>
                </div>
                <span className="flex items-center gap-1.5 bg-[#D5F2EC] text-[#0F766E] text-xs font-medium px-2.5 py-1 rounded-full">
                  <span className="w-1.5 h-1.5 bg-[#0F766E] rounded-full animate-pulse"></span>
                  Open
                </span>
              </div>

              <div className="space-y-3">
                <a href="#free"
                  className="group flex items-center gap-3 p-3.5 rounded-2xl bg-[#0F766E] text-white hover:bg-[#0B5E58] transition">
                  <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-xl flex-shrink-0">🎁</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-sm">Free mock tests</span>
                    <span className="block text-xs text-teal-50/80">No login. Start in 30 seconds.</span>
                  </span>
                  <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
                </a>

                <Link href="/login?role=student"
                  className="group flex items-center gap-3 p-3.5 rounded-2xl border border-[#E8DCC6] bg-[#FBF7EE] hover:border-[#0F766E] transition">
                  <span className="w-10 h-10 rounded-xl bg-[#F3E7CE] flex items-center justify-center text-xl flex-shrink-0">🎓</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-sm">Student login</span>
                    <span className="block text-xs text-[#9A8B72]">Your assigned mocks and results</span>
                  </span>
                  <span className="text-[#0F766E] group-hover:translate-x-1 transition-transform">&rarr;</span>
                </Link>

                <Link href="/login?role=teacher"
                  className="group flex items-center gap-3 p-3.5 rounded-2xl border border-[#E8DCC6] bg-[#FBF7EE] hover:border-[#0F766E] transition">
                  <span className="w-10 h-10 rounded-xl bg-[#D5F2EC] flex items-center justify-center text-xl flex-shrink-0">📚</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-sm">Teacher login</span>
                    <span className="block text-xs text-[#9A8B72]">Manage mocks and students</span>
                  </span>
                  <span className="text-[#0F766E] group-hover:translate-x-1 transition-transform">&rarr;</span>
                </Link>
              </div>

              <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#F1E8D6] text-xs">
                <Link href="/signup" className="font-semibold text-[#0F766E] hover:underline">New here? Create ID</Link>
                <button onClick={openWhatsApp} className="font-semibold text-[#0F766E] hover:underline">WhatsApp us</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FREE MOCKS */}
      <section id="free" className="scroll-mt-20 py-14 md:py-20">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="text-center mb-10">
            <span className="inline-block text-xs font-semibold tracking-wide uppercase text-[#0F766E] bg-[#D5F2EC] px-3 py-1 rounded-full mb-3">
              Free to try
            </span>
            <h2 className="text-2xl md:text-4xl font-bold">Take a free mock now</h2>
            <p className="text-[#6B5B45] mt-2 max-w-xl mx-auto text-sm md:text-base">
              No login. Enter your name and district, take the test, see your score and rank, then share it with friends.
            </p>
          </div>

          {freeLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-56 rounded-3xl bg-white/60 border border-[#E8DCC6] animate-pulse"></div>
              ))}
            </div>
          ) : freeMocks.length === 0 ? (
            <div className="text-center py-12 bg-white/70 border border-dashed border-[#E0D2B8] rounded-3xl">
              <p className="text-[#6B5B45] mb-1">New free mocks are coming soon.</p>
              <p className="text-sm text-[#9A8B72] mb-5">Message us and we will tell you when the next one opens.</p>
              <button onClick={openWhatsApp}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
                WhatsApp us
              </button>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {freeMocks.slice(0, 3).map((m) => <FreeCard key={m.id} m={m} />)}
              </div>
              <div className="text-center mt-7">
                <Link href="/free" className="text-sm font-semibold text-[#0F766E] hover:underline">
                  See all free mocks &rarr;
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* STATS (real numbers only, shown when worth showing) */}
      {showStats && stats && (
        <section className="py-10 bg-[#0F766E] text-white">
          <div className="max-w-4xl mx-auto px-4 grid grid-cols-3 gap-4 text-center">
            {[
              [stats.students, "Students"],
              [stats.tests, "Tests taken"],
              [stats.mocks, "Mocks"],
            ].map(([v, l]) => (
              <div key={String(l)}>
                <p className="text-2xl sm:text-4xl font-bold">{Number(v).toLocaleString("en-IN")}</p>
                <p className="text-xs sm:text-sm text-teal-50/80 mt-1">{l}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FEATURES */}
      <section id="features" className="scroll-mt-20 py-14 md:py-20">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="text-center mb-10">
            <span className="inline-block text-xs font-semibold tracking-wide uppercase text-[#B7791F] bg-[#F8EBCB] px-3 py-1 rounded-full mb-3">
              Why practise here
            </span>
            <h2 className="text-2xl md:text-4xl font-bold">Built around the real exam</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title}
                className="bg-white rounded-3xl border border-[#E8DCC6] p-5 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                <div className="w-11 h-11 rounded-2xl bg-[#D5F2EC] flex items-center justify-center text-xl mb-4">{f.icon}</div>
                <h3 className="font-bold mb-1.5">{f.title}</h3>
                <p className="text-sm text-[#6B5B45] leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-14 md:py-20 bg-white/60 border-y border-[#E8DCC6]">
        <div className="max-w-5xl mx-auto px-4 md:px-6">
          <h2 className="text-2xl md:text-4xl font-bold text-center mb-10">How it works</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {STEPS.map((s) => (
              <div key={s.n} className="bg-[#FBF7EE] rounded-3xl border border-[#E8DCC6] p-6">
                <span className="w-9 h-9 rounded-full bg-[#0F766E] text-white font-bold flex items-center justify-center mb-4">{s.n}</span>
                <h3 className="font-bold mb-1">{s.title}</h3>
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
            <h2 className="text-2xl md:text-4xl font-bold text-center mb-10">What students say</h2>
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
          <div className="rounded-3xl bg-[#0F766E] text-white text-center p-8 md:p-12 relative overflow-hidden">
            <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10"></div>
            <h2 className="text-2xl md:text-3xl font-bold mb-2 relative">Full mocks start at Rs 9</h2>
            <p className="text-teal-50/90 mb-6 text-sm md:text-base relative">
              Message us on WhatsApp. We will set up your access and share your mock link and password.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center relative">
              <button onClick={openWhatsApp}
                className="px-6 py-3.5 rounded-xl font-semibold bg-white text-[#0F766E] hover:bg-[#F0FBF8] transition">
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
      <section id="about" className="scroll-mt-20 pb-14 md:pb-20">
        <div className="max-w-5xl mx-auto px-4 md:px-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-4xl font-bold">About us</h2>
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