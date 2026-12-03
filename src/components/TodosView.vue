<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref } from "vue";
import Icon from "./Icon.vue";
import TodoCard from "./TodoCard.vue";
import {
  clearDoneTodosFlow,
  deleteTodoFlow,
  reorderTodosFlow,
  saveTodoFlow,
  state,
  toast,
} from "../store";
import { t } from "../i18n";
import type { Status, Todo, TodoInput } from "../types";

const boardEl = ref<HTMLElement | null>(null);
const composeTitleEl = ref<HTMLInputElement | null>(null);
const composeNoteEl = ref<HTMLTextAreaElement | null>(null);
const composeDueEl = ref<HTMLInputElement | null>(null);
const inlineTitleEl = ref<HTMLInputElement | null>(null);

const query = ref("");
const composeTitle = ref("");
const composeNote = ref("");
const composeDue = ref("");
const composeNoteOpen = ref(false);
const composeDueOpen = ref(false);

const inlineAddCol = ref<Status | null>(null);
const inlineTitle = ref("");
const inlineNote = ref("");
const inlineDue = ref("");

const editingId = ref<number | null>(null);
const freshId = ref<number | null>(null);
const armedClearDone = ref(false);
let clearTimer = 0;
let freshTimer = 0;

function markFresh(id: number | null) {
  if (!id) return;
  freshId.value = id;
  window.clearTimeout(freshTimer);
  freshTimer = window.setTimeout(() => {
    if (freshId.value === id) freshId.value = null;
  }, 300);
}

const allTodos = computed(() => state.snap?.todos ?? []);

const subtitle = computed(() => {
  const list = allTodos.value;
  if (!list.length) return t("todos.subtitleEmpty");
  const todo = list.filter((x) => x.status === "todo").length;
  const doing = list.filter((x) => x.status === "doing").length;
  const done = list.filter((x) => x.status === "done").length;
  return t("todos.subtitleCounts", { todo, doing, done });
});

const filteredTodos = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allTodos.value;
  return allTodos.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || item.note.toLowerCase().includes(q),
  );
});

const columns = computed(() => {
  const q = query.value.trim();
  const list = filteredTodos.value;
  return [
    {
      key: "todo" as Status,
      title: t("todos.colTodo"),
      dot: "var(--text-3)",
      items: list.filter((x) => x.status === "todo"),
      emptyTitle: q ? t("todos.emptySearchTitle") : t("todos.emptyTodoTitle"),
      emptySub: q ? t("todos.emptySearchSub") : t("todos.emptyTodoSub"),
      allowQuickAdd: true,
    },
    {
      key: "doing" as Status,
      title: t("todos.colDoing"),
      dot: "var(--accent)",
      items: list.filter((x) => x.status === "doing"),
      emptyTitle: q ? t("todos.emptySearchTitle") : t("todos.emptyDoingTitle"),
      emptySub: q ? t("todos.emptySearchSub") : t("todos.emptyDoingSub"),
      allowQuickAdd: true,
    },
    {
      key: "done" as Status,
      title: t("todos.colDone"),
      dot: "var(--ok)",
      items: list.filter((x) => x.status === "done"),
      emptyTitle: q ? t("todos.emptySearchTitle") : t("todos.emptyDoneTitle"),
      emptySub: q ? t("todos.emptySearchSub") : t("todos.emptyDoneSub"),
      allowQuickAdd: false,
    },
  ];
});

const hasNoteDraft = computed(() => composeNoteOpen.value || Boolean(composeNote.value.trim()));
const showComposeDate = computed(() => composeDueOpen.value || Boolean(composeDue.value));

async function toggleComposeNote() {
  composeNoteOpen.value = !composeNoteOpen.value;
  await nextTick();
  if (composeNoteOpen.value) composeNoteEl.value?.focus();
  else composeTitleEl.value?.focus();
}

