// Fake Supabase (Auth + PostgREST subset + RPC) for testing the web build with the real supabase-js in Playwright.
// Mirrors the semantics of supabase/migrations 0001–0007 (tested separately on PostgreSQL).
const crypto = require("crypto");
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(u) { const now = Math.floor(Date.now() / 1000);
  return b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp: now + 3600, iat: now, session_id: crypto.randomUUID() }) + ".sig"; }
const uidFromJwt = t => { try { return JSON.parse(Buffer.from(t.split(".")[1], "base64url")).sub } catch (e) { return null } };
const CODE_ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.randomBytes(10), b => CODE_ALPHA[b % CODE_ALPHA.length]).join("");

function createFake() {
  const db = { users: [], alert_settings: {}, push_subscriptions: [], app_settings: { id: 1, max_members: 25, invite_days: 7 }, members: [], invites: [], plans: [], user_settings: [],
    sessions: [], swaps: [], videos: [], feedback: [], password_resets: [], plan_history: [], log: [] };
  const opt = { noHistory: false };   // true = migracja 0007 jeszcze nieuruchomiona
  const userPub = u => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.created_at, phone: "",
    confirmed_at: u.created_at, last_sign_in_at: new Date().toISOString(), app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: u.meta || {}, identities: [{ id: u.id, user_id: u.id, provider: "email", identity_data: { sub: u.id, email: u.email } }],
    created_at: u.created_at, updated_at: u.created_at, is_anonymous: false });
  const session = u => { const t = { access_token: jwt(u), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "r-" + u.id + "-" + crypto.randomUUID(), user: userPub(u) }; u.refresh = t.refresh_token; return t; };
  const addUser = (email, password, meta) => { const u = { id: crypto.randomUUID(), email: email.toLowerCase(), password, meta, created_at: new Date().toISOString() }; db.users.push(u); return u; };
  const member = uid => db.members.find(m => m.user_id === uid);
  const active = uid => { const m = member(uid); return !!(m && !m.blocked) };
  const isAdmin = uid => { const m = member(uid); return !!(m && m.is_admin && !m.blocked) };
  const inviteStatus = i => i.revoked ? "revoked" : i.used_at ? "used" : new Date(i.expires_at) < new Date() ? "expired" : "pending";
  const OWN = ["plans", "user_settings", "sessions", "swaps", "videos"];
  const PK = { plans: ["user_id"], user_settings: ["user_id"], sessions: ["user_id", "session_key"], swaps: ["user_id", "slot"], videos: ["user_id", "slot"] };
  const MEMBER_COLS = ["user_id", "display_name", "is_admin", "blocked", "invited_by", "invites_left", "created_at", "last_seen_at"];
  const err = (status, message, code = "42501") => ({ status, body: { code, message, details: null, hint: null } });
  // 0007: wyzwalacz na plans — poprzedni plan do historii (bez duplikatu ostatniego wpisu, najwyżej 30)
  let phId = 0;
  const archive = old => { if (opt.noHistory || !member(old.user_id)) return;
    const mine = db.plan_history.filter(h => h.user_id === old.user_id), last = mine[mine.length - 1];
    if (last && JSON.stringify(last.plan) === JSON.stringify(old.plan)) return;
    const st = db.user_settings.find(x => x.user_id === old.user_id && x.plan_id === old.plan.id);
    db.plan_history.push({ id: ++phId, user_id: old.user_id, plan: old.plan, block_start: st ? st.block_start : null, used_from: old.updated_at || null, archived_at: new Date().toISOString() });
    const keep = new Set(db.plan_history.filter(h => h.user_id === old.user_id).slice(-30).map(h => h.id));
    db.plan_history = db.plan_history.filter(h => h.user_id !== old.user_id || keep.has(h.id)); };
  const deleteUser = id => { db.users = db.users.filter(u => u.id !== id); db.members = db.members.filter(m => m.user_id !== id);
    for (const t of [...OWN, "password_resets", "plan_history"]) db[t] = db[t].filter(r => r.user_id !== id);
    db.invites.forEach(i => { if (i.used_by === id) i.used_by = null; if (i.created_by === id) i.created_by = null; });
    db.feedback.forEach(f => { if (f.user_id === id) f.user_id = null; }); };

  const rpcs = {
    check_invite(uid, a) { const i = db.invites.find(x => x.code === String(a.p_code).trim().toUpperCase());
      if (!i) return "invalid"; if (i.revoked) return "revoked"; if (i.used_at) return "used"; if (new Date(i.expires_at) < new Date()) return "expired";
      if (db.members.length >= db.app_settings.max_members) return "full"; return "valid"; },
    redeem_invite(uid, a) { if (!uid) throw err(401, "not_authenticated"); if (member(uid)) return "already";
      const st = rpcs.check_invite(uid, a); if (st !== "valid") return st; const i = db.invites.find(x => x.code === String(a.p_code).trim().toUpperCase());
      db.members.push({ user_id: uid, display_name: String(a.p_name || "").trim().slice(0, 60), is_admin: false, blocked: false, invited_by: i.created_by, invites_left: 0,
        created_at: new Date().toISOString(), last_seen_at: new Date().toISOString(), admin_label: "" });
      i.used_by = uid; i.used_at = new Date().toISOString(); return "ok"; },
    create_invite(uid, a) { const m = member(uid); if (!m || m.blocked) throw err(400, "not_a_member", "P0001");
      if (!m.is_admin) { if (m.invites_left <= 0) throw err(400, "no_invites_left", "P0001"); m.invites_left--; }
      const c = newCode(); db.invites.push({ code: c, created_by: uid, note: String(a.p_note || "").slice(0, 100), created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + db.app_settings.invite_days * 864e5).toISOString(), used_by: null, used_at: null, revoked: false }); return c; },
    revoke_invite(uid, a) { const i = db.invites.find(x => x.code === a.p_code); if (!i) throw err(400, "invalid", "P0001");
      if (!(isAdmin(uid) || i.created_by === uid)) throw err(400, "forbidden", "P0001"); if (i.used_at || i.revoked) return null; i.revoked = true; return null; },
    touch(uid) { const m = member(uid); if (m) m.last_seen_at = new Date().toISOString(); return null; },
    set_display_name(uid, a) { const m = member(uid); if (m) m.display_name = String(a.p_name || "").trim().slice(0, 60); return null; },
    delete_my_account(uid) { if (!uid) throw err(401, "not_authenticated"); deleteUser(uid); return null; },
    admin_overview(uid) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001");
      return { settings: db.app_settings, member_count: db.members.length,
        members: db.members.map(m => ({ ...Object.fromEntries(MEMBER_COLS.map(k => [k, m[k]])), admin_label: m.admin_label, email: db.users.find(u => u.id === m.user_id).email,
          invite_note: (db.invites.filter(i => i.used_by === m.user_id).pop() || {}).note || null })),
        invites: [...db.invites].reverse().map(i => ({ ...i, used_by_email: (db.users.find(u => u.id === i.used_by) || {}).email || null, status: inviteStatus(i) })) }; },
    admin_set_blocked(uid, a) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001"); if (a.p_user === uid) throw err(400, "cannot_block_self", "P0001"); member(a.p_user).blocked = a.p_blocked; return null; },
    admin_set_invites_left(uid, a) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001"); member(a.p_user).invites_left = a.p_n; return null; },
    admin_set_limits(uid, a) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001"); db.app_settings.max_members = a.p_max_members; db.app_settings.invite_days = a.p_invite_days; return null; },
    admin_set_label(uid, a) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001"); member(a.p_user).admin_label = String(a.p_label || "").trim().slice(0, 60); return null; },
    admin_create_password_reset(uid, a) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001");
      db.password_resets.filter(r => r.user_id === a.p_user && !r.used_at).forEach(r => r.used_at = new Date().toISOString());
      const c = newCode(); db.password_resets.push({ code: c, user_id: a.p_user, expires_at: new Date(Date.now() + 864e5).toISOString(), used_at: null }); return c; },
    admin_feedback(uid) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001");
      return [...db.feedback].reverse().map(f => { const m = member(f.user_id) || {}, u = db.users.find(x => x.id === f.user_id) || {};
        return { id: f.id, created_at: f.created_at, text: f.text, done_at: f.done_at, email: u.email || null, display_name: m.display_name || null, admin_label: m.admin_label || null } }); },
    admin_feedback_done(uid, a) { if (!isAdmin(uid)) throw err(400, "forbidden", "P0001"); const f = db.feedback.find(x => x.id === a.p_id); if (f) f.done_at = a.p_done ? new Date().toISOString() : null; return null; },
    // powiadomienia o opadach (0004_snow_alerts.sql)
    get_alert_settings(uid) { const m = member(uid); if (!m || m.blocked) throw err(400, "forbidden", "P0001");
      const s = db.alert_settings[uid]; return { saved: !!s, enabled: true, threshold_cm: 15, base_threshold_cm: 10, base_depth_cm: 30, kinds: "both", lang: "pl", favourites: [], area_minutes: null,
        ...(s || {}), area_count: (s && s.area_places || []).length, devices: db.push_subscriptions.filter(x => x.user_id === uid).length, vapid: "BOr1EgeRfJ0vH4IjQ5e4l1Ob2A0bVZ8l0J3QWm2Q6m3o0u3t4bH3cE7fN1sQ9yX2k5a8w1r4t7y0u3i6o9p2s5v8" }; },
    save_alert_settings(uid, a) { const m = member(uid); if (!m || m.blocked) throw err(400, "forbidden", "P0001");
      const s = db.alert_settings[uid] = db.alert_settings[uid] || {}; for (const [k, v] of Object.entries(a.p || {})) s[k] = Array.isArray(v) ? [...new Set(v)] : v; return null; },
    save_push_subscription(uid, a) { const m = member(uid); if (!m || m.blocked) throw err(400, "forbidden", "P0001");
      db.push_subscriptions = db.push_subscriptions.filter(x => x.endpoint !== a.p_endpoint).concat({ endpoint: a.p_endpoint, user_id: uid }); return null; },
    delete_push_subscription(uid, a) { db.push_subscriptions = db.push_subscriptions.filter(x => !(x.endpoint === a.p_endpoint && x.user_id === uid)); return null; },
    reset_password_with_code(uid, a) { if (!a.p_password || a.p_password.length < 8) return "weak";
      const u = db.users.find(x => x.email === String(a.p_email).trim().toLowerCase()); const r = db.password_resets.find(x => x.code === String(a.p_code).trim().toUpperCase());
      if (!r || !u || r.user_id !== u.id) return "invalid"; if (r.used_at) return "used"; if (new Date(r.expires_at) < new Date()) return "expired";
      u.password = a.p_password; r.used_at = new Date().toISOString(); return "ok"; },
  };

  function filters(url) { const f = []; for (const [k, v] of url.searchParams) { if (["select", "order", "limit", "on_conflict", "columns"].includes(k)) continue;
    const m = /^eq\.(.*)$/.exec(v); if (!m) throw new Error("unsupported filter " + k + "=" + v); f.push([k, m[1]]); } return f; }
  const match = (r, f) => f.every(([k, v]) => String(r[k]) === v);

  function handle(method, url, headers, body) {
    const path = url.pathname, auth = (headers["authorization"] || "").replace(/^Bearer /, "");
    const uid = auth.split(".").length === 3 ? uidFromJwt(auth) : null;
    db.log.push(method + " " + path + url.search);
    if (headers["apikey"] !== "sb_publishable_test") return { status: 401, body: { message: "bad apikey" } };
    // ---- auth
    if (path === "/auth/v1/signup" && method === "POST") { if (db.users.some(u => u.email === body.email.toLowerCase())) return { status: 422, body: { code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered", message: "User already registered" } };
      if (body.password.length < 6) return { status: 422, body: { code: "weak_password", msg: "Password should be at least 6 characters.", message: "Password should be at least 6 characters." } };
      return { status: 200, body: session(addUser(body.email, body.password, body.data)) }; }
    if (path === "/auth/v1/token" && method === "POST") { const gt = url.searchParams.get("grant_type");
      if (gt === "password") { const u = db.users.find(x => x.email === body.email.toLowerCase() && x.password === body.password);
        return u ? { status: 200, body: session(u) } : { status: 400, body: { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials", message: "Invalid login credentials" } }; }
      if (gt === "refresh_token") { const u = db.users.find(x => x.refresh === body.refresh_token); return u ? { status: 200, body: session(u) } : { status: 400, body: { message: "Invalid Refresh Token", code: "refresh_token_not_found" } }; } }
    if (path === "/auth/v1/user") { const u = db.users.find(x => x.id === uid); if (!u) return { status: 403, body: { code: "user_not_found", message: "User from sub claim in JWT does not exist" } };
      if (method === "PUT") { if (body.password) u.password = body.password; } return { status: 200, body: userPub(u) }; }
    if (path === "/auth/v1/logout") return { status: 204, body: null };
    // ---- rpc
    const rm = /^\/rest\/v1\/rpc\/(\w+)$/.exec(path);
    if (rm) { const fn = rpcs[rm[1]]; if (!fn) return err(404, "no function " + rm[1], "PGRST202");
      const anonOk = ["check_invite", "reset_password_with_code", "ping"]; if (!uid && !anonOk.includes(rm[1])) return err(401, "permission denied for function " + rm[1]);
      try { const r = fn(uid, body || {}); return r === null ? { status: 204, body: null } : { status: 200, body: r }; } catch (e) { if (e.status) return e; throw e; } }
    // ---- tables
    const tm = /^\/rest\/v1\/(\w+)$/.exec(path); if (!tm) return { status: 404, body: { message: "no route " + path } };
    const t = tm[1], f = filters(url);
    if (t === "members") { if (method !== "GET") return err(403, "permission denied for table members");
      const cols = (url.searchParams.get("select") || "*").split(","); if (cols.includes("*") || cols.includes("admin_label")) return err(401, "permission denied for table members");
      return { status: 200, body: db.members.filter(m => m.user_id === uid && match(m, f)).map(m => Object.fromEntries(cols.map(c => [c, m[c]]))) }; }
    if (t === "feedback") { if (method !== "POST") return err(403, "x"); if (!uid || body.user_id !== uid || !active(uid)) return err(403, "new row violates row-level security policy for table \"feedback\"");
      db.feedback.push({ ...body, id: db.feedback.length + 1, created_at: new Date().toISOString(), done_at: null }); return { status: 201, body: null }; }
    if (t === "plan_history") {
      if (opt.noHistory) return { status: 404, body: { code: "PGRST205", message: "Could not find the table 'public.plan_history' in the schema cache", details: null, hint: null } };
      if (method !== "GET" && method !== "DELETE") return err(403, "permission denied for table plan_history"); }
    else if (!OWN.includes(t)) return err(403, "permission denied for table " + t);
    const visible = r => r.user_id === uid && active(uid);
    if (method === "GET") { let rows = db[t].filter(r => visible(r) && match(r, f)); const o = url.searchParams.get("order");
      if (o) { const [col, dir] = o.split("."); rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : -1) * (dir === "desc" ? -1 : 1)); }
      const lim = url.searchParams.get("limit"); if (lim) rows = rows.slice(0, +lim);
      const cols = (url.searchParams.get("select") || "*").split(","); return { status: 200, body: rows.map(r => cols[0] === "*" ? r : Object.fromEntries(cols.map(c => [c, r[c] ?? null]))) }; }
    if (method === "DELETE") { if (t === "plans") db.plans.filter(r => visible(r) && match(r, f)).forEach(archive);
      const before = db[t].length; db[t] = db[t].filter(r => !(visible(r) && match(r, f))); return { status: 204, body: null, deleted: before - db[t].length }; }
    if (method === "POST") { const rows = Array.isArray(body) ? body : [body]; const merge = /merge-duplicates/.test(headers["prefer"] || "");
      for (const r of rows) { if (!uid || r.user_id !== uid || !active(uid)) return err(403, `new row violates row-level security policy for table "${t}"`);
        const i = db[t].findIndex(x => PK[t].every(k => x[k] === r[k]));
        if (i >= 0) { if (!merge) return err(409, "duplicate key", "23505");
          if (t === "plans" && JSON.stringify(db[t][i].plan) !== JSON.stringify(r.plan)) archive(db[t][i]);
          db[t][i] = { ...db[t][i], ...r }; } else db[t].push({ updated_at: new Date().toISOString(), ...r }); }
      return { status: 201, body: null }; }
    return { status: 405, body: { message: "method" } };
  }
  return { db, handle, addUser, rpcs, opt };
}
module.exports = { createFake };
