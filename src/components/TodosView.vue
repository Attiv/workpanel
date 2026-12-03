<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref } from "vue";
import Icon from "./Icon.vue";
import TodoCard from "./TodoCard.vue";
import MarkdownField from "./MarkdownField.vue";
import {
  clearDoneTodosFlow,
  deleteTodoFlow,
  reorderTodosFlow,
  saveTodoFlow,
  state,
  toast,
} from "../store";
import { toggleMarkdownTask } from "../markdown";
import { t } from "../i18n";
import type { Todo, TodoInput } from "../types";

const listEl = ref<HTMLElement | null>(null);
const composeTitleEl = ref<HTMLInputElement | null>(null);
const composeDueEl = ref<HTMLInputElement | null>(null);
const composeNoteRef = ref<InstanceType<typeof MarkdownField> | null>(null);

const query = ref("");
const composeTitle = ref("");
const composeNote = ref("");
const composeDue = ref("");
const composeNoteOpen = ref(false);
const composeDueOpen = ref(false);
const showDone = ref(true);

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

const filteredTodos = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return allTodos.value;
  return allTodos.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || item.note.toLowerCase().includes(q),
  );
});

const openTodos = computed(() => filteredTodos.value.filter((x) => x.status !== "done"));
const doneTodos = computed(() => filteredTodos.value.filter((x) => x.status === "done"));

const openCountLabel = computed(() => {
  const totalOpen = allTodos.value.filter((x) => x.status !== "done").length;
  if (!allTodos.value.length) return t("todos.subtitleEmpty");
  return t("todos.openCount", { n: totalOpen });
});

const hasNoteDraft = computed(() => composeNoteOpen.value || Boolean(composeNote.value.trim()));
const showComposeDate = computed(() => composeDueOpen.value || Boolean(composeDue.value));

async function toggleComposeNote() {
  composeNoteOpen.value = !composeNoteOpen.value;
  await nextTick();
  if (composeNoteOpen.value) composeNoteRef.value?.focus();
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
    else composeNoteRef.value?.focus();
  }
}