async function openComposeDue() {
  composeDueOpen.value = true;
  await nextTick();
  if (composeDueEl.value) {
    composeDueEl.value.focus();
    try {
      (composeDueEl.value as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      /* ignore unsupported */
    }
  }
}

function clearComposeDue() {
  composeDue.value = "";
  composeDueOpen.value = false;
  composeTitleEl.value?.focus();
}

async function submitCompose() {
  const title = composeTitle.value.trim();
  if (!title) {
    toast(t("todos.errTitle"), "err");
    composeTitleEl.value?.focus();
    return;
  }
  const id = await saveTodoFlow({
    title,
    note: composeNote.value.trim(),
    status: "todo",
    dueDate: composeDue.value.trim() || null,
  });
  if (id) {
    markFresh(id);
    composeTitle.value = "";
    composeNote.value = "";
    composeDue.value = "";
    composeNoteOpen.value = false;
    composeDueOpen.value = false;
    await nextTick();
    composeTitleEl.value?.focus();
  }
}

function onComposeTitleKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Enter" && e.shiftKey) {
    e.preventDefault();
    if (!composeNoteOpen.value) void toggleComposeNote();
    else composeNoteEl.value?.focus();
  }
}

function onComposeNoteKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    void submitCompose();
  }
}

async function openInlineAdd(status: Status) {
  editingId.value = null;
  inlineAddCol.value = status;
  inlineTitle.value = "";
  inlineNote.value = "";
  inlineDue.value = "";
  await nextTick();
  inlineTitleEl.value?.focus();
}

function closeInlineAdd() {
  inlineAddCol.value = null;
}

async function submitInlineAdd() {
  if (!inlineAddCol.value) return;
  const title = inlineTitle.value.trim();
  if (!title) {
    toast(t("todos.errTitle"), "err");
    inlineTitleEl.value?.focus();
    return;
  }
  const id = await saveTodoFlow({
    title,
    note: inlineNote.value.trim(),
    status: inlineAddCol.value,
    dueDate: inlineDue.value.trim() || null,
  });
  if (id) {
    markFresh(id);
    inlineAddCol.value = null;
    inlineTitle.value = "";
    inlineNote.value = "";
    inlineDue.value = "";
  }
}

function onInlineKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Escape") {
    e.preventDefault();
    closeInlineAdd();
    return;
  }
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    void submitInlineAdd();
  }
}

async function handleToggleDone(todo: Todo) {
  const nextStatus: Status = todo.status === "done" ? "todo" : "done";
  markFresh(todo.id);
  await saveTodoFlow(
    {
      id: todo.id,
      title: todo.title,
      note: todo.note,
      status: nextStatus,
      dueDate: todo.dueDate,
    },
    true,
  );
}

async function handleMove(todo: Todo, nextStatus: Status) {
  if (todo.status === nextStatus) return;
  markFresh(todo.id);
  await saveTodoFlow(
    {
      id: todo.id,
      title: todo.title,
      note: todo.note,
      status: nextStatus,
      dueDate: todo.dueDate,
    },
    true,
  );
}

function handleStartEdit(id: number) {
  if (Date.now() - lastDragEndAt < 180) return;
  inlineAddCol.value = null;
  editingId.value = id;
}

async function handleSaveEdit(input: TodoInput) {
  const id = await saveTodoFlow(input);
  if (id) {
    editingId.value = null;
    markFresh(id);
  }
}

async function handleDelete(id: number) {
  if (editingId.value === id) editingId.value = null;
  await deleteTodoFlow(id);
}

async function handleClearDone() {
  if (!armedClearDone.value) {
    armedClearDone.value = true;
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => {
      armedClearDone.value = false;
    }, 3000);
    return;
  }
  window.clearTimeout(clearTimer);
  armedClearDone.value = false;
  await clearDoneTodosFlow();
}

/* ------------------------------------------------------------------ PointerEvent 拖拽（WKWebView 友好，支持跨列与列内重排） */

interface CardRect {
  id: number;
  col: Status;
  top: number;
  bottom: number;
  mid: number;
}

const drag = reactive({
  active: false,
  todo: null as Todo | null,
  from: "" as Status | "",
  overCol: "" as Status | "",
  overCardId: null as number | null,
  overPos: "" as "before" | "after" | "",
  x: 0,
  y: 0,
  ox: 0,
  oy: 0,
  w: 0,
});

let startX = 0;
let startY = 0;
let lastDragEndAt = 0;
let pending: { todo: Todo; from: Status } | null = null;
let colRects: { key: Status; r: DOMRect }[] = [];
let cardRects: CardRect[] = [];

