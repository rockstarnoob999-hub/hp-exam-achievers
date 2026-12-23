"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthShell, { authInput, authLabel, authButton } from "@/components/AuthShell";

function ForgotForm() {
  const params = useSearchParams();
  const [role, setRole] = useState<"student" | "teacher">(
    params.get("role") === "teacher" ? "teacher" : "student"
  );
  const [identifier, setIdentifier] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, identifier, contact_phone: contactPhone, note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send your request.");
        return;
      }
      setMessage(data.message);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (message) {
    return (
      <AuthShell title="Request sent">
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-[#D5F2EC] text-[#0F766E] flex items-center justify-center mx-auto text-2xl mb-4">
            &#10003;
          </div>
          <p className="text-sm text-[#4B5563] leading-relaxed mb-6">{message}</p>
          <Link href={"/login?role=" + role} className={authButton + " block"}>
            Back to login
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Send a request to the admin. They will contact you to confirm it is you and give you a temporary password."
      footer={
        <Link href={"/login?role=" + role} className="font-semibold text-[#0F766E] hover:underline">
          Back to login
        </Link>
      }
    >
      <div className="flex rounded-xl bg-[#F3EBDC] p-1 gap-1 mb-5">
        {(["student", "teacher"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className={
              "flex-1 py-2 text-sm font-semibold rounded-lg capitalize transition " +
              (role === r ? "bg-white text-[#0F766E] shadow-sm" : "text-[#8A7A60] hover:text-[#0F766E]")
            }
          >
            {r}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={authLabel}>
            {role === "student" ? "Your registered email or phone" : "Your registered email"}
          </label>
          <input className={authInput} required maxLength={120} value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={role === "student" ? "Email or phone you used to sign up" : "Your teacher email"} />
        </div>

        <div>
          <label className={authLabel}>Phone number where we can reach you</label>
          <input className={authInput} type="tel" inputMode="numeric" maxLength={14}
            value={contactPhone} onChange={(e) => setContactPhone(e.target.value)}
            placeholder="10 digit mobile number" />
        </div>

        <div>
          <label className={authLabel}>Anything else we should know (optional)</label>
          <textarea className={authInput} rows={2} maxLength={300} value={note}
            onChange={(e) => setNote(e.target.value)} />
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Sending..." : "Send request"}
        </button>
      </form>
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotForm />
    </Suspense>
  );
}