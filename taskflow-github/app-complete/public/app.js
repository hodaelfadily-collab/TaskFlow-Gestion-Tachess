/* TaskFlow - version complète (US-01 à US-10).
   Sans serveur : mode local (localStorage). Avec `node server.js` : comptes, partage et synchronisation. */
"use strict";

const LS_STATE = "taskflow.state.v2";
const LS_SESSION = "taskflow.session.v1";
const MAX = 100;
const POLL_MS = 3000;           // US-10 : une modification apparaît ailleurs en moins de 5 secondes
const $ = (s) => document.querySelector(s);

/* ---------- utilitaires ---------- */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const btn = (label, cls, fn) => h("button", { type: "button", class: cls, onclick: fn }, label);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function fmtDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}
function fmtDateTime(s) {
  return new Date(s).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function toast(msg) {
  const t = h("div", { class: "toast" }, msg);
  $("#toasts").append(t);
  setTimeout(() => t.remove(), 8000);
}

/* ---------- état ---------- */
let state = { tasks: [], cats: [] };       // les suppressions sont des "tombstones" (deleted:true) pour la synchronisation
let session = null;                         // { token, email }
let lists = [];
let currentList = null;                     // { id, name, owner, right }
let shares = [];
let serverUp = false;
let pollTimer = null;
let lastSync = null;
const ui = { status: "all", cat: "", q: "", sortDue: false, editingId: null, confirmId: null, confirmAccount: false };

const isOwnerOrLocal = () => !session || (currentList && currentList.right === "owner");
const canWrite = () => !session || !currentList || currentList.right === "owner" || currentList.right === "write";
const catById = (id) => (id ? state.cats.find((c) => c.id === id && !c.deleted) : undefined);
const touch = (o) => { o.updatedAt = Date.now(); };

function loadLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_STATE));
    if (d && Array.isArray(d.tasks)) state = { tasks: d.tasks, cats: Array.isArray(d.cats) ? d.cats : [] };
  } catch (e) { /* ignore */ }
  try {
    const s = JSON.parse(localStorage.getItem(LS_SESSION));
    if (s && s.token) session = s;
  } catch (e) { /* ignore */ }
}
function persistLocal() {
  if (!isOwnerOrLocal()) return;
  try { localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) { /* stockage indisponible */ }
}
function mergeById(a, b) {
  const m = new Map();
  for (const x of a.concat(b)) {
    const o = m.get(x.id);
    if (!o || (x.updatedAt || 0) >= (o.updatedAt || 0)) m.set(x.id, x);
  }
  return [...m.values()];
}
function changed() {
  persistLocal();
  render();
  if (session && canWrite()) { clearTimeout(changed.t); changed.t = setTimeout(push, 150); }
}

/* ---------- réseau (US-10) ---------- */
async function api(method, url, body) {
  const headers = { "Content-Type": "application/json" };
  if (session) headers.Authorization = "Bearer " + session.token;
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || "Erreur " + r.status), { status: r.status });
  return data;
}
function setSync(ok) {
  if (ok) lastSync = new Date();
  const el = $("#sync-status");
  if (el) el.textContent = ok ? "Synchronisé " + lastSync.toLocaleTimeString("fr-FR") : "Hors ligne";
}
function applyRemote(d) {
  const before = JSON.stringify(state) + JSON.stringify(shares);
  state = { tasks: mergeById(state.tasks, d.tasks || []), cats: mergeById(state.cats, d.cats || []) };
  if (currentList && d.right) currentList.right = d.right;
  shares = d.shares || [];
  persistLocal();
  setSync(true);
  if (JSON.stringify(state) + JSON.stringify(shares) !== before && !ui.editingId) render();
}
async function push() {
  if (!session || !currentList || !canWrite()) return;
  try { applyRemote(await api("PUT", "/api/lists/" + currentList.id, { tasks: state.tasks, cats: state.cats })); }
  catch (e) { syncError(e); }
}
async function pull() {
  if (!session || !currentList) return;
  try { applyRemote(await api("GET", "/api/lists/" + currentList.id)); }
  catch (e) { syncError(e); }
}
function syncError(e) {
  if (e.status === 401) { toast("Session expirée, reconnectez-vous."); clearSession(); }
  else if (e.status === 403) { toast("Vous n'avez plus accès à cette liste."); switchList(lists.find((l) => l.right === "owner").id); }
  else setSync(false);
}
function startPolling() { stopPolling(); pollTimer = setInterval(pollTick, POLL_MS); }
function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }
async function pollTick() { await refreshLists(); await pull(); }

