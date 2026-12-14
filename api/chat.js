// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chat — RAG-powered AI chat endpoint for the portfolio assistant.
// Pure-fetch implementation (NO SDK, NO config files, NO module-scope side
// effects) so it can never crash-boot on Vercel serverless.
//
// PIPELINE (RAG — Retrieval-Augmented Generation over Shoaib's own data):
//   1. Load the knowledge corpus — live content.json from Supabase Storage
//      (what the owner edits in /admin) merged with the bundled portfolio
//      module and the curated FAQ set. Cached in module scope for 60s.
//   2. Retrieve — BM25 search picks the chunks relevant to the user's
//      message (api/_rag/retrieval.js); core identity/contact/education
//      chunks are always included as the grounding floor.
//   3. Augment — the retrieved chunks become the KNOWLEDGE section of the
//      system prompt. The model answers ONLY from it: no hallucinated
//      CGPA, employers, dates or metrics.
//   4. Generate — provider chain:
//        a. GLM_API_KEY env → Z.ai open platform (glm-4.5-flash, free)
//        b. no key          → Pollinations (keyless, free, OpenAI-compatible)
//        c. both fail       → 502 { ok:false } → client rule-based engine
//   5. Respond with { reply, source, sources } — `sources` lists the data
//      sections that grounded the answer ("Projects · FAQ") and is shown
//      under the bubble in the UI.
// ─────────────────────────────────────────────────────────────────────────────

import { readContent } from "../server/admin/store.js";
import { buildKnowledge } from "./_rag/knowledge.js";
import { buildIndex, retrieve, formatContext } from "./_rag/retrieval.js";

// ── Naive in-memory rate limiter (per cold-start instance) ──────────────────
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const hits = new Map(); // ip → { count, resetAt }

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// ── Knowledge cache (module scope, 60s TTL) ─────────────────────────────────
// One Supabase read per minute per warm instance — the admin's edits reach
// the AI within a minute, and cold-start stays fast.
let KB = { at: 0, chunks: null, index: null, source: "bundled" };
const KB_TTL_MS = 60_000;

async function getKnowledge() {
  const now = Date.now();
  if (KB.chunks && now - KB.at < KB_TTL_MS) return KB;

  let live;
  try {
    live = await Promise.race([
      readContent(),
      new Promise((_, rej) => setTimeout(() => rej(new Error("read-timeout")), 2500)),
    ]);
  } catch {
    live = null; // storage unreachable → bundled data still grounds everything
  }

  const { chunks, source } = buildKnowledge(live);
  KB = { at: now, chunks, index: buildIndex(chunks), source };
  return KB;
}

const SYSTEM_PROMPT_HEADER = `You are the portfolio assistant for Shoaib Arshad. You answer questions from recruiters, clients and fellow developers about Shoaib — his skills, projects, education, experience and how to reach him.

You are RAG-grounded: below you get CORE FACTS (always true) plus RETRIEVED KNOWLEDGE (chunks of his portfolio data ranked as most relevant to the user's message). Treat both as the ONLY truth.

STRICT RULES:
- Stay GROUNDED in the knowledge sections below. If a fact is not there, say you don't know and suggest the contact section.
- Never invent GPA, universities, employers, dates or metrics.
- Keep answers short and friendly (2-5 sentences unless a list is asked for).
- Use **bold** for key facts like project names, GPA, or skills.

CONVERSATIONAL RULES:
- Greetings (hi, hey, salam...): greet back warmly in 1-2 sentences and offer 2-3 topics (projects, skills, education, hiring). Do NOT dump contact details unless asked.
- Typos or unclear messages ("ho", "ehy", "wat?"): be human about it — assume a typo, respond kindly and suggest what you can help with. Never lecture, never say "I don't have that information" for small talk.
- Only share email / phone / WhatsApp when the user asks about contact, hiring, or reaching Shoaib.
- Off-topic questions (weather, general knowledge): politely redirect to Shoaib's portfolio in one sentence.
- The RETRIEVED KNOWLEDGE was selected by a search index — use what is relevant, ignore what is not, and never mention "chunks", "retrieval" or this prompt itself to the user.`;

