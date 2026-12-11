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


/* ===== Affichage (US-01 a US-04) ===== */
function render() {
  list.replaceChildren();
  for (const t of tasks) {
    const li = document.createElement("li");
    li.className = "task" + (t.done ? " done" : "");
    li.dataset.id = t.id;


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


    list.append(li);
  }
  const left = tasks.filter((t) => !t.done).length;
  emptyMsg.hidden = tasks.length > 0;
  counter.textContent = tasks.length === 0 ? "" : left + (left > 1 ? " tâches restantes" : " tâche restante");
}

render();
