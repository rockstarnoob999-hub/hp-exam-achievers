export type Opt = "a" | "b" | "c" | "d";

export type ParsedQuestion = {
  number: number;
  qid: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  question_text_hi: string;
  option_a_hi: string;
  option_b_hi: string;
  option_c_hi: string;
  option_d_hi: string;
  correct_option: Opt | "";
  issues: string[];
};

export type ParsedPaper = {
  title: string;
  exam_name: string;
  duration_minutes: number | null;
  negative_marking: number | null;
  total_marks: number | null;
  format: "bilingual" | "response-sheet" | "plain";
  questions: ParsedQuestion[];
  warnings: string[];
};

export type ParsedKey = {
  byQid: Map<string, Opt>;
  byNumber: Map<number, Opt[]>;
  dropped: number[];
  title: string | null;
};

const OPTS: Opt[] = ["a", "b", "c", "d"];
const DEVANAGARI = /[\u0900-\u097F]/;

// Lines that are only a website name or an "app download" banner
const NOISE_LINE: RegExp[] = [
  /^(?:www\.)?[a-z0-9-]+\.(?:com|in|org|net)$/i,
  /^download\b.{0,40}\bapp$/i,
];

// A line that starts with an option marker like (A) or A.
const MARKER_START = /^(?:\([A-Da-d1-4]\)|[A-Da-d][.)])(?:\s|$)/;

// "General Awareness 35" style section lines that sit after the last option
const TRAILING_HEADER = /^[A-Za-z][A-Za-z0-9+& \-]{2,40}\s\d{1,3}$/;

const FIGURE = /\b(figure|fig\.|diagram|picture|image|graph|chart|shown below|shown above)\b/i;

function squash(s: string): string {
  return s.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
}

function tidyInline(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function newQuestion(number: number, qid: string): ParsedQuestion {
  return {
    number,
    qid,
    question_text: "",
    option_a: "", option_b: "", option_c: "", option_d: "",
    question_text_hi: "",
    option_a_hi: "", option_b_hi: "", option_c_hi: "", option_d_hi: "",
    correct_option: "",
    issues: [],
  };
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

type Split = { stem: string; opts: string[] };

function splitOptions(text: string): Split | null {
  const D = lastMarker(text, 3, Infinity);
  const C = D ? lastMarker(text, 2, D.start) : null;
  const B = C ? lastMarker(text, 1, C.start) : null;
  const A = B ? lastMarker(text, 0, B.start) : null;
  if (!A || !B || !C || !D) return null;
  return {
    stem: text.slice(0, A.start),
    opts: [
      tidyInline(text.slice(A.end, B.start)),
      tidyInline(text.slice(B.end, C.start)),
      tidyInline(text.slice(C.end, D.start)),
      tidyInline(text.slice(D.end)),
    ],
  };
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

function stripTrailingJunk(lines: string[]): string[] {
  const out = [...lines];
  while (out.length > 1) {
    const last = out[out.length - 1];
    if (MARKER_START.test(last)) break;
    if (TRAILING_HEADER.test(last)) out.pop();
    else break;
  }
  return out;
}

function buildIssues(stem: string, opts: string[]): string[] {
  const issues: string[] = [];
  if (!stem) issues.push("The question text looks empty.");
  if (opts.some((o) => !o)) issues.push("One of the options looks empty.");
  if (FIGURE.test(stem)) {
    issues.push("This question may refer to a figure. The text is imported but diagrams are not. Add the image later from the mock's Questions page.");
  }
  if (stem.length > 700) issues.push("Very long question text. It may have merged with another question.");
  if (opts.some((o) => o.length > 300)) {
    issues.push("An option is very long. Check that the next question did not merge into it.");
  }
  return issues;
}

function buildFromText(number: number, qid: string, text: string): ParsedQuestion {
  const q = newQuestion(number, qid);
  const sp = splitOptions(text);
  if (!sp) {
    q.question_text = tidyStem(text);
    q.issues.push("Could not find all four options (A to D). Please fix this question by hand.");
    return q;
  }
  q.question_text = tidyStem(sp.stem);
  q.option_a = sp.opts[0];
  q.option_b = sp.opts[1];
  q.option_c = sp.opts[2];
  q.option_d = sp.opts[3];
  q.issues = buildIssues(q.question_text, sp.opts);
  return q;
}

// Turns pages of text into clean lines.
// clean = true also removes page numbers and headers/footers that repeat on many pages.
function pagesToLines(pages: string[], clean: boolean): string[] {
  const perPage = pages.map((p) =>
    p.split(/\r?\n/).map(squash).filter((l) => l.length > 0)
  );

  const optionish = /^\(?[A-Da-d1-4][.)]/;
  const questionish = /^(?:q(?:uestion)?\.?\s*)?\d{1,3}\s*[.)\]:\-–]/i;
  const pageNumber = /^(?:page\s*)?\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?$/i;
  const edgeKey = (l: string) => l.toLowerCase().replace(/\d+/g, "#");

  const counts = new Map<string, number>();
  if (clean && perPage.length >= 3) {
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
      if (NOISE_LINE.some((re) => re.test(line))) return;
      if (clean) {
        const isEdge = idx < 2 || idx >= lines.length - 2;
        if (isEdge) {
          if (pageNumber.test(line)) return;
          if (!optionish.test(line) && !questionish.test(line)) {
            if ((counts.get(edgeKey(line)) || 0) >= limit) return;
          }
        }
      }
      result.push(line);
    });
  });
  return result;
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

