<script setup lang="ts">
import { nextTick, ref } from "vue";
import MarkdownView from "./MarkdownView.vue";
import { toggleMarkdownTask } from "../markdown";
import { t } from "../i18n";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    placeholder?: string;
    rows?: number;
    name?: string;
    ariaLabel?: string;
    autofocus?: boolean;
  }>(),
  {
    placeholder: "",
    rows: 3,
    name: "markdown-note",
    ariaLabel: "",
    autofocus: false,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "submit"): void;
  (e: "escape"): void;
}>();

const tab = ref<"write" | "preview">("write");
const textareaEl = ref<HTMLTextAreaElement | null>(null);

function focus() {
  tab.value = "write";
  void nextTick(() => textareaEl.value?.focus());
}

function onInput(e: Event) {
  emit("update:modelValue", (e.target as HTMLTextAreaElement).value);
}

function onKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === "Escape") {
    emit("escape");
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    emit("submit");
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "e") {
    e.preventDefault();
    tab.value = tab.value === "write" ? "preview" : "write";
  }
}

function onTogglePreviewTask(index: number) {
  emit("update:modelValue", toggleMarkdownTask(props.modelValue, index));
}

defineExpose({ focus });
</script>

<template>
  <div class="md-field">
    <div class="md-bar">
      <div class="md-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'write'"
          :class="{ on: tab === 'write' }"
          @click="tab = 'write'"
        >
          {{ t("md.write") }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'preview'"
          :class="{ on: tab === 'preview' }"
          @click="tab = 'preview'"
        >
          {{ t("md.preview") }}
        </button>
      </div>

      <div class="md-bar-right">
        <slot name="actions">
          <span class="md-hint">{{ t("md.hint") }}</span>
        </slot>
      </div>
    </div>

    <textarea
      v-show="tab === 'write'"
      ref="textareaEl"
      :value="modelValue"
      :name="name"
      :rows="rows"
      :placeholder="placeholder"
      :aria-label="ariaLabel || placeholder"
      autocomplete="off"
      class="md-input"
      @input="onInput"
      @keydown="onKeydown"
    ></textarea>

    <div v-if="tab === 'preview'" class="md-preview">
      <MarkdownView
        v-if="modelValue.trim()"
        :content="modelValue"
        interactive
        @toggle-task="onTogglePreviewTask"
      />
      <p v-else class="md-empty">{{ t("md.emptyPreview") }}</p>
    </div>
  </div>
</template>

<style scoped>
.md-field {
  border: 1px solid var(--line-strong);
  border-radius: 8px;
  background: var(--bg);
  overflow: hidden;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.md-field:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent);
}

.md-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  background: var(--sunken);
  border-bottom: 1px solid var(--line);
}

.md-tabs {
  display: inline-flex;
  gap: 2px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 2px;
}

.md-tabs button {
  height: 20px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-3);
  transition: background-color 120ms ease, color 120ms ease;
}

.md-tabs button:hover {
  color: var(--text-2);
}

.md-tabs button.on {
  background: var(--surface);
  color: var(--text);
  font-weight: 550;
}

.md-bar-right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.md-hint {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.md-input {
  display: block;
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  padding: 9px 11px;
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 12.2px;
  line-height: 1.62;
  color: var(--text);
  resize: vertical;
  min-height: 76px;
}

.md-input::placeholder {
  font-family: -apple-system, "SF Pro Text", "PingFang SC", sans-serif;
  color: var(--text-3);
}

.md-preview {
  min-height: 76px;
  padding: 9px 11px;
  background: var(--surface);
}

.md-empty {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
</style>
