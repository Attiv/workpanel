<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import Icon from "./Icon.vue";
import MarkdownView from "./MarkdownView.vue";
import MarkdownField from "./MarkdownField.vue";
import type { Todo, TodoInput } from "../types";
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
  (e: "toggle-note-task", todo: Todo, index: number): void;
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
const draftDueOpen = ref(false);
const titleInputEl = ref<HTMLInputElement | null>(null);
const dueInputEl = ref<HTMLInputElement | null>(null);

watch(
  () => props.editing,
  async (active) => {
    if (!active) return;
    draftTitle.value = props.todo.title;
    draftNote.value = props.todo.note || "";
    draftDue.value = props.todo.dueDate || "";
    draftDueOpen.value = Boolean(props.todo.dueDate);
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
  () => noteText.value.length > 320 || noteText.value.split("\n").length > 7,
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

async function openDuePicker() {
  draftDueOpen.value = true;
  await nextTick();
  if (dueInputEl.value) {
    dueInputEl.value.focus();
    try {
      (dueInputEl.value as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      /* ignore unsupported */
    }
  }
}

function clearDue() {
  draftDue.value = "";
  draftDueOpen.value = false;
}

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
    status: props.todo.status === "done" ? "done" : "todo",
    dueDate: draftDue.value.trim() || null,
  });
}

function onTitleKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Escape") {
    e.preventDefault();
    emit("cancel-edit");
    return;
  }
  if (e.key === "Enter") {
    e.preventDefault();
    submitEdit();
  }
}

function onPointerDown(e: PointerEvent) {
  if (props.editing || props.ghost || isDone.value) return;
  emit("grab", e, props.todo, e.currentTarget as HTMLElement);
}
</script>

<template>
  <article
    class="nb-item"
    :class="{
      expanded: editing,
      done: isDone,
      ghost,
      dimmed,
      fresh,
      'drop-before': dropIndicator === 'before',
      'drop-after': dropIndicator === 'after',
    }"
    :data-todo-id="todo.id"
    @pointerdown="onPointerDown"
  >
    <button
      type="button"
      class="nb-check"
      :class="{ on: isDone }"
      :aria-label="isDone ? t('todos.markOpen') : t('todos.markDone')"
      :aria-pressed="isDone"
      :title="isDone ? t('todos.markOpen') : t('todos.markDone')"
      @click.stop="$emit('toggle-done', todo)"
    >
      <Icon v-if="isDone" name="check" :size="10" />
    </button>

    <!-- 原位展开记事本编辑态 -->
    <form v-if="editing" class="nb-edit" @submit.prevent="submitEdit">
      <input
        ref="titleInputEl"
        v-model="draftTitle"
        type="text"
        name="edit-todo-title"
        autocomplete="off"
        class="nb-edit-title"
        :placeholder="t('todos.editTitlePlaceholder')"
        :aria-label="t('todos.editTitle')"
        @keydown="onTitleKeydown"
      />

      <MarkdownField
        v-model="draftNote"
        name="edit-todo-note"
        :rows="4"
        :placeholder="t('todos.editNotePlaceholder')"
        :aria-label="t('todos.editNote')"
        @submit="submitEdit"
        @escape="$emit('cancel-edit')"
      />

      <div class="nb-edit-foot">
        <div class="nb-edit-left">
          <div v-if="draftDueOpen || draftDue" class="date-pill">
            <input
              ref="dueInputEl"
              v-model="draftDue"
              type="date"
              name="edit-todo-due"
              :aria-label="t('todos.editDate')"
            />
            <button
              type="button"
              class="pill-x"
              :aria-label="t('todos.clearDate')"
              :title="t('todos.clearDate')"
              @click="clearDue"
            >
              <Icon name="close" :size="10" />
            </button>
          </div>
          <button
            v-else
            type="button"
            class="date-add"
            :aria-label="t('todos.composeDateAria')"
            @click="openDuePicker"
          >
            <Icon name="calendar" :size="11" />
            <span>{{ t("todos.composeDate") }}</span>
          </button>
          <span class="save-hint">{{ t("todos.saveShortcut") }}</span>
        </div>

        <div class="nb-edit-right">
          <button
            type="button"
            class="btn sm danger ghost"
            :class="{ armed: armedDelete }"
            @click="handleDeleteClick"
          >
            {{ armedDelete ? t("common.deleteAgain") : t("common.delete") }}
          </button>
          <button type="button" class="btn sm" @click="$emit('cancel-edit')">
            {{ t("todos.collapse") }}
          </button>
          <button type="submit" class="btn sm primary">
            {{ t("common.save") }}
          </button>
        </div>
      </div>
    </form>

    <!-- 纸面只读态 -->
    <div v-else class="nb-body">
      <div class="nb-row-top">
        <button
          type="button"
          class="title-btn"
          :title="t('todos.edit')"
          @click.stop="$emit('start-edit', todo.id)"
        >
          <span class="nb-title">{{ todo.title }}</span>
        </button>

        <div class="nb-right">
          <span
            v-if="dueInfo"
            class="nb-date num"
            :class="dueInfo.tone"
            :title="todo.dueDate || ''"
          >
            {{ dueInfo.label }}
          </span>
          <div class="row-acts">
            <button
              type="button"
              class="row-act"
              :aria-label="t('todos.edit')"
              :title="t('todos.edit')"
              @click.stop="$emit('start-edit', todo.id)"
            >
              <Icon name="edit" :size="12" />
            </button>
            <button
              type="button"
              class="row-act del"
              :class="{ armed: armedDelete }"
              :aria-label="armedDelete ? t('common.deleteAgain') : t('common.delete')"
              :title="armedDelete ? t('common.deleteAgain') : t('common.delete')"
              @click.stop="handleDeleteClick"
            >
              <Icon name="trash" :size="12" />
            </button>
          </div>
        </div>
      </div>

      <div v-if="noteText" class="nb-note-wrap" :class="{ clamped: isLongNote && !noteExpanded }">
        <MarkdownView
          :content="noteText"
          interactive
          @toggle-task="$emit('toggle-note-task', todo, $event)"
        />
      </div>
      <button
        v-if="isLongNote"
        type="button"
        class="note-toggle"
        @click.stop="noteExpanded = !noteExpanded"
      >
        {{ noteExpanded ? t("todos.collapseNote") : t("todos.expandNote") }}
      </button>
    </div>
  </article>
