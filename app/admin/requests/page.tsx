"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type PendingStudent = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  district: string | null;
  created_at: string;
};

type ResetRequest = {
  id: string;
  role: "student" | "teacher";
  identifier: string;
  name: string | null;
  phone: string | null;
  note: string | null;
  created_at: string;
  user: { name: string; email: string | null; phone?: string | null; district?: string | null } | null;
};

type Teacher = { id: string; name: string };

function randomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const arr = new Uint32Array(8);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

export default function AdminRequestsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"students" | "resets">("students");
  const [students, setStudents] = useState<PendingStudent[]>([]);
  const [resets, setResets] = useState<ResetRequest[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [issued, setIssued] = useState<{ name: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [teacherChoice, setTeacherChoice] = useState<Record<string, string>>({});
  const [passwords, setPasswords] = useState<Record<string, string>>({});

  async function load() {
    const [rRes, tRes] = await Promise.all([
      fetch("/api/admin/requests"),
      fetch("/api/admin/teachers"),
    ]);
    if (rRes.status === 401) { router.push("/login?role=admin"); return; }
    const r = await rRes.json();
    const t = await tRes.json().catch(() => ({}));
    setStudents(r.pending_students || []);
    setResets(r.resets || []);
    setTeachers(t.teachers || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function act(body: any, okMessage: string) {
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch("/api/admin/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Something went wrong.");
      return false;
    }
    setMessage(okMessage);
    load();
    return true;
  }

  async function copyPassword() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between shadow-sm sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <Link href="/admin/dashboard" className="text-sm text-gray-400 hover:text-navy">Back</Link>
          <div className="w-px h-4 bg-gray-200"></div>
          <p className="font-semibold text-navy text-sm">Requests</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5">
        <div className="flex gap-2 mb-5">
          <button onClick={() => setTab("students")}
            className={"px-4 py-2 rounded-xl text-sm font-medium border transition " + (tab === "students" ? "bg-navy text-white border-navy" : "bg-white border-gray-200 text-gray-600")}>
            New student IDs ({students.length})
          </button>
          <button onClick={() => setTab("resets")}
            className={"px-4 py-2 rounded-xl text-sm font-medium border transition " + (tab === "resets" ? "bg-navy text-white border-navy" : "bg-white border-gray-200 text-gray-600")}>
            Password resets ({resets.length})
          </button>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm flex justify-between">
            {error}
            <button onClick={() => setError("")} className="font-bold ml-3">x</button>
          </div>
        )}
        {message && !issued && (
          <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 text-green-700 rounded-xl text-sm flex justify-between">
            {message}
            <button onClick={() => setMessage("")} className="font-bold ml-3">x</button>
          </div>
        )}
        {issued && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-xl text-sm">
            <p className="text-green-800 font-semibold mb-1">New password set for {issued.name}</p>
            <p className="text-green-700 mb-3">
              Send this to them on WhatsApp. It will not be shown again after you close this box.
            </p>
            <div className="flex items-center gap-2">
              <code className="bg-white border border-green-200 rounded-lg px-3 py-2 font-mono text-navy font-bold">
                {issued.password}
              </code>
              <button onClick={copyPassword}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-white border border-green-300 text-green-700">
                {copied ? "Copied" : "Copy"}
              </button>
              <button onClick={() => setIssued(null)} className="ml-auto text-xs text-green-700 underline">Close</button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-16">
            <div className="inline-block w-8 h-8 border-2 border-navy border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : tab === "students" ? (
          students.length === 0 ? (
            <div className="text-center py-16 bg-white border border-dashed border-gray-200 rounded-2xl">
              <p className="text-gray-400">No new student IDs waiting for approval.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {students.map((s) => (
                <div key={s.id} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <p className="font-bold text-navy">{s.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">Phone: {s.phone}</p>
                      <p className="text-xs text-gray-500">Email: {s.email}</p>
                      <p className="text-xs text-gray-500">District: {s.district}</p>
                    </div>
                    <p className="text-xs text-gray-400 flex-shrink-0">{new Date(s.created_at).toLocaleString()}</p>
                  </div>

                  <label className="text-xs text-gray-400">Put under a teacher (optional)</label>
                  <select
                    className="input-field mt-1 mb-3 text-sm"
                    value={teacherChoice[s.id] || ""}
                    onChange={(e) => setTeacherChoice({ ...teacherChoice, [s.id]: e.target.value })}>
                    <option value="">No teacher (free mocks only)</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>

                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => act(
                        { action: "approve_student", student_id: s.id, teacher_id: teacherChoice[s.id] || undefined },
                        s.name + " approved."
                      )}
                      className="flex-1 py-2 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-500 transition disabled:opacity-50">
                      Approve
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm("Reject " + s.name + "? They will not be able to log in.")) {
                          act({ action: "reject_student", student_id: s.id }, s.name + " rejected.");
                        }
                      }}
                      className="flex-1 py-2 rounded-xl text-sm font-semibold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition disabled:opacity-50">
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : resets.length === 0 ? (
          <div className="text-center py-16 bg-white border border-dashed border-gray-200 rounded-2xl">
            <p className="text-gray-400">No password reset requests.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {resets.map((r) => (
              <div key={r.id} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-bold text-navy">{r.user?.name || r.name || "Unknown"}</p>
                      <span className={"text-xs px-2 py-0.5 rounded-full font-medium " + (r.role === "teacher" ? "bg-blue-50 text-blue-700" : "bg-green-50 text-green-700")}>
                        {r.role}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">They typed: {r.identifier}</p>
                    <div className="mt-2 bg-yellow-50 border border-yellow-200 rounded-lg p-2 text-xs text-yellow-800">
                      <p className="font-semibold mb-0.5">On file (check these before giving a password)</p>
                      <p>Email: {r.user?.email || "-"}</p>
                      {r.role === "student" && <p>Phone: {r.user?.phone || "-"}</p>}
                      {r.role === "student" && <p>District: {r.user?.district || "-"}</p>}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Contact number they gave: <b>{r.phone || "not given"}</b>
                    </p>
                    {r.note && <p className="text-xs text-gray-500 mt-1">Note: {r.note}</p>}
                  </div>
                  <p className="text-xs text-gray-400 flex-shrink-0">{new Date(r.created_at).toLocaleString()}</p>
                </div>

                <div className="flex gap-2 mb-2">
                  <input
                    className="input-field text-sm flex-1"
                    placeholder="New temporary password"
                    value={passwords[r.id] || ""}
                    onChange={(e) => setPasswords({ ...passwords, [r.id]: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setPasswords({ ...passwords, [r.id]: randomPassword() })}
                    className="px-3 rounded-lg text-xs font-medium border border-gray-300 text-gray-600 hover:border-navy">
                    Generate
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    disabled={busy || (passwords[r.id] || "").length < 6}
                    onClick={async () => {
                      const pw = passwords[r.id] || "";
                      const who = r.user?.name || r.name || "user";
                      const ok = await act({ action: "resolve_reset", request_id: r.id, new_password: pw }, "");
                      if (ok) {
                        setIssued({ name: who, password: pw });
                        setPasswords({ ...passwords, [r.id]: "" });
                      }
                    }}
                    className="flex-1 py-2 rounded-xl text-sm font-semibold text-white bg-navy hover:bg-blue-900 transition disabled:opacity-40">
                    Set password
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Reject this request?")) {
                        act({ action: "reject_reset", request_id: r.id }, "Request rejected.");
                      }
                    }}
                    className="flex-1 py-2 rounded-xl text-sm font-semibold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition disabled:opacity-50">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}