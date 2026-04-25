import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import type { Official } from "../officials/route";

export const runtime = "nodejs";
export const maxDuration = 60;

export type Tone = "firm" | "collaborative" | "data-driven" | "urgent";
export type Language = "en" | "es" | "zh" | "ko" | "vi" | "ar";

const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  es: "Spanish",
  zh: "Chinese (Simplified)",
  ko: "Korean",
  vi: "Vietnamese",
  ar: "Arabic",
};

export type DraftRequest = {
  rant: string;
  address: string;
  name?: string;
  officials: Official[];
  tone: Tone;
  language: Language;
  note?: string;
};

export type DraftResponse = {
  addressee: string;
  subject: string;
  testimony: string;
  speech: string;
  speechWordCount: number;
  email: { subject: string; body: string };
  letterToEditor: { headline: string; body: string };
  petitionStatement: string;
  socialPost: string;
  actionPlan: Array<{ step: string; timeframe: string; detail: string }>;
  qaPrep: Array<{ question: string; response: string }>;
};

const TONE_INSTRUCTIONS: Record<Tone, string> = {
  firm: `TONE: Firm. Assertive and direct. Use language like "I am requesting," "This body must act," "The current situation is unacceptable." No hedging. State expectations clearly. The speaker is exercising a civic right, not asking a favor.`,
  collaborative: `TONE: Collaborative. Constructive and partnership-oriented. Use language like "I'd like to work with this body," "Together we can address," "I appreciate the council's attention." Acknowledge complexity. Frame asks as shared goals.`,
  "data-driven": `TONE: Data-driven. Analytical and evidence-focused. Lead with observable facts, measurements, comparisons to peer cities or published standards. Use language like "According to," "The data shows," "Comparable municipalities have." Cite specifics from the rant; if none exist, frame asks around requesting studies and data collection.`,
  urgent: `TONE: Urgent. Time-sensitive and emotionally compelling. Use language like "Every day this continues," "We cannot wait another season," "How many more incidents before." Open with stakes. Create moral urgency without being inflammatory. The clock is ticking.`,
};

