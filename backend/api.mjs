import plans from "../data/plans.json";

/**
 * The site's own API. Every route the approved backend contract names answers
 * here, in the same shape the contract writes: {"error":"<code>","detail":"..."}.
 *
 * The free per-paragraph reading runs in the visitor's browser and never
 * touches this Worker. The paid cloud deep read needs the owner's model key and
 * a signed-in visitor; until those are on the Worker the route answers 503
 * api_key_missing / deep_read_disabled, and the site keeps offering the free
 * reading. No page links a visitor to a checkout while sales are paused.
 */

const JSON_TYPE = "application/json; charset=utf-8";

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": JSON_TYPE, ...headers },
  });
}

function fail(error, detail, status) {
  return json({ error, detail }, status);
}

function wantsHtml(request) {
  const accept = request.headers.get("Accept") ?? "";
  return accept.includes("text/html");
}

function sessionToken(request) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = /(?:^|;\s*)shipsite_session=([^;]+)/.exec(cookie);
  return match ? decodeURIComponent(match[1]) : "";
}

async function signedInUser(env, request) {
  if (!env.DB) return null;
  const token = sessionToken(request);
  if (!token) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT users.id AS id, users.email AS email FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.id = ? AND sessions.expires_at > ? LIMIT 1",
    )
      .bind(token, new Date().toISOString())
      .first();
    return row ?? null;
  } catch {
    return null;
  }
}

function salesOpen(env) {
  return String(env.PUBLIC_SALES_ALLOWED ?? "false") === "true";
}

function paymentKeysBound(env) {
  return Boolean(env.PAYMENT_PROVIDER && env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY);
}

async function planQuota(env, user) {
  let used = 0;
  if (env.DB && user) {
    try {
      const row = await env.DB.prepare(
        "SELECT used FROM usage_counters WHERE user_id = ? AND window_start >= ? LIMIT 1",
      )
        .bind(user.id, new Date(Date.now() - 30 * 86400000).toISOString())
        .first();
      used = Number(row?.used ?? 0);
    } catch {
      used = 0;
    }
  }
  const tier = user ? String(user.tier ?? "free") : "free";
  const plan = plans.plans.find((entry) => entry.id === tier) ?? plans.plans[0];
  return {
    tier: plan.id,
    signed_in: Boolean(user),
    plans: plans.plans.map((entry) => ({
      id: entry.id,
      name: entry.name,
      paid: entry.paid,
      amount_usd: entry.amountUsd,
      interval: entry.interval,
      runs_where: entry.runsWhere,
      limits: entry.limits,
    })),
    used,
    limit: plan.limits.deepReadsPerMonth,
    characters_per_deep_read: plan.limits.charactersPerDeepRead,
    currency: plans.currency,
    entry_offer: plans.entryOfferId,
    public_sales_allowed: salesOpen(env),
  };
}

async function storeContact(env, request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("invalid_body", "The message could not be read. Send it again from the form.", 400);
  }
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  const name = String(body?.name ?? "").trim().slice(0, 200);
  const page = String(body?.page ?? "").slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return fail("invalid_email", "That email address does not look right.", 400);
  }
  if (message.length < 10) {
    return fail("message_too_short", "Add a sentence or two so the message can be answered.", 400);
  }
  if (message.length > 8000) {
    return fail("message_too_long", "That message is longer than the form can send. Shorten it and try again.", 400);
  }
  const createdAt = new Date().toISOString();
  if (env.DB) {
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      const id = "msg_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      const payload = JSON.stringify({ name, email, message, topic: String(body?.topic ?? "").slice(0, 40) });
      await env.DB.prepare(
        "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)",
      )
        .bind(id, page, payload, createdAt)
        .run();
      return json({ ok: true, stored: true });
    } catch {
      return fail("storage_unavailable", "The message could not be stored just now.", 503);
    }
  }
  if (env.CONTACT_BUCKET) {
    try {
      await env.CONTACT_BUCKET.put(
        `messages/${createdAt}-${crypto.randomUUID()}.json`,
        JSON.stringify({ createdAt, email, name, message, page }),
        { httpMetadata: { contentType: "application/json" } },
      );
      return json({ ok: true, stored: true });
    } catch {
      return fail("storage_unavailable", "The message could not be stored just now.", 503);
    }
  }
  return fail("storage_unavailable", "The message could not be stored just now.", 503);
  return json({ ok: true, stored: true });
}

