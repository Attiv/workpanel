<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Icon from "./Icon.vue";
import { setView, state } from "../store";
import { fmtDur } from "../utils";
import { zoomIn, zoomLevel, zoomOut, zoomReset } from "../zoom";
import { locale, setLocale, t } from "../i18n";
import {
  colorMode,
  resolvedMode,
  setColorMode,
  setTheme,
  themeId,
  THEMES,
  type ColorMode,
  type ThemeId,
} from "../theme";

const themeOpen = ref(false);
const themeWrapEl = ref<HTMLElement | null>(null);

const nav = computed(() => {
  const s = state.snap;
  return [
    { key: "today", label: t("nav.today"), icon: "board", badge: s?.stats.todayTasks || 0 },
    { key: "todos", label: t("nav.todos"), icon: "todos", badge: s?.stats.openTodos || 0 },
    { key: "projects", label: t("nav.projects"), icon: "folder", badge: s?.projects.length || 0 },
    { key: "tasks", label: t("nav.tasks"), icon: "list", badge: s?.stats.openTasks || 0 },
    { key: "report", label: t("nav.report"), icon: "doc", badge: 0 },
    { key: "settings", label: t("nav.settings"), icon: "gear", badge: 0 },
  ] as const;
});

const activeTheme = computed(() => THEMES.find((x) => x.id === themeId.value) ?? THEMES[0]);
const activeSwatch = computed(() =>
  resolvedMode.value === "dark" ? activeTheme.value.dark : activeTheme.value.light,
);
const modeIcon = computed(() =>
  colorMode.value === "system" ? "monitor" : colorMode.value === "dark" ? "moon" : "sun",
);

const modes: { id: ColorMode; icon: string; key: string }[] = [
  { id: "system", icon: "monitor", key: "theme.system" },
  { id: "light", icon: "sun", key: "theme.light" },
  { id: "dark", icon: "moon", key: "theme.dark" },
];

function pickTheme(id: ThemeId) {
  setTheme(id);
}

function pickMode(mode: ColorMode) {
  setColorMode(mode);
}

function onDocPointerDown(e: PointerEvent) {
  if (!themeOpen.value) return;
  if (themeWrapEl.value && !themeWrapEl.value.contains(e.target as Node)) {
    themeOpen.value = false;
  }
}

function onDocKeydown(e: KeyboardEvent) {
  if (themeOpen.value && e.key === "Escape") {
    themeOpen.value = false;
  }
}

