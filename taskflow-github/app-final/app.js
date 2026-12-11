/* TaskFlow - MVP Sprint 1 (US-01 a US-04). Donnees sauvegardees dans localStorage. */
"use strict";

const KEY = "taskflow.tasks.v1";
const MAX = 100;

const $ = (s) => document.querySelector(s);
const form = $("#task-form");
const input = $("#task-input");
const error = $("#form-error");
const list = $("#task-list");
const emptyMsg = $("#empty-msg");
const counter = $("#counter");

let tasks = load();
let editingId = null;
let confirmId = null;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch (e) {
    /* stockage indisponible : l'application reste utilisable en memoire */
  }
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ===== US-01 : Ajouter une tache ===== */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (!title) {
    showError("Le titre ne peut pas être vide.");
    return;
  }
  if (title.length > MAX) {
    showError("Le titre est limité à " + MAX + " caractères.");
    return;
  }
  tasks.unshift({ id: uid(), title: title, done: false, createdAt: Date.now() });
  save();
  input.value = "";
  showError("");
  render();
  input.focus();
});
function showError(message) {
  error.textContent = message;
  input.classList.toggle("invalid", Boolean(message));
}

function btn(label, cls, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = label;
  b.addEventListener("click", fn);
  return b;
}
/* ===== US-04 : Modifier et supprimer ===== */
function buildEditRow(li, t) {
  li.classList.add("editing");
  const inp = document.createElement("input");
  inp.type = "text";
  inp.className = "edit-input";
  inp.value = t.title;
  inp.maxLength = MAX;
  inp.setAttribute("aria-label", "Modifier le titre de la tâche");
  const err = document.createElement("span");
  err.className = "edit-error";
  function commit() {
    const v = inp.value.trim();
    if (!v) {
      err.textContent = "Le titre ne peut pas être vide.";
      return;
    }
    t.title = v.slice(0, MAX);
    editingId = null;
    save();
    render();
  }
  function cancel() {
    editingId = null;
    render();
  }
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") cancel();
  });
  li.append(inp, btn("Valider", "btn btn-primary", commit), btn("Annuler", "btn", cancel), err);
  setTimeout(() => { inp.focus(); inp.select(); }, 0);
  return li;
}
function buildActions(t) {
  const box = document.createElement("div");
  box.className = "actions";
  if (t.id === confirmId) {
    const q = document.createElement("span");
    q.className = "confirm-q";
    q.textContent = "Supprimer cette tâche ?";
    box.append(
      q,
      btn("Oui, supprimer", "btn btn-danger", () => {
        tasks = tasks.filter((x) => x.id !== t.id);
        confirmId = null;
        save();
        render();
      }),
      btn("Annuler", "btn", () => { confirmId = null; render(); })
    );
  } else {
    box.append(
      btn("Modifier", "btn", () => { editingId = t.id; confirmId = null; render(); }),
      btn("Supprimer", "btn btn-ghost-danger", () => { confirmId = t.id; editingId = null; render(); })
    );
  }
  return box;
}

/* ===== Affichage (US-01 a US-04) ===== */
function render() {
  list.replaceChildren();
  for (const t of tasks) {
    const li = document.createElement("li");
    li.className = "task" + (t.done ? " done" : "");
    li.dataset.id = t.id;

    if (t.id === editingId) {
      list.append(buildEditRow(li, t));
      continue;
    }

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "check";
    cb.checked = t.done;
    cb.setAttribute("aria-label", "Marquer comme terminée : " + t.title);
    cb.addEventListener("change", () => {
      t.done = cb.checked;
      save();
      render();
    });
    li.append(cb);

    const title = document.createElement("span");
    title.className = "title";
    title.textContent = t.title;
    li.append(title);

    const badge = document.createElement("span");
    badge.className = "badge " + (t.done ? "badge-done" : "badge-todo");
    badge.textContent = t.done ? "terminée" : "à faire";
    li.append(badge);

    li.append(buildActions(t));

    list.append(li);
  }
  const left = tasks.filter((t) => !t.done).length;
  emptyMsg.hidden = tasks.length > 0;
  counter.textContent = tasks.length === 0 ? "" : left + (left > 1 ? " tâches restantes" : " tâche restante");
}

render();
