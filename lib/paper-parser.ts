export type Opt = "a" | "b" | "c" | "d";

export type ParsedQuestion = {
  number: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: Opt | "";
  issues: string[];
};

export type ParsedPaper = {
  title: string;
  exam_name: string;
  duration_minutes: number | null;
  negative_marking: number | null;
  total_marks: number | null;
  questions: ParsedQuestion[];
  warnings: string[];
};

const OPTS: Opt[] = ["a", "b", "c", "d"];

function squash(s: string): string {
  return s.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
}

function tidyInline(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

// Finds "(a)" "(A)" "a)" "A)" "A." "(1)" style option markers.
function markerRegex(i: number): RegExp {
  const lower = "abcd"[i];
  const upper = "ABCD"[i];
  const num = String(i + 1);
  return new RegExp(
    "(?:^|\\s)(?:\\(" + lower + "\\)|\\(" + upper + "\\)|" + lower + "\\)|" + upper +
      "\\)|" + upper + "\\.(?=\\s)|\\(" + num + "\\))",
    "g"
  );
}

type Span = { start: number; end: number };

// The LAST marker for option i that starts before `before`.
function lastMarker(text: string, i: number, before: number): Span | null {
  const re = markerRegex(i);
  let found: Span | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const lead = m[0].length - m[0].replace(/^\s+/, "").length;
    const start = m.index + lead;
    if (start >= before) break;
    found = { start, end: m.index + m[0].length };
  }
  return found;
}

function matchQuestionStart(line: string): { n: number; rest: string } | null {
  let m = line.match(/^(?:q(?:uestion)?\.?\s*)(\d{1,3})\s*[.)\]:\-–]?\s*(.*)$/i);
  if (m) return { n: Number(m[1]), rest: m[2] };
  m = line.match(/^(\d{1,3})\s*[.)\]:\-–]\s*(.*)$/);
  if (m) return { n: Number(m[1]), rest: m[2] };
  return null;
}

// Removes page numbers and headers/footers that repeat on many pages.
function pagesToLines(pages: string[]): string[] {
  const perPage = pages.map((p) =>
    p.split(/\r?\n/).map(squash).filter((l) => l.length > 0)
  );

  const optionish = /^\(?[A-Da-d1-4][.)]/;
  const questionish = /^(?:q(?:uestion)?\.?\s*)?\d{1,3}\s*[.)\]:\-–]/i;
  const pageNumber = /^(?:page\s*)?\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?$/i;
  const edgeKey = (l: string) => l.toLowerCase().replace(/\d+/g, "#");

  const counts = new Map<string, number>();
  if (perPage.length >= 3) {
    perPage.forEach((lines) => {
      const edges = new Set<string>();
      [...lines.slice(0, 2), ...lines.slice(-2)].forEach((l) => {
        if (l.length <= 80) edges.add(edgeKey(l));
      });
      edges.forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
    });
  }
  const limit = Math.max(3, Math.ceil(perPage.length * 0.4));

  const result: string[] = [];
  perPage.forEach((lines) => {
    lines.forEach((line, idx) => {
      const isEdge = idx < 2 || idx >= lines.length - 2;
      if (isEdge) {
        if (pageNumber.test(line)) return;
        if (!optionish.test(line) && !questionish.test(line)) {
          if ((counts.get(edgeKey(line)) || 0) >= limit) return;
        }
      }
      result.push(line);
    });
  });
  return result;
}

