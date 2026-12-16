// ─────────────────────────────────────────────────────────────────────────────
// Projects — full CRUD over the projects array: add, edit, reorder, delete,
// including the deep case-study block (as JSON). One "Save projects" button
// persists the whole array via PUT /api/content { projects }.
// ─────────────────────────────────────────────────────────────────────────────

import { useRef, useState } from "react";
import { maxUploadMb, uploadMedia } from "../media.js";
import { Badge, Btn, ConfirmBtn, Field, ListEditor, Panel, Spinner, TextArea, TextInput } from "../ui.jsx";
import ReposPanel from "./ReposPanel.jsx";

// Module-scope helpers (pure-ish + impure-time calls live outside render)
const newId = () => `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const blank = (num) => ({
  id: newId(),
  num,
  title: "New Project",
  subtitle: "",
  tagline: "",
  description: "",
  date: "",
  badge: "",
  live: "",
  github: "",
  accentHex: "#4ade80",
  stack: [],
  features: [],
  details: [],
  impact: [],
  screenshots: [],
  caseStudy: null,
  featured: false,
  pinned: false,
});

export default function ProjectsTab({ content, saveContent, notify }) {
  // Local draft list; parent remounts (key = meta.updatedAt) after each save.
  const [projects, setProjects] = useState(() => (content?.projects || []).map((p) => ({ ...p })));
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const dirty = JSON.stringify(projects) !== JSON.stringify(content?.projects || []);

  const save = async () => {
    setSaving(true);
    try {
      await saveContent({ projects }, "Projects");
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  // Picture upload → wire the path into the draft → SAVE IMMEDIATELY.
  // With Supabase connected the upload returns a live CDN URL and this save is
  // instant — one click swaps the picture on the public site (no rebuild).
  // (Same auto-save contract as the hero media tab: uploads never wait for a
  // separate Save click — the #1 “it did not change” support bug.)
  const saveProject = async (nextProject) => {
    const next = projects.map((p) => (p.id === nextProject.id ? nextProject : p));
    setProjects(next);
    await saveContent({ projects: next }, "Projects");
  };

  const move = (i, dir) => {
    const next = [...projects];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setProjects(next);
  };

  const add = () => {
    const p = blank(String(projects.length + 1).padStart(2, "0"));
    setProjects([...projects, p]);
    setEditingId(p.id);
  };

  const duplicate = (p) => {
    const copy = { ...p, id: newId(), title: `${p.title} (copy)` };
    setProjects([...projects, copy]);
    setEditingId(copy.id);
  };

  const remove = (p) => setProjects(projects.filter((x) => x.id !== p.id));

  // v34 — row-level pin: pinned builds float to the top of /projects.
  const togglePin = (p) =>
    setProjects(projects.map((x) => (x.id === p.id ? { ...x, pinned: !x.pinned } : x)));

  return (
    <div className="space-y-6">
      <Panel
        title="Projects"
        desc="Case studies shown on /projects and Home — order, links, stack, screenshots, the deep case study, and the pin & featured flags."
        actions={
          <>
            <Btn onClick={save} disabled={saving || !dirty}>{saving ? "Saving…" : "Save projects"}</Btn>
            <Btn variant="ghost" onClick={add}>+ Add</Btn>
          </>
        }
      >
        {dirty && (
          <p className="font-mono text-[10px] text-amber-400 mb-4">
            Unsaved changes — remember to hit “Save projects”. (Saving the GitHub archive below also
            reloads this tab.)
          </p>
        )}
        <div className="space-y-3">
          {projects.map((p, i) => (
            <div key={p.id} className="rounded-xl bg-bg-primary border border-border-subtle">
              <div className="flex items-center gap-3 p-4">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.accentHex || "#4ade80" }} aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <div className="font-display font-medium text-sm text-text-primary truncate">{p.title}</div>
                  <div className="font-mono text-[10px] text-text-muted truncate">{p.subtitle || p.tagline || "—"}</div>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  {p.pinned && <Badge tone="amber">Pinned</Badge>}
                  {p.featured && <Badge tone="green">Featured</Badge>}
                  {p.live && <Badge tone="green">Live</Badge>}
                  {p.github && <Badge tone="muted">Code</Badge>}
                  {p.badge && <Badge>{p.badge}</Badge>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePin(p)}
                    aria-pressed={!!p.pinned}
                    aria-label={`${p.pinned ? "Unpin" : "Pin"} ${p.title}`}
                    title={p.pinned ? "Pinned to the top of /projects — click to unpin" : "Pin to the top of /projects"}
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-all ${
                      p.pinned
                        ? "text-amber-400 border-amber-500/40 bg-amber-500/10"
                        : "text-text-muted border-transparent hover:text-amber-400 hover:border-amber-500/40"
                    }`}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill={p.pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 17v5" />
                      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1" />
                    </svg>
                  </button>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.title} up`} className="font-mono text-xs text-text-muted hover:text-accent-indigo disabled:opacity-30 px-1">↑</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === projects.length - 1} aria-label={`Move ${p.title} down`} className="font-mono text-xs text-text-muted hover:text-accent-indigo disabled:opacity-30 px-1">↓</button>
                  <button type="button" onClick={() => setEditingId(editingId === p.id ? null : p.id)} className="btn-ghost px-3 py-1.5 rounded-lg font-mono text-[10px]">
                    {editingId === p.id ? "Close" : "Edit"}
                  </button>
                </div>
              </div>

              {editingId === p.id && (
                <ProjectEditor
                  project={p}
                  onChange={(next) => setProjects(projects.map((x) => (x.id === p.id ? next : x)))}
                  onAutoSave={saveProject}
                  notify={notify}
                  onDuplicate={() => duplicate(p)}
                  onDelete={() => remove(p)}
                />
              )}
            </div>
          ))}
          {projects.length === 0 && (
            <p className="font-mono text-[10px] text-text-muted">No projects — add your first one.</p>
          )}
        </div>
      </Panel>

      {/* v34 — the GitHub-synced section of /projects, under admin control:
          pin / hide / retitle every synced repo. */}
      <ReposPanel content={content} saveContent={saveContent} />
    </div>
  );
}

function ProjectEditor({ project, onChange, onAutoSave, notify, onDuplicate, onDelete }) {
  const p = project;
  const set = (key, value) => onChange({ ...p, [key]: value });
  const [csJson, setCsJson] = useState(() => JSON.stringify(p.caseStudy || {}, null, 2));
  const [csError, setCsError] = useState(null);
  const [showCaseStudy, setShowCaseStudy] = useState(false);

  const applyCaseStudy = (text) => {
    setCsJson(text);
    try {
      const parsed = JSON.parse(text);
      onChange({ ...p, caseStudy: parsed });
      setCsError(null);
    } catch (err) {
      setCsError(err.message);
    }
  };

  return (
    <div className="border-t border-border-subtle p-4 space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <TextInput label="Title" value={p.title || ""} onChange={(e) => set("title", e.target.value)} />
        <TextInput label="Subtitle" value={p.subtitle || ""} onChange={(e) => set("subtitle", e.target.value)} />
        <TextInput label="Tagline" value={p.tagline || ""} onChange={(e) => set("tagline", e.target.value)} />
        <TextInput label="Badge label" value={p.badge || ""} onChange={(e) => set("badge", e.target.value)} placeholder="Live · Client Project" />
        <TextInput label="Date" value={p.date || ""} onChange={(e) => set("date", e.target.value)} placeholder="May 2026" />
        <TextInput label="Number label" value={p.num || ""} onChange={(e) => set("num", e.target.value)} placeholder="01" />
        <TextInput label="Live URL" value={p.live || ""} onChange={(e) => set("live", e.target.value)} placeholder="https://…" />
        <TextInput label="GitHub URL" value={p.github || ""} onChange={(e) => set("github", e.target.value)} placeholder="https://github.com/…" />
        <TextInput label="Accent color (hex)" value={p.accentHex || ""} onChange={(e) => set("accentHex", e.target.value)} placeholder="#4ade80" />
      </div>

      {/* v29: landing-page curation — the Home featured strip reads this flag */}
      <div>
        <button
          type="button"
          onClick={() => set("featured", !p.featured)}
          aria-pressed={!!p.featured}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border font-mono text-[11px] transition-all ${
            p.featured
              ? "bg-emerald-400/10 text-emerald-300 border-emerald-400/40"
              : "bg-bg-primary text-text-muted border-border-mid hover:border-accent-indigo/40 hover:text-accent-indigo"
          }`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill={p.featured ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          Featured on the landing page: {p.featured ? "ON" : "OFF"}
        </button>
        <p className="font-mono text-[10px] text-text-muted mt-1.5">
          Featured = the first 4 appear in Home's “Selected work” strip. Pinned (the pin button in each
          row) = floats to the top of the /projects archive. The Projects page always shows every project.
        </p>
      </div>

      <TextArea label="Description" rows={3} value={p.description || ""} onChange={(e) => set("description", e.target.value)} />

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Tech stack">
          <ListEditor value={p.stack || []} onChange={(v) => set("stack", v)} placeholder="React" addLabel="+ Add tech" />
        </Field>
        <Field label="Features">
          <ListEditor value={p.features || []} onChange={(v) => set("features", v)} placeholder="Authentication" addLabel="+ Add feature" />
        </Field>
        <Field
          label="Screenshots & pictures"
          hint={`Upload from your computer or paste any URL — with Supabase connected, uploads are LIVE instantly (up to ${maxUploadMb()} MB).`}
        >
          <ScreenshotListEditor
            value={p.screenshots || []}
            onChange={(v) => set("screenshots", v)}
            onAutoSave={(nextScreenshots) => onAutoSave?.({ ...p, screenshots: nextScreenshots })}
            notify={notify}
          />
        </Field>
        <Field label="Impact bullets">
          <ListEditor value={p.impact || []} onChange={(v) => set("impact", v)} placeholder="Digitized …" addLabel="+ Add bullet" />
        </Field>
      </div>

      <Field label="Feature details (long-form)">
        <ListEditor value={p.details || []} onChange={(v) => set("details", v)} placeholder="PROJECT OVERVIEW: …" addLabel="+ Add detail" />
      </Field>

      <div>
        <div className="flex items-center gap-3 mb-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-text-muted">Case study (JSON)</span>
          <button
            type="button"
            onClick={() => setShowCaseStudy(!showCaseStudy)}
            className="font-mono text-[10px] text-accent-indigo hover:text-accent-cyan transition-colors"
          >
            {showCaseStudy ? "Hide" : "Edit JSON"}
          </button>
        </div>
        {showCaseStudy && (
          <>
            <textarea
              value={csJson}
              onChange={(e) => applyCaseStudy(e.target.value)}
              rows={12}
              spellCheck={false}
              aria-label="Case study JSON"
              className="w-full bg-bg-primary border border-border-mid rounded-xl px-4 py-3 font-mono text-[11px] text-text-primary resize-y focus:outline-none focus:border-accent-indigo/60"
            />
            <p className={`font-mono text-[10px] mt-1.5 ${csError ? "text-red-400" : "text-text-muted"}`}>
              {csError ? `Invalid JSON — ${csError}` : "Shape: { problem, approach[], outcome[], metrics[{value,label}] }"}
            </p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Btn variant="ghost" onClick={onDuplicate}>Duplicate</Btn>
        <ConfirmBtn
          onConfirm={onDelete}
          className="font-mono text-[10px] text-red-400 border border-red-400/30 px-3 py-2 rounded-xl hover:bg-red-400/10 transition-all"
          confirmLabel="Delete project?"
        >
          Delete
        </ConfirmBtn>
        <span className="font-mono text-[10px] text-text-muted">Picture uploads save themselves — everything else persists with “Save projects” above.</span>
      </div>
    </div>
  );
}

