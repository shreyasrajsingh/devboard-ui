import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addTask,
  createBoardState,
  deleteTask,
  exportBoardJson,
  filterTasks,
  importBoardJson,
  moveTask,
} from "../src/store.js";

describe("devboard-ui state store", () => {
  it("adds, moves, filters, and deletes tasks", () => {
    let state = createBoardState([]);
    state = addTask(state, {
      title: "Build WAL compaction",
      tag: "Systems",
      priority: "high",
      column: "backlog",
    });
    assert.equal(state.tasks.length, 1);
    assert.equal(state.tasks[0].tag, "systems");

    const id = state.tasks[0].id;
    state = moveTask(state, id, "review");
    assert.equal(state.tasks[0].column, "review");

    assert.equal(filterTasks(state, { query: "wal", priority: "high" }).length, 1);
    assert.equal(filterTasks(state, { query: "wal", priority: "low" }).length, 0);

    state = deleteTask(state, id);
    assert.equal(state.tasks.length, 0);
  });

  it("round-trips JSON export and import safely", () => {
    const initial = createBoardState();
    const json = exportBoardJson(initial);
    const restored = importBoardJson(json);
    assert.equal(restored.tasks.length, initial.tasks.length);
    assert.equal(restored.tasks[0].title, initial.tasks[0].title);
  });
});