onMounted(() => {
  window.addEventListener("pointerdown", onDocPointerDown);
  window.addEventListener("keydown", onDocKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", onDocPointerDown);
  window.removeEventListener("keydown", onDocKeydown);
});
</script>

<template>
  <aside class="side">
    <div class="brand">
      <span class="mark" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="name">WorkPanel</span>
      <div class="lang" role="group" :aria-label="t('side.language')">
        <button
          type="button"
          :class="{ on: locale === 'zh' }"
          :title="t('common.language')"
          @click="setLocale('zh')"
        >
          中
        </button>
        <button
          type="button"
          :class="{ on: locale === 'en' }"
          :title="t('common.language')"
          @click="setLocale('en')"
        >
          EN
        </button>
      </div>
    </div>

    <nav class="nav" aria-label="Primary">
      <button
        v-for="item in nav"
        :key="item.key"
        type="button"
        class="nav-item"
        :class="{ on: state.view === item.key }"
        :aria-current="state.view === item.key ? 'page' : undefined"
        :title="item.label"
        @click="setView(item.key)"
      >
        <Icon :name="item.icon" :size="15" />
        <span class="label">{{ item.label }}</span>
        <span v-if="item.badge" class="badge num">{{ item.badge }}</span>
      </button>
    </nav>

    <div class="foot">
      <div class="stats">
        <div class="stat">
          <span>{{ t("side.today") }}</span>
          <b class="num">{{ fmtDur(state.snap?.stats.todayMinutes || 0) }}</b>
        </div>
        <div class="stat">
          <span>{{ t("side.week") }}</span>
          <b class="num">{{ fmtDur(state.snap?.stats.weekMinutes || 0) }}</b>
        </div>
      </div>

      <!-- 主题与明暗快捷切换器 -->
      <div ref="themeWrapEl" class="theme-wrap">
        <button
          type="button"
          class="theme-trigger"
          :class="{ open: themeOpen }"
          :aria-expanded="themeOpen"
          :title="t('theme.switchTitle')"
          :aria-label="t('theme.switchTitle')"
          @click="themeOpen = !themeOpen"
        >
          <span
            class="theme-dot"
            :style="{ background: activeSwatch.accent, boxShadow: `0 0 0 2px ${activeSwatch.bg}` }"
          ></span>
          <span class="theme-label">{{ t(`theme.${themeId}`) }}</span>
          <span class="theme-mode-icon">
            <Icon :name="modeIcon" :size="12" />
          </span>
        </button>

        <Transition name="pop">
          <div v-if="themeOpen" class="theme-pop" role="dialog" :aria-label="t('theme.switchTitle')">
            <div class="pop-head">{{ t("theme.preset") }}</div>
            <div class="pop-themes">
              <button
                v-for="item in THEMES"
                :key="item.id"
                type="button"
                class="pop-theme"
                :class="{ on: themeId === item.id }"
                @click="pickTheme(item.id)"
              >
                <span
                  class="pop-swatch"
                  :style="{
                    background: (resolvedMode === 'dark' ? item.dark : item.light).bg,
                    borderColor: (resolvedMode === 'dark' ? item.dark : item.light).muted,
                  }"
                >
                  <i :style="{ background: (resolvedMode === 'dark' ? item.dark : item.light).accent }"></i>
                </span>
                <span class="pop-name">{{ t(`theme.${item.id}`) }}</span>
                <Icon v-if="themeId === item.id" name="check" :size="11" class="pop-check" />
              </button>
            </div>

            <div class="pop-sep"></div>
            <div class="pop-modes" role="group" :aria-label="t('theme.mode')">
              <button
                v-for="m in modes"
                :key="m.id"
                type="button"
                class="pop-mode"
                :class="{ on: colorMode === m.id }"
                :aria-pressed="colorMode === m.id"
                @click="pickMode(m.id)"
              >
                <Icon :name="m.icon" :size="11" />
                <span>{{ t(m.key) }}</span>
              </button>
            </div>
          </div>
        </Transition>
      </div>

      <div class="zoom">
        <button
          type="button"
          class="zbtn"
          :title="t('side.zoomOut')"
          :aria-label="t('side.zoomOut')"
          @click="zoomOut"
        >
          −
        </button>
        <button
          type="button"
          class="zbtn val num"
          :title="t('side.zoomReset')"
          :aria-label="t('side.zoomReset')"
          @click="zoomReset"
        >
          {{ Math.round(zoomLevel * 100) }}%
        </button>
        <button
          type="button"
          class="zbtn"
          :title="t('side.zoomIn')"
          :aria-label="t('side.zoomIn')"
          @click="zoomIn"
        >
          +
        </button>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px 10px 12px;
  border-right: 1px solid var(--line);
  background: var(--sidebar);
  min-height: 0;
  position: relative;
  z-index: 20;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 7px;
}

.mark {
  display: flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 15px;
  flex: none;
}

.mark i {
  width: 3.5px;
  border-radius: 1.5px;
  background: var(--accent);
}
.mark i:nth-child(1) {
  height: 7px;
  opacity: 0.45;
}
.mark i:nth-child(2) {
  height: 11px;
  opacity: 0.72;
}
.mark i:nth-child(3) {
  height: 15px;
}

.name {
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text);
}

.lang {
  margin-left: auto;
  display: flex;
  gap: 1px;
  background: var(--sunken-2);
  border-radius: 5px;
  padding: 1.5px;
}

.lang button {
  height: 17px;
  min-width: 19px;
  padding: 0 4px;
  border-radius: 3.5px;
  font-size: 10px;
  line-height: 1;
  color: var(--text-3);
  transition: background-color 120ms ease, color 120ms ease;
}

.lang button:hover {
  color: var(--text-2);
}

