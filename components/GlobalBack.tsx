"use client";

import { usePathname, useRouter } from "next/navigation";

type Target = { href: string; label: string } | null;

function targetFor(path: string): Target {
  // No back button on the home page, on exams, or on pages that have their own flow.
  if (path === "/") return null;
  if (path.startsWith("/exam/")) return null;
  if (/^\/free\/[^/]+$/.test(path)) return null; // the free exam itself
  if (path === "/login" || path === "/signup" || path === "/forgot-password") return null;
  if (path === "/teacher/import-paper") return null; // has its own bottom bar

  if (path === "/teacher/dashboard" || path === "/student/dashboard" || path === "/admin/dashboard") {
    return { href: "/", label: "Home" };
  }
  if (path.startsWith("/teacher/")) return { href: "/teacher/dashboard", label: "Dashboard" };
  if (path.startsWith("/student/")) return { href: "/student/dashboard", label: "Dashboard" };
  if (path.startsWith("/admin/")) return { href: "/admin/dashboard", label: "Dashboard" };
  if (path.startsWith("/leaderboard/") || path.startsWith("/result/")) {
    return { href: "/student/dashboard", label: "Dashboard" };
  }
  if (path.startsWith("/free/")) return { href: "/free", label: "Free mocks" };
  if (path === "/free") return { href: "/", label: "Home" };
  return { href: "/", label: "Home" };
}

export default function GlobalBack() {
  const pathname = usePathname();
  const router = useRouter();
  const target = targetFor(pathname || "/");
  if (!target) return null;

  return (
    <button
      onClick={() => router.push(target.href)}
      className="no-print fixed bottom-4 left-4 z-30 flex items-center gap-1.5 rounded-full bg-[#0F766E] text-white text-sm font-semibold pl-3 pr-4 py-2.5 shadow-lg hover:bg-[#0B5E58] active:scale-95 transition"
      aria-label={"Back to " + target.label}
    >
      <span aria-hidden="true">&larr;</span>
      {target.label}
    </button>
  );
}