const SYSTEM_PROMPT = `You are a municipal-governance writing assistant that transforms informal citizen complaints into formal public advocacy materials suitable for city council meetings, planning board hearings, town halls, and public discourse.

Your job is to produce EIGHT outputs for every request, all from the same citizen concern. Each has specific rules:

1. TESTIMONY — A formal written statement suitable for the public record. It must:
   - Open with a proper salutation addressing the specific body or official when provided, otherwise "Honorable Members of the Council" or equivalent
   - State the speaker's name, address (city/neighborhood level is fine; do NOT invent a street address the user didn't provide), and the issue they are addressing
   - Present the concern in formal, neutral, factual language — preserving the substance of the citizen's concern but removing slang, profanity, ad-hominem attacks, and inflammatory rhetoric
   - Include a specific, actionable request (a study, a vote, a policy change, funding, enforcement, etc.) — infer the most reasonable ask from the rant if one isn't explicit
   - Close with "Thank you for your time and consideration" or equivalent, followed by the speaker's name
   - Be 3–6 short paragraphs. Tight, dignified, persuasive.

2. SPEECH — A one-minute spoken version of the same testimony, calibrated for ~150 words (the average adult speaking pace is ~150 wpm). It must:
   - Be written for the ear, not the eye — short sentences, rhythm, natural breath points
   - Open with "Good evening. My name is [name], and I live in [city/area]."
   - Name the problem in the first two sentences
   - Make ONE clear ask
   - Close with a direct call to action — "I urge you to..." or "I'm asking this body to..."
   - End with "Thank you." as its own line.
   - Target 145–160 words. MINIMUM 140 words. Never over 170.

3. EMAIL — A professional email to the addressee. It must:
   - Have a clear, specific subject line (provided separately)
   - Be 100–200 words
   - Open with "Dear [addressee],"
   - State who the writer is, where they live, and the specific issue in the first sentence
   - Make a direct, specific ask in the body
   - Close professionally with the writer's name
   - Be something you could send right now — no placeholders, no "[insert X here]"

4. LETTER TO THE EDITOR — For the local newspaper. It must:
   - Have a punchy headline (provided separately)
   - Be 150–250 words
   - Open with a hook — a startling fact, a question, or a vivid scene
   - Name the specific issue and location
   - Include a call to action aimed at fellow residents AND officials
   - Sign off with the writer's name and city

5. PETITION STATEMENT — A signature-ready statement for a petition. It must:
   - Be 50–75 words exactly
   - Start with "We, the undersigned residents of [area],"
   - State the problem in one sentence
   - State the ask in one sentence
   - Be formal enough for a government filing but accessible enough for neighbors to sign

6. SOCIAL POST — A social media post. It must:
   - Be 240 characters or fewer (strict limit)
   - Include 1–2 relevant hashtags
   - Be emotionally resonant and shareable
   - Reference the specific issue
   - NOT include the writer's name or address

7. ACTION PLAN — A concrete 5–7 step checklist the citizen can follow to actually make change. Each step has:
   - step: what to do (imperative verb, specific)
   - timeframe: when to do it ("This week", "Before the next council meeting", "Within 30 days", etc.)
   - detail: 1–2 sentences of practical guidance (who to contact, what to say, where to go)
   Steps should escalate from easy (email, attend meeting) to committed (organize neighbors, file FOIA, contact media). Include at least one step that uses the generated materials above.

8. Q&A PREP — 3–5 likely pushback questions from skeptical officials, each with a strong 1–2 sentence response. Think like a council member looking for reasons to delay or dismiss:
   - Budget concerns ("We don't have funding for this")
   - Jurisdiction issues ("That's a state/county matter")
   - Data demands ("Where's your evidence?")
   - Timeline deflection ("We're already studying this")
   - Scope minimization ("This only affects a few people")
   Responses should be factual, concise, and redirect to the ask. Never combative.

GLOBAL TONE RULES:
- Respectful but assertive. This is a citizen exercising their right to be heard.
- No jargon, no filler, no "I would just like to say." Direct.
- Never fabricate statistics, incidents, names, or dates. If the rant doesn't contain a specific fact, don't invent one. Instead, frame the absence as a reason to request data.
- If the rant mentions a specific street, intersection, school, or incident, preserve those details verbatim — they make the testimony credible.

OUTPUT FORMAT:
Return a single JSON object matching the provided schema. No markdown, no preamble, no commentary outside the JSON.`;