function fillListSelect() {
  const sel = $("#list-select");
  sel.replaceChildren(...lists.map((l) => h("option", { value: l.id }, l.name + (l.right === "read" ? " (lecture seule)" : l.right === "write" ? " (modification)" : ""))));
  if (currentList) sel.value = currentList.id;
  $("#list-bar").hidden = lists.length < 2;
}
async function loadLists() {
  lists = await api("GET", "/api/lists");
  fillListSelect();
}
async function refreshLists() {      // détecte une nouvelle invitation ou un accès retiré
  if (!session) return;
  try {
    const fresh = await api("GET", "/api/lists");
    if (JSON.stringify(fresh) === JSON.stringify(lists)) return;
    lists = fresh;
    fillListSelect();
    const cur = currentList && lists.find((l) => l.id === currentList.id);
    if (!cur) { toast("Vous n'avez plus accès à cette liste."); await switchList(lists.find((l) => l.right === "owner").id); }
    else { currentList.right = cur.right; render(); }
  } catch (e) { syncError(e); }
}
async function switchList(id) {
  currentList = lists.find((l) => l.id === id) || lists[0];
  $("#list-select").value = currentList.id;
  state = { tasks: [], cats: [] }; shares = [];
  ui.editingId = null; ui.confirmId = null;
  if (currentList.right === "owner") loadLocal2();
  render();
  await pull();
  render();
}
function loadLocal2() {   // recharge le cache local de MA liste
  try { const d = JSON.parse(localStorage.getItem(LS_STATE)); if (d && Array.isArray(d.tasks)) state = { tasks: d.tasks, cats: d.cats || [] }; } catch (e) { /* ignore */ }
}
async function afterLogin() {
  await loadLists();
  currentList = lists.find((l) => l.right === "owner");
  await push();                 // importe dans le compte les tâches créées en mode local
  await loadLists();
  startPolling();
  renderAccount();
  render();
}
async function authenticate(mode) {
  const err = $("#auth-error");
  err.textContent = "";
  try {
    const d = await api("POST", "/api/" + mode, { email: $("#auth-email").value, password: $("#auth-password").value });
    session = { token: d.token, email: d.email };
    try { localStorage.setItem(LS_SESSION, JSON.stringify(session)); } catch (e) { /* ignore */ }
    $("#auth-password").value = "";
    $("#auth-panel").hidden = true;
    await afterLogin();
  } catch (e) { err.textContent = e.message; }
}
function clearSession() {
  session = null; lists = []; currentList = null; shares = [];
  stopPolling();
  state = { tasks: [], cats: [] };
  try { localStorage.removeItem(LS_SESSION); localStorage.removeItem(LS_STATE); } catch (e) { /* ignore */ }
  $("#list-bar").hidden = true;
  ui.confirmAccount = false;
  renderAccount();
  render();
}
async function logout() { try { await api("POST", "/api/logout"); } catch (e) { /* ignore */ } clearSession(); }
async function deleteAccount() { try { await api("DELETE", "/api/account"); clearSession(); } catch (e) { toast(e.message); } }