function toMinutes(h: string, m: string, ap: string): number {
  let hh = Number(h) % 12;
  if (/^p/i.test(ap)) hh += 12;
  return hh * 60 + Number(m);
}

// "Shift 12:30 PM - 2:00 PM" gives 90
function findShiftMinutes(text: string): number | null {
  const m = text.match(/shift\s*[:\-–]?\s*(\d{1,2}):(\d{2})\s*([AP]M)\s*[-–]\s*(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!m) return null;
  const diff = toMinutes(m[4], m[5], m[6]) - toMinutes(m[1], m[2], m[3]);
  return diff >= 15 && diff <= 600 ? diff : null;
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

// ------------------------------------------------------------------
// Format 1: bilingual paper (QID_xxx_QLID_1 = English, QLID_2 = Hindi)
// ------------------------------------------------------------------
type Part = { number: number; raw: string; stem: string; opts: string[] | null };

function parseBilingual(pages: string[]): ParsedPaper {
  const warnings: string[] = [];
  const lines = pagesToLines(pages, false);

  type Blk = { qid: string; lang: number; lines: string[] };
  const blocks: Blk[] = [];
  let cur: Blk | null = null;
  const header: string[] = [];

  for (const line of lines) {
    const compact = line.replace(/\s+/g, "");
    const m = /^QID/i.test(compact) ? compact.match(/^QID_(\d+)_QLID_(\d+)$/i) : null;
    if (m) {
      cur = { qid: m[1], lang: Number(m[2]), lines: [] };
      blocks.push(cur);
      continue;
    }
    if (cur) cur.lines.push(line);
    else header.push(line);
  }

  function parsePart(b: Blk): Part {
    let text = stripTrailingJunk(b.lines).join("\n");
    let number = 0;
    const nm = text.match(/^\s*(\d{1,3})[\s.)]+/);
    if (nm) {
      number = Number(nm[1]);
      text = text.slice(nm[0].length);
    }
    const sp = splitOptions(text);
    return {
      number,
      raw: text,
      stem: sp ? tidyStem(sp.stem) : tidyStem(text),
      opts: sp ? sp.opts : null,
    };
  }

  const order: string[] = [];
  const group = new Map<string, { en?: Part; hi?: Part }>();
  blocks.forEach((b) => {
    if (!group.has(b.qid)) {
      group.set(b.qid, {});
      order.push(b.qid);
    }
    const g = group.get(b.qid)!;
    const part = parsePart(b);
    if (b.lang === 1 && !g.en) g.en = part;
    else if (b.lang !== 1 && !g.hi) g.hi = part;
  });

  const questions: ParsedQuestion[] = [];
  let hindiCount = 0;

  order.forEach((qid, idx) => {
    const g = group.get(qid)!;
    const en = g.en || g.hi;
    if (!en) return;
    const hi = g.en ? g.hi : undefined;

    const q = newQuestion(en.number || idx + 1, qid);
    q.question_text = en.stem;

    if (en.opts) {
      q.option_a = en.opts[0];
      q.option_b = en.opts[1];
      q.option_c = en.opts[2];
      q.option_d = en.opts[3];
      q.issues = buildIssues(q.question_text, en.opts);
    } else {
      q.issues.push("Could not find all four options (A to D). Please fix this question by hand.");
    }

    if (hi && DEVANAGARI.test(hi.raw)) {
      const same =
        hi.stem === en.stem &&
        !!hi.opts && !!en.opts &&
        hi.opts.every((o, i) => o === en.opts![i]);
      if (!same) {
        q.question_text_hi = hi.stem;
        if (hi.opts) {
          q.option_a_hi = hi.opts[0];
          q.option_b_hi = hi.opts[1];
          q.option_c_hi = hi.opts[2];
          q.option_d_hi = hi.opts[3];
        } else {
          q.issues.push("The Hindi options could not be read. Fill them in or clear the Hindi text.");
        }
        hindiCount++;
      }
    }
    questions.push(q);
  });

  if (questions.length === 0) {
    warnings.push("No questions were found in this PDF.");
  }
  if (hindiCount > 0) {
    warnings.push("Hindi was found for " + hindiCount + " question(s). Hindi text from PDFs can come out with broken letters, so check it in the preview.");
  }

  let name = (header.find((l) => l.length >= 3) || "").replace(/\s+\d{1,4}$/, "").trim();
  if (!name || name.length > 80) name = "Imported paper";

  return {
    title: name,
    exam_name: name,
    duration_minutes: null,
    negative_marking: null,
    total_marks: null,
    format: "bilingual",
    questions,
    warnings,
  };
}

// ------------------------------------------------------------------
// Format 2: candidate response sheet (Q.1 / Ans / Question Type / Chosen Option)
// The correct answer in these sheets is only shown in green colour,
// and "Chosen Option" is the CANDIDATE'S answer, so it is never used.
// ------------------------------------------------------------------
function parseResponseSheet(pages: string[]): ParsedPaper {
  const warnings: string[] = [];
  const lines = pagesToLines(pages, false);

  type Blk = { n: number; lines: string[] };
  const blocks: Blk[] = [];
  let cur: Blk | null = null;

  for (const line of lines) {
    if (/^section\s*[:\-–]/i.test(line)) {
      cur = null;
      continue;
    }
    const qs = line.match(/^Q\.\s*(\d{1,3})\s*(.*)$/i);
    if (qs) {
      cur = { n: Number(qs[1]), lines: qs[2] ? [qs[2]] : [] };
      blocks.push(cur);
      continue;
    }
    if (cur) cur.lines.push(line);
  }

  const questions = blocks.map((b) => {
    const metaAt = b.lines.findIndex((l) => /^Question Type\s*:/i.test(l));
    const body = metaAt === -1 ? b.lines : b.lines.slice(0, metaAt);
    const meta = metaAt === -1 ? "" : b.lines.slice(metaAt).join("\n");
    const content = body
      .map((l) => l.replace(/^Ans(?:\s+|$)/, ""))
      .filter((l) => l.length > 0);
    const qidMatch = meta.match(/Question ID\s*:\s*(\d+)/i);
    return buildFromText(b.n, qidMatch ? qidMatch[1] : "", content.join("\n"));
  });

  if (questions.length === 0) warnings.push("No questions were found in this PDF.");

  warnings.push(
    "This PDF is a candidate response sheet. Its correct answers are shown only in green colour, which cannot be read from the text, and the 'Chosen Option' lines are the candidate's own answers, not the right ones. Paste an answer key below, or choose each answer by hand."
  );

  const first = (pages[0] || "").split(/\r?\n/).map(squash).filter(Boolean);
  const idx = first.findIndex((l) => /^(assessment|subject)\s*name\b/i.test(l));
  let title = "";
  if (idx !== -1) {
    title = first[idx].replace(/^(assessment|subject)\s*name\s*[:\-]?\s*/i, "");
    const next = first[idx + 1] || "";
    if (next && !/^(application|roll|applicant|category|exam|shift|candidate|subject|pin|question|note|section)/i.test(next)) {
      title += " " + next;
    }
  }
  title = title.trim().slice(0, 120);
  if (!title) title = "Imported paper";

  return {
    title,
    exam_name: title.slice(0, 60),
    duration_minutes: findShiftMinutes(first.join("\n")),
    negative_marking: null,
    total_marks: null,
    format: "response-sheet",
    questions,
    warnings,
  };
}

// ------------------------------------------------------------------
// Format 3: ordinary question paper (1. question (a) (b) (c) (d))
// ------------------------------------------------------------------
function matchQuestionStart(line: string): { n: number; rest: string } | null {
  let m = line.match(/^(?:q(?:uestion)?\.?\s*)(\d{1,3})\s*[.)\]:\-–]?\s*(.*)$/i);
  if (m) return { n: Number(m[1]), rest: m[2] };
  m = line.match(/^(\d{1,3})\s*[.)\]:\-–]\s*(.*)$/);
  if (m) return { n: Number(m[1]), rest: m[2] };
  return null;
}