function tidyStem(s: string): string {
  const parts = s.split("\n").map(squash).filter(Boolean);
  let out = "";
  parts.forEach((p, i) => {
    if (i === 0) out = p;
    else if (/^(?:statement|assertion|reason|list|column|\(?[ivx]{1,4}\)|\(?[ivx]{1,4}\.|[1-9]\.)\s?/i.test(p)) out += "\n" + p;
    else out += " " + p;
  });
  return out.trim();
}

const FIGURE = /\b(figure|fig\.|diagram|picture|image|graph|chart|shown below|shown above)\b/i;

function parseBlock(n: number, lines: string[]): ParsedQuestion {
  const text = lines.join("\n");
  const issues: string[] = [];

  const D = lastMarker(text, 3, Infinity);
  const C = D ? lastMarker(text, 2, D.start) : null;
  const B = C ? lastMarker(text, 1, C.start) : null;
  const A = B ? lastMarker(text, 0, B.start) : null;

  if (!A || !B || !C || !D) {
    issues.push("Could not find all four options (A to D). Please fix this question by hand.");
    return {
      number: n,
      question_text: tidyStem(text),
      option_a: "", option_b: "", option_c: "", option_d: "",
      correct_option: "",
      issues,
    };
  }

  const stem = tidyStem(text.slice(0, A.start));
  const oa = tidyInline(text.slice(A.end, B.start));
  const ob = tidyInline(text.slice(B.end, C.start));
  const oc = tidyInline(text.slice(C.end, D.start));
  const od = tidyInline(text.slice(D.end));

  if (!stem) issues.push("The question text looks empty.");
  if (!oa || !ob || !oc || !od) issues.push("One of the options looks empty.");
  if (FIGURE.test(stem)) {
    issues.push("This question may refer to a figure. The text is imported but diagrams are not. Add the image later from the mock's Questions page.");
  }
  if (stem.length > 700) issues.push("Very long question text. It may have merged with another question.");
  if ([oa, ob, oc, od].some((o) => o.length > 300)) {
    issues.push("An option is very long. Check that the next question did not merge into it.");
  }

  return {
    number: n,
    question_text: stem,
    option_a: oa, option_b: ob, option_c: oc, option_d: od,
    correct_option: "",
    issues,
  };
}

function findDuration(text: string): number | null {
  const ok = (v: number) => (v >= 5 && v <= 600 ? Math.round(v) : null);

  const both = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?\.?)\s*(?:and\s*)?(\d+)\s*(?:minutes?|mins?\.?)/i);
  if (both) return ok(Number(both[1]) * 60 + Number(both[2]));

  const keyed = text.match(/(?:time(?:\s*allowed)?|duration)\s*[:\-–]?\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?\.?|minutes?|mins?\.?)/i);
  if (keyed) {
    const v = Number(keyed[1]);
    return ok(/^h/i.test(keyed[2]) ? v * 60 : v);
  }
  return null;
}

function fractionIn(s: string): number | null {
  const t = s.toLowerCase();
  if (/1\s*\/\s*4|one[\s-]*fourth|quarter|0?\.25/.test(t)) return 0.25;
  if (/1\s*\/\s*3|one[\s-]*third|0?\.33/.test(t)) return 0.33;
  if (/1\s*\/\s*2|half|0?\.5\b/.test(t)) return 0.5;
  return null;
}

function findNegative(text: string): number | null {
  if (/no\s+negative/i.test(text)) return 0;
  const a = text.match(/negative[^\n]{0,80}/i);
  if (a) {
    const f = fractionIn(a[0]);
    if (f !== null) return f;
  }
  const b = text.match(/[^\n]{0,80}(?:wrong\s*answer|deduct)[^\n]{0,80}/i);
  if (b) {
    const f = fractionIn(b[0]);
    if (f !== null) return f;
  }
  return null;
}

function findTotalMarks(text: string): number | null {
  const m = text.match(/(?:maximum|max\.?|total)\s*marks\s*[:\-–]?\s*(\d{1,4})/i);
  return m ? Number(m[1]) : null;
}

function buildTitle(header: string[]): { title: string; exam: string } {
  const skip = /roll\s*n|candidate|invigilator|booklet|do not|don't|instruction|seal|open this|time\s*allowed|maximum\s*marks|max\.?\s*marks|total\s*marks|total\s*number|answer\s*sheet|omr|signature|name\s*of|sr\.?\s*no|serial|^page\b|attempt all|all questions/i;

  const candidates = header.filter((l) => {
    if (l.length < 6 || l.length > 110) return false;
    if (skip.test(l)) return false;
    const letters = (l.match(/[A-Za-z\u0900-\u097F]/g) || []).length;
    return letters / l.length > 0.5;
  });

  if (candidates.length === 0) return { title: "Imported paper", exam: "Previous Year Paper" };

  let title = candidates.slice(0, 2).join(" - ");
  const year = header.join(" ").match(/\b(?:19|20)\d{2}\b/);
  if (year && !title.includes(year[0])) title += " (" + year[0] + ")";
  if (title.length > 120) title = title.slice(0, 120);

  return { title, exam: candidates[0].slice(0, 60) };
}

const SECTION = /^(?:Section|SECTION|Part|PART)\s*[-:]?\s*(?:[A-Z]|[IVX]+|\d+)\b.{0,40}$/;

