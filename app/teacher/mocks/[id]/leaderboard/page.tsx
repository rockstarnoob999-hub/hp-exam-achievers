"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

type Person = {
  key: string;
  name: string;
  detail: string;
  best_score: number;
  attempts: number;
  hidden: boolean;
  attempt_ids: string[];
};

type Type = "free" | "students";

export default function TeacherLeaderboardPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [lists, setLists] = useState<Record<Type, Person[]>>({ free: [], students: [] });
  const [tab, setTab] = useState<Type>("students");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (first = false) => {
    const res = await fetch("/api/leaderboard-manage/" + id);
    if (res.status === 401) { router.push("/login?role=teacher"); return; }
    const d = await res.json().catch(() => ({}));
    if (!res.ok) setError(d.error || "Could not load the leaderboard.");
    else {
      setTitle(d.title || "");
      setLists({ free: d.free || [], students: d.students || [] });
      if (first && (d.free || []).length > (d.students || []).length) setTab("free");
    }
    setLoading(false);
  }, [id, router]);

  useEffect(() => { load(true); }, [load]);

  async function change(people: Person[], hidden: boolean) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/leaderboard-manage/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: tab, hidden, attempt_ids: people.flatMap((p) => p.attempt_ids) }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "Could not save the change.");
    }
    await load();
    setBusy(false);
  }

  const all = lists[tab];
  const visible = all.filter((p) => !p.hidden);
  const removed = all.filter((p) => p.hidden);
  const zeros = visible.filter((p) => p.best_score <= 0);
  const match = (p: Person) => (p.name + " " + p.detail).toLowerCase().includes(search.toLowerCase().trim());

  function row(p: Person, label: string) {
    return (
      <div key={p.key} className={"flex items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-0 " + (p.hidden ? "opacity-60" : "")}>
        <span className="w-9 text-sm font-bold text-navy flex-shrink-0">{label}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{p.name}</p>
          <p className="text-xs text-gray-500">{p.detail} · {p.attempts} {p.attempts === 1 ? "attempt" : "attempts"}</p>
        </div>
        <span className="text-sm font-bold">{p.best_score}</span>
        <button onClick={() => change([p], !p.hidden)} disabled={busy}
          className={"px-3 py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-40 " +
            (p.hidden ? "border-teal-600 text-teal-700" : "border-red-300 text-red-600")}>
          {p.hidden ? "Restore" : "Remove"}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white border-b px-4 py-4 flex items-center gap-4">
        <Link href="/teacher/dashboard" className="text-sm text-navy">&larr; Back</Link>
        <p className="font-semibold truncate">{title || "Mock Test"}: Leaderboard</p>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {error && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="text-gray-500">Loading...</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 mb-4">
              {([["students", "Your students"], ["free", "Free visitors"]] as [Type, string][]).map(([t, label]) => (
                <button key={t} onClick={() => { setTab(t); setSearch(""); }}
                  className={"py-2.5 rounded-lg text-sm font-semibold border " +
                    (tab === t ? "bg-[#0F766E] border-[#0F766E] text-white" : "bg-white border-gray-300 text-gray-600")}>
                  {label} ({lists[t].filter((p) => !p.hidden).length})
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 mb-4">
              <input className="input-field flex-1" placeholder="Search name" value={search}
                onChange={(e) => setSearch(e.target.value)} />
              {zeros.length > 0 && (
                <button disabled={busy}
                  onClick={() => { if (window.confirm("Remove " + zeros.length + " entries with zero score from the leaderboard?")) change(zeros, true); }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white disabled:opacity-40">
                  Remove all zero scores ({zeros.length})
                </button>
              )}
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
              {visible.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-gray-500">No entries on this leaderboard.</p>
              ) : (
                visible.map((p, i) => (match(p) ? row(p, "#" + (i + 1)) : null))
              )}
            </div>

            {removed.length > 0 && (
              <>
                <p className="text-sm font-semibold text-gray-600 mt-6 mb-2">Removed ({removed.length})</p>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                  {removed.filter(match).map((p) => row(p, "-"))}
                </div>
              </>
            )}

            <p className="text-xs text-gray-400 mt-4">
              Remove only hides the entry from the leaderboard. The result is not deleted and you can restore it.
              If the same person takes the test again, the new score will show.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
