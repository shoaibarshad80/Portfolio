// ─────────────────────────────────────────────────────────────────────────────
// RETRIEVAL — lightweight BM25 search over the portfolio knowledge chunks.
//
// Zero dependencies, pure JS → runs inside the Vercel serverless function.
// The corpus is small (~40-60 chunks), so the index builds in <1ms; retrieval
// is a simple inverted scan. Good enough to pick the right project/FAQ for
// a recruiter's question — and it never hallucinates because it only RANKS
// chunks, it never writes content.
//
// Scoring per query token t (expanded with the synonym map at 0.45 weight):
//   idf(t) · ( tf·(k1+1) / (tf + k1·(1-b+b·len/avg)) )  — BM25 on the body
//   + headBoost · BM25 over title+keywords             — names matter most
//   + exact phrase bonus when the full query appears verbatim
// ─────────────────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "at", "by",
  "for", "with", "about", "into", "to", "of", "on", "in", "is", "are", "was",
  "were", "be", "been", "being", "do", "does", "did", "have", "has", "had",
  "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us", "them",
  "my", "your", "his", "their", "our", "this", "that", "these", "those",
  "can", "could", "will", "would", "shall", "should", "may", "might", "must",
  "what", "which", "who", "whom", "whose", "how", "why", "where", "tell",
  "give", "show", "let", "know", "want", "would", "like", "please", "hi",
  "hello", "hey", "much", "many", "any", "some", "more", "most", "also",
  "just", "so", "than", "too", "very", "there", "here", "get", "got",
]);

// Query expansion — domain synonyms for the portfolio vocabulary.
const SYNONYMS = {
  cgpa: ["gpa", "grade", "grades", "score", "academics", "academic"],
  gpa: ["cgpa", "grades", "score"],
  hire: ["hiring", "recruit", "recruiting", "opportunity", "opportunities", "available", "availability", "job"],
  hiring: ["hire", "recruit", "available", "opportunity", "job"],
  contact: ["email", "phone", "whatsapp", "reach", "touch", "linkedin", "message"],
  email: ["mail", "gmail", "contact"],
  phone: ["whatsapp", "call", "mobile", "number"],
  whatsapp: ["phone", "call", "contact"],
  reach: ["contact", "email", "phone", "whatsapp"],
  projects: ["project", "apps", "application", "applications", "built", "portfolio", "work", "case", "studies", "study"],
  project: ["projects", "apps", "application", "case", "study"],
  app: ["application", "projects"],
  skills: ["skill", "stack", "technologies", "tech", "tools", "languages", "frameworks", "capable"],
  skill: ["skills", "stack", "technologies", "tools"],
  stack: ["skills", "technologies", "tech"],
  technologies: ["tech", "skills", "stack", "tools"],
  database: ["databases", "sql", "db", "mssql", "oracle", "supabase", "firebase"],
  databases: ["database", "sql", "db", "mssql", "oracle"],
  sql: ["database", "mssql", "server", "oracle"],
  java: ["swing", "desktop"],
  desktop: ["java", "swing", "application"],
  swing: ["java", "desktop"],
  voice: ["speech", "recognition", "commands"],
  speech: ["voice", "recognition"],
  school: ["sms", "management", "system"],
  sms: ["school", "management", "system"],
  ecommerce: ["e-commerce", "eshop", "shop", "store", "farooq", "commerce"],
  shop: ["eshop", "e-commerce", "store", "cart"],
  eshop: ["e-commerce", "shop", "store", "cart"],
  finance: ["expense", "expenses", "budget", "money", "spendsmart", "tracker"],
  budget: ["expense", "expenses", "finance", "spendsmart"],
  expense: ["expenses", "finance", "budget", "spendsmart"],
  spendsmart: ["finance", "expense", "expenses", "budget", "tracker", "voice"],
  farooq: ["agencies", "ecommerce", "medical", "supply", "client"],
  agencies: ["farooq", "medical", "supply"],
  medical: ["farooq", "agencies", "supply", "healthcare"],
  intern: ["internship", "experience", "worked", "developer", "hub"],
  internship: ["intern", "experience", "worked", "developer", "hub"],
  experience: ["worked", "intern", "internship", "employment", "background"],
  university: ["education", "college", "riphah", "degree", "study", "student"],
  education: ["university", "college", "degree", "riphah", "study", "cgpa"],
  riphah: ["university", "education", "islamabad"],
  study: ["studies", "education", "university", "student"],
  certification: ["certifications", "certificate", "certificates", "cisco", "credentials", "certified"],
  certifications: ["certification", "certificate", "certificates", "cisco", "credentials"],
  cisco: ["certificate", "certification", "certifications"],
  certificate: ["certification", "certifications", "cisco"],
  resume: ["cv"],
  cv: ["resume"],
  location: ["based", "city", "country", "live", "lives", "islamabad", "pakistan", "where"],
  where: ["location", "based", "city", "country", "live", "lives"],
  remote: ["relocation", "onsite", "worldwide", "online"],
  price: ["cost", "budget", "charge", "rate"],
  cost: ["price", "budget", "charge"],
  performance: ["fast", "optimization", "speed", "metrics"],
  fast: ["performance", "speed"],
  frontend: ["react", "ui", "interface", "web"],
  backend: ["node", "api", "server", "express"],
  fullstack: ["full-stack", "full", "stack", "web"],
  "full-stack": ["fullstack", "full", "stack"],
  responsive: ["mobile", "breakpoints", "adaptive"],
  website: ["site", "web", "portfolio", "landing"],
  chatbot: ["assistant", "ai", "bot", "rag"],
  ai: ["chatbot", "assistant", "bot", "llm", "rag"],
  rag: ["retrieval", "augmented", "generation", "knowledge", "chatbot"],
};