.lang button.on {
  background: var(--surface);
  color: var(--text);
  font-weight: 550;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 31px;
  padding: 0 9px;
  border-radius: 7px;
  color: var(--text-2);
  font-size: 13px;
  border: 1px solid transparent;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.nav-item:hover {
  background: color-mix(in srgb, var(--text) 5%, transparent);
  color: var(--text);
}

.nav-item.on {
  background: var(--surface);
  border-color: var(--line);
  color: var(--text);
  font-weight: 550;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.label {
  flex: 1;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  font-size: 11px;
  color: var(--text-3);
}

.foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 4px 0;
  border-top: 1px solid var(--line);
}

.stats {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 0 5px 2px;
  font-size: 11.5px;
}

.stat {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  color: var(--text-3);
}

.stat b {
  font-weight: 550;
  color: var(--text-2);
}

.theme-wrap {
  position: relative;
}

.theme-trigger {
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--text-2);
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: border-color 120ms ease, color 120ms ease, background-color 120ms ease;
}

.theme-trigger:hover,
.theme-trigger.open {
  border-color: var(--line-strong);
  color: var(--text);
}

.theme-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}

.theme-label {
  flex: 1;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.theme-mode-icon {
  color: var(--text-3);
  display: inline-flex;
  align-items: center;
  flex: none;
}

.theme-pop {
  position: absolute;
  left: 0;
  bottom: calc(100% + 7px);
  width: 236px;
  padding: 8px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  box-shadow: var(--shadow-lift);
  z-index: 85;
}

.pop-head {
  font-size: 10.5px;
  font-weight: 550;
  color: var(--text-3);
  padding: 1px 6px 5px;
}

.pop-themes {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pop-theme {
  width: 100%;
  height: 29px;
  padding: 0 7px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
  transition: background-color 110ms ease, color 110ms ease;
}

.pop-theme:hover {
  background: var(--sunken);
  color: var(--text);
}

.pop-theme.on {
  background: var(--accent-soft);
  color: var(--text);
  font-weight: 550;
}

.pop-swatch {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid;
  display: grid;
  place-items: center;
  flex: none;
}

.pop-swatch i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.pop-name {
  flex: 1;
  text-align: left;
}

.pop-check {
  color: var(--accent);
}

.pop-sep {
  height: 1px;
  background: var(--line);
  margin: 7px 2px;
}

.pop-modes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px;
  background: var(--sunken);
  padding: 2px;
  border-radius: 7px;
}

.pop-mode {
  height: 24px;
  border-radius: 5px;
  font-size: 11px;
  color: var(--text-3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  transition: background-color 110ms ease, color 110ms ease;
}

.pop-mode:hover {
  color: var(--text-2);
}

.pop-mode.on {
  background: var(--surface);
  color: var(--text);
  font-weight: 550;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.pop-enter-active,
.pop-leave-active {
  transition: opacity 130ms ease, transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: bottom left;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.97);
}

.zoom {
  display: flex;
  align-items: center;
  gap: 1px;
  background: var(--sunken-2);
  border-radius: 6px;
  padding: 2px;
}

.zbtn {
  flex: 1;
  height: 21px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-3);
  display: grid;
  place-items: center;
  transition: background-color 120ms ease, color 120ms ease;
}

.zbtn:hover {
  background: var(--surface);
  color: var(--text);
}

.zbtn.val {
  flex: 1.6;
  font-size: 10.5px;
}

@media (max-width: 860px) {
  .side {
    padding: 14px 6px 10px;
    align-items: center;
  }

  .brand {
    padding: 0;
    justify-content: center;
  }

  .name,
  .lang,
  .label,
  .badge,
  .stats,
  .zoom,
  .theme-label,
  .theme-mode-icon {
    display: none;
  }

  .nav {
    width: 100%;
    align-items: center;
  }

  .nav-item {
    width: 38px;
    height: 36px;
    padding: 0;
    justify-content: center;
  }

  .foot {
    width: 100%;
    padding: 10px 0 0;
    align-items: center;
  }

  .theme-trigger {
    width: 34px;
    height: 34px;
    padding: 0;
    justify-content: center;
  }
}
</style>