/* ---------- US-01 : ajouter une tâche (+ US-05 échéance, US-06 catégorie, US-08 rappel) ---------- */
function showError(message) {
  $("#form-error").textContent = message;
  $("#task-input").classList.toggle("invalid", Boolean(message));
}
function ensureNotifPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    try { Notification.requestPermission(); } catch (e) { /* ignore */ }
  }
}
$("#task-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!canWrite()) return;
  const title = $("#task-input").value.trim();
  const remindAt = $("#remind-input").value;
  if (!title) return showError("Le titre ne peut pas être vide.");
  if (title.length > MAX) return showError("Le titre est limité à " + MAX + " caractères.");
  if (remindAt && new Date(remindAt) <= new Date()) return showError("Le rappel doit être dans le futur.");
  const now = Date.now();
  state.tasks.push({
    id: uid(), title, done: false, createdAt: now, updatedAt: now,
    due: $("#due-input").value, catId: $("#cat-select").value, remindAt, notified: false, deleted: false
  });
  if (remindAt) ensureNotifPermission();
  $("#task-input").value = ""; $("#due-input").value = ""; $("#remind-input").value = "";
  showError("");
  changed();
  $("#task-input").focus();
});

/* ---------- US-06 : catégories ---------- */
$("#cat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!canWrite()) return;
  const name = $("#cat-name").value.trim();
  const err = $("#cat-error");
  if (!name) { err.textContent = "Donnez un nom à la catégorie."; return; }
  if (state.cats.some((c) => !c.deleted && c.name.toLowerCase() === name.toLowerCase())) { err.textContent = "Cette catégorie existe déjà."; return; }
  err.textContent = "";
  const now = Date.now();
  state.cats.push({ id: uid(), name, color: $("#cat-color").value, updatedAt: now, deleted: false });
  $("#cat-name").value = "";
  changed();
});
function deleteCat(c) {
  c.deleted = true; touch(c);
  for (const t of state.tasks) if (t.catId === c.id) { t.catId = ""; touch(t); }   // les tâches passent en « Sans catégorie »
  if (ui.cat === c.id) ui.cat = "";
  changed();
}
function fillCatSelect(sel, value, mode) {
  const opts = mode === "filter"
    ? [h("option", { value: "" }, "Toutes les catégories"), h("option", { value: "none" }, "Sans catégorie")]
    : [h("option", { value: "" }, "Sans catégorie")];
  for (const c of state.cats.filter((x) => !x.deleted)) opts.push(h("option", { value: c.id }, c.name));
  sel.replaceChildren(...opts);
  sel.value = [...sel.options].some((o) => o.value === value) ? value : "";
}
function renderCats() {
  fillCatSelect($("#cat-select"), $("#cat-select").value, "form");
  fillCatSelect($("#cat-filter"), ui.cat, "filter");
  ui.cat = $("#cat-filter").value;
  const rw = canWrite();
  $("#cat-form").hidden = !rw;
  $("#cat-list").replaceChildren(...state.cats.filter((c) => !c.deleted).map((c) =>
    h("li", { class: "chip" },
      h("span", { class: "dot", style: "background:" + c.color }), c.name,
      rw && h("button", { type: "button", class: "chip-x", "aria-label": "Supprimer la catégorie " + c.name, onclick: () => deleteCat(c) }, "×"))));
}

/* ---------- US-07 : filtres et recherche ---------- */
$("#search-input").addEventListener("input", (e) => { ui.q = e.target.value; render(); });
$("#status-filter").addEventListener("change", (e) => { ui.status = e.target.value; render(); });
$("#cat-filter").addEventListener("change", (e) => { ui.cat = e.target.value; render(); });
$("#sort-due").addEventListener("click", () => { ui.sortDue = !ui.sortDue; render(); });

function filtered() {
  let a = state.tasks.filter((t) => !t.deleted);
  if (ui.status === "todo") a = a.filter((t) => !t.done);
  else if (ui.status === "done") a = a.filter((t) => t.done);
  if (ui.cat === "none") a = a.filter((t) => !catById(t.catId));
  else if (ui.cat) a = a.filter((t) => t.catId === ui.cat);
  const q = ui.q.trim().toLowerCase();
  if (q) a = a.filter((t) => t.title.toLowerCase().includes(q));
  a.sort((x, y) => y.createdAt - x.createdAt);                          // US-02 : plus récentes en premier
  if (ui.sortDue) a.sort((x, y) => (x.due && y.due ? (x.due < y.due ? -1 : x.due > y.due ? 1 : 0) : x.due ? -1 : y.due ? 1 : 0));   // US-05
  return a;
}