async function deepRead(env, request) {
  if (String(env.DEEP_READ_ENABLED ?? "false") !== "true") {
    return fail("deep_read_disabled", "Cloud deep reads are not switched on for this site yet.", 503);
  }
  if (!env.LLM_API_KEY) {
    return fail("api_key_missing", "Cloud deep reads need the model key on this site's Worker. The free reading works now.", 503);
  }
  const user = await signedInUser(env, request);
  if (!user) return fail("sign_in_required", "Sign in to run a cloud deep read.", 401);
  const quota = await planQuota(env, user);
  if (!quota.limit) return fail("upgrade_required", "The free plan reads in your browser. A cloud deep read needs a paid plan.", 403);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("invalid_body", "The draft could not be read.", 400);
  }
  const draft = String(body?.draft ?? "");
  const words = draft.trim().split(/\s+/).filter(Boolean).length;
  if (words < 25) return fail("draft_too_short", "A deep read needs at least 25 words of your draft.", 400);
  if (draft.length > quota.characters_per_deep_read) {
    return fail("draft_too_long", `This plan reads up to ${quota.characters_per_deep_read.toLocaleString("en-US")} characters in one deep read.`, 400);
  }
  if (quota.used >= quota.limit) {
    return fail("rate_limited", "This plan's deep reads are used up for the current period.", 429);
  }
  const baseUrl = String(env.LLM_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/$/, "");
  const model = String(env.LLM_MODEL ?? "gemini-flash-latest");
  let upstream;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You read drafts for signs of machine-generated prose. Answer only with the JSON asked for." },
          { role: "user", content: `Read each paragraph for signs of machine-generated writing. Answer as JSON: {"score":0-100,"paragraphs":[{"text":"…","score":0-100,"note":"one sentence"}]}.\n\n${draft}` },
        ],
        temperature: 0.2,
      }),
    });
  } catch {
    return fail("upstream_unavailable", "The model could not be reached. This read was not counted.", 503);
  }
  if (!upstream.ok) {
    return fail("upstream_error", "The model did not answer. This read was not counted.", 503);
  }
  const payload = await upstream.json().catch(() => null);
  const text = String(payload?.choices?.[0]?.message?.content ?? "");
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) return fail("upstream_error", "The model's answer could not be read. This read was not counted.", 503);
  let reading;
  try {
    reading = JSON.parse(match[0]);
  } catch {
    return fail("upstream_error", "The model's answer could not be read. This read was not counted.", 503);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  if (env.DB) {
    try {
      await env.DB.prepare(
        "INSERT INTO deep_reads (id, user_id, created_at, expires_at, score, paragraphs) VALUES (?, ?, ?, ?, ?, ?)",
      )
        .bind(id, user.id, now, new Date(Date.now() + 90 * 86400000).toISOString(), Number(reading.score ?? 0), JSON.stringify(reading.paragraphs ?? []))
        .run();
      await env.DB.prepare(
        "INSERT INTO usage_counters (user_id, window_start, used) VALUES (?, ?, 1) ON CONFLICT(user_id) DO UPDATE SET used = used + 1",
      )
        .bind(user.id, new Date(Date.now() - 30 * 86400000).toISOString())
        .run();
    } catch {
      /* The reading stands even when the record could not be written. */
    }
  }
  return json({ id, created_at: now, score: Number(reading.score ?? 0), paragraphs: reading.paragraphs ?? [], continues: "GET /api/deep-read/:id" });
}

