<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import Icon from "./Icon.vue";
import type { Status, Todo, TodoInput } from "../types";
import { dueLabel, isOverdue, parseISO } from "../utils";
import { locale, t } from "../i18n";

const props = defineProps<{
  todo: Todo;
  today: string;
  editing?: boolean;
  ghost?: boolean;
  dimmed?: boolean;
  fresh?: boolean;
  dropIndicator?: "before" | "after" | "";
}>();

const emit = defineEmits<{
  (e: "toggle-done", todo: Todo): void;
  (e: "move", todo: Todo, status: Status): void;
  (e: "start-edit", id: number): void;
  (e: "cancel-edit"): void;
  (e: "save", input: TodoInput): void;
  (e: "delete", id: number): void;
  (e: "grab", ev: PointerEvent, todo: Todo, el: HTMLElement): void;
}>();

const noteExpanded = ref(false);
const armedDelete = ref(false);
let armTimer = 0;

const draftTitle = ref("");
const draftNote = ref("");
const draftDue = ref("");
const draftStatus = ref<Status>("todo");
const titleInputEl = ref<HTMLInputElement | null>(null);

watch(
  () => props.editing,
  async (active) => {
    if (!active) return;
    draftTitle.value = props.todo.title;
    draftNote.value = props.todo.note || "";
    draftDue.value = props.todo.dueDate || "";
    draftStatus.value = props.todo.status;
    armedDelete.value = false;
    await nextTick();
    if (titleInputEl.value) {
      titleInputEl.value.focus();
      const len = titleInputEl.value.value.length;
      titleInputEl.value.setSelectionRange(len, len);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  window.clearTimeout(armTimer);
});

const isDone = computed(() => props.todo.status === "done");
const noteText = computed(() => (props.todo.note || "").trim());
const isLongNote = computed(
  () => noteText.value.length > 105 || noteText.value.split("\n").length > 3,
);

const dueInfo = computed(() => {
  if (!props.todo.dueDate) return null;
  if (isDone.value) {
    const d = parseISO(props.todo.dueDate);
    const fmt = new Intl.DateTimeFormat(locale.value === "en" ? "en-US" : "zh-CN", {
      month: locale.value === "en" ? "short" : "numeric",
      day: "numeric",
    });
    return { label: fmt.format(d), tone: "done" as const };
  }
  const late = isOverdue(props.todo.dueDate, props.today);
  const isToday = props.todo.dueDate === props.today;
  return {
    label: dueLabel(props.todo.dueDate, props.today),
    tone: late ? ("overdue" as const) : isToday ? ("today" as const) : ("upcoming" as const),
  };
});

function handleDeleteClick() {
  if (!armedDelete.value) {
    armedDelete.value = true;
    window.clearTimeout(armTimer);
    armTimer = window.setTimeout(() => {
      armedDelete.value = false;
    }, 3000);
    return;
  }
  window.clearTimeout(armTimer);
  armedDelete.value = false;
  emit("delete", props.todo.id);
}

function submitEdit() {
  const cleanTitle = draftTitle.value.trim();
  if (!cleanTitle) {
    titleInputEl.value?.focus();
    return;
  }
  emit("save", {
    id: props.todo.id,
    title: cleanTitle,
    note: draftNote.value.trim(),
    status: draftStatus.value,
    dueDate: draftDue.value.trim() || null,
  });
}

function onEditKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Escape") {
    e.preventDefault();
    emit("cancel-edit");
    return;
  }
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    submitEdit();
  }
}

function onCardPointerDown(e: PointerEvent) {
  if (props.editing || props.ghost) return;
  emit("grab", e, props.todo, e.currentTarget as HTMLElement);
}
</script>