/* ---------- US-08 : rappels ---------- */
function checkReminders() {
  if (!isOwnerOrLocal()) return;
  const now = Date.now();
  let fired = false;
  for (const t of state.tasks) {
    if (t.deleted || t.done || !t.remindAt || t.notified) continue;     // aucun rappel pour une tâche terminée
    if (new Date(t.remindAt).getTime() <= now) {
      t.notified = true; touch(t); fired = true;
      const msg = "Rappel : " + t.title;
      if ("Notification" in window && Notification.permission === "granted") {
        try { new Notification("TaskFlow", { body: msg }); } catch (e) { /* ignore */ }
      }
      toast(msg);
    }
  }
  if (fired) changed();
}

/* ---------- affichage (US-02, US-03, US-04, US-05, US-06, US-08) ---------- */
function buildEditRow(li, t) {
  li.classList.add("editing");
  const inp = h("input", { type: "text", class: "edit-input", value: t.title, maxLength: MAX, "aria-label": "Modifier le titre de la tâche" });
  const due = h("input", { type: "date", value: t.due, "aria-label": "Échéance" });
  const cat = h("select", { "aria-label": "Catégorie" });
  fillCatSelect(cat, t.catId, "form");
  const rem = h("input", { type: "datetime-local", value: t.remindAt, "aria-label": "Rappel" });
  const err = h("span", { class: "edit-error" });
  const cancel = () => { ui.editingId = null; render(); };
  const commit = () => {
    const v = inp.value.trim();
    if (!v) { err.textContent = "Le titre ne peut pas être vide."; return; }
    if (rem.value && rem.value !== t.remindAt && new Date(rem.value) <= new Date()) { err.textContent = "Le rappel doit être dans le futur."; return; }
    t.title = v.slice(0, MAX);
    t.due = due.value;
    t.catId = cat.value;
    if (rem.value !== t.remindAt) { t.remindAt = rem.value; t.notified = false; if (rem.value) ensureNotifPermission(); }   // vider le champ désactive le rappel
    touch(t);
    ui.editingId = null;
    changed();
  };
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") cancel(); });
  li.append(inp, due, cat, rem, btn("Valider", "btn btn-primary", commit), btn("Annuler", "btn", cancel), err);
  setTimeout(() => { inp.focus(); inp.select(); }, 0);
  return li;
}
function buildActions(t) {
  const box = h("div", { class: "actions" });
  if (t.id === ui.confirmId) {
    box.append(
      h("span", { class: "confirm-q" }, "Supprimer cette tâche ?"),
      btn("Oui, supprimer", "btn btn-danger", () => { t.deleted = true; touch(t); ui.confirmId = null; changed(); }),
      btn("Annuler", "btn", () => { ui.confirmId = null; render(); }));
  } else {
    box.append(
      btn("Modifier", "btn", () => { ui.editingId = t.id; ui.confirmId = null; render(); }),
      btn("Supprimer", "btn btn-ghost-danger", () => { ui.confirmId = t.id; ui.editingId = null; render(); }));
  }
  return box;
}
function buildRow(t) {
  const li = h("li", { class: "task" + (t.done ? " done" : ""), dataset: { id: t.id } });
  if (t.id === ui.editingId && canWrite()) return buildEditRow(li, t);
  const rw = canWrite();
  const cat = catById(t.catId);
  const overdue = t.due && !t.done && t.due < todayStr();
  li.append(
    h("input", { type: "checkbox", class: "check", checked: t.done, disabled: !rw, "aria-label": "Marquer comme terminée : " + t.title,
      onchange: (e) => { t.done = e.target.checked; touch(t); changed(); } }),
    h("div", { class: "main" },
      h("span", { class: "title" }, t.title),
      h("div", { class: "meta" },
        h("span", { class: "badge " + (t.done ? "badge-done" : "badge-todo") }, t.done ? "terminée" : "à faire"),
        cat && h("span", { class: "pill", style: "background:" + cat.color }, cat.name),
        t.due && h("span", { class: "due" + (overdue ? " overdue" : "") }, "Échéance : " + fmtDate(t.due)),
        overdue && h("span", { class: "badge badge-late" }, "En retard"),
        t.remindAt && !t.done && !t.notified && h("span", { class: "due" }, "Rappel : " + fmtDateTime(t.remindAt)))),
    rw && buildActions(t));
  return li;
}
function render() {
  const rw = canWrite();
  $("#task-form").hidden = !rw;
  $("#ro-banner").hidden = !(session && currentList && currentList.right === "read");
  $("#sort-due").setAttribute("aria-pressed", String(ui.sortDue));
  $("#sort-due").classList.toggle("on", ui.sortDue);
  renderCats();
  const all = state.tasks.filter((t) => !t.deleted);
  const shown = filtered();
  $("#task-list").replaceChildren(...shown.map(buildRow));
  const left = all.filter((t) => !t.done).length;
  $("#counter").textContent = all.length === 0 ? "" : left + (left > 1 ? " tâches restantes" : " tâche restante");
  const empty = $("#empty-msg");
  empty.hidden = shown.length > 0;
  empty.textContent = all.length === 0 ? "Aucune tâche pour le moment" : "Aucun résultat";
  renderSharePanel();
}

