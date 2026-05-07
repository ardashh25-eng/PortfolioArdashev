const STORAGE_KEY = "retrodash.todos.v1";

/** @typedef {{id: string, text: string, done: boolean, createdAt: number}} Todo */

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatDate(d) {
  const fmt = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "2-digit",
  });
  const s = fmt.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function getTZLabel() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const offsetMin = new Date().getTimezoneOffset();
    const sign = offsetMin <= 0 ? "+" : "-";
    const abs = Math.abs(offsetMin);
    const hh = pad2(Math.floor(abs / 60));
    const mm = pad2(abs % 60);
    return `${tz} (UTC${sign}${hh}:${mm})`;
  } catch {
    return "Local time";
  }
}

function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** @returns {Todo[]} */
function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((t) => ({
        id: String(t.id ?? uid()),
        text: String(t.text ?? "").slice(0, 120),
        done: Boolean(t.done),
        createdAt: Number(t.createdAt ?? Date.now()),
      }))
      .filter((t) => t.text.trim().length > 0);
  } catch {
    return [];
  }
}

/** @param {Todo[]} todos */
function saveTodos(todos) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function renderTodos(state) {
  const { listEl, emptyEl, todos } = state;
  listEl.innerHTML = "";

  emptyEl.hidden = todos.length !== 0;

  for (const t of todos) {
    const li = el("li", "todo-item");
    li.dataset.id = t.id;
    li.dataset.done = String(t.done);

    const check = el("button", "todo-check");
    check.type = "button";
    check.setAttribute("aria-label", t.done ? "Снять выполнение" : "Отметить выполненным");

    const text = el("div", "todo-text", t.text);
    text.title = t.text;

    const actions = el("div", "todo-actions");

    const editBtn = el("button", "icon-btn", "✎");
    editBtn.type = "button";
    editBtn.setAttribute("aria-label", "Переименовать");

    const delBtn = el("button", "icon-btn icon-btn--danger", "✕");
    delBtn.type = "button";
    delBtn.setAttribute("aria-label", "Удалить");

    actions.append(editBtn, delBtn);

    li.append(check, text, actions);
    listEl.append(li);
  }
}

function startEdit(state, id) {
  const idx = state.todos.findIndex((t) => t.id === id);
  if (idx < 0) return;

  const li = state.listEl.querySelector(`.todo-item[data-id="${CSS.escape(id)}"]`);
  if (!li) return;

  const t = state.todos[idx];
  const textEl = li.querySelector(".todo-text");
  if (!textEl) return;

  const input = el("input", "todo-add__input");
  input.value = t.text;
  input.maxLength = 120;
  input.setAttribute("aria-label", "Редактирование задачи");

  textEl.replaceWith(input);
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);

  const commit = () => {
    const next = input.value.trim();
    if (!next) {
      state.todos.splice(idx, 1);
    } else {
      state.todos[idx] = { ...t, text: next };
    }
    saveTodos(state.todos);
    renderTodos(state);
  };

  const cancel = () => {
    renderTodos(state);
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") commit();
    else if (e.key === "Escape") cancel();
  });
  input.addEventListener("blur", commit, { once: true });
}

function initTodos() {
  const form = document.getElementById("todoForm");
  const input = document.getElementById("todoInput");
  const listEl = document.getElementById("todoList");
  const emptyEl = document.getElementById("todoEmpty");
  const clearCompletedBtn = document.getElementById("clearCompletedBtn");
  const clearAllBtn = document.getElementById("clearAllBtn");

  const state = {
    todos: loadTodos(),
    form,
    input,
    listEl,
    emptyEl,
    clearCompletedBtn,
    clearAllBtn,
  };

  renderTodos(state);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    state.todos.unshift({ id: uid(), text, done: false, createdAt: Date.now() });
    saveTodos(state.todos);
    input.value = "";
    renderTodos(state);
  });

  listEl.addEventListener("click", (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    const li = target.closest(".todo-item");
    if (!li) return;
    const id = li.dataset.id;
    if (!id) return;

    if (target.classList.contains("todo-check")) {
      const t = state.todos.find((x) => x.id === id);
      if (!t) return;
      t.done = !t.done;
      saveTodos(state.todos);
      renderTodos(state);
      return;
    }

    if (target.classList.contains("icon-btn--danger")) {
      state.todos = state.todos.filter((x) => x.id !== id);
      saveTodos(state.todos);
      renderTodos(state);
      return;
    }

    if (target.classList.contains("icon-btn")) {
      startEdit(state, id);
    }
  });

  listEl.addEventListener("dblclick", (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    const li = target.closest(".todo-item");
    if (!li) return;
    const id = li.dataset.id;
    if (!id) return;
    startEdit(state, id);
  });

  clearCompletedBtn.addEventListener("click", () => {
    state.todos = state.todos.filter((t) => !t.done);
    saveTodos(state.todos);
    renderTodos(state);
  });

  clearAllBtn.addEventListener("click", () => {
    state.todos = [];
    saveTodos(state.todos);
    renderTodos(state);
  });
}