async function handleToggleDone(todo: Todo) {
  const nextStatus = todo.status === "done" ? "todo" : "done";
  if (editingId.value === todo.id && nextStatus === "done") editingId.value = null;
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

async function handleToggleNoteTask(todo: Todo, taskIndex: number) {
  const nextNote = toggleMarkdownTask(todo.note, taskIndex);
  if (nextNote === todo.note) return;
  await saveTodoFlow(
    {
      id: todo.id,
      title: todo.title,
      note: nextNote,
      status: todo.status,
      dueDate: todo.dueDate,
    },
    true,
  );
}

function handleStartEdit(id: number) {
  if (Date.now() - lastDragEndAt < 180) return;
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

/* ------------------------------------------------------------------ 纵向 PointerEvent 拖拽排序 */

interface RowRect {
  id: number;
  top: number;
  bottom: number;
  mid: number;
}

const drag = reactive({
  active: false,
  todo: null as Todo | null,
  overId: null as number | null,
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
let pending: Todo | null = null;
let rowRects: RowRect[] = [];

function onGrab(e: PointerEvent, todo: Todo, el: HTMLElement) {
  if (e.button !== 0 || query.value.trim()) return;
  const target = e.target as HTMLElement;
  if (target.closest("button:not(.title-btn),a,input,textarea,select,[data-md-task-index]")) return;

  const r = el.getBoundingClientRect();
  pending = todo;
  startX = e.clientX;
  startY = e.clientY;
  drag.ox = e.clientX - r.left;
  drag.oy = e.clientY - r.top;
  drag.w = r.width;
  window.addEventListener("pointermove", onMove, { passive: false });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
}

function measureRows(draggedId: number) {
  rowRects = Array.from(listEl.value?.querySelectorAll<HTMLElement>("[data-todo-id]") || [])
    .map((el) => {
      const id = Number(el.dataset.todoId);
      const r = el.getBoundingClientRect();
      return { id, top: r.top, bottom: r.bottom, mid: r.top + r.height / 2 };
    })
    .filter((c) => c.id && c.id !== draggedId);
}

function onMove(e: PointerEvent) {
  if (!pending) return;
  if (!drag.active) {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
    drag.active = true;
    drag.todo = pending;
    measureRows(pending.id);
    document.body.classList.add("is-dragging");
  }
  e.preventDefault();
  drag.x = e.clientX;
  drag.y = e.clientY;

  if (!rowRects.length) {
    drag.overId = null;
    drag.overPos = "";
    return;
  }

  const direct = rowRects.find((c) => e.clientY >= c.top && e.clientY <= c.bottom);
  if (direct) {
    drag.overId = direct.id;
    drag.overPos = e.clientY > direct.mid ? "after" : "before";
    return;
  }

  if (e.clientY < rowRects[0].top) {
    drag.overId = rowRects[0].id;
    drag.overPos = "before";
  } else {
    const last = rowRects[rowRects.length - 1];
    drag.overId = last.id;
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
  const targetId = drag.overId;
  const targetPos = drag.overPos;

  drag.active = false;
  drag.todo = null;
  drag.overId = null;
  drag.overPos = "";
  pending = null;

  if (active) lastDragEndAt = Date.now();
  if (!active || !todo || !targetId) return;

  const currentIds = openTodos.value.map((x) => x.id);
  const nextIds = currentIds.filter((id) => id !== todo.id);
  const idx = nextIds.indexOf(targetId);
  if (idx < 0) return;
  nextIds.splice(targetPos === "after" ? idx + 1 : idx, 0, todo.id);

  if (currentIds.length === nextIds.length && currentIds.every((id, i) => id === nextIds[i])) {
    return;
  }
  markFresh(todo.id);
  await reorderTodosFlow("todo", nextIds);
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
  transform: `translate3d(${drag.x - drag.ox}px, ${drag.y - drag.oy}px, 0) scale(1.01)`,
}));
</script>

<template>
  <section class="view">
    <div class="scroll">
      <div class="notebook">
        <header class="head">
          <div class="head-left">
            <h1>{{ t("todos.title") }}</h1>
            <span class="sub num">{{ openCountLabel }}</span>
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

        <!-- 极简记事本顶行直写 -->
        <form class="composer" @submit.prevent="submitCompose">
          <div class="compose-row">
            <span class="compose-plus" aria-hidden="true">
              <Icon name="plus" :size="15" />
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
                  <Icon name="close" :size="10" />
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

              <button
                v-if="composeTitle.trim() || composeNote.trim()"
                type="submit"
                class="btn sm primary"
              >
                {{ t("todos.add") }}
              </button>
            </div>
          </div>

          <div v-if="composeNoteOpen" class="compose-note-wrap">
            <MarkdownField
              ref="composeNoteRef"
              v-model="composeNote"
              name="todo-note"
              :rows="3"
              :placeholder="t('todos.composeNotePlaceholder')"
              :aria-label="t('todos.composeNote')"
              @submit="submitCompose"
            />
          </div>
        </form>

        <!-- 未完成记事本清单 -->
        <div ref="listEl" class="list">
          <TodoCard
            v-for="item in openTodos"
            :key="item.id"
            :todo="item"
            :today="state.today"
            :editing="editingId === item.id"
            :dimmed="drag.active && drag.todo?.id === item.id"
            :fresh="freshId === item.id"
            :drop-indicator="drag.active && drag.overId === item.id ? drag.overPos : ''"
            @grab="onGrab"
            @toggle-done="handleToggleDone"
            @toggle-note-task="handleToggleNoteTask"
            @start-edit="handleStartEdit"
            @cancel-edit="editingId = null"
            @save="handleSaveEdit"
            @delete="handleDelete"
          />

          <div v-if="!openTodos.length && !doneTodos.length" class="empty">
            <b>{{ query.trim() ? t("todos.emptySearchTitle") : t("todos.emptyTodoTitle") }}</b>
            <span>{{ query.trim() ? t("todos.emptySearchSub") : t("todos.emptyNotebookSub") }}</span>
          </div>
          <div v-else-if="!openTodos.length && !query.trim()" class="all-done">
            {{ t("todos.allClear") }}
          </div>
        </div>

        <!-- 底部可折叠已完成分区 -->
        <section v-if="doneTodos.length" class="done-section">
          <div class="done-head">
            <button
              type="button"
              class="done-toggle"
              :aria-expanded="showDone"
              @click="showDone = !showDone"
            >
              <Icon :name="showDone ? 'chevronDown' : 'right'" :size="12" />
              <span>{{ t("todos.colDone") }}</span>
              <span class="done-num num">{{ doneTodos.length }}</span>
            </button>

            <button
              v-if="!query.trim()"
              type="button"
              class="clear-done"
              :class="{ armed: armedClearDone }"
              @click="handleClearDone"
            >
              {{ armedClearDone ? t("todos.clearDoneConfirm") : t("todos.clearDoneAll") }}
            </button>
          </div>

          <div v-if="showDone" class="done-list">
            <TodoCard
              v-for="item in doneTodos"
              :key="item.id"
              :todo="item"
              :today="state.today"
              :editing="editingId === item.id"
              :fresh="freshId === item.id"
              @toggle-done="handleToggleDone"
              @toggle-note-task="handleToggleNoteTask"
              @start-edit="handleStartEdit"
              @cancel-edit="editingId = null"
              @save="handleSaveEdit"
              @delete="handleDelete"
            />
          </div>
        </section>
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
}

.scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 26px 32px 48px;
  display: flex;
  justify-content: center;
}

.notebook {
  width: 100%;
  max-width: 740px;
  display: flex;
  flex-direction: column;
  align-self: flex-start;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 18px;
}

.head-left {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
  text-wrap: balance;
}

.sub {
  font-size: 12.5px;
  color: var(--text-3);
}

.search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  width: 210px;
  padding: 0 9px;
  border-radius: 7px;
  background: var(--sunken);
  border: 1px solid transparent;
  color: var(--text-3);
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
  width: 100%;
  min-width: 0;
  font-size: 12.5px;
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
}

