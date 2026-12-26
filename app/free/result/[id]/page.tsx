"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { OPTIONS, pick } from "@/components/free/shared";

const WHATSAPP_NUMBER = "917559573410";

export default function FreeResultPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [others, setOthers] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [hindi, setHindi] = useState(false);
  const [filter, setFilter] = useState<"all" | "correct" | "wrong" | "skipped">("all");

  useEffect(() => {
    fetch("/api/free/attempt/" + id + "/result")
      .then(async (res) => {
        const d = await res.json().catch(() => ({}));
        if (!res.ok) { setError(d.error || "Could not load your result."); return; }
        setData(d);
        fetch("/api/free/mocks")
          .then((r) => r.json())
          .then((x) => setOthers((x.mocks || []).filter((m: any) => m.id !== d.mock.id).slice(0, 3)))
          .catch(() => {});
      })
      .catch(() => setError("Could not load your result. Please refresh."));
  }, [id]);

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F0E6] px-4">
        {error ? (
          <div className="bg-white rounded-3xl border border-[#E8DCC6] p-8 text-center max-w-sm w-full">
            <p className="text-[#6B5B45] mb-5">{error}</p>
            <Link href="/free" className="block py-2.5 rounded-xl font-semibold text-white bg-[#0F766E]">See free mocks</Link>
          </div>
        ) : (
          <div className="w-10 h-10 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin" />
        )}
      </div>
    );
  }

  const { attempt, mock, rank, total_attempts, percentile } = data;
  const review: any[] = data.review || [];
  const attempted = Number(attempt.correct_count) + Number(attempt.wrong_count);
  const accuracy = attempted > 0 ? Math.round((Number(attempt.correct_count) / attempted) * 100) : 0;
  const cutoff = mock.expected_cutoff === null || mock.expected_cutoff === undefined ? null : Number(mock.expected_cutoff);
  const hasHindi = review.some((q) => !!q.question_text_hi);

  const kind = (q: any) => (!q.selected_option ? "skipped" : q.selected_option === q.correct_option ? "correct" : "wrong");
  const shown = review.map((q, i) => ({ q, i })).filter(({ q }) => filter === "all" || kind(q) === filter);

  const mockLink = () => window.location.origin + "/free/" + mock.id;
  const shareText = () =>
    "I scored " + attempt.score + "/" + mock.total_marks + " in " + mock.title + " (rank " + rank + " of " +
    total_attempts + ") on HP Exam Achievers. Can you beat me? " + mockLink();

  function openWhatsApp(number: string, text: string) {
    window.open("https://wa.me/" + number + "?text=" + encodeURIComponent(text), "_blank");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(mockLink());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", mockLink());
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F0E6] pb-24">
      <div className="bg-[#0F766E] text-white px-4 pt-8 pb-20 text-center">
        <p className="text-sm text-teal-100">{mock.title}</p>
        <h1 className="text-lg font-bold mt-1">
          {attempt.status === "auto_submitted" ? "Time is over, " : "Well done, "}{attempt.name}
        </h1>
        <p className="font-display text-6xl font-bold mt-4">
          {attempt.score}<span className="text-2xl text-teal-100"> / {mock.total_marks}</span>
        </p>
        <p className="text-xs text-teal-100 mt-2">{attempt.district}</p>
      </div>

      <div className="max-w-2xl mx-auto px-4 -mt-12 space-y-4">
        <div className="bg-white rounded-3xl border border-[#E8DCC6] shadow-lg p-5">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div>
              <p className="text-xs text-[#9A8B72]">Your rank</p>
              <p className="text-2xl font-bold text-[#1F2937]">{rank} <span className="text-sm text-[#9A8B72]">of {total_attempts}</span></p>
            </div>
            <div>
              <p className="text-xs text-[#9A8B72]">Percentile</p>
              <p className="text-2xl font-bold text-[#1F2937]">{percentile === null ? "-" : percentile}</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center mt-4">
            {([
              ["Correct", attempt.correct_count, "text-green-600"],
              ["Wrong", attempt.wrong_count, "text-red-500"],
              ["Skipped", attempt.skipped_count, "text-gray-500"],
              ["Accuracy", accuracy + "%", "text-[#0F766E]"],
            ] as [string, any, string][]).map(([label, v, color]) => (
              <div key={label} className="bg-[#FAF6EE] border border-[#EFE4CF] rounded-xl p-2">
                <p className="text-[11px] text-[#9A8B72]">{label}</p>
                <p className={"font-bold " + color}>{v}</p>
              </div>
            ))}
          </div>
          <Link href={"/free/leaderboard/" + mock.id}
            className="block text-center mt-4 py-2.5 rounded-xl text-sm font-semibold border border-[#0F766E] text-[#0F766E] hover:bg-teal-50 transition">
            See leaderboard
          </Link>
        </div>

        {cutoff !== null && (
          <div className={"rounded-2xl border p-4 text-sm " +
            (attempt.score >= cutoff ? "bg-green-50 border-green-200 text-green-800" : "bg-amber-50 border-amber-200 text-amber-800")}>
            <p className="font-bold">
              Expected cutoff: {cutoff}.{" "}
              {attempt.score >= cutoff ? "You are above it." : "You need " + Number((cutoff - attempt.score).toFixed(2)) + " more marks."}
            </p>
            <p className="text-xs mt-1">{mock.cutoff_note || "This is only an assumption, not an official cutoff."}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => openWhatsApp("", shareText())}
            className="py-3 rounded-xl text-sm font-semibold text-white bg-[#1fa855] hover:bg-[#178a44] transition">
            Share on WhatsApp
          </button>
          <button onClick={copyLink}
            className="py-3 rounded-xl text-sm font-semibold bg-white border border-[#E0D2B8] text-[#1F2937] hover:bg-[#FBF7EE] transition">
            {copied ? "Link copied" : "Copy test link"}
          </button>
        </div>

        <div className="rounded-3xl bg-[#12312E] text-white p-5 text-center">
          <p className="font-bold">Want more mocks like this?</p>
          <p className="text-xs text-teal-50/80 mt-1 mb-3">Full mock tests start at Rs 9.</p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              onClick={() => openWhatsApp(WHATSAPP_NUMBER, "Hello, I am " + attempt.name + " from " + attempt.district + ". I scored " +
                attempt.score + "/" + mock.total_marks + " in " + mock.title + ". I want the full mocks.")}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-white text-[#0F766E]">
              Get full mocks on WhatsApp
            </button>
            <Link href="/signup" className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-white/40">
              Create your student ID
            </Link>
          </div>
        </div>

        {others.length > 0 && (
          <div className="bg-white rounded-3xl border border-[#E8DCC6] p-5">
            <p className="font-bold text-[#1F2937] mb-2">Try another free mock</p>
            {others.map((m) => (
              <Link key={m.id} href={"/free/" + m.id}
                className="flex justify-between gap-3 py-2.5 border-t border-[#F1E8D6] text-sm text-[#1F2937] hover:text-[#0F766E]">
                <span>{m.title}</span><span aria-hidden="true">&rarr;</span>
              </Link>
            ))}
          </div>
        )}

        {review.length > 0 && (
          <div className="bg-white rounded-3xl border border-[#E8DCC6] p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="font-bold text-[#1F2937]">Answer review</p>
              {hasHindi && (
                <button onClick={() => setHindi(!hindi)} className="text-xs font-semibold text-[#0F766E] underline">
                  {hindi ? "English" : "Hindi"}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              {(["all", "correct", "wrong", "skipped"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={"px-3 py-1 rounded-full text-xs font-semibold capitalize border " +
                    (filter === f ? "bg-[#0F766E] text-white border-[#0F766E]" : "border-[#E0D2B8] text-[#6B5B45]")}>
                  {f}
                </button>
              ))}
            </div>
            {shown.length === 0 && <p className="text-sm text-[#9A8B72] py-4 text-center">Nothing to show here.</p>}
            {shown.map(({ q, i }) => (
              <div key={q.id} className="border-t border-[#F1E8D6] py-4">
                <p className="text-sm font-medium text-[#1F2937] whitespace-pre-line">
                  <span className="font-bold mr-1">{i + 1}.</span>{pick(q, "question_text", hindi)}
                </p>
                {q.image_url && <img src={q.image_url} alt="question diagram" className="max-w-full max-h-60 mt-2 object-contain" />}
                <div className="mt-2 space-y-1.5">
                  {OPTIONS.map((opt) => {
                    const right = q.correct_option === opt;
                    const mine = q.selected_option === opt;
                    const image = q["option_" + opt + "_image"];
                    return (
                      <div key={opt}
                        className={"text-sm rounded-lg border px-3 py-2 " +
                          (right ? "bg-green-50 border-green-300" : mine ? "bg-red-50 border-red-300" : "border-gray-200")}>
                        <span className="font-semibold mr-1 uppercase">{opt}.</span>
                        {pick(q, "option_" + opt, hindi)}
                        {right && <b className="ml-2 text-xs text-green-700">Correct answer</b>}
                        {mine && !right && <b className="ml-2 text-xs text-red-600">Your answer</b>}
                        {image && <img src={image} alt={"option " + opt} className="max-w-full max-h-36 mt-1 object-contain" />}
                      </div>
                    );
                  })}
                </div>
                {!q.selected_option && <p className="text-xs text-gray-500 mt-2">You skipped this question.</p>}
                {q.explanation && (
                  <p className="text-xs text-[#6B5B45] bg-[#FAF6EE] rounded-lg p-3 mt-2 whitespace-pre-line">{q.explanation}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
