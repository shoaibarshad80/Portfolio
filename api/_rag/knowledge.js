// ─────────────────────────────────────────────────────────────────────────────
// KNOWLEDGE — turns the portfolio data into RAG chunks for /api/chat.
//
// "My data" = three sources, merged:
//   1. LIVE admin content (content.json read from Supabase Storage via
//      server/admin/store.js) — what the owner edits in /admin right now.
//   2. The bundled src/data/portfolio.js module — the build-time fallback so
//      the assistant still knows everything if Storage is unreachable.
//   3. The curated FAQ corpus in src/data/portfolioKnowledge.js — polished
//      human-written answers that get retrieved verbatim when relevant.
//
// Chunk shape: { id, section, title, text, keywords?, core?, weight? }
//   core:true   → always injected into the system prompt (identity, contact,
//                 education, catalog) — the non-negotiable grounding floor.
//   weight      → score multiplier (FAQs are hand-curated, slight boost).
// ─────────────────────────────────────────────────────────────────────────────

import { content as bundledContent } from "../../src/data/portfolio.js";
import { portfolioKnowledge } from "../../src/data/portfolioKnowledge.js";

const cap = (s, n) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, "")}…` : t;
};

export function buildKnowledge(liveContent) {
  // Live CMS content wins; bundled module is the offline fallback.
  const c = liveContent && liveContent.personal ? liveContent : bundledContent;
  const p = c.personal || {};
  const skills = c.skills || {};
  const projects = Array.isArray(c.projects) ? c.projects : [];
  const experience = Array.isArray(c.experience) ? c.experience : [];
  const journey = Array.isArray(c.journey) ? c.journey : [];

  const chunks = [];

  // ── core: identity ──────────────────────────────────────────────────────────
  chunks.push({
    id: "core-identity",
    section: "Profile",
    title: "Identity",
    core: true,
    text: `Name: ${p.name}. Title: ${p.title}. Location: ${p.location} (open to remote worldwide). ${cap(p.bio, 400)} Currently available: ${p.available ? "YES — for internships, freelance projects and junior full-time roles." : "not right now."}`,
  });

  // ── core: contact + hiring ──────────────────────────────────────────────────
  chunks.push({
    id: "core-contact",
    section: "Contact",
    title: "Contact & hiring",
    core: true,
    text: `Email: ${p.email}. Phone/WhatsApp: +92 ${p.phone}. LinkedIn: ${p.linkedin}. GitHub: ${p.github}. Shoaib is looking for: internships, freelance projects, and junior full-time roles. For hiring inquiries point to the Contact section, ${p.email}, or WhatsApp +92 ${p.phone}.`,
  });

  // ── core: education (CGPA is a headline fact) ───────────────────────────────
  chunks.push({
    id: "core-education",
    section: "Education",
    title: "Education & CGPA",
    core: true,
    keywords: "cgpa gpa grades university riphah degree student education",
    text: "BS Software Engineering, Riphah International University, Islamabad (Sep 2021 — present). CGPA: 4.0 / 4.0 (perfect, all semesters). Focus areas: software engineering, OOP, data structures and algorithms, relational database design, systems analysis.",
  });

  // ── core: catalog overview (what exists → better topic offers) ─────────────
  chunks.push({
    id: "core-catalog",
    section: "Overview",
    title: "Portfolio catalog",
    core: true,
    keywords: `${projects.map((x) => x.title).join(" ")} skills certifications`.toLowerCase(),
    text: `Projects (${projects.length}): ${projects.map((x) => x.title).join(", ")}. Skill areas: ${Object.keys(skills).join(", ")}. Experience: ${experience.map((e) => `${e.role} at ${e.company}`).join("; ") || "see experience section"}. Certifications: Cisco C++ Programming Certificate and Cisco Advanced Programming Certificate. This website + AI assistant were custom-built by Shoaib (React, Tailwind, serverless — the assistant uses RAG over his portfolio data).`,
  });

  // ── skills: one chunk per category ──────────────────────────────────────────
  for (const [cat, items] of Object.entries(skills)) {
    if (!Array.isArray(items) || items.length === 0) continue;
    chunks.push({
      id: `skills-${cat.toLowerCase().replace(/\s+/g, "-")}`,
      section: "Skills",
      title: `Skills — ${cat}`,
      keywords: items.join(" ").toLowerCase(),
      text: `${cat}: ${items.join(", ")}.`,
    });
  }

  // ── projects: overview + deep-dive per project ──────────────────────────────
  for (const pr of projects) {
    const id = pr.id || String(pr.title || "").toLowerCase().replace(/\s+/g, "-");
    chunks.push({
      id: `proj-${id}-ov`,
      section: "Projects",
      title: pr.title,
      keywords: [pr.title, pr.subtitle, pr.badge, ...(pr.stack || [])].join(" ").toLowerCase(),
      text: `${pr.title} — ${pr.subtitle} (${pr.date}, ${pr.badge}). ${cap(pr.tagline || pr.description, 320)} Stack: ${(pr.stack || []).join(", ")}. ${pr.live ? `Live: ${pr.live}.` : "Live: not public."} ${pr.github ? `Code: ${pr.github}.` : "Code: private/client-owned."}`,
    });

    const deepParts = [];
    if (Array.isArray(pr.details) && pr.details.length) deepParts.push(pr.details.slice(0, 8).join(" · "));
    if (pr.caseStudy) {
      deepParts.push(`Problem: ${cap(pr.caseStudy.problem, 300)}`);
      if (Array.isArray(pr.caseStudy.approach)) deepParts.push(`Approach: ${pr.caseStudy.approach.map((a) => cap(a, 160)).join(" | ")}`);
      if (Array.isArray(pr.caseStudy.outcome)) deepParts.push(`Outcome: ${pr.caseStudy.outcome.map((o) => cap(o, 160)).join(" ")}`);
      if (Array.isArray(pr.caseStudy.metrics) && pr.caseStudy.metrics.length) {
        deepParts.push(`Metrics: ${pr.caseStudy.metrics.map((m) => `${m.value} ${m.label}`).join(", ")}`);
      }
    }
    if (Array.isArray(pr.features) && pr.features.length) deepParts.push(`Features: ${pr.features.join(", ")}`);
    if (Array.isArray(pr.impact) && pr.impact.length) deepParts.push(pr.impact.join(" "));

    if (deepParts.length) {
      chunks.push({
        id: `proj-${id}-deep`,
        section: "Projects",
        title: `${pr.title} — deep dive`,
        keywords: `${pr.title} details case study metrics features outcome`.toLowerCase(),
        text: `${pr.title} details: ${deepParts.join("\n")}`,
      });
    }
  }

  // ── experience ──────────────────────────────────────────────────────────────
  for (const [i, e] of experience.entries()) {
    chunks.push({
      id: `exp-${i}`,
      section: "Experience",
      title: `${e.role} at ${e.company}`,
      keywords: `${e.role} ${e.company} ${e.type || ""} internship experience`.toLowerCase(),
      text: `${e.role} at ${e.company} (${e.duration}${e.type ? `, ${e.type}` : ""}). ${(e.points || []).join(" ")}`,
    });
  }

  // ── journey milestones ──────────────────────────────────────────────────────
  for (const [i, j] of journey.entries()) {
    chunks.push({
      id: `journey-${i}`,
      section: "Journey",
      title: `${j.year} — ${j.title}`,
      keywords: `${j.year} ${j.title} ${j.tag || ""} timeline milestone`.toLowerCase(),
      text: `${j.year} (${j.period || ""}${j.tag ? `, ${j.tag}` : ""}): ${j.title} — ${j.place}. ${cap(j.description, 300)}`,
    });
  }

  // ── curated FAQs (retrieved verbatim — they are polished answers) ──────────
  for (const [i, f] of (portfolioKnowledge.faqs || []).entries()) {
    chunks.push({
      id: `faq-${i}`,
      section: "FAQ",
      title: f.question,
      keywords: f.question.toLowerCase(),
      weight: 1.08,
      text: `Q: ${f.question}\nA: ${String(f.answer).replace(/\*\*/g, "")}`,
    });
  }

  return { chunks, source: liveContent && liveContent.personal ? "live" : "bundled" };
}
