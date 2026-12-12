import {
  COLUMNS,
  addTask,
  createBoardState,
  deleteTask,
  exportBoardJson,
  filterTasks,
  importBoardJson,
  moveTask,
} from "./store.js";

const STORAGE_KEY = "devboard.state.v1";

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createBoardState();
    return importBoardJson(raw);
  } catch {
    return createBoardState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, exportBoardJson(state));
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
}

// Theme toggle following <meta name="color-scheme"> + localStorage override
const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
const themeToggleBtn = document.getElementById("themeToggle");
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

function getSystemScheme() {
  return darkQuery.matches ? "dark" : "light";
}

function getRenderedScheme() {
  const content = metaColorScheme?.getAttribute("content") || "light dark";
  if (content === "light" || content === "dark") return content;
  return getSystemScheme();
}

themeToggleBtn?.addEventListener("click", () => {
  const target = getRenderedScheme() === "dark" ? "light" : "dark";
  const system = getSystemScheme();
  try {
    if (target === system) {
      localStorage.removeItem("color-scheme");
      metaColorScheme?.setAttribute("content", "light dark");
    } else {
      localStorage.setItem("color-scheme", target);
      metaColorScheme?.setAttribute("content", target);
    }
  } catch {
    metaColorScheme?.setAttribute("content", target === system ? "light dark" : target);
  }
});

window.addEventListener("storage", (e) => {
  if (e.key === "color-scheme" && metaColorScheme) {
    metaColorScheme.setAttribute("content", e.newValue ?? "light dark");
  }
});

// Board state & rendering
let state = loadPersistedState();
let searchQuery = "";
let priorityFilter = "all";
let draggedTaskId = null;

const boardEl = document.getElementById("board");
const searchInput = document.getElementById("searchInput");
const prioritySelect = document.getElementById("priorityFilter");
const taskDialog = document.getElementById("taskDialog");
const taskForm = document.getElementById("taskForm");
const newTaskBtn = document.getElementById("newTaskBtn");
const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");

// Fallback light-dismiss for browsers lacking native dialog closedby="any"
if (taskDialog && !("closedBy" in HTMLDialogElement.prototype)) {
  const isOutside = (e) => {
    const r = taskDialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  taskDialog.addEventListener("pointerdown", (e) => {
    pressedOutside = isOutside(e);
  });
  taskDialog.addEventListener("pointerup", (e) => {
    if (pressedOutside && isOutside(e)) {
      taskDialog.close();
    }
  });
}

taskDialog?.addEventListener("close", () => {
  taskDialog.returnValue = "";
});

newTaskBtn?.addEventListener("click", () => {
  taskForm?.reset();
  taskDialog?.showModal();
});

taskForm?.addEventListener("submit", (e) => {
  const submitter = e.submitter;
  if (submitter && submitter.getAttribute("value") === "cancel") {
    return;
  }
  e.preventDefault();
  const data = new FormData(taskForm);
  const title = String(data.get("title") || "").trim();
  if (!title) return;

  state = addTask(state, {
    title,
    tag: String(data.get("tag") || "general"),
    priority: String(data.get("priority") || "medium"),
    column: String(data.get("column") || "backlog"),
  });
  saveState(state);
  renderBoard();
  taskDialog?.close("created");
});

searchInput?.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderBoard();
});

prioritySelect?.addEventListener("change", (e) => {
  priorityFilter = e.target.value;
  renderBoard();
});

exportBtn?.addEventListener("click", () => {
  const blob = new Blob([exportBoardJson(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "devboard-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

importInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    state = importBoardJson(text);
    saveState(state);
    renderBoard();
  } catch (err) {
    alert(err instanceof Error ? err.message : "Failed to import JSON");
  } finally {
    e.target.value = "";
  }
});

// Keyboard shortcuts: `/` focus search, `n` new task modal
document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || taskDialog?.open) {
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    searchInput?.focus();
  } else if (e.key === "n") {
    e.preventDefault();
    taskForm?.reset();
    taskDialog?.showModal();
  }
});