async function deepReadList(env, request) {
  const user = await signedInUser(env, request);
  if (!user) return fail("sign_in_required", "Sign in to see your deep reads.", 401);
  if (!env.DB) return json({ reads: [] });
  try {
    await env.DB.prepare("DELETE FROM deep_reads WHERE user_id = ? AND expires_at < ?").bind(user.id, new Date().toISOString()).run();
    const rows = await env.DB.prepare(
      "SELECT id, created_at, score FROM deep_reads WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    )
      .bind(user.id)
      .all();
    return json({ reads: rows?.results ?? [] });
  } catch {
    return json({ reads: [] });
  }
}

async function deepReadOne(env, request, id) {
  const user = await signedInUser(env, request);
  if (!user) return fail("sign_in_required", "Sign in to read this deep read.", 401);
  if (!env.DB) return fail("read_not_found", "That deep read is not here.", 404);
  try {
    const row = await env.DB.prepare("SELECT id, created_at, score, paragraphs FROM deep_reads WHERE id = ? AND user_id = ? LIMIT 1")
      .bind(id, user.id)
      .first();
    if (!row) return fail("read_not_found", "That deep read is not here.", 404);
    return json({ id: row.id, created_at: row.created_at, score: row.score, paragraphs: JSON.parse(row.paragraphs || "[]") });
  } catch {
    return fail("read_not_found", "That deep read is not here.", 404);
  }
}

/* The plan's Events section: page_view, tool_run and the funnel tags are stored in the D1 database
 * bound as DB, table shipsite_events, by the one helper the pages call as each event happens. */

const EVENTS_BATCH_MAX = 10;
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const EVENT_ID_RE = /^evt_[0-9a-f]{16}$/;
const EVENT_PATH_MAX = 300;
const EVENT_PROPS_MAX = 4000;
const EVENT_SID_MAX = 64;
const EVENT_WINDOW_MS = 60000;
const EVENT_WINDOW_MAX = 120;
/* These are written by the Worker itself, straight into shipsite_events with an "evs_" id:
 * a payment a page reports is no payment. A browser posting one is refused, and nothing is stored. */
const EVENT_SERVER_ONLY = new Set([
  "purchase",
  "refund",
  "paid_task",
  "checkout_started",
  "checkout_completed",
  "checkout_expired",
  "payment_failed",
]);
/* Aggregate measurement keeps no visit, attempt or checkout reference in the row. */
const EVENT_PROPS_SKIP = new Set(["attempt_id", "sid", "order_id", "checkout_id", "ref", "sfr"]);
const eventRate = new Map();

function eventProbe(request) {
  const flag = request.headers.get("x-shipsite-probe") ?? "";
  if (flag && flag !== "0") return true;
  return Boolean(request.headers.get("x-shipsite-qa-visit"));
}

function eventRateKey(request) {
  const qa = request.headers.get("x-shipsite-qa-visit");
  if (qa) return "qa:" + String(qa).slice(0, 40);
  const ip = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For") ?? "";
  let hash = 0;
  for (let i = 0; i < ip.length; i += 1) hash = (hash * 31 + ip.charCodeAt(i)) | 0;
  return "v" + hash;
}

function evtId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return "evt_" + hex;
}

function eventRateAllows(key) {
  const now = Date.now();
  if (eventRate.size > 5000) eventRate.clear();
  const entry = eventRate.get(key);
  if (!entry || now - entry.start >= EVENT_WINDOW_MS) {
    eventRate.set(key, { start: now, count: 1 });
    return true;
  }
  if (entry.count >= EVENT_WINDOW_MAX) return false;
  entry.count += 1;
  return true;
}

/* props: a few short scalars of the site's own. Never what the visitor typed, never a file name,
 * never an order or checkout reference. The kit's probe flag is kept, so QA's own visits stay
 * visible as probes in the owner's funnel. */
function eventProps(raw, probe, sessionMode) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= 12) break;
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key)) continue;
    if (!sessionMode && EVENT_PROPS_SKIP.has(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (typeof value === "boolean") out[key] = value;
    else if (typeof value === "string" && value.length <= 80) out[key] = value;
    else continue;
    count += 1;
  }
  if (probe) out.probe = 1;
  return JSON.stringify(out).length > EVENT_PROPS_MAX ? {} : out;
}