const SECTION_LABEL = /^section\s*[:\-–]/i;
const SECTION_OLD = /^(?:Section|SECTION|Part|PART)\s*[-:]?\s*(?:[A-Z]|[IVX]+|\d+)\b.{0,40}$/;

function parsePlain(pages: string[]): ParsedPaper {
  const warnings: string[] = [];
  const lines = pagesToLines(pages, true);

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
    return { ...meta, format: "plain", questions: [], warnings };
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
    if (SECTION_LABEL.test(line) || SECTION_OLD.test(line)) continue;
    current.lines.push(line);
  }

  const questions = blocks.map((b) => buildFromText(b.n, "", b.lines.join("\n")));

  if (restarted) {
    warnings.push("Question numbering restarted at 1 (the paper may have sections). Check that each answer matches the right question.");
  }
  if (questions.length < 5) {
    warnings.push("Only " + questions.length + " question(s) were found. Check the preview carefully.");
  }

  return { ...meta, format: "plain", questions, warnings };
}

export function parsePaperText(pages: string[]): ParsedPaper {
  const all = pages.join("\n");
  const qidCount = (all.match(/QID_\d+_QLID_\d+/g) || []).length;
  if (qidCount >= 4) return parseBilingual(pages);
  if (/Question Type\s*:\s*MCQ/i.test(all) && /Question ID\s*:\s*\d+/i.test(all)) {
    return parseResponseSheet(pages);
  }
  return parsePlain(pages);
}