function onGrab(e: PointerEvent, todo: Todo, el: HTMLElement) {
  if (e.button !== 0) return;
  if ((e.target as HTMLElement).closest("button:not(.title-btn),input,textarea,select")) return;
  const colEl = el.closest("[data-todo-col]") as HTMLElement | null;
  const from = colEl?.dataset.todoCol as Status | undefined;
  if (!from) return;

  const r = el.getBoundingClientRect();
  pending = { todo, from };
  startX = e.clientX;
  startY = e.clientY;
  drag.ox = e.clientX - r.left;
  drag.oy = e.clientY - r.top;
  drag.w = r.width;
  window.addEventListener("pointermove", onMove, { passive: false });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
}

function measureDropZones(draggedId: number) {
  colRects = Array.from(boardEl.value?.querySelectorAll<HTMLElement>("[data-todo-col]") || []).map(
    (el) => ({ key: el.dataset.todoCol as Status, r: el.getBoundingClientRect() }),
  );
  cardRects = Array.from(boardEl.value?.querySelectorAll<HTMLElement>("[data-todo-id]") || [])
    .map((el) => {
      const id = Number(el.dataset.todoId);
      const col = (el.closest("[data-todo-col]") as HTMLElement | null)?.dataset.todoCol as Status;
      const r = el.getBoundingClientRect();
      return { id, col, top: r.top, bottom: r.bottom, mid: r.top + r.height / 2 };
    })
    .filter((c) => c.id && c.id !== draggedId && Boolean(c.col));
}

function onMove(e: PointerEvent) {
  if (!pending) return;
  if (!drag.active) {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
    drag.active = true;
    drag.todo = pending.todo;
    drag.from = pending.from;
    measureDropZones(pending.todo.id);
    document.body.classList.add("is-dragging");
  }
  e.preventDefault();
  drag.x = e.clientX;
  drag.y = e.clientY;

  const hitCol = colRects.find(
    (c) => e.clientX >= c.r.left && e.clientX <= c.r.right && e.clientY >= c.r.top && e.clientY <= c.r.bottom,
  );
  drag.overCol = hitCol ? hitCol.key : "";

  if (!hitCol) {
    drag.overCardId = null;
    drag.overPos = "";
    return;
  }

  const colCards = cardRects.filter((c) => c.col === hitCol.key);
  if (!colCards.length) {
    drag.overCardId = null;
    drag.overPos = "";
    return;
  }

  const direct = colCards.find((c) => e.clientY >= c.top - 5 && e.clientY <= c.bottom + 5);
  if (direct) {
    drag.overCardId = direct.id;
    drag.overPos = e.clientY > direct.mid ? "after" : "before";
    return;
  }

  if (e.clientY < colCards[0].top) {
    drag.overCardId = colCards[0].id;
    drag.overPos = "before";
  } else {
    const last = colCards[colCards.length - 1];
    drag.overCardId = last.id;
    drag.overPos = "after";
  }
}

async function onUp() {
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerup", onUp);
  window.removeEventListener("pointercancel", onUp);
  document.body.classList.remove("is-dragging");

  const active = drag.active;
  const todo = drag.todo;
  const targetCol = drag.overCol;
  const targetCardId = drag.overCardId;
  const targetPos = drag.overPos;

  drag.active = false;
  drag.todo = null;
  drag.from = "";
  drag.overCol = "";
  drag.overCardId = null;
  drag.overPos = "";
  pending = null;

  if (active) lastDragEndAt = Date.now();
  if (!active || !todo || !targetCol) return;

  const currentColIds = allTodos.value
    .filter((item) => item.status === targetCol)
    .map((item) => item.id);
  const nextIds = currentColIds.filter((id) => id !== todo.id);

  if (targetCardId) {
    const idx = nextIds.indexOf(targetCardId);
    if (idx >= 0) {
      nextIds.splice(targetPos === "after" ? idx + 1 : idx, 0, todo.id);
    } else {
      nextIds.push(todo.id);
    }
  } else {
    nextIds.unshift(todo.id);
  }

  const unchanged =
    todo.status === targetCol &&
    currentColIds.length === nextIds.length &&
    currentColIds.every((id, idx) => id === nextIds[idx]);
  if (unchanged) return;

  markFresh(todo.id);
  await reorderTodosFlow(targetCol, nextIds);
}