<template>
  <article
    class="todo-card"
    :class="{
      ghost,
      dimmed,
      done: isDone,
      editing,
      fresh,
      'drop-before': dropIndicator === 'before',
      'drop-after': dropIndicator === 'after',
    }"
    :data-todo-id="todo.id"
    @pointerdown="onCardPointerDown"
  >
    <form v-if="editing" class="edit-form" @submit.prevent="submitEdit" @keydown="onEditKeydown">
      <label class="field">
        <span>{{ t("todos.editTitle") }}</span>
        <input
          ref="titleInputEl"
          v-model="draftTitle"
          type="text"
          name="edit-todo-title"
          autocomplete="off"
          class="input"
          :placeholder="t('todos.editTitlePlaceholder')"
        />
      </label>

      <label class="field">
        <span>{{ t("todos.editNote") }}</span>
        <textarea
          v-model="draftNote"
          name="edit-todo-note"
          autocomplete="off"
          rows="3"
          class="input edit-note"
          :placeholder="t('todos.editNotePlaceholder')"
        ></textarea>
      </label>

      <div class="edit-row2">
        <label class="field">
          <span>{{ t("todos.editDate") }}</span>
          <div class="date-wrap">
            <input
              v-model="draftDue"
              type="date"
              name="edit-todo-due"
              class="input date-input"
            />
            <button
              v-if="draftDue"
              type="button"
              class="btn icon ghost clear-date"
              :aria-label="t('todos.clearDate')"
              :title="t('todos.clearDate')"
              @click="draftDue = ''"
            >
              <Icon name="close" :size="12" />
            </button>
          </div>
        </label>

        <label class="field">
          <span>{{ t("todos.editStatus") }}</span>
          <select v-model="draftStatus" name="edit-todo-status" class="input">
            <option value="todo">{{ t("todos.colTodo") }}</option>
            <option value="doing">{{ t("todos.colDoing") }}</option>
            <option value="done">{{ t("todos.colDone") }}</option>
          </select>
        </label>
      </div>

      <div class="edit-foot">
        <button
          type="button"
          class="btn sm danger"
          :class="{ armed: armedDelete }"
          @click="handleDeleteClick"
        >
          {{ armedDelete ? t("common.deleteAgain") : t("common.delete") }}
        </button>
        <span class="spacer"></span>
        <button type="button" class="btn sm" @click="$emit('cancel-edit')">
          {{ t("common.cancel") }}
        </button>
        <button type="submit" class="btn sm primary">
          {{ t("common.save") }}
        </button>
      </div>
    </form>

    <template v-else>
      <div class="card-top">
        <button
          type="button"
          class="todo-check"
          :class="{ on: isDone }"
          :aria-label="isDone ? t('todos.markOpen') : t('todos.markDone')"
          :aria-pressed="isDone"
          :title="isDone ? t('todos.markOpen') : t('todos.markDone')"
          @click.stop="$emit('toggle-done', todo)"
        >
          <Icon v-if="isDone" name="check" :size="11" />
        </button>

        <div class="card-body">
          <button
            type="button"
            class="title-btn"
            :title="t('todos.edit')"
            @click.stop="$emit('start-edit', todo.id)"
          >
            <span class="title">{{ todo.title }}</span>
          </button>

          <p v-if="noteText" class="note" :class="{ clamped: isLongNote && !noteExpanded }">
            {{ noteText }}
          </p>
          <button
            v-if="isLongNote"
            type="button"
            class="note-toggle"
            @click.stop="noteExpanded = !noteExpanded"
          >
            {{ noteExpanded ? t("todos.collapseNote") : t("todos.expandNote") }}
          </button>
        </div>
      </div>

      <div class="card-foot">
        <div class="meta">
          <span
            v-if="dueInfo"
            class="due num"
            :class="dueInfo.tone"
            :title="todo.dueDate || ''"
          >
            <Icon name="calendar" :size="11" />
            <span>{{ dueInfo.label }}</span>
          </span>
        </div>

        <div class="acts">
          <button
            v-if="todo.status === 'todo'"
            type="button"
            class="step-btn"
            :aria-label="t('todos.start')"
            :title="t('todos.start')"
            @click.stop="$emit('move', todo, 'doing')"
          >
            <span>{{ t("todos.start") }}</span>
            <Icon name="arrow" :size="11" />
          </button>

          <template v-else-if="todo.status === 'doing'">
            <button
              type="button"
              class="step-btn icon-only"
              :aria-label="t('todos.backToTodo')"
              :title="t('todos.backToTodo')"
              @click.stop="$emit('move', todo, 'todo')"
            >
              <Icon name="arrowLeft" :size="11" />
            </button>
            <button
              type="button"
              class="step-btn finish"
              :aria-label="t('todos.finish')"
              :title="t('todos.finish')"
              @click.stop="$emit('move', todo, 'done')"
            >
              <span>{{ t("todos.finish") }}</span>
            </button>
          </template>

          <button
            v-else
            type="button"
            class="step-btn"
            :aria-label="t('todos.restore')"
            :title="t('todos.restore')"
            @click.stop="$emit('move', todo, 'todo')"
          >
            <Icon name="undo" :size="11" />
            <span>{{ t("todos.restore") }}</span>
          </button>

          <button
            type="button"
            class="icon-act"
            :aria-label="t('todos.edit')"
            :title="t('todos.edit')"
            @click.stop="$emit('start-edit', todo.id)"
          >
            <Icon name="edit" :size="12" />
          </button>

          <button
            type="button"
            class="icon-act del"
            :class="{ armed: armedDelete }"
            :aria-label="armedDelete ? t('common.deleteAgain') : t('common.delete')"
            :title="armedDelete ? t('common.deleteAgain') : t('common.delete')"
            @click.stop="handleDeleteClick"
          >
            <Icon name="trash" :size="12" />
          </button>
        </div>
      </div>
    </template>
  </article>
</template>