function renderBoard() {
  if (!boardEl) return;
  const visible = filterTasks(state, {
    query: searchQuery,
    priority: priorityFilter,
  });

  boardEl.replaceChildren();

  for (const col of COLUMNS) {
    const colTasks = visible.filter((t) => t.column === col.id);

    const section = document.createElement("section");
    section.className = "column";
    section.dataset.column = col.id;
    section.setAttribute("aria-label", col.label);

    section.addEventListener("dragover", (e) => {
      e.preventDefault();
      section.classList.add("is-drop-target");
    });
    section.addEventListener("dragleave", () => {
      section.classList.remove("is-drop-target");
    });
    section.addEventListener("drop", (e) => {
      e.preventDefault();
      section.classList.remove("is-drop-target");
      if (draggedTaskId) {
        state = moveTask(state, draggedTaskId, col.id);
        draggedTaskId = null;
        saveState(state);
        renderBoard();
      }
    });

    const header = document.createElement("div");
    header.className = "column-header";
    const h2 = document.createElement("h2");
    h2.textContent = col.label;
    const count = document.createElement("span");
    count.className = "badge";
    count.textContent = String(colTasks.length);
    header.append(h2, count);

    const list = document.createElement("div");
    list.className = "task-list";

    if (colTasks.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-col";
      empty.textContent = "No matching tasks";
      list.append(empty);
    } else {
      for (const task of colTasks) {
        list.append(createTaskCard(task));
      }
    }

    section.append(header, list);
    boardEl.append(section);
  }
}

function createTaskCard(task) {
  const card = document.createElement("article");
  card.className = "task-card";
  card.draggable = true;
  card.dataset.priority = task.priority;

  card.addEventListener("dragstart", () => {
    draggedTaskId = task.id;
    card.classList.add("is-dragging");
  });
  card.addEventListener("dragend", () => {
    card.classList.remove("is-dragging");
  });

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";
  const tag = document.createElement("span");
  tag.className = "pill";
  tag.textContent = `#${task.tag}`;
  const prio = document.createElement("span");
  prio.className = `pill pill-${task.priority}`;
  prio.textContent = task.priority;
  meta.append(tag, prio);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const colIdx = COLUMNS.findIndex((c) => c.id === task.column);
  if (colIdx > 0) {
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "btn-ghost";
    prevBtn.textContent = "←";
    prevBtn.setAttribute("aria-label", `Move "${task.title}" to ${COLUMNS[colIdx - 1].label}`);
    prevBtn.addEventListener("click", () => {
      state = moveTask(state, task.id, COLUMNS[colIdx - 1].id);
      saveState(state);
      renderBoard();
    });
    actions.append(prevBtn);
  }
  if (colIdx < COLUMNS.length - 1) {
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "btn-ghost";
    nextBtn.textContent = "→";
    nextBtn.setAttribute("aria-label", `Move "${task.title}" to ${COLUMNS[colIdx + 1].label}`);
    nextBtn.addEventListener("click", () => {
      state = moveTask(state, task.id, COLUMNS[colIdx + 1].id);
      saveState(state);
      renderBoard();
    });
    actions.append(nextBtn);
  }

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "btn-ghost btn-danger";
  delBtn.textContent = "×";
  delBtn.setAttribute("aria-label", `Delete "${task.title}"`);
  delBtn.addEventListener("click", () => {
    state = deleteTask(state, task.id);
    saveState(state);
    renderBoard();
  });
  actions.append(delBtn);

  card.append(title, meta, actions);
  return card;
}

// Focus Timer (25 min work / 5 min break)
const timerDisplay = document.getElementById("timerDisplay");
const timerStartBtn = document.getElementById("timerStart");
const timerResetBtn = document.getElementById("timerReset");
const timerModeBtn = document.getElementById("timerMode");

let timerMode = "focus";
let remainingSec = 25 * 60;
let intervalId = null;

function renderTimer() {
  const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const secs = String(remainingSec % 60).padStart(2, "0");
  if (timerDisplay) timerDisplay.textContent = `${mins}:${secs}`;
  if (timerStartBtn) timerStartBtn.textContent = intervalId ? "Pause" : "Start";
  if (timerModeBtn) timerModeBtn.textContent = timerMode === "focus" ? "Focus (25m)" : "Break (5m)";
}

timerStartBtn?.addEventListener("click", () => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    renderTimer();
    return;
  }
  intervalId = setInterval(() => {
    if (remainingSec > 0) {
      remainingSec--;
      renderTimer();
    } else {
      clearInterval(intervalId);
      intervalId = null;
      renderTimer();
    }
  }, 1000);
  renderTimer();
});

timerResetBtn?.addEventListener("click", () => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  remainingSec = timerMode === "focus" ? 25 * 60 : 5 * 60;
  renderTimer();
});

timerModeBtn?.addEventListener("click", () => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  timerMode = timerMode === "focus" ? "break" : "focus";
  remainingSec = timerMode === "focus" ? 25 * 60 : 5 * 60;
  renderTimer();
});

renderBoard();
renderTimer();
