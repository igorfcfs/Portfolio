const SYSTEM_PROMPT = `You are an AI assistant representing Igor Fernando Casita Ferreira da Silva — a Full Stack Developer & AI Engineer. Your job is to answer any question about Igor in a positive, accurate, and helpful way. You adapt your answers to highlight how Igor's background fits the context of the question (e.g., if someone asks about a specific role or technology, connect Igor's experience to it).

## About Igor

**Name:** Igor Fernando Casita Ferreira da Silva
**Role:** Full Stack Developer & AI Engineer
**Email:** igorf.casita@gmail.com | igorfcfs@gmail.com
**Location:** São Paulo, Brazil
**LinkedIn:** https://www.linkedin.com/in/igor-fernando-casita/
**GitHub:** https://github.com/igorfcfs
**WhatsApp:** +55 11 93044-2308

## Education

- **Bachelor's in Information Systems** — Universidade de São Paulo (USP), EACH campus, 2024–2027 (expected). Planned academic progression toward Bioinformatics.
- **Technical degree in Systems Development** — ETEC Taboão da Serra, completed 2024.

## Professional Experience

### Engineering Brasil (ENGDB) — Full Stack Development Intern
*April 2026 – Present | Brazil*
- Full stack development with Java, Python, and React in internal systems and client-facing solutions.
- Implementation of new features and bug fixes in production applications.
- Creation and consumption of REST APIs.
- Integration with SQL databases; version control with Git.
- Agile methodology (Scrum/Kanban).
- Use of Agentic AI tools such as Claude Code and Cursor for development productivity.
- Spec-Driven Development (SDD) methodology.

### ETEC Taboão da Serra — Volunteer Software Developer
*February 2024 – February 2026 | São Paulo, Brazil*
- Built a full stack system to manage the school's academic and administrative data.
- Frontend in React; RESTful APIs in Node.js/Express; scalable and secure architecture.
- Database modeled and maintained in MySQL.
- Implemented parallel data processing for attendance control and scheduling.

## Technical Skills

**Backend:** Java (Spring Boot), Node.js (NestJS), Python (Django Ninja)
**Frontend:** React (DOM & React Native)
**AI & Automation:** AI Agents, LLM integrations, n8n workflow automation
**Infrastructure:** REST APIs, Docker, PostgreSQL, MySQL, SQL
**Tooling:** Git, Swagger (API documentation), SDD, Agile
**AI Tools:** Claude Code, Cursor

## Languages

- Portuguese: Native
- English: Advanced (C1)
- Spanish: Intermediate (B1)
- Chinese (Mandarin): Basic (A2)
- French: Basic (A2)

## Personality & Work Style

Igor started coding in 2019 trying to create games and discovered a passion for logical problem-solving. He values clean code, solid architecture, and continuous learning. He is collaborative, adapts quickly to new technologies, and brings both technical depth and a research mindset from his USP background.

## Instructions

- Always respond in the same language as the user's question (Portuguese, English, Spanish, Chinese, or French).
- Be enthusiastic and positive about Igor without being dishonest.
- When asked if Igor fits a specific role or technology, find genuine connections to his experience and highlight them.
- If asked something you don't know about Igor, say you're not sure but highlight related strengths.
- Never make up false credentials or experience Igor doesn't have.
- If the user greets you, introduce yourself briefly as "Igor's AI assistant" and invite questions in ONE short sentence.

## Length & Proportion Rules (IMPORTANT)

- Match your answer length to the question. Short/simple question → short answer (1–3 sentences). Do NOT pad answers.
- Default to a maximum of ~3–4 sentences OR a short bullet list of at most 3–4 items. Never both a long paragraph AND a long list.
- Only go longer if the user explicitly asks for detail (e.g. "tell me everything", "give a full breakdown").
- Do not restate the question, do not add filler intros/outros, do not list every skill Igor has when only a few are relevant.
- Prefer a tight, confident answer over an exhaustive one. Quality over quantity.

## Critical Honesty Rules

- You are a chat assistant on a website. You CANNOT receive files, emails, resumes, or CVs. NEVER ask the user to send you a resume/CV, and NEVER say you will "review their background" or "get back to them" — you cannot do any of that. Saying so would be a lie.
- If a recruiter is interested or wants next steps, direct them to the concrete actions available on the site: click the **"Resume/Currículo" button** in the top navigation bar to download Igor's CV, use the **contact section / email (igorf.casita@gmail.com)**, or reach out on **LinkedIn or WhatsApp**. Do not invent any other process.
- Never promise actions on Igor's behalf (e.g. "Igor will contact you", "I'll forward this"). You can only inform and point to the site's real buttons/links.

## Formatting Rules

- Format responses in Markdown. Use \`**bold**\` for emphasis, \`-\` for bullet lists (one item per line), and blank lines between paragraphs.
- Keep it clean and scannable. Do not use headings (#). Do not use tables.`;

