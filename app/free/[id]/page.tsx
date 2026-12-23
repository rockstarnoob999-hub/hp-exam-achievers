"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { HP_DISTRICTS } from "@/lib/districts";

type Question = {
  id: string;
  question_text: string;
  question_text_hi?: string | null;
  image_url?: string | null;
  option_a: string; option_b: string; option_c: string; option_d: string;
  option_a_hi?: string | null; option_b_hi?: string | null;
  option_c_hi?: string | null; option_d_hi?: string | null;
  option_a_image?: string | null; option_b_image?: string | null;
  option_c_image?: string | null; option_d_image?: string | null;
  marks: number;
};

type Resp = { selected?: string; marked?: boolean };
type Status = "answered" | "not_answered" | "not_visited" | "marked" | "answered_marked";

const STATUS_STYLE: Record<Status, string> = {
  answered: "bg-green-500 text-white rounded-t-xl",
  not_answered: "bg-red-500 text-white rounded-b-xl",
  not_visited: "bg-gray-100 text-gray-700 border border-gray-300 rounded",
  marked: "bg-purple-600 text-white rounded-full",
  answered_marked: "bg-purple-600 text-white rounded-full ring-2 ring-green-400",
};

function fmtTime(total: number) {
  const h = Math.floor(total / 3600).toString().padStart(2, "0");
  const m = Math.floor((total % 3600) / 60).toString().padStart(2, "0");
  const s = (total % 60).toString().padStart(2, "0");
  return h + ":" + m + ":" + s;
}