.clear-search:hover {
  background: var(--sunken-2);
  color: var(--text);
}

/* 记事本顶行直写 */
.composer {
  padding: 6px 6px 10px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 4px;
}

.compose-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.compose-plus {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  color: var(--accent);
  flex: none;
}

.compose-title {
  flex: 1;
  min-width: 0;
  height: 30px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14px;
  color: var(--text);
  padding: 0;
}

.compose-title::placeholder {
  color: var(--text-3);
}

.compose-tools {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.tool-btn {
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--sunken);
  color: var(--text-2);
  font-size: 11.5px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.tool-btn:hover {
  background: var(--sunken-2);
  color: var(--text);
}

.tool-btn.on {
  background: var(--accent-soft);
  color: var(--accent);
}

.date-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 25px;
  padding: 0 4px 0 8px;
  border-radius: 6px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-line);
}

.date-pill input[type="date"] {
  border: none;
  background: transparent;
  outline: none;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

.date-clear {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  display: grid;
  place-items: center;
  color: var(--accent);
}

.date-clear:hover {
  background: color-mix(in srgb, var(--accent) 16%, transparent);
}

.compose-note-wrap {
  margin: 10px 0 2px 28px;
  animation: reveal 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes reveal {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.btn.sm {
  height: 25px;
  padding: 0 10px;
  font-size: 12px;
}

.list {
  display: flex;
  flex-direction: column;
}

.empty {
  padding: 44px 16px;
  text-align: center;
  color: var(--text-3);
}

.empty b {
  display: block;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 4px;
}

.empty span {
  font-size: 12.5px;
}

.all-done {
  padding: 20px 6px 8px;
  font-size: 12.5px;
  color: var(--text-3);
}

/* 已完成折叠区 */
.done-section {
  margin-top: 22px;
}

.done-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px 6px;
}

.done-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 550;
  color: var(--text-3);
  transition: color 120ms ease;
}

.done-toggle:hover {
  color: var(--text-2);
}

.done-num {
  font-weight: 500;
}

.clear-done {
  height: 22px;
  padding: 0 8px;
  border-radius: 5px;
  font-size: 11.5px;
  color: var(--text-3);
  transition: background-color 120ms ease, color 120ms ease;
}

.clear-done:hover {
  background: var(--danger-soft);
  color: var(--danger);
}

.clear-done.armed {
  background: var(--danger);
  color: #fff;
}

.drag-layer {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 80;
  pointer-events: none;
  will-change: transform;
}

@media (max-width: 720px) {
  .scroll {
    padding: 18px 18px 40px;
  }

  .head {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .search {
    width: 100%;
  }

  .compose-row {
    flex-wrap: wrap;
  }

  .compose-title {
    flex: 1 1 calc(100% - 32px);
  }

  .compose-tools {
    width: 100%;
    padding-left: 28px;
  }

  .compose-note-wrap {
    margin-left: 0;
  }
}
</style>
