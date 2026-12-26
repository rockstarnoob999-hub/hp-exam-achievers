"use client";

import { useEffect, useState } from "react";
import { LayoutProps, OPTIONS, fmtTime, pick } from "./shared";

type Status = "answered" | "not_answered" | "not_visited" | "marked" | "answered_marked";

const STATUS_STYLE: Record<Status, string> = {
  answered: "bg-green-500 text-white rounded-t-xl",
  not_answered: "bg-red-500 text-white rounded-b-xl",
  not_visited: "bg-gray-100 text-gray-700 border border-gray-300 rounded",
  marked: "bg-purple-600 text-white rounded-full",
  answered_marked: "bg-purple-600 text-white rounded-full ring-2 ring-green-400",
};

const BTN = "px-3 py-2 text-xs md:text-sm font-medium border border-gray-400 bg-white rounded-lg hover:bg-gray-100 transition disabled:opacity-40";

export default function CbtLayout(p: LayoutProps) {
  const { questions, responses, save } = p;
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState<Set<string>>(() => new Set(Object.keys(p.responses)));
  const [hindi, setHindi] = useState(false);
  const [showPanel, setShowPanel] = useState(false);

  const q = questions[current];
  const hasHindi = questions.some((x) => !!x.question_text_hi);

  useEffect(() => {
    if (!q) return;
    setVisited((prev) => (prev.has(q.id) ? prev : new Set(prev).add(q.id)));
  }, [q]);

  function statusOf(id: string): Status {
    const r = responses[id];
    if (r?.selected && r?.marked) return "answered_marked";
    if (r?.selected) return "answered";
    if (r?.marked) return "marked";
    return visited.has(id) ? "not_answered" : "not_visited";
  }

  const counts: Record<Status, number> = { answered: 0, not_answered: 0, not_visited: 0, marked: 0, answered_marked: 0 };
  questions.forEach((x) => { counts[statusOf(x.id)]++; });

  const goNext = () => setCurrent((c) => Math.min(questions.length - 1, c + 1));

  function language(className: string) {
    if (!hasHindi) return null;
    return (
      <select value={hindi ? "hi" : "en"} onChange={(e) => setHindi(e.target.value === "hi")}
        className={"text-gray-800 text-xs border border-gray-300 px-2 py-1 rounded " + className}>
        <option value="en">English</option>
        <option value="hi">Hindi</option>
      </select>
    );
  }

  return (
    <div className="flex flex-col bg-[#F6F0E6] overflow-hidden select-none" style={{ height: "100dvh" }}>
      <header className="bg-[#0F766E] text-white px-3 md:px-5 py-2 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="min-w-0">
          <p className="font-bold text-sm truncate">{p.title}</p>
          <p className="text-xs text-teal-100 truncate">{p.name}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {language("")}
          <div className={"px-2.5 py-1 rounded font-mono font-bold text-sm md:text-base " +
            (p.secondsLeft < 300 ? "bg-red-600 text-white animate-pulse" : "bg-white text-[#0F766E]")}>
            {fmtTime(p.secondsLeft)}
          </div>
          <button onClick={() => setShowPanel(true)}
            className="lg:hidden bg-white/15 border border-white/30 px-2.5 py-1 rounded text-xs font-medium">
            Palette
          </button>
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

      <div className="flex-1 flex min-h-0 relative">
        <section className="flex-1 flex flex-col min-w-0 bg-white">
          {q && (
            <>
              <div className="border-b border-gray-200 px-3 md:px-5 py-2 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
                <p className="font-bold text-sm text-gray-800">Question {current + 1} of {questions.length}</p>
                <p className="text-xs text-gray-500">
                  Marks: <b className="text-green-600">{q.marks}</b>
                  {p.negative > 0 && <> | Negative: <b className="text-red-500">{p.negative}</b></>}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto px-3 md:px-5 py-4">
                <p className="text-sm md:text-base text-gray-900 leading-relaxed whitespace-pre-line">
                  {pick(q, "question_text", hindi)}
                </p>
                {q.image_url && (
                  <img src={q.image_url} alt="question diagram" className="max-w-full max-h-72 mt-3 border border-gray-200 object-contain" />
                )}
                <div className="mt-5 space-y-2.5">
                  {OPTIONS.map((opt, idx) => {
                    const image = (q as any)["option_" + opt + "_image"];
                    const selected = responses[q.id]?.selected === opt;
                    return (
                      <label key={opt}
                        className={"flex items-start gap-3 px-3 py-2.5 border rounded-lg cursor-pointer transition " +
                          (selected ? "bg-teal-50 border-[#0F766E]" : "bg-white border-gray-300 hover:bg-gray-50")}>
                        <input type="radio" name={"q-" + q.id} checked={selected}
                          onChange={() => save(q.id, opt, !!responses[q.id]?.marked)}
                          className="mt-1 accent-[#0F766E] flex-shrink-0" />
                        <div className="flex-1 text-sm text-gray-800">
                          <span className="font-semibold mr-2">{idx + 1}.</span>
                          {pick(q, "option_" + opt, hindi)}
                          {image && <img src={image} alt={"option " + (idx + 1)} className="max-w-full max-h-44 mt-2 border border-gray-200 object-contain" />}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-gray-200 bg-[#FAF6EE] px-3 md:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
                <div className="flex flex-wrap gap-2">
                  <button className={BTN} onClick={() => { save(q.id, responses[q.id]?.selected ?? null, true); goNext(); }}>
                    Mark for Review &amp; Next
                  </button>
                  <button className={BTN} onClick={() => save(q.id, null, false)}>Clear Response</button>
                </div>
                <div className="flex gap-2">
                  <button className={BTN} disabled={current === 0} onClick={() => setCurrent((c) => Math.max(0, c - 1))}>
                    &lt;&lt; Back
                  </button>
                  <button onClick={goNext} disabled={current === questions.length - 1}
                    className="px-4 py-2 text-xs md:text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0B5E58] transition disabled:opacity-40">
                    Save &amp; Next &gt;&gt;
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {showPanel && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setShowPanel(false)} />}
        <aside className={"bg-[#F3EBDC] border-l border-[#E0D2B8] flex flex-col w-72 flex-shrink-0 z-50 fixed inset-y-0 right-0 transition-transform duration-300 lg:static lg:translate-x-0 " +
          (showPanel ? "translate-x-0" : "translate-x-full")}>
          <div className="flex items-center justify-between px-3 py-3 bg-white border-b border-[#E0D2B8] flex-shrink-0">
            <p className="text-sm font-bold text-gray-800">Question palette</p>
            <button onClick={() => setShowPanel(false)} className="lg:hidden text-gray-500 text-sm underline">Close</button>
          </div>

          <div className="px-3 py-3 grid grid-cols-2 gap-2 text-xs text-gray-700 bg-white border-b border-[#E0D2B8] flex-shrink-0">
            {([
              ["answered", "Answered"],
              ["not_answered", "Not Answered"],
              ["not_visited", "Not Visited"],
              ["marked", "Marked for Review"],
              ["answered_marked", "Answered & Marked"],
            ] as [Status, string][]).map(([st, label]) => (
              <div key={st} className="flex items-center gap-1.5">
                <span className={"w-7 h-7 flex items-center justify-center text-xs font-bold flex-shrink-0 " + STATUS_STYLE[st]}>{counts[st]}</span>
                <span className="leading-tight">{label}</span>
              </div>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((qq, i) => (
                <button key={qq.id} onClick={() => { setCurrent(i); setShowPanel(false); }}
                  className={"h-9 text-xs font-bold transition " + STATUS_STYLE[statusOf(qq.id)] +
                    (current === i ? " outline outline-2 outline-offset-1 outline-[#0F766E]" : "")}>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 border-t border-[#E0D2B8] bg-white flex-shrink-0">
            <button onClick={() => { setShowPanel(false); p.askSubmit(); }}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#2e9b4f] hover:bg-[#25803f] rounded-lg transition">
              Submit
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