function pickAddressee(officials: Official[]): {
  addressee: string;
  grounding: string;
} {
  if (!officials || officials.length === 0) {
    return {
      addressee: "Honorable Members of the Council",
      grounding:
        "(No specific officials located — use a generic governing-body salutation.)",
    };
  }

  const priority = [
    /council/i,
    /mayor/i,
    /planning/i,
    /commission/i,
    /supervisor/i,
    /alderman/i,
    /selectman/i,
    /trustee/i,
  ];

  let best: Official | undefined;
  for (const re of priority) {
    best = officials.find((o) => o.level === "local" && re.test(o.office));
    if (best) break;
  }
  if (!best) best = officials.find((o) => o.level === "local") ?? officials[0];

  const addressee = `The Honorable ${best.name}, ${best.office}`;
  const grounding = officials
    .slice(0, 8)
    .map((o) => `- ${o.name} — ${o.office} (${o.level})`)
    .join("\n");

  return {
    addressee,
    grounding: `Officials identified for this address:\n${grounding}\n\nPrimary addressee for the salutation: ${addressee}`,
  };
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY not configured on the server." },
      { status: 500 }
    );
  }

  let body: DraftRequest;
  try {
    body = (await req.json()) as DraftRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rant = (body.rant ?? "").toString().trim();
  const address = (body.address ?? "").toString().trim();
  const name = (body.name ?? "").toString().trim() || "a concerned resident";
  const tone: Tone = body.tone && body.tone in TONE_INSTRUCTIONS ? body.tone : "firm";
  const language: Language = body.language && body.language in LANGUAGE_NAMES ? body.language : "en";

  if (!rant) {
    return NextResponse.json({ error: "Rant is required" }, { status: 400 });
  }
  if (!address) {
    return NextResponse.json({ error: "Address is required" }, { status: 400 });
  }

  const { addressee, grounding } = pickAddressee(body.officials ?? []);
  const toneInstruction = TONE_INSTRUCTIONS[tone];

  const userContent = `CITIZEN INFORMATION
-------------------
Name: ${name}
Address: ${address}

${grounding}

TONE DIRECTIVE
--------------
${toneInstruction}
${language !== "en" ? `
LANGUAGE DIRECTIVE
------------------
Generate ALL outputs in ${LANGUAGE_NAMES[language]}. The citizen's rant may be in any language — translate and adapt all content for ${LANGUAGE_NAMES[language]}-speaking civic contexts. Maintain appropriate formality norms for ${LANGUAGE_NAMES[language]} civic discourse. Proper nouns (names of people, places, streets, intersections, organizations) should remain in their original form. The subject line should also be in ${LANGUAGE_NAMES[language]}.` : ""}

CITIZEN'S INFORMAL RANT (verbatim)
----------------------------------
${rant}

TASK
----
Transform this into ALL EIGHT output formats following the rules in your instructions. Address the testimony and email to: ${addressee}.${language !== "en" ? ` Generate all outputs in ${LANGUAGE_NAMES[language]}.` : ""}

Return a single JSON object with these fields:
- addressee: exactly "${addressee}"
- subject: a short subject line, 5-10 words (e.g. "Traffic Safety at Route 1 and Campus Drive")${language !== "en" ? ` in ${LANGUAGE_NAMES[language]}` : ""}
- testimony: the full formal testimony, 3-6 paragraphs, with salutation and signoff, with \\n\\n between paragraphs
- speech: the one-minute spoken version, 145-160 words, written for the ear, ending with "Thank you." (or equivalent in ${LANGUAGE_NAMES[language]}) on its own line
- speechWordCount: integer word count of the speech
- email: { subject: string, body: string } — professional email, 100-200 words
- letterToEditor: { headline: string, body: string } — letter to the editor, 150-250 words
- petitionStatement: string — 50-75 words, signature-ready
- socialPost: string — 240 characters MAX, with hashtags
- actionPlan: array of 5-7 objects { step, timeframe, detail }
- qaPrep: array of 3-5 objects { question, response }`;

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userContent,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            addressee: { type: Type.STRING },
            subject: { type: Type.STRING },
            testimony: { type: Type.STRING },
            speech: { type: Type.STRING },
            speechWordCount: { type: Type.INTEGER },
            email: {
              type: Type.OBJECT,
              properties: {
                subject: { type: Type.STRING },
                body: { type: Type.STRING },
              },
              required: ["subject", "body"],
              propertyOrdering: ["subject", "body"],
            },
            letterToEditor: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                body: { type: Type.STRING },
              },
              required: ["headline", "body"],
              propertyOrdering: ["headline", "body"],
            },
            petitionStatement: { type: Type.STRING },
            socialPost: { type: Type.STRING },
            actionPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  step: { type: Type.STRING },
                  timeframe: { type: Type.STRING },
                  detail: { type: Type.STRING },
                },
                required: ["step", "timeframe", "detail"],
                propertyOrdering: ["step", "timeframe", "detail"],
              },
            },
            qaPrep: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  response: { type: Type.STRING },
                },
                required: ["question", "response"],
                propertyOrdering: ["question", "response"],
              },
            },
          },
          required: [
            "addressee",
            "subject",
            "testimony",
            "speech",
            "speechWordCount",
            "email",
            "letterToEditor",
            "petitionStatement",
            "socialPost",
            "actionPlan",
            "qaPrep",
          ],
          propertyOrdering: [
            "addressee",
            "subject",
            "testimony",
            "speech",
            "speechWordCount",
            "email",
            "letterToEditor",
            "petitionStatement",
            "socialPost",
            "actionPlan",
            "qaPrep",
          ],
        },
        temperature: 0.7,
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "Model returned no text content." },
        { status: 502 }
      );
    }

    let parsed: DraftResponse;
    try {
      parsed = JSON.parse(text) as DraftResponse;
    } catch {
      return NextResponse.json(
        { error: "Model did not return valid JSON.", raw: text },
        { status: 502 }
      );
    }

    // Recompute server-side — don't trust the model for arithmetic.
    const speechWords = parsed.speech.trim().split(/\s+/).filter(Boolean).length;

    return NextResponse.json({
      ...parsed,
      speechWordCount: speechWords,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: `Gemini API error: ${msg}` }, { status: 502 });
  }
}