</template>

<style scoped>
.nb-item {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 11px 6px;
  border-bottom: 1px solid var(--line);
  transition: background-color 130ms ease, border-color 140ms ease, opacity 140ms ease;
}

.nb-item:not(.expanded):not(.done) {
  cursor: grab;
  touch-action: pan-y;
}

.nb-item.done {
  padding: 9px 6px;
}

.nb-item.ghost {
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 9px;
  padding: 10px 12px;
  box-shadow: var(--shadow-lift);
  cursor: grabbing;
}

.nb-item.dimmed {
  opacity: 0.3;
}

.nb-item.fresh {
  animation: rowIn 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes rowIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.nb-item.drop-before::before,
.nb-item.drop-after::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--accent);
  pointer-events: none;
}

.nb-item.drop-before::before {
  top: -1px;
}

.nb-item.drop-after::after {
  bottom: -1px;
}

.nb-check {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  background: transparent;
  color: var(--accent-fg);
  flex: none;
  display: grid;
  place-items: center;
  transition: background-color 140ms ease, border-color 140ms ease,
    transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.nb-check:hover {
  border-color: var(--accent);
}

.nb-check:active {
  transform: scale(0.9);
  transition-duration: 0s;
}

.nb-check.on {
  background: var(--ok);
  border-color: var(--ok);
  color: var(--ok-fg);
}

.nb-check.on :deep(svg) {
  animation: checkPop 170ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes checkPop {
  from {
    transform: scale(0.55);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.nb-body {
  flex: 1;
  min-width: 0;
}

.nb-row-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.title-btn {
  flex: 1;
  min-width: 0;
  text-align: left;
  border-radius: 4px;
}

.nb-title {
  display: block;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.48;
  color: var(--text);
  overflow-wrap: anywhere;
  word-break: break-word;
}

.nb-item.done .nb-title {
  color: var(--text-3);
  text-decoration: line-through;
}

.nb-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding-top: 1px;
}

.nb-date {
  font-size: 11.5px;
  color: var(--text-3);
  white-space: nowrap;
}

.nb-date.today {
  color: var(--accent);
  font-weight: 550;
}

.nb-date.overdue {
  color: var(--danger);
  font-weight: 550;
}

.row-acts {
  display: flex;
  align-items: center;
  gap: 2px;
  transition: opacity 120ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .row-acts {
    opacity: 0;
  }
  .nb-item:hover .row-acts,
  .nb-item:focus-within .row-acts {
    opacity: 1;
  }
}

.row-act {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  display: grid;
  place-items: center;
  color: var(--text-3);
  transition: background-color 120ms ease, color 120ms ease;
}

.row-act:hover {
  background: var(--sunken);
  color: var(--text);
}

.row-act.del:hover,
.row-act.del.armed {
  background: var(--danger-soft);
  color: var(--danger);
}

.nb-note-wrap {
  margin-top: 5px;
}

.nb-item.done .nb-note-wrap {
  opacity: 0.72;
}

.nb-note-wrap.clamped {
  max-height: 142px;
  overflow: hidden;
  mask-image: linear-gradient(to bottom, #000 72%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent);
}

.note-toggle {
  margin-top: 4px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--accent);
}

.note-toggle:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* 原位展开记事本编辑态 */
.nb-item.expanded {
  cursor: default;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  padding: 13px 14px 11px;
  margin: 8px -10px;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.06);
  animation: expandIn 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes expandIn {
  from {
    opacity: 0.75;
    transform: translateY(-2px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.nb-edit {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.nb-edit-title {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text);
  padding: 0;
}

.nb-edit-title::placeholder {
  color: var(--text-3);
  font-weight: 400;
}

.nb-edit-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
  flex-wrap: wrap;
}

.nb-edit-left,
.nb-edit-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.date-add {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--sunken);
  color: var(--text-2);
  font-size: 11.5px;
  transition: background-color 120ms ease, color 120ms ease;
}

.date-add:hover {
  background: var(--sunken-2);
  color: var(--text);
}

.date-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 25px;
  padding: 0 4px 0 8px;
  border-radius: 6px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-line);
  color: var(--accent);
}

.date-pill input[type="date"] {
  border: none;
  background: transparent;
  outline: none;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

.pill-x {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  display: grid;
  place-items: center;
  color: var(--accent);
}

.pill-x:hover {
  background: color-mix(in srgb, var(--accent) 16%, transparent);
}

.save-hint {
  font-size: 11px;
  color: var(--text-3);
}

.btn.sm {
  height: 26px;
  padding: 0 10px;
  font-size: 12px;
}

.btn.danger.armed {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}
</style>
