import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSession } from "@/lib/auth";

// Removes characters that Postgres cannot store (null bytes, stray control
// characters, broken half-pairs of emoji/Unicode) and trims the text.
function clean(s: string): string {
  return s
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? clean(v.trim().slice(0, max)).trim() : "";
}

export async function POST(req: NextRequest) {
  const session = getSession(req);
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const title = str(body.title, 150);
  const examName = str(body.exam_name, 100);
  const accessPassword = str(body.access_password, 60);
  const instructions = str(body.instructions, 2000);
  const duration = Math.round(Number(body.duration_minutes));
  const negative = Number(body.negative_marking || 0);
  const marksPer = Number(body.marks_per_question || 1);
  const addToBank = body.add_to_bank === true;
  const bankSubject = str(body.bank_subject, 60);

  if (!title) return NextResponse.json({ error: "Please enter a title." }, { status: 400 });
  if (!accessPassword) return NextResponse.json({ error: "Please set a test password." }, { status: 400 });
  if (!Number.isFinite(duration) || duration < 1 || duration > 600) {
    return NextResponse.json({ error: "Duration must be between 1 and 600 minutes." }, { status: 400 });
  }
  if (!Number.isFinite(negative) || negative < 0 || negative > 10) {
    return NextResponse.json({ error: "Negative marking must be between 0 and 10." }, { status: 400 });
  }
  if (!Number.isFinite(marksPer) || marksPer <= 0 || marksPer > 50) {
    return NextResponse.json({ error: "Marks per question must be between 0 and 50." }, { status: 400 });
  }
  if (addToBank && !bankSubject) {
    return NextResponse.json({ error: "Choose a subject for the question bank." }, { status: 400 });
  }

  const raw = Array.isArray(body.questions) ? body.questions : [];
  if (raw.length < 1 || raw.length > 300) {
    return NextResponse.json({ error: "A mock needs between 1 and 300 questions." }, { status: 400 });
  }

  const questions: {
    question_text: string;
    option_a: string; option_b: string; option_c: string; option_d: string;
    question_text_hi: string | null;
    option_a_hi: string | null; option_b_hi: string | null;
    option_c_hi: string | null; option_d_hi: string | null;
    correct_option: string;
  }[] = [];

  for (let i = 0; i < raw.length; i++) {
    const q = raw[i] || {};
    const item = {
      question_text: str(q.question_text, 3000),
      option_a: str(q.option_a, 1000),
      option_b: str(q.option_b, 1000),
      option_c: str(q.option_c, 1000),
      option_d: str(q.option_d, 1000),
      question_text_hi: str(q.question_text_hi, 3000) || null,
      option_a_hi: str(q.option_a_hi, 1000) || null,
      option_b_hi: str(q.option_b_hi, 1000) || null,
      option_c_hi: str(q.option_c_hi, 1000) || null,
      option_d_hi: str(q.option_d_hi, 1000) || null,
      correct_option: typeof q.correct_option === "string" ? q.correct_option : "",
    };
    if (
      !item.question_text || !item.option_a || !item.option_b || !item.option_c || !item.option_d ||
      !["a", "b", "c", "d"].includes(item.correct_option)
    ) {
      return NextResponse.json(
        { error: "Question " + (i + 1) + " is incomplete. It needs text, four options and an answer." },
        { status: 400 }
      );
    }
    questions.push(item);
  }

  const totalMarks = Number((questions.length * marksPer).toFixed(2));

  const { data: mock, error: mockError } = await supabaseAdmin
    .from("mocks")
    .insert({
      teacher_id: session.id,
      title,
      exam_name: examName || null,
      duration_minutes: duration,
      negative_marking: negative,
      total_marks: totalMarks,
      access_password: accessPassword,
      instructions: instructions || null,
      is_published: true,
      randomize_questions: false,
      show_result_immediately: true,
      show_correct_answers: true,
      leaderboard_enabled: true,
    })
    .select()
    .single();

  if (mockError || !mock) {
    console.error("paper import: mock insert failed:", mockError?.message);
    return NextResponse.json(
      { error: "Could not create the mock: " + String(mockError?.message || "unknown error").slice(0, 250) },
      { status: 500 }
    );
  }

  const questionRows = questions.map((q, i) => ({
    mock_id: mock.id,
    question_text: q.question_text,
    option_a: q.option_a,
    option_b: q.option_b,
    option_c: q.option_c,
    option_d: q.option_d,
    question_text_hi: q.question_text_hi,
    option_a_hi: q.option_a_hi,
    option_b_hi: q.option_b_hi,
    option_c_hi: q.option_c_hi,
    option_d_hi: q.option_d_hi,
    correct_option: q.correct_option,
    marks: marksPer,
    order_index: i,
  }));

  for (let i = 0; i < questionRows.length; i += 100) {
    const { error } = await supabaseAdmin.from("questions").insert(questionRows.slice(i, i + 100));
    if (error) {
      console.error("paper import: question insert failed:", error.message, error.details, error.hint);
      const { error: delError } = await supabaseAdmin.from("mocks").delete().eq("id", mock.id);
      const detail = String(error.message || "unknown error").slice(0, 250);
      return NextResponse.json(
        {
          error:
            "Could not save the questions. Database says: " + detail + ". " +
            (delError
              ? "An empty mock may be left on your dashboard. Please delete it."
              : "Nothing was created."),
        },
        { status: 500 }
      );
    }
  }

  let bankAdded = 0;
  let bankError = "";
  if (addToBank) {
    const bankRows = questions.map((q) => ({
      teacher_id: session.id,
      subject: bankSubject,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      question_text_hi: q.question_text_hi,
      option_a_hi: q.option_a_hi,
      option_b_hi: q.option_b_hi,
      option_c_hi: q.option_c_hi,
      option_d_hi: q.option_d_hi,
      correct_option: q.correct_option,
      marks: marksPer,
      difficulty: "medium",
    }));
    for (let i = 0; i < bankRows.length; i += 100) {
      const { error } = await supabaseAdmin.from("question_bank").insert(bankRows.slice(i, i + 100));
      if (error) {
        console.error("paper import: bank insert failed:", error.message);
        bankError =
          "The mock was created, but the questions could not be added to the question bank: " +
          String(error.message || "").slice(0, 200);
        break;
      }
      bankAdded += Math.min(100, bankRows.length - i);
    }
  }

  return NextResponse.json({
    ok: true,
    mock_id: mock.id,
    questions_added: questions.length,
    bank_added: bankAdded,
    bank_error: bankError || undefined,
  });
}