onBeforeUnmount(() => {
  window.clearTimeout(clearTimer);
  window.clearTimeout(freshTimer);
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerup", onUp);
  window.removeEventListener("pointercancel", onUp);
  document.body.classList.remove("is-dragging");
});

const ghostStyle = computed(() => ({
  width: `${drag.w}px`,
  transform: `translate3d(${drag.x - drag.ox}px, ${drag.y - drag.oy}px, 0) scale(1.015)`,
}));
</script>

<template>
  <section class="view">
    <header class="head">
      <div class="head-title">
        <h1>{{ t("todos.title") }}</h1>
        <span class="sub">{{ subtitle }}</span>
      </div>

      <div class="search">
        <Icon name="search" :size="13" />
        <input
          v-model="query"
          type="search"
          name="todo-search"
          autocomplete="off"
          class="sinput"
          :placeholder="t('todos.search')"
          :aria-label="t('todos.search')"
        />
        <button
          v-if="query"
          type="button"
          class="clear-search"
          :aria-label="t('todos.clearSearch')"
          :title="t('todos.clearSearch')"
          @click="query = ''"
        >
          <Icon name="close" :size="11" />
        </button>
      </div>
    </header>

    <form class="composer" @submit.prevent="submitCompose">
      <div class="compose-row">
        <span class="compose-lead" aria-hidden="true">
          <Icon name="plus" :size="13" />
        </span>
        <input
          ref="composeTitleEl"
          v-model="composeTitle"
          type="text"
          name="todo-title"
          autocomplete="off"
          class="compose-title"
          :placeholder="t('todos.composePlaceholder')"
          :aria-label="t('todos.composePlaceholder')"
          @keydown="onComposeTitleKeydown"
        />

        <div class="compose-tools">
          <button
            type="button"
            class="tool-btn"
            :class="{ on: hasNoteDraft }"
            :aria-expanded="composeNoteOpen"
            @click="toggleComposeNote"
          >
            <Icon name="note" :size="12" />
            <span>{{ composeNote.trim() ? t("todos.composeNoteFilled") : t("todos.composeNote") }}</span>
          </button>

          <div v-if="showComposeDate" class="date-pill">
            <input
              ref="composeDueEl"
              v-model="composeDue"
              type="date"
              name="todo-due"
              :aria-label="t('todos.composeDateAria')"
            />
            <button
              type="button"
              class="date-clear"
              :aria-label="t('todos.clearDate')"
              :title="t('todos.clearDate')"
              @click="clearComposeDue"
            >
              <Icon name="close" :size="11" />
            </button>
          </div>
          <button
            v-else
            type="button"
            class="tool-btn"
            :aria-label="t('todos.composeDateAria')"
            @click="openComposeDue"
          >
            <Icon name="calendar" :size="12" />
            <span>{{ t("todos.composeDate") }}</span>
          </button>

          <button type="submit" class="btn primary">{{ t("todos.add") }}</button>
        </div>
      </div>

      <div v-if="composeNoteOpen" class="compose-note-wrap">
        <textarea
          ref="composeNoteEl"
          v-model="composeNote"
          name="todo-note"
          autocomplete="off"
          rows="2"
          class="input compose-note"
          :placeholder="t('todos.composeNotePlaceholder')"
          :aria-label="t('todos.composeNote')"
          @keydown="onComposeNoteKeydown"
        ></textarea>
        <div class="compose-note-hint">
          <span>{{ t("todos.composeNoteHint") }}</span>
          <span>{{ t("todos.composeSubmitHint") }}</span>
        </div>
      </div>
    </form>

    <div ref="boardEl" class="board">
      <div
        v-for="col in columns"
        :key="col.key"
        class="col"
        :data-todo-col="col.key"
        :class="{ doing: col.key === 'doing', over: drag.active && drag.overCol === col.key }"
      >
        <div class="col-head">
          <span class="col-dot" :style="{ background: col.dot }"></span>
          <h2 class="col-title">{{ col.title }}</h2>
          <span class="col-count num" :class="{ active: col.items.length > 0 }">
            {{ col.items.length }}
          </span>
          <button
            v-if="col.key === 'done' && col.items.length && !query.trim()"
            type="button"
            class="col-clear"
            :class="{ armed: armedClearDone }"
            @click="handleClearDone"
          >
            {{ armedClearDone ? t("todos.clearDoneConfirm") : t("todos.clearDone") }}
          </button>
        </div>

        <div class="col-body">
          <TodoCard
            v-for="item in col.items"
            :key="item.id"
            :todo="item"
            :today="state.today"
            :editing="editingId === item.id"
            :dimmed="drag.active && drag.todo?.id === item.id"
            :fresh="freshId === item.id"
            :drop-indicator="
              drag.active && drag.overCol === col.key && drag.overCardId === item.id
                ? drag.overPos
                : ''
            "
            @grab="onGrab"
            @toggle-done="handleToggleDone"
            @move="handleMove"
            @start-edit="handleStartEdit"
            @cancel-edit="editingId = null"
            @save="handleSaveEdit"
            @delete="handleDelete"
          />

          <div v-if="!col.items.length" class="empty-col">
            <b>{{ col.emptyTitle }}</b>
            <span>{{ col.emptySub }}</span>
          </div>

          <div v-if="col.allowQuickAdd" class="col-foot">
            <form
              v-if="inlineAddCol === col.key"
              class="inline-add"
              @submit.prevent="submitInlineAdd"
              @keydown="onInlineKeydown"
            >
              <input
                ref="inlineTitleEl"
                v-model="inlineTitle"
                type="text"
                name="inline-todo-title"
                autocomplete="off"
                class="input"
                :placeholder="t('todos.inlineTitlePlaceholder', { col: col.title })"
                :aria-label="t('todos.addToCol', { col: col.title })"
              />
              <textarea
                v-model="inlineNote"
                name="inline-todo-note"
                autocomplete="off"
                rows="2"
                class="input inline-note"
                :placeholder="t('todos.inlineNotePlaceholder')"
                :aria-label="t('todos.composeNote')"
              ></textarea>
              <div class="inline-foot">
                <input
                  v-model="inlineDue"
                  type="date"
                  name="inline-todo-due"
                  class="input inline-date"
                  :aria-label="t('todos.composeDateAria')"
                />
                <span class="spacer"></span>
                <button type="button" class="btn sm ghost" @click="closeInlineAdd">
                  {{ t("common.cancel") }}
                </button>
                <button type="submit" class="btn sm primary">
                  {{ t("todos.add") }}
                </button>
              </div>
            </form>

            <button
              v-else
              type="button"
              class="add-col-btn"
              @click="openInlineAdd(col.key)"
            >
              <Icon name="plus" :size="11" />
              <span>{{ t("todos.addToCol", { col: col.title }) }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="drag.active && drag.todo" class="drag-layer" :style="ghostStyle">
        <TodoCard :todo="drag.todo" :today="state.today" ghost />
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.view {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 14px 16px 16px;
  gap: 11px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: none;
}

.head-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
  flex-wrap: wrap;
}