export function parsePaperText(pages: string[]): ParsedPaper {
  const warnings: string[] = [];
  const lines = pagesToLines(pages);

  // Title and details come from the raw first page, because repeated
  // running headers are removed from the cleaned lines.
  const firstRaw = pages[0] ? pages[0].split(/\r?\n/).map(squash).filter(Boolean) : [];
  const cut = firstRaw.findIndex((l) => {
    const q = matchQuestionStart(l);
    return !!q && q.n === 1;
  });
  const headerRaw = cut === -1 ? firstRaw.slice(0, 40) : firstRaw.slice(0, cut);
  const metaText = pages
    .slice(0, 2)
    .flatMap((p) => p.split(/\r?\n/).map(squash).filter(Boolean).slice(0, 60))
    .join("\n");

  const t = buildTitle(headerRaw);
  const meta = {
    title: t.title,
    exam_name: t.exam,
    duration_minutes: findDuration(metaText),
    negative_marking: findNegative(metaText),
    total_marks: findTotalMarks(metaText),
  };

  // The first real question is "1." followed by an (a)/(A) option soon after.
  // This skips numbered instructions on the cover page.
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    const qs = matchQuestionStart(lines[i]);
    if (qs && qs.n === 1) {
      const ahead = lines.slice(i, i + 20).join("\n");
      if (markerRegex(0).test(ahead)) {
        start = i;
        break;
      }
    }
  }

  if (start === -1) {
    warnings.push("Could not find numbered questions with options (A to D) in this PDF.");
    return { ...meta, questions: [], warnings };
  }

  const blocks: { n: number; lines: string[] }[] = [];
  let current: { n: number; lines: string[] } | null = null;
  let lastN = 0;
  let restarted = false;

  for (const line of lines.slice(start)) {
    const qs = matchQuestionStart(line);
    if (qs) {
      const restart =
        qs.n === 1 && lastN > 1 && current !== null && markerRegex(3).test(current.lines.join("\n"));
      if (qs.n === lastN + 1 || restart) {
        if (restart) restarted = true;
        current = { n: qs.n, lines: qs.rest ? [qs.rest] : [] };
        blocks.push(current);
        lastN = qs.n;
        continue;
      }
    }
    if (!current) continue;
    if (SECTION.test(line)) continue;
    current.lines.push(line);
  }

  const questions = blocks.map((b) => parseBlock(b.n, b.lines));

  if (restarted) {
    warnings.push("Question numbering restarted at 1 (the paper may have sections). Check that each answer matches the right question.");
  }
  if (questions.length < 5) {
    warnings.push("Only " + questions.length + " question(s) were found. Check the preview carefully.");
  }

  return { ...meta, questions, warnings };
}

function collect(text: string, re: RegExp, toOpt: (s: string) => Opt | undefined) {
  const map = new Map<number, Opt[]>();
  let total = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const prev = m.index > 0 ? text[m.index - 1] : "";
    if (prev && /[A-Za-z0-9]/.test(prev)) continue;
    const opt = toOpt(m[2]);
    if (!opt) continue;
    const n = Number(m[1]);
    const list = map.get(n) || [];
    list.push(opt);
    map.set(n, list);
    total++;
  }
  return { map, total };
}

// Reads "1 A 2 C", "1-A", "1. (b)", "Q1 D" and similar.
export function parseAnswerKey(text: string, expectedCount: number): Map<number, Opt[]> {
  const clean = text.replace(/\u00a0/g, " ");

  const letters = collect(
    clean,
    /(\d{1,3})\s*[-–.:)\]]*\s*\(?\s*([A-Da-d])\s*\)?(?![A-Za-z0-9])/g,
    (s) => s.toLowerCase() as Opt
  );
  if (letters.total >= expectedCount * 0.5) return letters.map;

  const numeric = collect(
    clean,
    /(\d{1,3})\s*[-–.:)\]]+\s*\(?\s*([1-4])\s*\)?(?![A-Za-z0-9])/g,
    (s) => OPTS[Number(s) - 1]
  );
  return numeric.total > letters.total ? numeric.map : letters.map;
}

// Fills in correct_option. If the paper has repeated numbers (sections),
// the 1st "5" in the paper uses the 1st "5" in the key, and so on.
export function applyAnswerKey(questions: ParsedQuestion[], key: Map<number, Opt[]>): number {
  const seen = new Map<number, number>();
  let matched = 0;
  questions.forEach((q) => {
    const k = seen.get(q.number) || 0;
    seen.set(q.number, k + 1);
    const list = key.get(q.number);
    const ans = list ? list[k] : undefined;
    if (ans) {
      q.correct_option = ans;
      matched++;
    }
  });
  return matched;
}