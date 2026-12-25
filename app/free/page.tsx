"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type FreeMock = {
  id: string;
  title: string;
  exam_name: string | null;
  duration_minutes: number;
  total_marks: number;
  negative_marking: number | null;
  question_count: number;
  attempts: number;
};

const WHATSAPP_NUMBER = "917559573410";

export default function FreeMocksPage() {
  const [mocks, setMocks] = useState<FreeMock[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/free/mocks")
      .then((r) => r.json())
      .then((d) => setMocks(d.mocks || []))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  function whatsapp() {
    const text = "Hello, I tried the free mocks on HP Exam Achievers and I want to know about the full mock tests.";
    window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text), "_blank");
  }

  return (
    <div className="min-h-screen bg-[#F6F0E6]">
      <header className="sticky top-0 z-40 bg-[#F6F0E6]/90 backdrop-blur border-b border-[#E8DCC6]">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white font-bold flex items-center justify-center text-sm">H</span>
            <span className="font-bold text-[#1F2937] text-sm sm:text-base">
              HP <span className="text-[#B7791F]">Exam Achievers</span>
            </span>
          </Link>
          <Link href="/login?role=student" className="text-sm font-semibold text-[#0F766E] hover:underline">
            Login
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <span className="inline-block text-xs font-semibold tracking-wide uppercase text-[#0F766E] bg-[#D5F2EC] px-3 py-1 rounded-full mb-3">
            No login needed
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2937]">Free mock tests</h1>
          <p className="text-sm text-[#6B5B45] mt-2 max-w-md mx-auto">
            Pick a mock, enter your name and district, and start. You get your score, rank and answers as soon as you finish.
          </p>
        </div>

        {loading ? (
          <div className="text-center py-16">
            <div className="inline-block w-8 h-8 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : failed ? (
          <p className="text-center text-[#6B5B45] py-16">Could not load the mocks. Please refresh the page.</p>
        ) : mocks.length === 0 ? (
          <div className="text-center py-14 bg-white/70 border border-dashed border-[#E0D2B8] rounded-3xl">
            <p className="text-[#6B5B45] mb-1">No free mocks are open right now.</p>
            <p className="text-sm text-[#9A8B72] mb-5">Message us and we will share the latest mocks.</p>
            <button onClick={whatsapp} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
              WhatsApp us
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {mocks.map((m) => (
              <div key={m.id} className="bg-white rounded-3xl border border-[#E8DCC6] p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col">
                {m.exam_name && (
                  <span className="self-start text-xs font-medium text-[#0F766E] bg-[#D5F2EC] px-2.5 py-0.5 rounded-full mb-2">
                    {m.exam_name}
                  </span>
                )}
                <h2 className="font-bold text-[#1F2937] mb-3">{m.title}</h2>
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
                  {m.attempts > 0 ? m.attempts + " people have taken this" : "Be the first to take this"}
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
            ))}
          </div>
        )}

        <div className="mt-10 rounded-3xl bg-[#0F766E] text-white p-6 text-center">
          <p className="font-bold text-lg">Want more mocks like these?</p>
          <p className="text-sm text-teal-50/90 mt-1 mb-4">Full mock tests start at just Rs 9.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={whatsapp} className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-white text-[#0F766E] hover:bg-[#F0FBF8] transition">
              Message us on WhatsApp
            </button>
            <Link href="/signup" className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-white/50 hover:bg-white/10 transition">
              Create your student ID
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}