.head h1 {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--text);
  text-wrap: balance;
}

.sub {
  font-size: 12px;
  color: var(--text-3);
}

.search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  border: 0.5px solid var(--line-strong);
  border-radius: var(--r-sm);
  background: var(--surface);
  color: var(--text-3);
  width: 224px;
  flex: none;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.search:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 14%, transparent);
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

.sinput::placeholder {
  color: var(--text-3);
}

.clear-search {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  display: grid;
  place-items: center;
  color: var(--text-3);
  flex: none;
  cursor: pointer;
}

.clear-search:hover {
  background: var(--sunken);
  color: var(--text);
}

/* 顶部快捷录入 */
.composer {
  flex: none;
  background: var(--surface);
  border: 0.5px solid var(--line-strong);
  border-radius: var(--r);
  padding: 7px 9px;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.composer:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent);
}

.compose-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.compose-lead {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
  flex: none;
}

.compose-title {
  flex: 1;
  min-width: 0;
  height: 28px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: var(--text);
  padding: 0 2px;
}

.compose-title::placeholder {
  color: var(--text-3);
}

.compose-title:focus-visible {
  outline: none;
}

.compose-tools {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: none;
}

.tool-btn {
  height: 28px;
  padding: 0 9px;
  border-radius: var(--r-sm);
  border: 0.5px solid transparent;
  background: var(--sunken);
  color: var(--text-2);
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 130ms ease, color 130ms ease, border-color 130ms ease,
    transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

.tool-btn:hover {
  background: var(--sunken-2);
  color: var(--text);
}

.tool-btn:active {
  transform: scale(0.97);
  transition-duration: 0s;
}

.tool-btn.on {
  background: var(--accent-soft);
  border-color: var(--accent-line);
  color: var(--accent);
}

.date-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 28px;
  padding: 0 3px 0 8px;
  border-radius: var(--r-sm);
  border: 0.5px solid var(--accent-line);
  background: var(--accent-soft);
}

