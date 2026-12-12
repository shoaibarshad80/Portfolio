// ─────────────────────────────────────────────────────────────────────────────
// POST /api/supabase-check — admin-gated, end-to-end Supabase health probe.
//
// Verifies the exact chain production depends on:
//   1. service key accepted            (auth against the Storage API)
//   2. bucket exists (auto-created if missing, same as every write path)
//   3. content.json is readable/writable in that bucket (round-trip probe on
//      data/.healthcheck — never touches real content)
//
// The admin panel's "Test connection" button calls this so "configured" is
// never a guess: it reports latency, whether the bucket was created now, and
// a precise error when any step fails.
// ─────────────────────────────────────────────────────────────────────────────

import { error, json, optionsEcho } from "../server/admin/http.js";
import { isAuthorized } from "../server/admin/auth.js";
import { sbConfig, sbEnabled, sbEnsureBucket, sbReadText, sbWriteText } from "../server/admin/supabase.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return optionsEcho(res);
  if (req.method !== "POST") return error(res, 405, "Use POST");
  if (!isAuthorized(req)) return error(res, 401, "Unauthorized");
  res.setHeader("Access-Control-Allow-Origin", "*");

  const started = Date.now();
  if (!sbEnabled()) {
    return json(res, 200, {
      ok: false,
      configured: false,
      message:
        "SUPABASE_URL / SUPABASE_SERVICE_KEY are not set on this deployment. Add them in Vercel → Settings → Environment Variables, redeploy, then test again.",
    });
  }

  const cfg = sbConfig();
  try {
    const bucket = await sbEnsureBucket();
    const tWrite = Date.now();
    const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await sbWriteText("data/.healthcheck", JSON.stringify({ nonce, at: new Date().toISOString() }));
    const writeMs = Date.now() - tWrite;

    const tRead = Date.now();
    const raw = await sbReadText("data/.healthcheck");
    const readMs = Date.now() - tRead;
    const roundtrip = raw ? JSON.parse(raw) : null;
    if (roundtrip?.nonce !== nonce) {
      return json(res, 200, {
        ok: false,
        configured: true,
        bucket: cfg.bucket,
        message: "Write succeeded but the read-back did not match — check the bucket's public/upsert settings.",
      });
    }

    return json(res, 200, {
      ok: true,
      configured: true,
      bucket: cfg.bucket,
      bucketCreatedNow: Boolean(bucket?.created),
      writeMs,
      readMs,
      latencyMs: Date.now() - started,
      message: bucket?.created
        ? `Connected — bucket "${cfg.bucket}" was just created and a content round-trip succeeded.`
        : `Connected — bucket "${cfg.bucket}" verified with a content round-trip.`,
    });
  } catch (err) {
    return json(res, 200, {
      ok: false,
      configured: true,
      bucket: cfg.bucket,
      latencyMs: Date.now() - started,
      message: err?.message || "Supabase check failed.",
    });
  }
}
