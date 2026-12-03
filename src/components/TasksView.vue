<script setup lang="ts">
import { computed, ref } from "vue";
import Icon from "./Icon.vue";
import MarkdownView from "./MarkdownView.vue";
import { openTaskModal, startTask, state, toggleDone } from "../store";
import { dueLabel, fmtDur, isOverdue } from "../utils";
import { t } from "../i18n";
import type { Task } from "../types";

type Filter = "all" | "backlog" | "today" | "doing" | "done";

const filter = ref<Filter>("all");
const query = ref("");

const tabs = computed(() => [
  {
    key: "all" as Filter,
    label: t("tasks.all"),
    n: state.snap?.tasks.filter((x) => x.status !== "done").length || 0,
  },
  {
    key: "today" as Filter,
    label: t("tasks.today"),
    n:
      state.snap?.tasks.filter(
        (x) => x.plannedDate === state.date && x.status !== "done",
      ).length || 0,
  },
  {
    key: "doing" as Filter,
    label: t("tasks.doing"),
    n: state.snap?.tasks.filter((x) => x.status === "doing").length || 0,
  },
  {
    key: "done" as Filter,
    label: t("tasks.done"),
    n: state.snap?.tasks.filter((x) => x.status === "done").length || 0,
  },
]);

const list = computed(() => {
  let rows = state.snap?.tasks ?? [];
  const q = query.value.trim().toLowerCase();

  if (filter.value === "today") rows = rows.filter((t) => t.plannedDate === state.date);
  else if (filter.value === "doing") rows = rows.filter((t) => t.status === "doing");
  else if (filter.value === "done") rows = rows.filter((t) => t.status === "done");
  else rows = rows.filter((t) => t.status !== "done" || t.todayMinutes > 0);

  if (q) {
    rows = rows.filter((t) =>
      `${t.title} ${t.note || ""} ${t.projectName || ""}`.toLowerCase().includes(q),
    );
  }

  return rows.slice().sort((a, b) => {
    const sa = a.status === "doing" ? 0 : a.status === "todo" ? 1 : 2;
    const sb = b.status === "doing" ? 0 : b.status === "todo" ? 1 : 2;
    if (sa !== sb) return sa - sb;
    const da = a.dueDate || "9999-99-99";
    const db = b.dueDate || "9999-99-99";
    if (da !== db) return da < db ? -1 : 1;
    return b.id - a.id;
  });
});

function overdue(task: Task) {
  return task.status !== "done" && isOverdue(task.dueDate, state.date);
}
</script>

