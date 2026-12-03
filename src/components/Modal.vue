<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import Icon from "./Icon.vue";
import { t } from "../i18n";

const props = withDefaults(defineProps<{ title: string; width?: number }>(), { width: 460 });
const emit = defineEmits<{ (e: "close"): void }>();

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") {
    e.stopPropagation();
    emit("close");
  }
}

onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <Teleport to="body">
    <div class="overlay" @pointerdown.self="emit('close')">
      <div class="sheet" :style="{ width: props.width + 'px' }" role="dialog" aria-modal="true">
        <header class="sheet-head">
          <h2>{{ props.title }}</h2>
          <button
            type="button"
            class="close"
            :title="t('common.close')"
            :aria-label="t('common.close')"
            @click="emit('close')"
          >
            <Icon name="close" :size="13" />
          </button>
        </header>
        <div class="sheet-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="sheet-foot">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: color-mix(in srgb, #0b0f15 42%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 24px;
  animation: overlay-in 0.14s ease-out;
}

.sheet {
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  box-shadow: var(--shadow-lift);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  animation: sheet-in 0.17s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px 10px;
  flex: none;
}

.sheet-head h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.close {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  color: var(--text-3);
  transition: background-color 120ms ease, color 120ms ease;
}

.close:hover {
  background: var(--sunken);
  color: var(--text);
}

.sheet-body {
  padding: 2px 16px 14px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.sheet-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-top: 1px solid var(--line);
  background: color-mix(in srgb, var(--sunken) 55%, var(--surface));
  flex: none;
}

@keyframes overlay-in {
  from {
    opacity: 0;
  }
}

@keyframes sheet-in {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.97);
  }
}
</style>
