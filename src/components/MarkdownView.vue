<script setup lang="ts">
import { computed } from "vue";
import { openUrl } from "@tauri-apps/plugin-opener";
import { renderMarkdown, renderMarkdownCompact, renderMarkdownInline } from "../markdown";

const props = withDefaults(
  defineProps<{
    content: string;
    mode?: "block" | "inline" | "compact";
    interactive?: boolean;
  }>(),
  {
    mode: "block",
    interactive: false,
  },
);

const emit = defineEmits<{
  (e: "toggle-task", index: number): void;
}>();

const html = computed(() => {
  if (!props.content) return "";
  if (props.mode === "inline") return renderMarkdownInline(props.content);
  if (props.mode === "compact") return renderMarkdownCompact(props.content);
  return renderMarkdown(props.content, props.interactive);
});

async function onClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  if (!target) return;

  const taskBtn = target.closest<HTMLElement>("[data-md-task-index]");
  if (taskBtn && props.interactive) {
    e.stopPropagation();
    e.preventDefault();
    const idx = Number(taskBtn.dataset.mdTaskIndex);
    if (!Number.isNaN(idx)) emit("toggle-task", idx);
    return;
  }

  const link = target.closest<HTMLAnchorElement>("a[data-ext-url]");
  if (link) {
    e.stopPropagation();
    e.preventDefault();
    const url = link.dataset.extUrl;
    if (!url) return;
    try {
      await openUrl(url);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }
}
</script>

<template>
  <span v-if="mode !== 'block'" class="md-inline" @click="onClick" v-html="html"></span>
  <div v-else class="md-view" @click="onClick" v-html="html"></div>
</template>

<style scoped>
.md-view {
  font-size: 12.8px;
  line-height: 1.62;
  color: var(--text-2);
  overflow-wrap: anywhere;
  word-break: break-word;
  user-select: text;
}

.md-inline {
  overflow-wrap: anywhere;
  word-break: break-word;
}

.md-view :deep(.md-p) {
  margin: 0 0 5px;
}

.md-view :deep(.md-p:last-child) {
  margin-bottom: 0;
}

.md-view :deep(.md-h) {
  font-weight: 600;
  color: var(--text);
  margin: 7px 0 4px;
  line-height: 1.35;
}

.md-view :deep(.md-h:first-child) {
  margin-top: 0;
}

.md-view :deep(.md-h1) {
  font-size: 14.5px;
}

.md-view :deep(.md-h2) {
  font-size: 13.5px;
}

.md-view :deep(.md-h3) {
  font-size: 12.8px;
}

.md-view :deep(strong),
.md-inline :deep(strong) {
  color: var(--text);
  font-weight: 600;
}

.md-view :deep(del),
.md-inline :deep(del) {
  color: var(--text-3);
}

.md-view :deep(.md-code),
.md-inline :deep(.md-code) {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 0.9em;
  background: var(--code-bg);
  color: var(--text);
  padding: 1px 5px;
  border-radius: 4px;
}

.md-view :deep(.md-pre) {
  margin: 6px 0;
  padding: 8px 10px;
  border-radius: 7px;
  background: var(--code-bg);
  border: 1px solid var(--line);
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--text);
  overflow-x: auto;
  white-space: pre;
}

.md-view :deep(.md-pre:last-child) {
  margin-bottom: 0;
}

.md-view :deep(.md-link),
.md-inline :deep(.md-link) {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.md-view :deep(.md-quote) {
  margin: 5px 0;
  padding: 2px 0 2px 10px;
  border-left: 2px solid var(--line-strong);
  color: var(--text-3);
}

.md-view :deep(.md-hr) {
  border: none;
  border-top: 1px solid var(--line);
  margin: 8px 0;
}

.md-view :deep(.md-ul),
.md-view :deep(.md-ol) {
  margin: 4px 0 5px;
  padding-left: 18px;
}

.md-view :deep(.md-ul li),
.md-view :deep(.md-ol li) {
  margin: 2px 0;
}

.md-view :deep(.md-tasks) {
  list-style: none;
  margin: 4px 0 5px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.md-view :deep(.md-tasks:last-child) {
  margin-bottom: 0;
}

.md-view :deep(.md-task-item) {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.md-view :deep(.md-task-box) {
  width: 14px;
  height: 14px;
  margin-top: 3px;
  border-radius: 3.5px;
  border: 1.3px solid var(--line-strong);
  background: transparent;
  color: var(--accent-fg);
  display: inline-grid;
  place-items: center;
  flex: none;
  padding: 0;
  transition: background-color 120ms ease, border-color 120ms ease,
    transform 130ms cubic-bezier(0.22, 1, 0.36, 1);
}

.md-view :deep(button.md-task-box) {
  cursor: pointer;
}

.md-view :deep(button.md-task-box:hover) {
  border-color: var(--accent);
}

.md-view :deep(button.md-task-box:active) {
  transform: scale(0.9);
  transition-duration: 0s;
}

.md-view :deep(.md-task-box.on) {
  background: var(--accent);
  border-color: var(--accent);
}

.md-view :deep(.md-task-item.is-checked .md-task-text),
.md-view :deep(.md-task-item.is-checked .md-task-text strong) {
  color: var(--text-3);
  text-decoration: line-through;
}
</style>