// ------------------------------------------------------------------
// Answer keys
// ------------------------------------------------------------------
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

// Reads two kinds of keys:
//  1. Tables like "1  4410091677577  A  CORRECT OPTION" (matched by question ID)
//  2. Plain lists like "1-A 2-C 3-B" or "1 A 2 C" (matched by number)
export function parseAnswerKey(text: string, expectedCount: number): ParsedKey {
  const clean = text.replace(/\u00a0/g, " ");
  const flat = clean.replace(/\s+/g, " ");

  let title: string | null = null;
  const sn = clean.match(/Subject\s*Name[ \t]+([^\n]+)/i);
  if (sn) title = sn[1].trim().slice(0, 150) || null;

  const byQid = new Map<string, Opt>();
  const tableNumbers = new Map<number, Opt[]>();
  const dropped: number[] = [];

  const row = /(\d{1,3})\s+(\d{8,})\s*([A-Da-d])\s*CORRECT\s*OPTION/gi;
  let m: RegExpExecArray | null;
  while ((m = row.exec(flat)) !== null) {
    const letter = m[3].toLowerCase() as Opt;
    byQid.set(m[2], letter);
    const n = Number(m[1]);
    const list = tableNumbers.get(n) || [];
    list.push(letter);
    tableNumbers.set(n, list);
  }

  const drop = /(\d{1,3})\s+(\d{8,})\s*DROP/gi;
  while ((m = drop.exec(flat)) !== null) dropped.push(Number(m[1]));

  if (byQid.size > 0) {
    return { byQid, byNumber: tableNumbers, dropped, title };
  }

  const letters = collect(
    clean,
    /(\d{1,3})\s*[-–.:)\]]*\s*\(?\s*([A-Da-d])\s*\)?(?![A-Za-z0-9])/g,
    (s) => s.toLowerCase() as Opt
  );
  if (letters.total >= expectedCount * 0.5) {
    return { byQid, byNumber: letters.map, dropped, title };
  }

  const numeric = collect(
    clean,
    /(\d{1,3})\s*[-–.:)\]]+\s*\(?\s*([1-4])\s*\)?(?![A-Za-z0-9])/g,
    (s) => OPTS[Number(s) - 1]
  );
  return {
    byQid,
    byNumber: numeric.total > letters.total ? numeric.map : letters.map,
    dropped,
    title,
  };
}

// Fills in correct_option. Returns how many questions got an answer.
// If the key has question IDs and the paper has them too, only IDs are used.
// Otherwise numbers are used, and a repeated number (sections) is matched in order.
export function applyAnswerKey(questions: ParsedQuestion[], key: ParsedKey): number {
  const seen = new Map<number, number>();
  let matched = 0;
  questions.forEach((q) => {
    const k = seen.get(q.number) || 0;
    seen.set(q.number, k + 1);

    let ans: Opt | undefined;
    if (q.qid && key.byQid.size > 0) {
      ans = key.byQid.get(q.qid);
    } else {
      const list = key.byNumber.get(q.number);
      ans = list ? list[k] : undefined;
    }
    if (ans) {
      q.correct_option = ans;
      matched++;
    }
  });
  return matched;
}