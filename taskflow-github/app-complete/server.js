"use strict";
/* TaskFlow - serveur (US-09 partage, US-10 comptes et synchronisation).
   Aucune dépendance : Node.js 18+ suffit.   Lancer :  node server.js  puis ouvrir http://localhost:3000 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "data.json");
const PUB = path.join(__dirname, "public");

let db = { users: {}, lists: {}, sessions: {} };
try { db = Object.assign(db, JSON.parse(fs.readFileSync(DATA_FILE, "utf8"))); } catch (e) { /* premier lancement */ }
function save() { fs.writeFileSync(DATA_FILE, JSON.stringify(db)); }

const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString("hex");
const normEmail = (e) => String(e || "").trim().toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 120;

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > 1e6) { reject(new Error("trop gros")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}
function authUser(req) {
  const m = /^Bearer (\w+)$/.exec(req.headers.authorization || "");
  const id = m && db.sessions[m[1]];
  return id && db.users[id] ? { user: db.users[id], token: m[1] } : null;
}
function newSession(user) {
  const token = crypto.randomBytes(24).toString("hex");
  db.sessions[token] = user.id; save();
  return token;
}
function mergeById(a, b) {          // fusion tâche par tâche : la modification la plus récente gagne
  const m = new Map();
  for (const x of a.concat(b)) {
    if (!x || typeof x.id !== "string") continue;
    const o = m.get(x.id);
    if (!o || (x.updatedAt || 0) >= (o.updatedAt || 0)) m.set(x.id, x);
  }
  return [...m.values()];
}
function listOf(ownerId) { return (db.lists[ownerId] = db.lists[ownerId] || { tasks: [], cats: [], shares: [] }); }
function rightFor(user, ownerId) {
  if (user.id === ownerId) return "owner";
  const l = db.lists[ownerId];
  const s = l && l.shares.find((x) => x.email === user.email);
  return s ? s.right : null;
}

async function api(req, res, u) {
  const p = u.pathname, method = req.method;
  if (p === "/api/ping") return send(res, 200, { ok: true });

  if (method === "POST" && (p === "/api/register" || p === "/api/login")) {
    const b = await readBody(req);
    const email = normEmail(b.email), password = String(b.password || "");
    if (p === "/api/register") {
      if (!validEmail(email)) return send(res, 400, { error: "Adresse e-mail invalide." });
      if (password.length < 6) return send(res, 400, { error: "Mot de passe : 6 caractères minimum." });
      if (Object.values(db.users).some((x) => x.email === email)) return send(res, 409, { error: "Un compte existe déjà avec cet e-mail." });
      const id = crypto.randomBytes(8).toString("hex"), salt = crypto.randomBytes(16).toString("hex");
      db.users[id] = { id, email, salt, hash: hashPw(password, salt) };
      listOf(id); save();
      return send(res, 201, { token: newSession(db.users[id]), email });
    }
    const user = Object.values(db.users).find((x) => x.email === email);
    if (!user || !crypto.timingSafeEqual(Buffer.from(hashPw(password, user.salt)), Buffer.from(user.hash)))
      return send(res, 401, { error: "E-mail ou mot de passe incorrect." });
    return send(res, 200, { token: newSession(user), email });
  }

  const auth = authUser(req);
  if (!auth) return send(res, 401, { error: "Non connecté." });
  const user = auth.user;

  if (method === "POST" && p === "/api/logout") { delete db.sessions[auth.token]; save(); return send(res, 200, { ok: true }); }

  if (method === "DELETE" && p === "/api/account") {
    delete db.users[user.id]; delete db.lists[user.id];
    for (const t of Object.keys(db.sessions)) if (db.sessions[t] === user.id) delete db.sessions[t];
    for (const l of Object.values(db.lists)) l.shares = l.shares.filter((s) => s.email !== user.email);
    save(); return send(res, 200, { ok: true });
  }

  if (method === "GET" && p === "/api/lists") {
    const out = [{ id: user.id, name: "Ma liste", owner: user.email, right: "owner" }];
    for (const [ownerId, l] of Object.entries(db.lists)) {
      const s = ownerId !== user.id && l.shares.find((x) => x.email === user.email);
      if (s && db.users[ownerId]) out.push({ id: ownerId, name: "Liste de " + db.users[ownerId].email, owner: db.users[ownerId].email, right: s.right });
    }
    return send(res, 200, out);
  }

  let m = /^\/api\/lists\/(\w+)$/.exec(p);
  if (m) {
    const right = rightFor(user, m[1]);
    if (!right) return send(res, 403, { error: "Accès refusé." });
    const l = listOf(m[1]);
    if (method === "GET") return send(res, 200, { tasks: l.tasks, cats: l.cats, right, shares: right === "owner" ? l.shares : undefined });
    if (method === "PUT") {
      if (right === "read") return send(res, 403, { error: "Liste en lecture seule." });
      const b = await readBody(req);
      l.tasks = mergeById(l.tasks, Array.isArray(b.tasks) ? b.tasks : []);
      l.cats = mergeById(l.cats, Array.isArray(b.cats) ? b.cats : []);
      save();
      return send(res, 200, { tasks: l.tasks, cats: l.cats, right, shares: right === "owner" ? l.shares : undefined });
    }
  }

  m = /^\/api\/lists\/(\w+)\/shares$/.exec(p);
  if (m) {
    if (rightFor(user, m[1]) !== "owner") return send(res, 403, { error: "Réservé au propriétaire." });
    const l = listOf(m[1]);
    if (method === "POST") {
      const b = await readBody(req), email = normEmail(b.email);
      if (!validEmail(email)) return send(res, 400, { error: "Adresse e-mail invalide." });
      if (email === user.email) return send(res, 400, { error: "C'est déjà votre liste." });
      if (b.right !== "read" && b.right !== "write") return send(res, 400, { error: "Droit invalide." });
      const s = l.shares.find((x) => x.email === email);
      if (s) s.right = b.right; else l.shares.push({ email, right: b.right });
      save(); return send(res, 200, { shares: l.shares });
    }
    if (method === "DELETE") {
      const email = normEmail(u.searchParams.get("email"));
      l.shares = l.shares.filter((x) => x.email !== email);
      save(); return send(res, 200, { shares: l.shares });
    }
  }
  return send(res, 404, { error: "Introuvable." });
}

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
function serveStatic(req, res, u) {
  let rel = decodeURIComponent(u.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end("Introuvable"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://localhost");
    if (u.pathname.startsWith("/api/")) return await api(req, res, u);
    return serveStatic(req, res, u);
  } catch (e) {
    if (!res.headersSent) send(res, 400, { error: "Requête invalide." });
  }
});
if (require.main === module) server.listen(PORT, () => console.log("TaskFlow : http://localhost:" + PORT));
module.exports = server;