<template>
  <section class="view">
    <div class="shell">
      <header class="head">
        <h1>{{ t("tasks.title") }}</h1>
        <div style="flex: 1"></div>
        <button type="button" class="btn primary" @click="openTaskModal(undefined, 'today')">
          <Icon name="plus" :size="12" />{{ t("tasks.new") }}
        </button>
      </header>

      <div class="toolbar">
        <div class="tabs" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="filter === tab.key"
            class="tab"
            :class="{ on: filter === tab.key }"
            @click="filter = tab.key"
          >
            {{ tab.label }}<span class="tn num">{{ tab.n }}</span>
          </button>
        </div>
        <div class="search">
          <Icon name="search" :size="13" />
          <input
            v-model="query"
            type="search"
            name="task-search"
            autocomplete="off"
            class="sinput"
            :placeholder="t('tasks.search')"
            :aria-label="t('tasks.search')"
          />
        </div>
      </div>

      <div class="table">
        <div v-for="row in list" :key="row.id" class="trow" @dblclick="openTaskModal(row)">
          <button
            type="button"
            class="check"
            :class="{ on: row.status === 'done' }"
            :title="row.status === 'done' ? t('tasks.markOpen') : t('tasks.markDone')"
            :aria-label="row.status === 'done' ? t('tasks.markOpen') : t('tasks.markDone')"
            @click.stop="toggleDone(row)"
          >
            <Icon v-if="row.status === 'done'" name="check" :size="9" />
          </button>

          <button type="button" class="main" @click="openTaskModal(row)">
            <span class="title" :class="{ done: row.status === 'done' }">{{ row.title }}</span>
            <span v-if="row.note?.trim()" class="note">
              <MarkdownView :content="row.note" mode="compact" />
            </span>
          </button>

          <span class="proj">
            <i class="dot" :style="{ background: row.color || 'var(--text-3)' }"></i>
            <span>{{ row.projectName || t("common.unassigned") }}</span>
          </span>

          <span class="tag">
            <em v-if="row.plannedDate === state.date" class="tchip">{{ t("tasks.todayChip") }}</em>
            <em v-else-if="row.plannedDate" class="tdate num">{{ row.plannedDate.slice(5) }}</em>
          </span>

          <span class="due num" :class="{ late: overdue(row) }">
            {{ row.dueDate ? dueLabel(row.dueDate, state.date) : "" }}
          </span>

          <span class="mins num">{{ row.todayMinutes ? fmtDur(row.todayMinutes) : "" }}</span>

          <button
            type="button"
            class="play"
            :class="{ on: state.snap?.timer?.taskId === row.id }"
            :title="state.snap?.timer?.taskId === row.id ? t('tasks.stop') : t('tasks.start')"
            :aria-label="state.snap?.timer?.taskId === row.id ? t('tasks.stop') : t('tasks.start')"
            @click.stop="startTask(row)"
          >
            <Icon :name="state.snap?.timer?.taskId === row.id ? 'stop' : 'play'" :size="8" />
          </button>
        </div>

        <p v-if="!list.length" class="empty">{{ t("tasks.empty") }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.view {
  height: 100%;
  min-height: 0;
  padding: 22px 28px 20px;
  display: flex;
  justify-content: center;
}

.shell {
  width: 100%;
  max-width: 920px;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.head h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  flex-wrap: wrap;
}

.tabs {
  display: flex;
  gap: 2px;
  background: var(--sunken);
  padding: 2px;
  border-radius: 7px;
}

.tab {
  height: 26px;
  padding: 0 10px;
  border-radius: 5px;
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  align-items: center;
  gap: 5px;
  transition: background-color 120ms ease, color 120ms ease;
}

.tab:hover {
  color: var(--text-2);
}

.tab.on {
  background: var(--surface);
  color: var(--text);
  font-weight: 550;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.tn {
  font-size: 10.5px;
  color: var(--text-3);
}

.search {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: var(--sunken);
  color: var(--text-3);
  width: 220px;
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}

.search:focus-within {
  background: var(--surface);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent);
}

.sinput {
  border: none;
  outline: none;
  background: transparent;
  font-size: 12.5px;
  width: 100%;
  min-width: 0;
  color: var(--text);
}

.table {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  border-top: 1px solid var(--line);
}

.trow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px;
  height: 41px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  transition: background-color 110ms ease;
}

.trow:hover {
  background: var(--sunken);
}

.check {
  width: 17px;
  height: 17px;
  flex: none;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  display: grid;
  place-items: center;
  color: var(--ok-fg);
  transition: border-color 120ms ease, background-color 120ms ease;
}

.check:hover {
  border-color: var(--ok);
}

.check.on {
  background: var(--ok);
  border-color: var(--ok);
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 9px;
  overflow: hidden;
  text-align: left;
}

.title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 450;
  color: var(--text);
}

.title.done {
  color: var(--text-3);
  text-decoration: line-through;
}

.note {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 0 1 auto;
  min-width: 0;
}

.proj {
  width: 122px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
  overflow: hidden;
  white-space: nowrap;
}

.proj i {
  flex: none;
}

.proj span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.tag {
  width: 48px;
  flex: none;
  display: flex;
  align-items: center;
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
}

.tchip {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 500;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 4px;
  padding: 2px 6px;
  line-height: 1.1;
}

.tdate {
  font-style: normal;
  color: var(--text-3);
}

.due {
  width: 78px;
  flex: none;
  font-size: 11.5px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.due.late {
  color: var(--danger);
  font-weight: 500;
}

.mins {
  width: 44px;
  flex: none;
  font-size: 11.5px;
  color: var(--text-2);
  text-align: right;
}

.play {
  width: 21px;
  height: 21px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  display: grid;
  place-items: center;
  color: var(--text-3);
  transition: opacity 120ms ease, color 120ms ease, border-color 120ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .play {
    opacity: 0;
  }
  .trow:hover .play,
  .trow:focus-within .play,
  .play.on {
    opacity: 1;
  }
}

.play:hover,
.play.on {
  color: var(--accent);
  border-color: var(--accent);
}

.empty {
  color: var(--text-3);
  font-size: 13px;
  text-align: center;
  padding: 44px 0;
}
</style>
