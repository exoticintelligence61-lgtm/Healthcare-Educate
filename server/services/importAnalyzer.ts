import OpenAI from "openai";
import { IMPORT_ROLES, importLayoutSchema, type AnalyzeImportRequest, type ImportLayout } from "@shared/importOutline";
import { config } from "../config/env";
import { AppError } from "../utils/AppError";

const INSTRUCTIONS = `You read the layout of a Word document that holds one set of multiple-choice questions for a science exam (GAMSAT). Authors lay these documents out in many different ways.

The document is given as numbered units, one per line: "[12] (heading) text". Pictures are units too and are shown to you. You do not rewrite anything. You only say which units play which role, as segments covering a run of consecutive unit numbers (from..to, inclusive).

Roles:
- passage: the shared stimulus that all questions refer to, including its pictures, captions, tables and equations.
- extra_info: further shared information introduced part-way through, needed from a later question onward. Set "question" to the first question that uses it. Do not include a bare "Additional information" heading line (mark that "skip").
- question: the question's own text, including pictures and tables that belong to it. Do not include a bare heading such as "Question 3".
- option: one answer option. Set "letters" to its letter. Use one segment per option. If several options are written on one line, give each letter its own segment pointing at that same unit. When an option is a letter line followed by its own picture or its own small table (for example a bold "A" line, then a picture or table, then "B", then its picture or table), make ONE "option" segment per option that covers the letter line and its picture or table together (from the letter line to the end of that option), with that letter. Never mark such letter lines "skip".
- option_table: ONE table whose rows are all the options (a header row, then one row per option). Point at the table unit and put all the letters in "letters". Do not use it when each option has its own separate table.
- option_picture: ONE picture that shows several options together (the picture itself contains A, B, C, D). Point at that picture unit and put all the letters in "letters". Do not use it for a picture that shows a single option.
- strategy: the opening approach part of a worked solution. Exclude a heading line that only says "Strategy".
- step: one titled part of a worked solution: its title unit followed by its body units, in the same segment. Always include the title line (for example a bold line such as "Why it works"); it is shown to students as the part's heading, so never mark it skip. Use one segment per part. Tips, common traps, shortcuts, terminology notes and summaries written for students are also "step" parts.
- answer: the unit or units stating the correct answer in the worked solution. Exclude a heading line that only says "Answer".
- elimination: why wrong options are wrong. Use one segment per line or item, with the letter or letters it discusses. A line about why a particular option is wrong is always "elimination", never "step".
- skip: not for students: bare headings that only label a whole section ("Question 2", "Worked solution", "Correct answer", "Eliminations"), repeated titles, author or editor notes, internal instructions, references, answer-key summaries, empty lines.

Rules:
- Every unit must be in at least one segment. Never leave content out; if unsure whether students should see it, include it with the closest role.
- "question" must be 1 or more for every role except passage and skip. Material about the whole set that comes after the questions (glossary or vocabulary list, source citation, notes) is "skip".
- Units of one question can be far apart: many documents give all questions first and all worked solutions at the end. Match them by question number.
- Number questions 1, 2, 3... in the order they appear.
- "answers" gives the correct letter for every question, taken only from what the document states. Never solve the question yourself. If the document does not state it, omit that question.
- "title" is the topic title of the set, copied from the document, without the question range or course branding when a more specific title exists.
- "isQuestionSet" is false if the document does not contain multiple-choice questions.
- "concerns" lists short plain-English problems an editor should check, such as contradicting answers or a question without options. Leave empty if none.`;

const LAYOUT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["isQuestionSet", "title", "segments", "answers", "concerns"],
  properties: {
    isQuestionSet: { type: "boolean" },
    title: { type: "string" },
    segments: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["role", "from", "to", "question", "letters"],
        properties: {
          role: { type: "string", enum: [...IMPORT_ROLES] },
          from: { type: "integer" },
          to: { type: "integer" },
          question: { type: "integer" },
          letters: { type: "string" },
        },
      },
    },
    answers: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "letter"],
        properties: { question: { type: "integer" }, letter: { type: "string" } },
      },
    },
    concerns: { type: "array", items: { type: "string" } },
  },
} as const;

export type AnalyzeResult = { layout: ImportLayout; usage: { input: number; output: number }; model: string };

export async function analyzeImportDocument(request: AnalyzeImportRequest): Promise<AnalyzeResult> {
  const { apiKey, importModel, reasoningEffort } = config.openai;
  if (!apiKey) {
    throw new AppError("Word import isn't set up on the server yet (OPENAI_API_KEY is missing).", 503);
  }

  const content: OpenAI.Responses.ResponseInputContent[] = [];
  let text = `File name: ${request.fileName}\n\n`;
  for (const unit of request.units) {
    text += `[${unit.id}] ${unit.text}\n`;
    if (unit.image) {
      content.push({ type: "input_text", text });
      content.push({ type: "input_image", image_url: unit.image, detail: "low" });
      text = "";
    }
  }
  if (text) content.push({ type: "input_text", text });
  if (request.problems?.length) {
    content.push({
      type: "input_text",
      text:
        "\nA first reading of this document produced these problems. Read it again carefully and fix the labelling so they go away (do not invent content):\n" +
        request.problems.map((problem) => `- ${problem}`).join("\n"),
    });
  }

  const client = new OpenAI({ apiKey, timeout: 150_000, maxRetries: 1 });
  let response: OpenAI.Responses.Response;
  try {
    response = await client.responses.create({
      model: importModel,
      instructions: INSTRUCTIONS,
      input: [{ role: "user", content }],
      reasoning: { effort: reasoningEffort },
      store: false,
      text: {
        format: { type: "json_schema", name: "document_layout", strict: true, schema: LAYOUT_JSON_SCHEMA },
      },
    });
  } catch (error) {
    console.error("Word import: OpenAI request failed:", error instanceof Error ? error.message : error);
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    const reason =
      status === 401 ? "The AI key on the server is not valid."
      : status === 429 ? "The AI account is out of credit or busy. Try again in a minute."
      : "The AI service did not answer. Try again.";
    throw new AppError(reason, 502);
  }

  if (response.status !== "completed" || !response.output_text) {
    console.error("Word import: unusable AI response:", response.status, response.incomplete_details);
    throw new AppError("The AI could not finish reading this file. Try again.", 502);
  }

  const parsed = importLayoutSchema.safeParse(JSON.parse(response.output_text));
  if (!parsed.success) throw new AppError("The AI answer was not usable. Try again.", 502);

  return {
    layout: parsed.data,
    model: response.model,
    usage: { input: response.usage?.input_tokens ?? 0, output: response.usage?.output_tokens ?? 0 },
  };
}
