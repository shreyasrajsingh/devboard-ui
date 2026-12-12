export const COLUMNS = [
  { id: "backlog", label: "Backlog" },
  { id: "in_progress", label: "In Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];

export const PRIORITIES = ["low", "medium", "high"];

export function createInitialTasks() {
  const now = Date.now();
  return [
    {
      id: "tsk_1",
      title: "Add CRC32 tail recovery tests",
      tag: "systems",
      priority: "high",
      column: "in_progress",
      createdAt: now - 3600_000 * 4,
    },
    {
      id: "tsk_2",
      title: "Profile p99 latency under 20 workers",
      tag: "perf",
      priority: "medium",
      column: "backlog",
      createdAt: now - 3600_000 * 3,
    },
    {
      id: "tsk_3",
      title: "Review OpenAPI 3.1 webhook schema",
      tag: "api",
      priority: "medium",
      column: "review",
      createdAt: now - 3600_000 * 2,
    },
    {
      id: "tsk_4",
      title: "Publish CI workflow badge config",
      tag: "devops",
      priority: "low",
      column: "done",
      createdAt: now - 3600_000,
    },
  ];
}

export function createBoardState(seedTasks = createInitialTasks()) {
  return {
    tasks: seedTasks.map((t) => ({ ...t })),
  };
}

export function addTask(state, { title, tag = "general", priority = "medium", column = "backlog" }) {
  const trimmed = String(title || "").trim();
  if (!trimmed) {
    throw new Error("Task title cannot be empty");
  }
  const validColumn = COLUMNS.some((c) => c.id === column) ? column : "backlog";
  const validPriority = PRIORITIES.includes(priority) ? priority : "medium";
  const task = {
    id: `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: trimmed,
    tag: String(tag || "general").trim().toLowerCase() || "general",
    priority: validPriority,
    column: validColumn,
    createdAt: Date.now(),
  };
  return {
    tasks: [task, ...state.tasks],
  };
}

export function moveTask(state, taskId, targetColumn) {
  if (!COLUMNS.some((c) => c.id === targetColumn)) {
    throw new Error(`Invalid column: ${targetColumn}`);
  }
  let found = false;
  const tasks = state.tasks.map((t) => {
    if (t.id !== taskId) return t;
    found = true;
    return { ...t, column: targetColumn };
  });
  if (!found) {
    throw new Error(`Task not found: ${taskId}`);
  }
  return { tasks };
}

export function deleteTask(state, taskId) {
  return {
    tasks: state.tasks.filter((t) => t.id !== taskId),
  };
}

export function filterTasks(state, { query = "", priority = "all" } = {}) {
  const q = query.trim().toLowerCase();
  return state.tasks.filter((t) => {
    if (priority !== "all" && t.priority !== priority) return false;
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.tag.toLowerCase().includes(q)
    );
  });
}

export function exportBoardJson(state) {
  return JSON.stringify({ version: 1, tasks: state.tasks }, null, 2);
}

export function importBoardJson(rawJson) {
  const parsed = JSON.parse(rawJson);
  if (!parsed || !Array.isArray(parsed.tasks)) {
    throw new Error("Invalid board export format");
  }
  const validIds = new Set(COLUMNS.map((c) => c.id));
  const sanitized = parsed.tasks
    .filter((t) => t && typeof t.title === "string" && t.title.trim())
    .map((t, idx) => ({
      id: typeof t.id === "string" ? t.id : `imp_${idx}`,
      title: t.title.trim(),
      tag: typeof t.tag === "string" && t.tag.trim() ? t.tag.trim().toLowerCase() : "general",
      priority: PRIORITIES.includes(t.priority) ? t.priority : "medium",
      column: validIds.has(t.column) ? t.column : "backlog",
      createdAt: Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
    }));
  return { tasks: sanitized };
}