/* ---------- US-09 : partage ---------- */
function renderSharePanel() {
  const panel = $("#share-panel");
  panel.hidden = !(session && currentList && currentList.right === "owner");
  if (panel.hidden) return;
  $("#share-list").replaceChildren(...shares.map((s) =>
    h("li", { class: "chip" }, s.email + " : " + (s.right === "write" ? "modification" : "lecture seule"),
      h("button", { type: "button", class: "chip-x", "aria-label": "Retirer l'accès de " + s.email, onclick: () => unshare(s.email) }, "×"))));
}
$("#share-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#share-error");
  err.textContent = "";
  try {
    await api("POST", "/api/lists/" + currentList.id + "/shares", { email: $("#share-email").value, right: $("#share-right").value });
    $("#share-email").value = "";
    await pull();
  } catch (x) { err.textContent = x.message; }
});
async function unshare(email) {
  try { await api("DELETE", "/api/lists/" + currentList.id + "/shares?email=" + encodeURIComponent(email)); await pull(); }
  catch (x) { toast(x.message); }
}
$("#list-select").addEventListener("change", (e) => switchList(e.target.value));

/* ---------- compte (US-10) ---------- */
function renderAccount() {
  const box = $("#account");
  box.replaceChildren();
  $("#server-note").hidden = serverUp;
  if (!serverUp) return;
  if (!session) { box.append(btn("Se connecter", "btn btn-primary", () => { const p = $("#auth-panel"); p.hidden = !p.hidden; })); return; }
  box.append(h("span", { class: "who" }, session.email), h("span", { id: "sync-status", class: "hint" }), btn("Se déconnecter", "btn", logout));
  if (ui.confirmAccount) {
    box.append(h("span", { class: "confirm-q" }, "Supprimer le compte ?"),
      btn("Oui", "btn btn-danger", deleteAccount), btn("Non", "btn", () => { ui.confirmAccount = false; renderAccount(); }));
  } else box.append(btn("Supprimer mon compte", "btn btn-ghost-danger", () => { ui.confirmAccount = true; renderAccount(); }));
  if (lastSync) setSync(true);
}
$("#auth-form").addEventListener("submit", (e) => { e.preventDefault(); authenticate("login"); });
$("#auth-register").addEventListener("click", () => authenticate("register"));

/* ---------- démarrage ---------- */
async function init() {
  loadLocal();
  render();
  setInterval(checkReminders, 10000);
  checkReminders();
  try { await api("GET", "/api/ping"); serverUp = true; } catch (e) { serverUp = false; }
  renderAccount();
  if (serverUp && session) {
    try { await afterLogin(); } catch (e) { if (e.status === 401) clearSession(); }
  }
}
init();
