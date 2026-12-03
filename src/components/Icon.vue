<script setup lang="ts">
const props = defineProps<{ name: string; size?: number }>();

const paths: Record<string, string> = {
  board: "M4 5.5h5.5v13H4zM14.5 5.5H20v8h-5.5z",
  folder: "M3.5 7.5a2 2 0 0 1 2-2h3l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z",
  list: "M8 6h12M8 12h12M8 18h12M4.2 6h.01M4.2 12h.01M4.2 18h.01",
  doc: "M6 3.5h7l4 4v13H6zM13 3.5V8h4",
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM12 3v2.2M12 18.8V21M4.2 7.4l1.9 1.1M17.9 15.5l1.9 1.1M4.2 16.6l1.9-1.1M17.9 8.5l1.9-1.1",
  play: "M8 5.2 18.4 12 8 18.8z",
  stop: "M7.5 7.5h9v9h-9z",
  plus: "M12 5v14M5 12h14",
  left: "M14.5 5.5 8 12l6.5 6.5",
  right: "M9.5 5.5 16 12l-6.5 6.5",
  calendar: "M4.5 6.5h15v13h-15zM8 4v4M16 4v4M4.5 10.8h15",
  sparkle: "M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
  copy: "M9 9.5h10.5V20H9zM5 15.5V4h10.5",
  download: "M12 4v10.5M7.8 10.4 12 14.6l4.2-4.2M5 19.5h14",
  printer: "M7 9V4h10v5M7 17H4.8V9h14.4v8H17M7.5 14h9v6.2h-9z",
  trash: "M5 7h14M9.2 7V4.8h5.6V7M7.2 7l.9 12.7h7.8L16.8 7",
  edit: "M5 19h4L20 8l-4-4L5 15z",
  check: "M5 12.5 9.5 17 19 7",
  close: "M6 6l12 12M18 6 6 18",
  search: "M11 4.2a6.8 6.8 0 1 0 0 13.6 6.8 6.8 0 0 0 0-13.6zM16.2 16.2 21 21",
  timer: "M12 8.2V13l3.2 1.9M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4z",
  arrow: "M5 12h13M13 7l5 5-5 5",
  arrowLeft: "M19 12H6M11 7l-5 5 5 5",
  image: "M4.5 5.5h15v13h-15zM4.5 16l4.6-4.6 3.4 3.4 2.4-2.4 4.6 4.6M15.6 9.3h.01",
  todos: "M4.5 4.5h15v15h-15zM8.5 12.2l2.4 2.4 4.8-4.8",
  note: "M5 6.5h14M5 12h14M5 17.5h9",
  undo: "M9 14 4.5 9.5 9 5M4.5 9.5h9.5a5.5 5.5 0 1 1 0 11H12",
  chevronDown: "M6.5 9.5 12 15l5.5-5.5",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8.2 8.2 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z",
  monitor: "M3.5 5.5h17v11h-17zM8.5 19.5h7M12 16.5v3",
  palette: "M12 3.5a8.5 8.5 0 1 0 0 17h1.2a2.2 2.2 0 0 0 1.6-3.7 1.8 1.8 0 0 1 1.3-3h1.6a3.3 3.3 0 0 0 3.3-3.3C21 6.4 17 3.5 12 3.5z",
};

const filled = new Set(["play", "stop"]);
const d = () => paths[props.name] ?? "";
</script>

<template>
  <svg
    :width="size ?? 15"
    :height="size ?? 15"
    viewBox="0 0 24 24"
    :fill="filled.has(name) ? 'currentColor' : 'none'"
    stroke="currentColor"
    :stroke-width="filled.has(name) ? 0 : 1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="d()" />
  </svg>
</template>
