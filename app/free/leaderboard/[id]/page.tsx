"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type Entry = { rank: number; name: string; district: string; score: number; minutes: number | null };

export default function FreeLeaderboardPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/free/leaderboard/" + id)
      .then(async (res) => {
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(d.error || "Could not load the leaderboard.");
          return;
        }
        setData(d);
      })
      .catch(() => setError("Could not load the leaderboard. Please refresh."))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="min-h-screen bg-[#F6F0E6]">
      <header className="sticky top-0 z-40 bg-[#F6F0E6]/90 backdrop-blur border-b border-[#E8DCC6]">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white font-bold flex items-center justify-center text-sm">H</span>
            <span className="font-bold text-[#1F2937] text-sm sm:text-base">
              HP <span className="text-[#B7791F]">Exam Achievers</span>
            </span>
          </Link>
          <Link href="/free" className="text-sm font-semibold text-[#0F766E] hover:underline">Free mocks</Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {loading ? (
          <div className="text-center py-16">
            <div className="inline-block w-8 h-8 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : error || !data ? (
          <div className="bg-white rounded-3xl border border-[#E8DCC6] p-8 text-center">
            <p className="text-[#6B5B45] mb-5">{error || "Leaderboard not found."}</p>
            <Link href="/free" className="inline-block px-5 py-2.5 rounded-xl font-semibold text-white bg-[#0F766E]">
              See free mocks
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <span className="inline-block text-xs font-semibold tracking-wide uppercase text-[#0F766E] bg-[#D5F2EC] px-3 py-1 rounded-full mb-3">
                Leaderboard
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1F2937]">{data.mock.title}</h1>
              <p className="text-sm text-[#6B5B45] mt-1">
                {data.participants} {data.participants === 1 ? "person has" : "people have"} taken this test
              </p>
            </div>

            {data.entries.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-[#E0D2B8] p-10 text-center">
                <p className="text-[#6B5B45] mb-1">Nobody has finished this test yet.</p>
                <p className="text-sm text-[#9A8B72]">Be the first on the board.</p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-[#E8DCC6] overflow-hidden shadow-sm">
                {(data.entries as Entry[]).map((e) => (
                  <div key={e.rank}
                    className={"flex items-center gap-3 px-4 py-3 border-b border-[#F1E8D6] last:border-0 " + (e.rank <= 3 ? "bg-[#FBF7EE]" : "")}>
                    <div className={"w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 " + (
                      e.rank === 1 ? "bg-[#FBBF24] text-[#78350F]" :
                      e.rank === 2 ? "bg-gray-200 text-gray-700" :
                      e.rank === 3 ? "bg-[#F3C9A0] text-[#7C3F12]" :
                      "bg-[#F3EBDC] text-[#6B5B45]"
                    )}>
                      {e.rank}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#1F2937] truncate">{e.name}</p>
                      <p className="text-xs text-[#9A8B72]">
                        {e.district}{e.minutes !== null ? " - " + e.minutes + " min" : ""}
                      </p>
                    </div>
                    <p className="font-bold text-[#0F766E] flex-shrink-0">
                      {e.score}
                      <span className="text-xs font-normal text-[#9A8B72]"> / {data.mock.total_marks}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-center text-[#9A8B72] mt-3">
              Only the top 20 are shown. Names are shortened to protect privacy. Ties are ranked by time taken.
            </p>

            <Link href={"/free/" + data.mock.id}
              className="block mt-5 text-center py-3 rounded-xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition">
              Take this test
            </Link>
          </>
        )}
      </main>
    </div>
  );
}