<style scoped>
.todo-card {
  position: relative;
  background: var(--surface);
  border: 0.5px solid var(--line);
  border-radius: 9px;
  padding: 9px 10px 8px;
  margin-bottom: 7px;
  cursor: grab;
  touch-action: none;
  transition: border-color 140ms ease, background-color 140ms ease,
    box-shadow 150ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 140ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .todo-card:not(.editing):not(.ghost):hover {
    border-color: var(--line-strong);
    box-shadow: 0 3px 10px rgba(19, 25, 34, 0.06);
    transform: translateY(-1px);
  }
}

.todo-card.ghost {
  box-shadow: var(--shadow-lift);
  border-color: var(--line-strong);
  cursor: grabbing;
  margin: 0;
  width: 100%;
}

.todo-card.dimmed {
  opacity: 0.32;
  border-style: dashed;
}

.todo-card.done {
  background: color-mix(in srgb, var(--surface) 74%, var(--sunken));
}

.todo-card.fresh {
  animation: todoCardIn 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes todoCardIn {
  from {
    opacity: 0;
    transform: translateY(-5px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.todo-card.drop-before::before,
.todo-card.drop-after::after {
  content: "";
  position: absolute;
  left: 4px;
  right: 4px;
  height: 2px;
  border-radius: 2px;
  background: var(--accent);
  pointer-events: none;
}

.todo-card.drop-before::before {
  top: -5px;
}

.todo-card.drop-after::after {
  bottom: -5px;
}

.card-top {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.todo-check {
  width: 17px;
  height: 17px;
  margin-top: 1px;
  border-radius: 5px;
  border: 1.4px solid var(--line-strong);
  background: var(--surface);
  color: #fff;
  flex: none;
  display: grid;
  place-items: center;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 140ms ease, border-color 140ms ease,
    transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.todo-check:hover {
  border-color: var(--accent);
}

.todo-check:active {
  transform: scale(0.92);
  transition-duration: 0s;
}

.todo-check.on {
  background: var(--ok);
  border-color: var(--ok);
}

.todo-check.on :deep(svg) {
  animation: checkPop 170ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes checkPop {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.card-body {
  flex: 1;
  min-width: 0;
}

.title-btn {
  display: block;
  width: 100%;
  text-align: left;
  cursor: pointer;
  border-radius: 4px;
}

.title {
  display: block;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--text);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.todo-card.done .title {
  color: var(--text-3);
  text-decoration: line-through;
}

.note {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  user-select: text;
}

.todo-card.done .note {
  color: var(--text-3);
}

.note.clamped {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.note-toggle {
  margin-top: 3px;
  font-size: 11px;
  font-weight: 500;
  color: var(--accent);
  cursor: pointer;
}

.note-toggle:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 8px;
  padding-left: 25px;
  min-height: 22px;
}

.meta {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.due {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 500;
  background: var(--sunken);
  color: var(--text-2);
  white-space: nowrap;
}

.due.today {
  background: var(--accent-soft);
  color: var(--accent);
}

.due.overdue {
  background: var(--danger-soft);
  color: var(--danger);
}

.due.done {
  background: var(--sunken);
  color: var(--text-3);
}

.acts {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  flex: none;
}

.step-btn {
  height: 22px;
  padding: 0 7px;
  border-radius: 5px;
  background: var(--sunken);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 120ms ease, color 120ms ease,
    transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

.step-btn.icon-only {
  width: 22px;
  padding: 0;
  justify-content: center;
}

.step-btn:hover {
  background: var(--accent-soft);
  color: var(--accent);
}

.step-btn.finish:hover {
  background: var(--ok-soft);
  color: var(--ok);
}

.step-btn:active {
  transform: scale(0.96);
  transition-duration: 0s;
}

.icon-act {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  display: grid;
  place-items: center;
  color: var(--text-2);
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 120ms ease, color 120ms ease;
}

.icon-act:hover {
  background: var(--sunken);
  color: var(--text);
}

.icon-act.del:hover,
.icon-act.del.armed {
  background: var(--danger-soft);
  color: var(--danger);
}

/* 行内编辑态 */
.todo-card.editing {
  cursor: default;
  touch-action: auto;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent),
    0 6px 16px rgba(19, 25, 34, 0.08);
  animation: editReveal 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes editReveal {
  from {
    opacity: 0.7;
    transform: translateY(-2px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.field > span {
  font-size: 11px;
  color: var(--text-2);
}

.edit-note {
  resize: vertical;
  min-height: 62px;
  font-size: 12.5px;
}

.edit-row2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 7px;
}

.date-wrap {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.date-input {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  padding: 0 7px;
}

.clear-date {
  width: 24px;
  height: 24px;
  flex: none;
}

.edit-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 2px;
}

.spacer {
  flex: 1;
}

.btn.sm {
  height: 26px;
  padding: 0 9px;
  font-size: 12px;
}

.btn.danger.armed {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}
</style>
