"use client";

import { useEffect, useRef, useState } from "react";
import { LayoutProps, OPTIONS, fmtTime, pick } from "./shared";

// How long a student must press a bubble before it is marked (milliseconds).
const HOLD_MS = 700;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function touchDist(t: React.TouchList) {
  return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
}

export default function TabletLayout(p: LayoutProps) {
  const { questions, responses, save } = p;
  const [split, setSplit] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [hindi, setHindi] = useState(false);
  const [holdMode, setHoldMode] = useState(true);
  const [holding, setHolding] = useState<string | null>(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [showHelp, setShowHelp] = useState(!p.resumed);

  const containerRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const qRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragging = useRef(false);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  // Always points at the newest answers, so a hold that finishes late still toggles correctly.
  const latest = useRef(responses);
  latest.current = responses;

  const hasHindi = questions.some((x) => !!x.question_text_hi);
  const attempted = questions.filter((x) => !!responses[x.id]?.selected).length;
  const marked = questions.filter((x) => !!responses[x.id]?.marked).length;

  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);

  function applyAnswer(qid: string, opt: string) {
    const cur = latest.current[qid];
    save(qid, cur?.selected === opt ? null : opt, !!cur?.marked);
  }

  function cancelHold() {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
    setHolding(null);
  }

  function startHold(qid: string, opt: string) {
    cancelHold();
    setHolding(qid + ":" + opt);
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      setHolding(null);
      applyAnswer(qid, opt);
      if ("vibrate" in navigator) navigator.vibrate(30);
    }, HOLD_MS);
  }

  function toggleReview(qid: string) {
    const cur = latest.current[qid];
    save(qid, cur?.selected ?? null, !cur?.marked);
    const el = qRefs.current[qid];
    const box = paperRef.current;
    if (el && box) box.scrollTo({ top: Math.max(0, el.offsetTop - 44), behavior: "smooth" });
  }

  function onPaperScroll() {
    const box = paperRef.current;
    if (!box) return;
    let idx = 0;
    for (let i = 0; i < questions.length; i++) {
      const el = qRefs.current[questions[i].id];
      if (el && el.offsetTop <= box.scrollTop + 50) idx = i;
      else break;
    }
    setCurrentQ(idx);
  }

  function onDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setSplit(clamp((e.clientY - rect.top) / rect.height, 0.2, 0.8));
  }

  function renderRow(i: number) {
    const q = questions[i];
    if (!q) return null;
    const r = responses[q.id];
    return (
      <div key={q.id} className="flex items-center gap-1 py-1">
        <button type="button" onClick={() => toggleReview(q.id)} aria-label={"Mark question " + (i + 1) + " for review"}
          className={"omr-bubble w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0 rounded-md text-xs font-bold border " +
            (r?.marked ? "bg-orange-400 text-white border-orange-500" : "bg-white text-gray-700 border-gray-300") +
            (i === currentQ ? " ring-2 ring-[#1a9e85]" : "")}>
          {i + 1}
        </button>
        <div className="flex-1 flex items-center justify-between gap-0.5">
          {OPTIONS.map((opt) => {
            const selected = r?.selected === opt;
            return (
              <button key={opt} type="button"
                aria-label={"Question " + (i + 1) + " option " + opt.toUpperCase()}
                aria-pressed={selected}
                onPointerDown={holdMode ? () => startHold(q.id, opt) : undefined}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onClick={holdMode ? undefined : () => applyAnswer(q.id, opt)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); applyAnswer(q.id, opt); }
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={"omr-bubble relative overflow-hidden w-7 h-7 sm:w-9 sm:h-9 flex-shrink-0 rounded-full border-2 text-xs font-bold flex items-center justify-center " +
                  (selected ? "bg-gray-900 border-gray-900 text-white" : "bg-white border-[#e879c0] text-[#9d174d]")}>
                {holding === q.id + ":" + opt && (
                  <span className="hold-fill absolute inset-0 bg-[#c026a3]/50" style={{ animationDuration: HOLD_MS + "ms" }} />
                )}
                <span className="relative z-10">{opt.toUpperCase()}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const blocks: number[] = [];
  for (let s = 0; s < questions.length; s += 20) blocks.push(s);

  return (
    <div className="mx-auto w-full max-w-4xl flex flex-col bg-white overflow-hidden relative" style={{ height: "100dvh" }}>
      <style>{`
        @keyframes holdfill { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        .hold-fill { transform-origin: bottom; animation-name: holdfill; animation-timing-function: linear; animation-fill-mode: forwards; }
        .omr-bubble { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
      `}</style>

      <header className="bg-[#1a9e85] text-white px-3 pt-2 pb-5 relative flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-sm truncate">{p.title}</p>
            <p className="text-[11px] text-white/85">Q {Math.min(currentQ + 1, questions.length)}/{questions.length}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <p className="text-xs font-semibold truncate max-w-[110px]">{p.name}</p>
            <div className="w-8 h-8 rounded-full bg-white/25 border border-white/40 flex items-center justify-center text-sm font-bold">
              {(p.name || "C").trim().charAt(0).toUpperCase()}
            </div>
            <button onClick={() => setShowHelp(true)} aria-label="Help"
              className="w-8 h-8 rounded-full border border-white/50 text-sm font-bold">?</button>
          </div>
        </div>
        <div className={"absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 z-20 px-3 py-1 rounded-full font-mono text-sm font-bold shadow " +
          (p.secondsLeft < 300 ? "bg-red-600 text-white animate-pulse" : "bg-gray-900 text-white")}>
          {fmtTime(p.secondsLeft)}
        </div>
      </header>

      {p.syncWarning && (
        <div className="bg-red-50 border-b border-red-200 px-3 py-1.5 text-xs text-red-600 text-center flex-shrink-0">
          Some answers are not saved yet. Check your internet. They will be sent again automatically.
        </div>
      )}
      {p.resumed && (
        <div className="bg-blue-50 border-b border-blue-200 px-3 py-1.5 text-xs text-blue-700 text-center flex items-center justify-center gap-3 flex-shrink-0">
          Resumed from where you left off.
          <button onClick={p.hideResumed} className="font-bold">x</button>
        </div>
      )}

      <div ref={containerRef} className="flex-1 min-h-0 flex flex-col">
        {/* Question paper */}
        <div ref={paperRef} onScroll={onPaperScroll}
          onTouchStart={(e) => { if (e.touches.length === 2) pinch.current = { dist: touchDist(e.touches), zoom }; }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinch.current && pinch.current.dist > 0) {
              setZoom(clamp(pinch.current.zoom * (touchDist(e.touches) / pinch.current.dist), 0.8, 2.2));
            }
          }}
          onTouchEnd={(e) => { if (e.touches.length < 2) pinch.current = null; }}
          className="relative overflow-y-auto bg-white flex-shrink-0"
          style={{ height: split * 100 + "%", touchAction: "pan-y" }}>
          <div className="sticky top-0 z-10 bg-white/95 border-b border-gray-200 px-3 pt-4 pb-1.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1">
              {hasHindi ? (
                [false, true].map((h) => (
                  <button key={String(h)} onClick={() => setHindi(h)}
                    className={"px-2 py-0.5 rounded border " + (hindi === h ? "bg-[#1a9e85] text-white border-[#1a9e85]" : "border-gray-300 text-gray-600")}>
                    {h ? "हिन्दी" : "English"}
                  </button>
                ))
              ) : (
                <span className="text-gray-400">Question Paper</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setZoom(clamp(zoom - 0.1, 0.8, 2.2))} className="w-7 h-6 rounded border border-gray-300 text-gray-600 font-bold">A-</button>
              <button onClick={() => setZoom(clamp(zoom + 0.1, 0.8, 2.2))} className="w-7 h-6 rounded border border-gray-300 text-gray-600 font-bold">A+</button>
            </div>
          </div>

          <div className="px-4 py-3" style={{ fontSize: 14 * zoom + "px" }}>
            {questions.map((q, i) => (
              <div key={q.id} ref={(el) => { qRefs.current[q.id] = el; }} className="mb-5 pb-4 border-b border-gray-200 flex gap-2">
                <span className="font-bold text-gray-900 flex-shrink-0">
                  {i + 1}.
                  {responses[q.id]?.marked && <span className="inline-block w-2.5 h-2.5 bg-orange-400 ml-1 align-middle"></span>}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-gray-900 whitespace-pre-line leading-relaxed">{pick(q, "question_text", hindi)}</p>
                  {q.image_url && (
                    <img src={q.image_url} alt="question diagram" className="max-w-full mt-2 border border-gray-200 object-contain"
                      style={{ maxHeight: 240 * zoom }} />
                  )}
                  <div className="mt-2 space-y-1.5">
                    {OPTIONS.map((opt) => {
                      const image = (q as any)["option_" + opt + "_image"];
                      return (
                        <div key={opt} className="text-gray-800">
                          <span className="font-semibold mr-1">({opt})</span>
                          {pick(q, "option_" + opt, hindi)}
                          {image && (
                            <img src={image} alt={"option " + opt} className="max-w-full mt-1 border border-gray-200 object-contain"
                              style={{ maxHeight: 160 * zoom }} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-gray-400" style={{ fontSize: "0.75em" }}>
                    Marks: {q.marks}{p.negative > 0 ? " | Negative: " + p.negative : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Divider */}
        <div
          onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={onDrag}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; }}
          className="h-5 flex-shrink-0 bg-[#2b59c3] flex items-center justify-center cursor-row-resize"
          style={{ touchAction: "none" }}>
          <div className="flex items-center gap-1 border border-white/70 rounded-full px-2 py-0.5">
            {[0, 1, 2].map((d) => <span key={d} className="w-1.5 h-1.5 bg-white rounded-full"></span>)}
          </div>
        </div>

        {/* OMR sheet */}
        <div className="flex-1 min-h-0 flex flex-col bg-[#fdf2fa]">
          <div className="px-3 pt-2 pb-1 flex items-center justify-between gap-2 flex-shrink-0">
            <h2 className="font-extrabold text-[#c026a3] tracking-wide text-lg">ANSWERS</h2>
            <button onClick={p.askSubmit}
              className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#1a9e85] hover:bg-[#158470] transition">
              Review &amp; Submit &rarr;
            </button>
          </div>
          <div className="px-3 pb-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-700 flex-shrink-0">
            <span>Not Attempted <b>{questions.length - attempted}</b></span>
            <span>Attempted <b>{attempted}</b></span>
            <span>Marked <b className="text-orange-500">{marked}</b></span>
            <button onClick={() => { cancelHold(); setHoldMode(!holdMode); }} className="ml-auto underline text-[#0F766E]">
              {holdMode ? "Mode: tap and hold" : "Mode: single tap"}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-4">
            {blocks.map((s) => (
              <div key={s} className="grid grid-cols-2 gap-x-2 sm:gap-x-4 mb-2 pb-2 border-b border-pink-200">
                {[s, s + 10].map((from) => (
                  <div key={from}>
                    {Array.from({ length: 10 }, (_, k) => from + k).filter((i) => i < questions.length).map(renderRow)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-[#1a9e85] text-white px-4 py-2.5 font-semibold text-sm">How the tablet test works</div>
            <ul className="p-4 pl-8 list-disc space-y-1.5 text-sm text-gray-700">
              <li><b>Tap and hold</b> a bubble until it fills to mark your answer.</li>
              <li>Hold the same bubble again to remove it.</li>
              <li>Tap a <b>question number</b> to mark it for review.</li>
              <li>Drag the <b>three dots</b> to resize the paper and answer sheet.</li>
              <li>Pinch the paper, or use A- and A+, to zoom.</li>
            </ul>
            <div className="px-4 pb-4">
              <button onClick={() => setShowHelp(false)} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1a9e85] rounded-lg">
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