function eventRow(raw, probe, sessionMode) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name ?? "").trim();
  if (!EVENT_NAME_RE.test(name)) return null;
  if (EVENT_SERVER_ONLY.has(name)) return null;
  let path = String(raw.path ?? "").split(/[?#]/)[0].slice(0, EVENT_PATH_MAX);
  if (path && !path.startsWith("/")) path = "/" + path;
  const givenId = String(raw.event_id ?? raw.id ?? "");
  return {
    id: EVENT_ID_RE.test(givenId) ? givenId : evtId(),
    name,
    path,
    props: JSON.stringify(eventProps(raw.props, probe, sessionMode)),
    occurred_at: new Date().toISOString(),
    sid: sessionMode ? String(raw.sid ?? "").slice(0, EVENT_SID_MAX) : "",
  };
}

async function recordEvents(env, request) {
  const probe = eventProbe(request);
  if (!eventRateAllows(eventRateKey(request))) {
    return new Response(null, { status: 204, headers: { "X-Shipsite-Events": "rate-limited" } });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("invalid_body", "The event could not be read.", 400);
  }
  const list = Array.isArray(body?.events) ? body.events : Array.isArray(body) ? body : [body];
  const sessionMode = String(env.SHIPSITE_MEASUREMENT_MODE ?? "aggregate") === "session";
  const rows = [];
  for (const raw of list.slice(0, EVENTS_BATCH_MAX)) {
    const name = String(raw?.name ?? "").trim();
    if (EVENT_SERVER_ONLY.has(name)) {
      return fail("server_event", "That event is written by the Worker when a payment settles, never by a page.", 400);
    }
    const row = eventRow(raw, probe, sessionMode);
    if (row) rows.push(row);
  }
  if (!rows.length) return fail("invalid_event", "That event has no name the site reports.", 400);
  if (!env.DB) {
    /* The event database binding is what this route is waiting on: without it the event is
     * accepted by the page and stored nowhere, so say so rather than answer as if it was stored. */
    return new Response(null, { status: 204, headers: { "X-Shipsite-Events": "unbound" } });
  }
  try {
    await env.DB.batch(
      rows.map((row) =>
        env.DB.prepare(
          "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING",
        ).bind(row.id, row.name, row.path, row.props, row.occurred_at, row.sid),
      ),
    );
  } catch {
    return new Response(null, { status: 204, headers: { "X-Shipsite-Events": "unavailable" } });
  }
  return new Response(null, { status: 204, headers: { "X-Shipsite-Events": "stored" } });
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/api";
  const method = request.method.toUpperCase();

  if (path === "/api/contact" || path === "/api/_site/contact") {
    if (method !== "POST") return fail("method_not_allowed", "Send the contact form as a POST.", 405);
    return storeContact(env, request);
  }

  if (path === "/api/pay/plan") {
    return json(await planQuota(env, await signedInUser(env, request)));
  }

  if (path === "/api/pay/status") {
    return json({
      keysBound: paymentKeysBound(env),
      mode: paymentKeysBound(env) ? "test" : "setup",
      ready: paymentKeysBound(env) && salesOpen(env),
      project: env.SHIPSITE_PROJECT_ID ?? null,
      products: [],
    });
  }

  if (path === "/api/pay/checkout") {
    if (!paymentKeysBound(env)) {
      if (wantsHtml(request)) return Response.redirect(new URL("/pricing/?pay=not_connected", url).toString(), 303);
      return fail("payment_not_connected", "Payments are not connected on this site yet.", 503);
    }
    if (!salesOpen(env)) {
      if (wantsHtml(request)) return Response.redirect(new URL("/pricing/?pay=paused", url).toString(), 303);
      return fail("sales_paused", "Paid plans are not on sale yet.", 403);
    }
    return fail("payment_not_connected", "Checkout is not open yet.", 503);
  }

  if (path === "/api/pay/return") {
    return Response.redirect(new URL("/pricing/?pay=return", url).toString(), 303);
  }

  if (path === "/api/pay/webhook") {
    if (method !== "POST") return fail("method_not_allowed", "Webhooks arrive as POST.", 405);
    return fail("payment_not_connected", "No payment webhook is connected on this site yet.", 503);
  }

  if (path === "/api/pay/portal") {
    if (wantsHtml(request)) return Response.redirect(new URL("/contact/?billing=portal", url).toString(), 303);
    return fail("payment_not_connected", "There is no billing portal until payments are connected.", 503);
  }

  if (path === "/api/auth/config") {
    return json({ sign_in_ready: false, provider: "google" });
  }

  if (path === "/api/auth/session") {
    const user = await signedInUser(env, request);
    return json({ signed_in: Boolean(user), email: user?.email ?? null });
  }

  if (path === "/api/_site/events") {
    if (method !== "POST") return fail("method_not_allowed", "Events arrive as POST.", 405);
    return recordEvents(env, request);
  }

  if (path === "/api/deep-read") {
    if (method === "POST") return deepRead(env, request);
    if (method === "GET") return deepReadList(env, request);
    return fail("method_not_allowed", "Deep reads start with a POST.", 405);
  }

  const readMatch = /^\/api\/deep-read\/([A-Za-z0-9-]{8,64})$/.exec(path);
  if (readMatch) {
    if (method !== "GET") return fail("method_not_allowed", "A deep read is read with GET.", 405);
    return deepReadOne(env, request, readMatch[1]);
  }

  return fail("not_found", "No route answers at this address.", 404);
}