// ── Screenshots & pictures — upload / paste / reorder with live thumbnails ──
// Each entry can be a bare repo filename ("app.webp" → /screenshots/app.webp,
// same resolution the public site applies), a repo path (/screenshots/x.webp,
// /uploads/x.webp), a Supabase CDN URL or any external image URL. The Upload
// button routes through ../media.js, which picks the best transport (Supabase
// signed URL → serverless → GitHub bridge).
const shotSrc = (path) =>
  /^(https?:)?\/\//i.test(path || "") || /^(data|blob):/i.test(path || "") || (path || "").startsWith("/")
    ? path
    : `/screenshots/${path}`;

function ScreenshotListEditor({ value, onChange, onAutoSave, notify }) {
  const [broken, setBroken] = useState({}); // path → true (thumbnail failed)
  const [busyIdx, setBusyIdx] = useState(null);
  const [uploadErr, setUploadErr] = useState(null);
  const fileInput = useRef(null);
  const pendingIdx = useRef(null);

  const setAt = (i, v) => onChange(value.map((x, j) => (j === i ? v : x)));
  const removeAt = (i) => onChange(value.filter((_, j) => j !== i));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const pick = (i) => {
    pendingIdx.current = i;
    setUploadErr(null);
    fileInput.current?.click();
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    const i = pendingIdx.current;
    if (!file || i === null || i >= value.length) return;
    setBusyIdx(i);
    setUploadErr(null);
    try {
      const res = await uploadMedia(file);
      const next = value.map((x, j) => (j === i ? res.path : x));
      onChange(next);
      // Immediate feedback ("Uploaded to Supabase/local storage…")…
      notify?.(res.message || "Picture uploaded", "ok");
      // …then persist right away — the picture is live the moment the upload
      // is, and the SAVE toast lands last so it is the final word ("Projects
      // saved"). Toast order is load-bearing: the save toast must never be
      // overwritten by the upload toast.
      await onAutoSave?.(next);
    } catch (err) {
      setUploadErr(err?.message || "Upload failed");
      notify?.(err?.message || "Upload failed", "err");
    } finally {
      setBusyIdx(null);
      pendingIdx.current = null;
    }
  };

  return (
    <div className="space-y-2" data-testid="screenshot-list-editor">
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={onFile} aria-hidden="true" tabIndex={-1} />
      {value.map((path, i) => (
        <div key={`${i}-${path}`} className="flex items-center gap-2.5 bg-bg-primary border border-border-subtle rounded-xl p-2">
          {/* thumbnail — real preview for repo paths, CDN URLs and external links */}
          <div className="w-14 h-11 shrink-0 rounded-lg overflow-hidden border border-border-subtle bg-black/20 flex items-center justify-center">
            {path && !broken[path] ? (
              <img
                src={shotSrc(path)}
                alt={`screenshot ${i + 1}`}
                className="w-full h-full object-cover"
                loading="lazy"
                onError={() => setBroken((b) => ({ ...b, [path]: true }))}
              />
            ) : (
              <span className="font-mono text-[9px] text-text-muted px-1 text-center leading-tight">{path ? "no preview" : "empty"}</span>
            )}
          </div>
          <input
            value={path}
            onChange={(e) => setAt(i, e.target.value)}
            placeholder="/screenshots/app.webp or https://…supabase…/uploads/app.webp"
            aria-label={`Screenshot ${i + 1} path or URL`}
            className="flex-1 min-w-0 bg-transparent border border-border-mid rounded-lg px-3 py-2 font-mono text-[10px] text-text-primary focus:outline-none focus:border-accent-indigo/60"
          />
          <div className="flex items-center gap-1 shrink-0">
            {busyIdx === i ? (
              <Spinner className="!w-4 !h-4" />
            ) : (
              <button
                type="button"
                onClick={() => pick(i)}
                className="btn-ghost px-2.5 py-1.5 rounded-lg font-mono text-[10px]"
                title="Upload a picture from your computer"
              >
                Upload
              </button>
            )}
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="font-mono text-xs text-text-muted hover:text-accent-indigo disabled:opacity-30 px-1">↑</button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="Move down" className="font-mono text-xs text-text-muted hover:text-accent-indigo disabled:opacity-30 px-1">↓</button>
            <button type="button" onClick={() => removeAt(i)} aria-label="Remove" className="font-mono text-xs text-red-400/80 hover:text-red-400 px-1">×</button>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-3">
        <Btn variant="ghost" onClick={() => onChange([...value, ""])}>+ Add screenshot</Btn>
        {uploadErr && <span className="font-mono text-[10px] text-red-400">{uploadErr}</span>}
        {value.some(Boolean) && !uploadErr && (
          <span className="font-mono text-[10px] text-text-muted">First picture = the card cover.</span>
        )}
      </div>
    </div>
  );
}
