"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { HP_DISTRICTS } from "@/lib/districts";
import CbtLayout from "@/components/free/CbtLayout";
import TabletLayout from "@/components/free/TabletLayout";
import { Question, Resp, fmtTime } from "@/components/free/shared";

type Mode = "cbt" | "tbt";

const MODES: { id: Mode; label: string; text: string }[] = [
  { id: "cbt", label: "CBT (Computer)", text: "One question at a time with a question palette." },
  { id: "tbt", label: "TBT (Tablet)", text: "Question paper with OMR sheet, tap and hold to mark." },
];

export default function FreeExamPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const KEY = "free_attempt_" + id;
  const MODE_KEY = "free_mode_" + id;
  const [mode, setMode] = useState<Mode>("cbt");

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
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [syncWarning, setSyncWarning] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [resumed, setResumed] = useState(false);

  const responsesRef = useRef<Record<string, Resp>>({});
  const failedRef = useRef<Set<string>>(new Set());
  const endAtRef = useRef(0);
  const submittedRef = useRef(false);
  const autoRef = useRef(false);
  const queueRef = useRef<Record<string, Promise<unknown>>>({});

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
          if (res.ok || res.status === 409) failedRef.current.delete(qid);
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
      setPhase("submitting");
      try {
        // wait for answers that are still on their way, then retry any that failed
        await Promise.all(Object.values(queueRef.current));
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
    setAttemptId(aid);
    setMock(m);
    setQuestions(qs);
    endAtRef.current = Date.now() + remaining * 1000;
    setSecondsLeft(remaining);
    setResumed(wasResumed);
    setPhase("exam");
  }

  useEffect(() => {
    let cancelled = false;

    async function init() {
      // Home page links can preselect a mode, e.g. /free/<id>?mode=tbt
      try {
        const wanted = new URLSearchParams(window.location.search).get("mode") || localStorage.getItem(MODE_KEY);
        if (wanted === "cbt" || wanted === "tbt") setMode(wanted);
      } catch {}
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
            if (data.status !== "in_progress" && !cancelled) {
              localStorage.removeItem(KEY);
              router.replace("/free/result/" + saved);
              return;
            }
            if (data.status === "in_progress" && !cancelled) {
              if (data.name) setName(data.name);
              try {
                const used = localStorage.getItem(MODE_KEY);
                if (used === "cbt" || used === "tbt") setMode(used);
              } catch {}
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
        localStorage.setItem(MODE_KEY, mode);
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
    const t = setInterval(() => { if (failedRef.current.size > 0) resendFailed(); }, 10000);
    return () => { window.removeEventListener("online", resendFailed); clearInterval(t); };
  }, [resendFailed]);

  // ---------- saving one answer ----------
  function persist(qid: string, selected: string | null, marked: boolean) {
    const next = { ...responsesRef.current, [qid]: { selected: selected ?? undefined, marked } };
    responsesRef.current = next;
    setResponses(next);
    if (!attemptId) return;
    const send = () =>
      fetch("/api/free/attempt/" + attemptId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question_id: qid, selected_option: selected, marked_for_review: marked }),
      })
        .then((res) => {
          if (res.ok || res.status === 409) failedRef.current.delete(qid);
          else failedRef.current.add(qid);
          setSyncWarning(failedRef.current.size > 0);
        })
        .catch(() => {
          failedRef.current.add(qid);
          setSyncWarning(true);
        });
    queueRef.current[qid] = (queueRef.current[qid] || Promise.resolve()).then(send);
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
              <li>Your answers are saved as you mark them. If your internet drops, open this same link on the same phone or browser to continue.</li>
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
              <fieldset>
                <legend className="block text-xs font-medium text-[#6B5B45] mb-1.5">Choose exam mode</legend>
                <div className="grid grid-cols-2 gap-2">
                  {MODES.map((m) => (
                    <label key={m.id}
                      className={"cursor-pointer rounded-xl border-2 p-3 transition " +
                        (mode === m.id ? "border-[#0F766E] bg-[#E6F7F3]" : "border-[#E4D9C6] bg-white hover:border-[#0F766E]/50")}>
                      <input type="radio" name="mode" className="sr-only" checked={mode === m.id} onChange={() => setMode(m.id)} />
                      <span className="block text-sm font-bold text-[#1F2937]">{m.label}</span>
                      <span className="block text-[11px] leading-snug text-[#6B5B45] mt-1">{m.text}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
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
  const Layout = mode === "tbt" ? TabletLayout : CbtLayout;
  const answered = questions.filter((x) => !!responses[x.id]?.selected).length;
  const marked = questions.filter((x) => !!responses[x.id]?.marked).length;

  return (
    <>
      <Layout
        title={mock?.title || ""}
        name={name}
        negative={Number(mock?.negative_marking || 0)}
        questions={questions}
        responses={responses}
        secondsLeft={secondsLeft}
        syncWarning={syncWarning}
        resumed={resumed}
        hideResumed={() => setResumed(false)}
        save={persist}
        askSubmit={() => { setSubmitError(""); setShowConfirm(true); }}
      />

      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md shadow-2xl rounded-xl overflow-hidden">
            <div className="bg-[#0F766E] text-white px-4 py-3 font-semibold text-sm">Test summary</div>
            <div className="p-4">
              <div className="grid grid-cols-2 gap-2 text-center">
                {([
                  ["Total", questions.length, "text-gray-800"],
                  ["Answered", answered, "text-green-600"],
                  ["Not answered", questions.length - answered, "text-red-500"],
                  ["Marked for review", marked, "text-purple-600"],
                ] as [string, number, string][]).map(([label, n, color]) => (
                  <div key={label} className="border border-gray-200 rounded-lg p-3">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className={"text-xl font-bold " + color}>{n}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-3">You cannot change your answers after submitting.</p>
              <p className="text-xs text-gray-400 mt-1">Time left: {fmtTime(secondsLeft)}</p>
              {submitError && (
                <p className="text-sm text-red-500 bg-red-50 border border-red-200 rounded-lg p-3 mt-3">{submitError}</p>
              )}
            </div>
            <div className="px-4 pb-4 flex gap-2">
              <button onClick={() => setShowConfirm(false)}
                className="flex-1 py-2.5 text-sm font-medium border border-gray-400 rounded-lg hover:bg-gray-100 transition">
                No, go back
              </button>
              <button onClick={() => handleSubmit(false)}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#2e9b4f] hover:bg-[#25803f] rounded-lg transition">
                Yes, submit
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