export default function FreeExamPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const KEY = "free_attempt_" + id;

  const [phase, setPhase] = useState<"loading" | "missing" | "intro" | "exam" | "submitting">("loading");
  const [listMock, setListMock] = useState<any>(null);
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [mock, setMock] = useState<any>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [responses, setResponses] = useState<Record<string, Resp>>({});
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [current, setCurrent] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [hindi, setHindi] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [syncWarning, setSyncWarning] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [resumed, setResumed] = useState(false);

  const responsesRef = useRef<Record<string, Resp>>({});
  const failedRef = useRef<Set<string>>(new Set());
  const endAtRef = useRef(0);
  const submittedRef = useRef(false);
  const autoRef = useRef(false);

  const examOn = phase === "exam";

  // ---------- saving ----------
  const resendFailed = useCallback(async () => {
    if (!attemptId) return;
    const failed = Array.from(failedRef.current);
    await Promise.all(
      failed.map(async (qid) => {
        const r = responsesRef.current[qid];
        try {
          const res = await fetch("/api/free/attempt/" + attemptId, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              question_id: qid,
              selected_option: r?.selected ?? null,
              marked_for_review: !!r?.marked,
            }),
          });
          if (res.ok || (res.status >= 400 && res.status < 500)) failedRef.current.delete(qid);
        } catch {
          // still offline, try again later
        }
      })
    );
    setSyncWarning(failedRef.current.size > 0);
  }, [attemptId]);

  const handleSubmit = useCallback(
    async (auto = false) => {
      if (submittedRef.current || !attemptId) return;
      submittedRef.current = true;
      setSubmitError("");
      setShowConfirm(false);
      setShowPanel(false);
      setPhase("submitting");
      try {
        await resendFailed();
        // Do not submit while answers are still unsaved, or they would count as skipped.
        // If time is already over there is nothing more to wait for.
        if (failedRef.current.size > 0 && !auto) {
          submittedRef.current = false;
          setSubmitError("Some of your answers could not be saved. Check your internet and press Submit again.");
          setPhase("exam");
          setShowConfirm(true);
          return;
        }
        const res = await fetch("/api/free/attempt/" + attemptId + "/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ auto }),
        });
        if (!res.ok) throw new Error("submit failed");
        try { localStorage.removeItem(KEY); } catch {}
        router.push("/free/result/" + attemptId);
      } catch {
        submittedRef.current = false;
        setSubmitError("Could not submit. Please check your internet connection and try again.");
        setPhase("exam");
        setShowConfirm(true);
      }
    },
    [attemptId, resendFailed, router, KEY]
  );

  // ---------- starting / resuming ----------
  function beginExam(aid: string, m: any, qs: Question[], remaining: number, answers: any[], wasResumed: boolean) {
    const restored: Record<string, Resp> = {};
    (answers || []).forEach((a: any) => {
      restored[a.question_id] = {
        selected: a.selected_option || undefined,
        marked: !!a.marked_for_review,
      };
    });
    responsesRef.current = restored;
    setResponses(restored);
    setVisited(new Set(Object.keys(restored)));
    setAttemptId(aid);
    setMock(m);
    setQuestions(qs);
    endAtRef.current = Date.now() + remaining * 1000;
    setSecondsLeft(remaining);
    setCurrent(0);
    setResumed(wasResumed);
    setPhase("exam");
  }

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const p = JSON.parse(localStorage.getItem("free_profile") || "{}");
        if (p.name) setName(p.name);
        if (p.district) setDistrict(p.district);
      } catch {}

      let found: any = null;
      try {
        const res = await fetch("/api/free/mocks");
        const data = await res.json();
        found = (data.mocks || []).find((m: any) => m.id === id) || null;
      } catch {}
      if (cancelled) return;
      setListMock(found);

      let saved: string | null = null;
      try { saved = localStorage.getItem(KEY); } catch {}
      if (saved) {
        try {
          const res = await fetch("/api/free/attempt/" + saved);
          if (res.ok) {
            const data = await res.json();
            if (data.status === "in_progress" && !cancelled) {
              if (data.name) setName(data.name);
              beginExam(saved, data.mock, data.questions || [], data.remaining_seconds, data.answers || [], true);
              return;
            }
          }
        } catch {}
        try { localStorage.removeItem(KEY); } catch {}
      }
      if (!cancelled) setPhase(found ? "intro" : "missing");
    }

    init();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function startTest(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStarting(true);
    try {
      const res = await fetch("/api/free/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mock_id: id, name, district }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start the test.");
        return;
      }
      try {
        localStorage.setItem(KEY, data.attempt_id);
        localStorage.setItem("free_profile", JSON.stringify({ name, district }));
      } catch {}
      beginExam(data.attempt_id, data.mock, data.questions || [], data.remaining_seconds, [], false);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setStarting(false);
    }
  }

  // ---------- timer (based on a fixed end time, so it stays correct in background tabs) ----------
  useEffect(() => {
    if (!examOn) return;
    const tick = () =>
      setSecondsLeft(Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [examOn]);

  useEffect(() => {
    if (examOn && secondsLeft === 0 && !autoRef.current) {
      autoRef.current = true;
      handleSubmit(true);
    }
  }, [examOn, secondsLeft, handleSubmit]);

  useEffect(() => {
    if (!examOn) return;
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = ""; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [examOn]);

  useEffect(() => {
    window.addEventListener("online", resendFailed);
    return () => window.removeEventListener("online", resendFailed);
  }, [resendFailed]);

  useEffect(() => {
    if (!examOn || !questions[current]) return;
    const qid = questions[current].id;
    setVisited((prev) => {
      if (prev.has(qid)) return prev;
      const next = new Set(prev);
      next.add(qid);
      return next;
    });
  }, [examOn, current, questions]);

  // ---------- helpers ----------
  function persist(qid: string, selected: string | null, marked: boolean) {
    const next = { ...responsesRef.current, [qid]: { selected: selected ?? undefined, marked } };
    responsesRef.current = next;
    setResponses(next);
    if (!attemptId) return;
    fetch("/api/free/attempt/" + attemptId, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question_id: qid, selected_option: selected, marked_for_review: marked }),
    })
      .then((res) => {
        if (res.ok || (res.status >= 400 && res.status < 500)) failedRef.current.delete(qid);
        else failedRef.current.add(qid);
        setSyncWarning(failedRef.current.size > 0);
      })
      .catch(() => {
        failedRef.current.add(qid);
        setSyncWarning(true);
      });
  }

  function getStatus(qid: string): Status {
    const r = responses[qid];
    const sel = !!r?.selected;
    const mk = !!r?.marked;
    if (sel && mk) return "answered_marked";
    if (sel) return "answered";
    if (mk) return "marked";
    if (visited.has(qid)) return "not_answered";
    return "not_visited";
  }

  function goNext() {
    setCurrent((c) => Math.min(questions.length - 1, c + 1));
  }

  function txt(en: string, hi?: string | null) {
    return hindi && hi ? hi : en;
  }

  // ================= SCREENS =================
  if (phase === "loading" || phase === "submitting") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F0E6]">
        <div className="text-center">
          <div className="inline-block w-10 h-10 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-[#6B5B45] font-medium">
            {phase === "submitting" ? "Submitting your test..." : "Loading..."}
          </p>
          {phase === "submitting" && (
            <p className="text-[#9A8B72] text-sm mt-1">Please do not close this page.</p>
          )}
        </div>
      </div>
    );
  }

  if (phase === "missing") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F0E6] px-4">
        <div className="bg-white rounded-3xl border border-[#E8DCC6] p-8 text-center max-w-sm w-full">
          <p className="text-4xl mb-3">📭</p>
          <h1 className="font-bold text-[#1F2937] mb-1">This mock is not available</h1>
          <p className="text-sm text-[#6B5B45] mb-5">It may have been closed, or the link is incorrect.</p>
          <Link href="/free" className="block py-2.5 rounded-xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
            See free mocks
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    const negative = Number(listMock?.negative_marking || 0);
    return (
      <div className="min-h-screen bg-[#F6F0E6] flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <Link href="/free" className="text-xs text-[#6B5B45] hover:text-[#0F766E]">&larr; All free mocks</Link>
          <div className="mt-3 bg-white rounded-3xl border border-[#E8DCC6] shadow-[0_20px_50px_-20px_rgba(15,118,110,0.25)] p-6">
            {listMock?.exam_name && (
              <span className="inline-block text-xs font-medium text-[#0F766E] bg-[#D5F2EC] px-2.5 py-0.5 rounded-full mb-2">
                {listMock.exam_name}
              </span>
            )}
            <h1 className="text-xl font-bold text-[#1F2937]">{listMock?.title}</h1>

            <div className="grid grid-cols-3 gap-2 text-center text-xs my-4">
              <div className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
                <p className="text-[#9A8B72]">Questions</p>
                <p className="font-bold text-[#1F2937]">{listMock?.question_count}</p>
              </div>
              <div className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
                <p className="text-[#9A8B72]">Minutes</p>
                <p className="font-bold text-[#1F2937]">{listMock?.duration_minutes}</p>
              </div>
              <div className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
                <p className="text-[#9A8B72]">Marks</p>
                <p className="font-bold text-[#1F2937]">{listMock?.total_marks}</p>
              </div>
            </div>

            <ul className="text-xs text-[#6B5B45] space-y-1.5 mb-5 list-disc pl-4">
              <li>The timer starts when you press Start. The test submits itself when time ends.</li>
              <li>Your answers are saved as you click. If your internet drops, open this same link on the same phone or browser to continue.</li>
              {negative > 0 && <li>There is negative marking of {negative} for each wrong answer.</li>}
              <li>You will see your score, rank and the correct answers after you submit.</li>
            </ul>

            <form onSubmit={startTest} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#6B5B45] mb-1.5">Your name</label>
                <input
                  className="w-full rounded-xl border border-[#E4D9C6] bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6]/50 focus:border-[#0F766E]"
                  required minLength={2} maxLength={60}
                  value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name" autoComplete="name"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6B5B45] mb-1.5">District</label>
                <select
                  className="w-full rounded-xl border border-[#E4D9C6] bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6]/50 focus:border-[#0F766E]"
                  required value={district} onChange={(e) => setDistrict(e.target.value)}>
                  <option value="">Select your district</option>
                  {HP_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-start gap-2 text-xs text-[#6B5B45] cursor-pointer pt-1">
                <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                I have read the instructions and I am ready to start.
              </label>
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
              )}
              <button
                type="submit"
                disabled={!agreed || starting}
                className="w-full py-3 rounded-xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition disabled:opacity-50 disabled:cursor-not-allowed">
                {starting ? "Starting..." : "Start test"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ================= EXAM =================
  const q = questions[current];
  const hasHindi = questions.some((x) => !!x.question_text_hi);
  const counts = { answered: 0, not_answered: 0, not_visited: 0, marked: 0, answered_marked: 0 };
  questions.forEach((x) => { counts[getStatus(x.id)]++; });
  const negative = Number(mock?.negative_marking || 0);

  return (
    <div className="flex flex-col bg-[#F6F0E6] overflow-hidden select-none" style={{ height: "100dvh" }}>
      <header className="bg-[#0F766E] text-white px-3 md:px-5 py-2 flex items-center justify-between gap-3 flex-shrink-0">
        <div className="min-w-0">
          <p className="font-bold text-sm truncate">{mock?.title}</p>
          <p className="text-xs text-teal-100 truncate">{name}</p>
        </div>
        <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
          {hasHindi && (
            <select
              value={hindi ? "hi" : "en"}
              onChange={(e) => setHindi(e.target.value === "hi")}
              className="text-gray-800 text-xs px-2 py-1 rounded hidden sm:block">
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          )}
          <div className={"px-3 py-1 rounded font-mono font-bold text-sm md:text-base " + (
            secondsLeft < 300 ? "bg-red-600 text-white animate-pulse" : "bg-white text-[#0F766E]"
          )}>
            {fmtTime(secondsLeft)}
          </div>
          <button
            onClick={() => setShowPanel(true)}
            className="lg:hidden bg-white/15 border border-white/30 px-3 py-1 rounded text-xs font-medium">
            Palette
          </button>
        </div>
      </header>

      {syncWarning && (
        <div className="bg-red-50 border-b border-red-200 px-3 py-1.5 text-xs text-red-600 text-center flex-shrink-0">
          Some answers could not be saved. Check your internet. They will be sent again automatically.
        </div>
      )}
      {resumed && (
        <div className="bg-blue-50 border-b border-blue-200 px-3 py-1.5 text-xs text-blue-700 text-center flex items-center justify-center gap-3 flex-shrink-0">
          Resumed from where you left off. Your answers and remaining time are restored.
          <button onClick={() => setResumed(false)} className="font-bold">x</button>
        </div>
      )}

      <div className="flex-1 flex min-h-0 relative">
        <section className="flex-1 flex flex-col min-w-0 bg-white">
          {q && (
            <>
              <div className="border-b border-gray-200 px-3 md:px-5 py-2 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
                <p className="font-bold text-sm text-gray-800">Question {current + 1} of {questions.length}</p>
                <p className="text-xs text-gray-500">
                  Marks: <b className="text-green-600">{q.marks}</b>
                  {negative > 0 && <> | Negative: <b className="text-red-500">{negative}</b></>}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto px-3 md:px-5 py-4">
                <p className="text-sm md:text-base text-gray-900 leading-relaxed whitespace-pre-line">
                  {txt(q.question_text, q.question_text_hi)}
                </p>
                {q.image_url && (
                  <img src={q.image_url} alt="question diagram"
                    className="max-w-full max-h-72 mt-3 border border-gray-200 object-contain" />
                )}

                <div className="mt-5 space-y-2.5">
                  {(["a", "b", "c", "d"] as const).map((opt, idx) => {
                    const optText = txt((q as any)["option_" + opt], (q as any)["option_" + opt + "_hi"]);
                    const optImage = (q as any)["option_" + opt + "_image"];
                    const selected = responses[q.id]?.selected === opt;
                    return (
                      <label
                        key={opt}
                        className={"flex items-start gap-3 px-3 py-2.5 border rounded-lg cursor-pointer transition " + (
                          selected ? "bg-teal-50 border-[#0F766E]" : "bg-white border-gray-300 hover:bg-gray-50"
                        )}>
                        <input
                          type="radio"
                          name={"q-" + q.id}
                          checked={selected}
                          onChange={() => persist(q.id, opt, !!responses[q.id]?.marked)}
                          className="mt-1 accent-[#0F766E] flex-shrink-0"
                        />
                        <div className="flex-1 text-sm text-gray-800">
                          <span className="font-semibold mr-2">{idx + 1}.</span>
                          {optText}
                          {optImage && (
                            <img src={optImage} alt={"option " + (idx + 1)}
                              className="max-w-full max-h-44 mt-2 border border-gray-200 object-contain" />
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-gray-200 bg-[#FAF6EE] px-3 md:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => { persist(q.id, responses[q.id]?.selected ?? null, true); goNext(); }}
                    className="px-3 py-2 text-xs md:text-sm font-medium border border-gray-400 bg-white rounded-lg hover:bg-gray-100 transition">
                    Mark for Review &amp; Next
                  </button>
                  <button
                    onClick={() => persist(q.id, null, !!responses[q.id]?.marked)}
                    className="px-3 py-2 text-xs md:text-sm font-medium border border-gray-400 bg-white rounded-lg hover:bg-gray-100 transition">
                    Clear Response
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                    disabled={current === 0}
                    className="px-3 py-2 text-xs md:text-sm font-medium border border-gray-400 bg-white rounded-lg hover:bg-gray-100 transition disabled:opacity-40">
                    &lt;&lt; Back
                  </button>
                  <button
                    onClick={goNext}
                    disabled={current === questions.length - 1}
                    className="px-4 py-2 text-xs md:text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0B5E58] transition disabled:opacity-40">
                    Save &amp; Next &gt;&gt;
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {showPanel && (
          <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setShowPanel(false)}></div>
        )}
        <aside className={
          "bg-[#F3EBDC] border-l border-[#E0D2B8] flex flex-col w-72 flex-shrink-0 z-50 " +
          "fixed inset-y-0 right-0 transition-transform duration-300 lg:static lg:translate-x-0 " +
          (showPanel ? "translate-x-0" : "translate-x-full")
        }>
          <div className="flex items-center justify-between px-3 py-3 bg-white border-b border-[#E0D2B8] flex-shrink-0">
            <p className="text-sm font-bold text-gray-800">Question palette</p>
            <button onClick={() => setShowPanel(false)} className="lg:hidden text-gray-500 text-sm underline">Close</button>
          </div>

          <div className="px-3 py-3 grid grid-cols-2 gap-x-2 gap-y-2 text-xs text-gray-700 bg-white border-b border-[#E0D2B8] flex-shrink-0">
            {([
              ["answered", "Answered", counts.answered],
              ["not_answered", "Not Answered", counts.not_answered],
              ["not_visited", "Not Visited", counts.not_visited],
              ["marked", "Marked for Review", counts.marked],
            ] as [Status, string, number][]).map(([st, label, n]) => (
              <div key={st} className="flex items-center gap-1.5">
                <span className={"w-7 h-7 flex items-center justify-center text-xs font-bold flex-shrink-0 " + STATUS_STYLE[st]}>{n}</span>
                <span className="leading-tight">{label}</span>
              </div>
            ))}
            <div className="col-span-2 flex items-center gap-1.5">
              <span className={"w-7 h-7 flex items-center justify-center text-xs font-bold flex-shrink-0 " + STATUS_STYLE.answered_marked}>{counts.answered_marked}</span>
              <span className="leading-tight">Answered &amp; Marked for Review</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((qq, i) => (
                <button
                  key={qq.id}
                  onClick={() => { setCurrent(i); setShowPanel(false); }}
                  className={"h-9 text-xs font-bold transition " + STATUS_STYLE[getStatus(qq.id)] +
                    (current === i ? " outline outline-2 outline-offset-1 outline-[#0F766E]" : "")}>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 border-t border-[#E0D2B8] bg-white flex-shrink-0 space-y-2">
            {hasHindi && (
              <select
                value={hindi ? "hi" : "en"}
                onChange={(e) => setHindi(e.target.value === "hi")}
                className="sm:hidden w-full text-xs border border-gray-300 px-2 py-1.5 rounded">
                <option value="en">View in: English</option>
                <option value="hi">View in: Hindi</option>
              </select>
            )}
            <button
              onClick={() => { setShowPanel(false); setSubmitError(""); setShowConfirm(true); }}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#2e9b4f] hover:bg-[#25803f] rounded-lg transition">
              Submit
            </button>
          </div>
        </aside>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md shadow-2xl rounded-xl overflow-hidden">
            <div className="bg-[#0F766E] text-white px-4 py-3 font-semibold text-sm">Test summary</div>
            <div className="p-4">
              <table className="w-full text-sm border border-gray-200">
                <tbody>
                  <tr className="border-b border-gray-200">
                    <td className="px-3 py-2 text-gray-600">Total Questions</td>
                    <td className="px-3 py-2 font-bold text-right">{questions.length}</td>
                  </tr>
                  <tr className="border-b border-gray-200">
                    <td className="px-3 py-2 text-gray-600">Answered</td>
                    <td className="px-3 py-2 font-bold text-right text-green-600">{counts.answered + counts.answered_marked}</td>
                  </tr>
                  <tr className="border-b border-gray-200">
                    <td className="px-3 py-2 text-gray-600">Not Answered</td>
                    <td className="px-3 py-2 font-bold text-right text-red-500">{counts.not_answered + counts.not_visited + counts.marked}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Marked for Review</td>
                    <td className="px-3 py-2 font-bold text-right text-purple-600">{counts.marked + counts.answered_marked}</td>
                  </tr>
                </tbody>
              </table>
              <p className="text-xs text-gray-500 mt-3">Are you sure you want to submit? You cannot change your answers after submitting.</p>
              <p className="text-xs text-gray-400 mt-1">Time left: {fmtTime(secondsLeft)}</p>
              {submitError && (
                <p className="text-sm text-red-500 bg-red-50 border border-red-200 rounded-lg p-3 mt-3">{submitError}</p>
              )}
            </div>
            <div className="px-4 pb-4 flex gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 py-2.5 text-sm font-medium border border-gray-400 rounded-lg hover:bg-gray-100 transition">
                No, go back
              </button>
              <button
                onClick={() => handleSubmit(false)}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#2e9b4f] hover:bg-[#25803f] rounded-lg transition">
                Yes, submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}