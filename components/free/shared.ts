export type Question = {
  id: string;
  question_text: string;
  question_text_hi?: string | null;
  image_url?: string | null;
  option_a: string; option_b: string; option_c: string; option_d: string;
  option_a_hi?: string | null; option_b_hi?: string | null;
  option_c_hi?: string | null; option_d_hi?: string | null;
  option_a_image?: string | null; option_b_image?: string | null;
  option_c_image?: string | null; option_d_image?: string | null;
  marks: number;
};

export type Resp = { selected?: string; marked?: boolean };

export type LayoutProps = {
  title: string;
  name: string;
  negative: number;
  questions: Question[];
  responses: Record<string, Resp>;
  secondsLeft: number;
  syncWarning: boolean;
  resumed: boolean;
  hideResumed: () => void;
  save: (questionId: string, selected: string | null, marked: boolean) => void;
  askSubmit: () => void;
};

export const OPTIONS = ["a", "b", "c", "d"] as const;

export function fmtTime(total: number) {
  const h = Math.floor(total / 3600).toString().padStart(2, "0");
  const m = Math.floor((total % 3600) / 60).toString().padStart(2, "0");
  const s = (total % 60).toString().padStart(2, "0");
  return h + ":" + m + ":" + s;
}

// Returns the Hindi text when Hindi is chosen and it exists, otherwise English.
export function pick(q: Question, field: string, hindi: boolean): string {
  const row = q as any;
  return (hindi && row[field + "_hi"]) || row[field] || "";
}