.date-pill input[type="date"] {
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
  height: 24px;
}

.date-pill input[type="date"]:focus-visible {
  outline: none;
}

.date-clear {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  display: grid;
  place-items: center;
  color: var(--accent);
  cursor: pointer;
}

.date-clear:hover {
  background: color-mix(in srgb, var(--accent) 16%, transparent);
}

.compose-note-wrap {
  margin-top: 7px;
  padding-top: 8px;
  border-top: 0.5px solid var(--line);
  animation: revealIn 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes revealIn {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.compose-note {
  width: 100%;
  resize: vertical;
  min-height: 54px;
  font-size: 12.5px;
}

.compose-note-hint {
  margin-top: 4px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-3);
}

/* 三列看板 */
.board {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  background: var(--sunken);
  border-radius: var(--r);
  padding: 8px 5px 7px;
  border: 1px solid transparent;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.col.over {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 8%, var(--sunken));
}

.col-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 1px 7px 6px;
  flex: none;
}

.col-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}

.col-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
}

.col-count {
  padding: 0 7px;
  height: 18px;
  line-height: 18px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: var(--sunken-2);
  color: var(--text-2);
}

.col.doing .col-count.active {
  background: var(--accent-soft);
  color: var(--accent);
}

.col[data-todo-col="done"] .col-count.active {
  background: var(--ok-soft);
  color: var(--ok);
}

.col-clear {
  margin-left: auto;
  height: 22px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 11.5px;
  color: var(--text-2);
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.col-clear:hover {
  background: var(--danger-soft);
  color: var(--danger);
}

.col-clear.armed {
  background: var(--danger);
  color: #fff;
}

.col-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  padding: 3px 3px 4px;
}

.empty-col {
  border: 1px dashed var(--line-strong);
  border-radius: var(--r-sm);
  padding: 18px 12px;
  text-align: center;
  margin-bottom: 8px;
}

.empty-col b {
  display: block;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 2px;
}

.empty-col span {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.5;
}

.col-foot {
  margin-top: 2px;
}

.add-col-btn {
  width: 100%;
  height: 29px;
  border-radius: var(--r-sm);
  color: var(--text-2);
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.add-col-btn:hover {
  background: color-mix(in srgb, var(--text) 6%, transparent);
  color: var(--text);
}

.inline-add {
  background: var(--surface);
  border: 0.5px solid var(--accent);
  border-radius: 9px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent);
  animation: revealIn 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.inline-note {
  resize: vertical;
  min-height: 48px;
  font-size: 12px;
}

.inline-foot {
  display: flex;
  align-items: center;
  gap: 5px;
}

.inline-date {
  height: 26px;
  padding: 0 6px;
  font-size: 11.5px;
  max-width: 126px;
}

.spacer {
  flex: 1;
}

.btn.sm {
  height: 26px;
  padding: 0 9px;
  font-size: 12px;
}

.drag-layer {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 80;
  pointer-events: none;
  will-change: transform;
}

@media (max-width: 820px) {
  .head {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .search {
    width: 100%;
  }

  .compose-row {
    flex-wrap: wrap;
  }

  .compose-title {
    flex: 1 1 calc(100% - 34px);
  }

  .compose-tools {
    width: 100%;
    justify-content: flex-end;
  }

  .board {
    grid-template-columns: 1fr;
    overflow-y: auto;
  }

  .col {
    min-height: auto;
  }

  .col-body {
    overflow: visible;
  }
}
</style>