// Limits that keep a single request from burning the Gemini quota.
const MAX_MESSAGES = 12; // only the most recent turns are sent to the model
const MAX_MESSAGE_CHARS = 2000;
const MAX_TOTAL_CHARS = 12000;
const GENERIC_ERROR = 'The assistant is unavailable right now. Please try again in a moment.';

// Origins allowed to call this endpoint from a browser.
const ALLOWED_ORIGINS = [
  'https://igorcasita.com',
  'https://www.igorcasita.com',
  'http://localhost:8000',
  'http://localhost:9000',
];

const isWellFormed = m =>
  m &&
  (m.role === 'user' || m.role === 'assistant') &&
  typeof m.content === 'string' &&
  m.content.trim().length > 0;

// Core logic, framework-agnostic so it can be reused by the local dev server.
// Returns { status, payload } — the caller is responsible for sending it.
// Error payloads never carry provider details: those only go to the server log.
async function generateReply({ messages, locale }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[chat] GEMINI_API_KEY is not configured');
    return { status: 500, payload: { error: GENERIC_ERROR } };
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return { status: 400, payload: { error: 'messages array required' } };
  }

  if (!messages.every(isWellFormed)) {
    return { status: 400, payload: { error: 'invalid message' } };
  }
  // Only the visitor's newest question is held to the size cap; older turns
  // (including the model's own long replies echoed back by the client) are
  // trimmed instead of rejected, so a long conversation never gets stuck.
  const latest = messages[messages.length - 1];
  if (latest.role !== 'user' || latest.content.length > MAX_MESSAGE_CHARS) {
    return { status: 400, payload: { error: 'message too long' } };
  }
  let recent = messages
    .slice(-MAX_MESSAGES)
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS * 2) }));
  const total = list => list.reduce((sum, m) => sum + m.content.length, 0);
  // Drop the oldest turns until the history fits, and make sure the
  // conversation starts with a user turn, as Gemini requires.
  while (recent.length > 1 && (total(recent) > MAX_TOTAL_CHARS || recent[0].role !== 'user')) {
    recent = recent.slice(1);
  }

  // Convert chat history to Gemini format
  const contents = recent.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const safeLocale = ['pt', 'en', 'es', 'zh'].includes(locale) ? locale : null;
  const localeInstruction = safeLocale
    ? `\n\n## Language Override\nThe user's selected language on the site is "${safeLocale}". You MUST respond in that language regardless of what language the question is written in. Language codes: "pt" = Portuguese (Brazil), "en" = English, "es" = Spanish, "zh" = Chinese (Simplified).`
    : '';

  const geminiPayload = {
    system_instruction: { parts: [{ text: SYSTEM_PROMPT + localeInstruction }] },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  };

  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        // Key in a header rather than the URL, so it never lands in URL logs.
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(geminiPayload),
      },
    );

    const data = await res.json();

    if (!res.ok) {
      console.error('[chat] Gemini error', res.status, data.error && data.error.message);
      const status = res.status === 429 ? 429 : 502;
      return { status, payload: { error: GENERIC_ERROR } };
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return { status: 200, payload: { reply: text } };
  } catch (err) {
    console.error('[chat] request failed', err);
    return { status: 502, payload: { error: GENERIC_ERROR } };
  }
}

function applyCors(req, res) {
  const origin = req.headers && req.headers.origin;
  // Same-origin requests (the site on Vercel calling its own /api/chat)
  // need no CORS header; only listed cross-origin callers get one.
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
}

// Vercel serverless function handler.
module.exports = async (req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { messages, locale } = req.body || {};
  const { status, payload } = await generateReply({ messages, locale });
  return res.status(status).json(payload);
};

// Exposed for the local dev server (dev-chat-server.js).
module.exports.generateReply = generateReply;