function initClock() {
  const timeEl = document.getElementById("clockTime");
  const dateEl = document.getElementById("clockDate");
  const tzEl = document.getElementById("clockTZ");

  tzEl.textContent = getTZLabel();

  const tick = () => {
    const d = new Date();
    timeEl.textContent = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    dateEl.textContent = formatDate(d);
  };

  tick();
  setInterval(tick, 250);
}

function initDockMagnify() {
  const dock = document.getElementById("dockLinks");
  if (!dock) return;

  const nodes = [...dock.querySelectorAll("[data-dock-magnify]")].filter((n) => n instanceof HTMLElement);
  if (!nodes.length) return;

  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  /** Тач без hover: упрощаем до CSS‑ховера/фокуса */
  const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches;

  if (prefersReducedMotion || coarsePointer) {
    dock.classList.add("dock--reduced-motion");
    return;
  }

  /** @type {{ el: HTMLElement, cx: number, cy: number }[]} */
  const rects = [];

  const measure = () => {
    rects.length = 0;
    for (const el of nodes) {
      const r = el.getBoundingClientRect();
      rects.push({
        el,
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
      });
    }
  };

  const resetTransforms = () => {
    for (const { el } of rects) el.style.transform = "";
  };

  measure();

  let cachedW = window.innerWidth;
  let cachedH = window.innerHeight;

  const sigma = 86;
  const sigma2 = 2 * sigma * sigma;
  const maxBoost = 0.58;

  let raf = 0;

  /** @param {PointerEvent} e */
  const applyPointer = (e) => {
    for (let i = 0; i < rects.length; i++) {
      const { el, cx, cy } = rects[i];
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const boost = Math.exp(-(dx * dx + dy * dy) / sigma2);
      const scale = 1 + maxBoost * boost;
      el.style.transform = `scale(${scale})`;
    }
  };

  /** @type {PointerEvent|null} */
  let pendingEvent = null;

  const flush = () => {
    raf = 0;
    if (!pendingEvent) return;
    applyPointer(pendingEvent);
  };

  dock.addEventListener(
    "pointerenter",
    () => {
      dock.classList.add("dock--js-active");
      measure();
      cachedW = window.innerWidth;
      cachedH = window.innerHeight;
    },
    { passive: true },
  );

  dock.addEventListener(
    "pointermove",
    (e) => {
      if (cachedW !== window.innerWidth || cachedH !== window.innerHeight) {
        cachedW = window.innerWidth;
        cachedH = window.innerHeight;
        measure();
      }
      pendingEvent = e;
      if (!raf) raf = window.requestAnimationFrame(flush);
    },
    { passive: true },
  );

  dock.addEventListener(
    "pointerleave",
    () => {
      dock.classList.remove("dock--js-active");
      pendingEvent = null;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      resetTransforms();
    },
    { passive: true },
  );

  dock.addEventListener(
    "pointerdown",
    () => measure(),
    { passive: true },
  );

  window.addEventListener(
    "resize",
    () => {
      cachedW = window.innerWidth;
      cachedH = window.innerHeight;
      measure();
      if (pendingEvent) applyPointer(pendingEvent);
    },
    { passive: true },
  );
}

document.addEventListener("DOMContentLoaded", () => {
  initClock();
  initTodos();
  initDockMagnify();
});