const K1 = 1.4;
const B = 0.72;
const HEAD_BOOST = 2.6;   // title + keyword matches weigh far more than body hits
const SYN_WEIGHT = 0.45;  // synonym hits are hints, not proof
const PHRASE_BONUS = 0.9; // verbatim query found in chunk text

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.#+]+|[.#+]+$/g, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function expand(tokens) {
  const out = [];
  for (const t of tokens) {
    out.push({ token: t, weight: 1 });
    const syn = SYNONYMS[t];
    if (syn) for (const s of syn) out.push({ token: s, weight: SYN_WEIGHT });
  }
  // dedupe by token, keep max weight
  const best = new Map();
  for (const { token, weight } of out) {
    const cur = best.get(token);
    if (!cur || weight > cur) best.set(token, weight);
  }
  return [...best].map(([token, weight]) => ({ token, weight }));
}

// ── Index ────────────────────────────────────────────────────────────────────
export function buildIndex(chunks) {
  const docs = chunks.map((c) => {
    const body = tokenize(c.text);
    const head = tokenize(`${c.title} ${c.keywords || ""}`);
    const counts = (tokens) => {
      const m = new Map();
      for (const t of tokens) m.set(t, (m.get(t) || 0) + 1);
      return m;
    };
    return {
      chunk: c,
      bodyCounts: counts(body),
      headCounts: counts(head),
      bodyLen: body.length || 1,
      headLen: head.length || 1,
      normText: String(c.text).toLowerCase(),
    };
  });

  const N = docs.length || 1;
  const avgBody = docs.reduce((s, d) => s + d.bodyLen, 0) / N;
  const avgHead = docs.reduce((s, d) => s + d.headLen, 0) / N;

  // document frequency per token (body + head union)
  const df = new Map();
  for (const d of docs) {
    const seen = new Set([...d.bodyCounts.keys(), ...d.headCounts.keys()]);
    for (const t of seen) df.set(t, (df.get(t) || 0) + 1);
  }

  const idf = (t) => {
    const n = df.get(t) || 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
  };

  return { docs, avgBody, avgHead, idf };
}

// ── Retrieval ────────────────────────────────────────────────────────────────
// Returns the top-K chunks, core chunks always prepended, plus a deduped
// source label list for the UI.
export function retrieve(query, index, { k = 8, minScore = 0.16 } = {}) {
  const q = String(query || "").toLowerCase().trim();
  const tokens = expand(tokenize(q));
  const phrase = q.replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();

  const scored = index.docs.map((d) => {
    let score = 0;
    for (const { token, weight } of tokens) {
      const idf = index.idf(token);
      if (idf <= 0) continue;
      const btf = d.bodyCounts.get(token) || 0;
      const htf = d.headCounts.get(token) || 0;
      if (btf > 0) {
        score += weight * idf * ((btf * (K1 + 1)) / (btf + K1 * (1 - B + B * (d.bodyLen / index.avgBody))));
      }
      if (htf > 0) {
        score += HEAD_BOOST * weight * idf * ((htf * (K1 + 1)) / (htf + K1 * (1 - B + B * (d.headLen / index.avgHead))));
      }
    }
    if (phrase.length > 10 && d.normText.includes(phrase)) score += PHRASE_BONUS;
    return { chunk: d.chunk, score: score * (d.chunk.weight || 1) };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((s) => s.score >= minScore).slice(0, k);

  const core = index.docs.map((d) => d.chunk).filter((c) => c.core);
  const picked = [...core];
  for (const { chunk } of top) {
    if (!picked.some((c) => c.id === chunk.id)) picked.push(chunk);
  }

  const sources = [];
  for (const c of picked) {
    if (!sources.includes(c.section)) sources.push(c.section);
  }
  return { chunks: picked, sources: sources.slice(0, 5), scores: top.map((t) => ({ id: t.chunk.id, score: +t.score.toFixed(3) })) };
}

// ── Prompt formatting ────────────────────────────────────────────────────────
const MAX_CHUNK_CHARS = 900;

export function formatContext({ chunks }) {
  const core = chunks.filter((c) => c.core);
  const rest = chunks.filter((c) => !c.core);
  const fmt = (c) => {
    let text = String(c.text).trim();
    if (text.length > MAX_CHUNK_CHARS) text = `${text.slice(0, MAX_CHUNK_CHARS).replace(/\s+\S*$/, "")}…`;
    return `[${c.section}] ${c.title}\n${text}`;
  };
  const block = (title, list) =>
    list.length ? `### ${title}\n${list.map((c) => `${fmt(c)}`).join("\n\n")}\n` : "";
  return `${block("CORE FACTS — always true", core)}${block("RETRIEVED KNOWLEDGE — ranked most relevant to the user's message", rest)}`;
}
