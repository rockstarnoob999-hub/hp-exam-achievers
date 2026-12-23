import Link from "next/link";

export const authInput =
  "w-full rounded-xl border border-[#E4D9C6] bg-white px-4 py-3 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#14B8A6]/50 focus:border-[#0F766E] transition";

export const authLabel = "block text-xs font-medium text-[#6B5B45] mb-1.5";

export const authButton =
  "w-full py-3 rounded-xl font-semibold text-white bg-[#0F766E] hover:bg-[#0B5E58] transition disabled:opacity-60 disabled:cursor-not-allowed";

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F6F0E6] flex items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#14B8A6]/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-96 h-96 rounded-full bg-[#E9D8B8]/70 blur-3xl" />

      <div className="relative w-full max-w-md">
        <Link href="/" className="flex items-center justify-center gap-2 mb-6">
          <span className="w-9 h-9 rounded-xl bg-[#0F766E] text-white font-bold flex items-center justify-center">H</span>
          <span className="font-bold text-[#1F2937] text-lg">
            HP <span className="text-[#B7791F]">Exam Achievers</span>
          </span>
        </Link>

        <div className="bg-white/90 backdrop-blur rounded-3xl border border-[#E8DCC6] shadow-[0_20px_50px_-20px_rgba(15,118,110,0.25)] p-6 sm:p-8">
          <h1 className="text-xl font-bold text-[#1F2937]">{title}</h1>
          {subtitle && <p className="text-sm text-[#6B5B45] mt-1 mb-5">{subtitle}</p>}
          {!subtitle && <div className="mb-5" />}
          {children}
        </div>

        {footer && <div className="mt-5 text-center text-sm text-[#6B5B45]">{footer}</div>}

        <p className="mt-6 text-center text-xs text-[#9A8B72]">
          Need help? <a href="mailto:rulebreakers299@gmail.com" className="text-[#0F766E] hover:underline">rulebreakers299@gmail.com</a>
        </p>
      </div>
    </div>
  );
}