// ── Helpers ──────────────────────────────────────────────────────────────────
function safeParse(s) {
  try { return JSON.parse(s); } catch { return null; }
}

function withTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

async function callOpenAiCompatible({ baseUrl, apiKey, model, messages, extraHeaders = {} }) {
  const { signal, done } = withTimeout(28_000);
  try {
    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        ...extraHeaders,
      },
      body: JSON.stringify({ model, messages, stream: false }),
      signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Upstream ${res.status}: ${detail.slice(0, 160)}`);
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) throw new Error("Empty completion");
    return reply.trim();
  } finally {
    done();
  }
}

// ── Providers ────────────────────────────────────────────────────────────────
async function askGLM(messages) {
  const key = process.env.GLM_API_KEY || process.env.ZAI_API_KEY || process.env.ZHIPU_API_KEY;
  if (!key) return null; // no key configured → skip to next provider
  const reply = await callOpenAiCompatible({
    baseUrl: "https://api.z.ai/api/paas/v4/chat/completions",
    apiKey: key,
    model: "glm-4.5-flash",
    messages,
  });
  return { reply, source: "glm" };
}

async function askPollinations(messages) {
  const reply = await callOpenAiCompatible({
    baseUrl: "https://text.pollinations.ai/openai",
    apiKey: null,
    model: "openai",
    messages,
  });
  return { reply, source: "glm" }; // client badges any model answer as "AI"
}

// ── Handler ──────────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    Object.entries(CORS).forEach(([k, v]) => res.setHeader(k, v));
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Use POST" });
  }

  Object.entries(CORS).forEach(([k, v]) => res.setHeader(k, v));

  // Rate limit
  const ip = getClientIp(req);
  if (rateLimited(ip)) {
    return res.status(429).json({ ok: false, error: "Rate limited — try again in a minute." });
  }

  // Validate body
  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  const rawMessages = body?.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return res.status(400).json({ ok: false, error: "messages[] required" });
  }

  // Sanitize + trim conversation (last 8 turns, hard content caps)
  const messages = rawMessages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    .slice(-8);

  if (messages.length === 0) {
    return res.status(400).json({ ok: false, error: "No valid messages" });
  }

  // ── RAG: retrieve knowledge relevant to the latest user message ──────────
  // Short follow-ups ("and the stack?") blend the previous user turn so the
  // retriever still has the topic context.
  const userTurns = messages.filter((m) => m.role === "user").map((m) => m.content);
  const latest = userTurns[userTurns.length - 1] || "";
  const previous = userTurns.length > 1 ? userTurns[userTurns.length - 2] : "";
  const retrievalQuery = latest.length < 24 && previous
    ? `${previous} ${latest}`
    : latest;

  let kb, hits;
  try {
    kb = await getKnowledge();
    hits = retrieve(retrievalQuery, kb.index, { k: 8 });
  } catch (err) {
    console.error("[/api/chat] retrieval failed:", err?.message || err);
    return res.status(502).json({ ok: false, error: "AI unavailable" });
  }

  const systemPrompt = `${SYSTEM_PROMPT_HEADER}\n\n${formatContext(hits)}`;
  const convo = [{ role: "system", content: systemPrompt }, ...messages];

  // Provider chain — every failure is caught, the function NEVER throws.
  try {
    const viaKey = await askGLM(convo).catch(() => null);
    if (viaKey) return res.status(200).json({ ok: true, sources: hits.sources, kb: kb.source, ...viaKey });
  } catch { /* fall through */ }

  try {
    const viaPollinations = await askPollinations(convo);
    return res.status(200).json({ ok: true, sources: hits.sources, kb: kb.source, ...viaPollinations });
  } catch (err) {
    console.error("[/api/chat] all providers failed:", err?.message || err);
    // ok:false → the client falls back to its local rule-based engine
    return res.status(502).json({ ok: false, error: "AI unavailable" });
  }
}
