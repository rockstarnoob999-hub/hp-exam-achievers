"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Mock = {
  id: string;
  title: string;
  exam_name: string | null;
  total_marks: number;
  is_free: boolean;
  question_count: number;
};

export default function TeacherFreeMocksPage() {
  const router = useRouter();
  const [mocks, setMocks] = useState<Mock[]>([]);
  const [count, setCount] = useState(0);
  const [max, setMax] = useState(6);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  async function load() {
    const res = await fetch("/api/free-manage");
    if (res.status === 401) { router.push("/login?role=teacher"); return; }
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setNotice(d.error || "Could not load your mocks.");
    else {
      setMocks(d.mocks || []);
      setCount(d.free_count || 0);
      setMax(d.max_free || 6);
    }
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function toggle(m: Mock) {
    setNotice("");
    setBusy(m.id);
    const res = await fetch("/api/free-manage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mock_id: m.id, is_free: !m.is_free }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setNotice(d.error || "Could not change this mock.");
    else await load();
    setBusy(null);
  }

  return (
    <div className="min-h-screen bg-[#F6F0E6] px-4 py-8 pb-24">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-[#1F2937]">Free mocks</h1>
        <p className="text-sm text-[#6B5B45] mt-1 mb-5">
          Choose which mocks anyone can take without login. {count} of {max} are free now.{" "}
          <Link href="/free" className="font-semibold text-[#0F766E] underline">See the public page</Link>
        </p>

        {notice && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{notice}</div>}

        {loading ? (
          <p className="text-[#9A8B72]">Loading...</p>
        ) : mocks.length === 0 ? (
          <p className="text-[#6B5B45]">You have no mocks yet. Create one from your dashboard.</p>
        ) : (
          <div className="space-y-3">
            {mocks.map((m) => (
              <div key={m.id} className="bg-white rounded-2xl border border-[#E8DCC6] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-[#1F2937] truncate">{m.title}</p>
                  <p className="text-xs text-[#9A8B72]">
                    {m.question_count} questions, {m.total_marks} marks{m.is_free ? " · Free for everyone" : ""}
                  </p>
                  <Link href={"/teacher/mocks/" + m.id + "/leaderboard"} className="text-xs font-semibold text-[#0F766E] underline">
                    Manage leaderboard
                  </Link>
                </div>
                <button onClick={() => toggle(m)} disabled={busy !== null}
                  className={"flex-shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition disabled:opacity-50 " +
                    (m.is_free ? "border border-red-300 text-red-600 bg-white" : "bg-[#0F766E] text-white")}>
                  {busy === m.id ? "Saving..." : m.is_free ? "Remove free" : "Make free"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
