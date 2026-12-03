<script setup lang="ts">
import { onMounted, ref } from "vue";
import * as api from "../api";
import Icon from "./Icon.vue";
import { refresh, saveSettingsFlow, state, toast } from "../store";
import type { Settings } from "../types";
import { locale, setLocale, t } from "../i18n";
import {
  colorMode,
  resolvedMode,
  setColorMode,
  setTheme,
  themeId,
  THEMES,
  type ColorMode,
} from "../theme";

const form = ref<Settings>({
  aiBase: "",
  aiModel: "",
  aiKey: "",
  workdayMinutes: 480,
  reportLang: "both",
});

const dbPath = ref("");
const version = ref("");
const testing = ref(false);
const testResult = ref("");
const testOk = ref(false);
const importing = ref(false);
const importMsg = ref("");
const hours = ref(8);

const modes: { id: ColorMode; icon: string; key: string }[] = [
  { id: "system", icon: "monitor", key: "theme.system" },
  { id: "light", icon: "sun", key: "theme.light" },
  { id: "dark", icon: "moon", key: "theme.dark" },
];

onMounted(async () => {
  const s = state.snap?.settings;
  if (s) {
    form.value = { ...s };
    hours.value = Math.round((s.workdayMinutes / 60) * 10) / 10;
  }
  try {
    const info = await api.appInfo();
    dbPath.value = info.dbPath;
    version.value = info.version;
  } catch {
    /* ignore */
  }
});

async function save() {
  form.value.workdayMinutes = Math.round(hours.value * 60);
  await saveSettingsFlow({ ...form.value });
}

async function test() {
  testing.value = true;
  testResult.value = "";
  testOk.value = false;
  try {
    form.value.workdayMinutes = Math.round(hours.value * 60);
    await api.saveSettings({ ...form.value });
    await refresh();
    const out = await api.testAi();
    testResult.value = t("set.testOk", { msg: out });
    testOk.value = true;
  } catch (e) {
    testResult.value = String(e);
  } finally {
    testing.value = false;
  }
}

async function importKanri() {
  importing.value = true;
  importMsg.value = "";
  try {
    const r = await api.importKanri();
    await refresh();
    importMsg.value = t("set.importResult", {
      boards: r.boards,
      cards: r.cards,
      tasks: r.createdTasks,
      projects: r.createdProjects,
      skipped: r.skipped,
    });
    toast(t("set.importDone"));
  } catch (e) {
    importMsg.value = String(e);
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <section class="view">
    <div class="scroll">
      <div class="sheet">
        <header class="head">
          <h1>{{ t("set.title") }}</h1>
          <div style="flex: 1"></div>
          <button type="button" class="btn primary" @click="save">{{ t("common.save") }}</button>
        </header>

        <!-- 外观与主题 -->
        <section class="sec">
          <div class="sec-head">
            <h2>{{ t("theme.title") }}</h2>
            <span class="muted">{{ t("theme.modeHint") }}</span>
          </div>

          <div class="field">
            <span class="lab">{{ t("theme.mode") }}</span>
            <div class="seg" role="group" :aria-label="t('theme.mode')">
              <button
                v-for="m in modes"
                :key="m.id"
                type="button"
                :class="{ on: colorMode === m.id }"
                :aria-pressed="colorMode === m.id"
                @click="setColorMode(m.id)"
              >
                <Icon :name="m.icon" :size="12" />
                <span>{{ t(m.key) }}</span>
              </button>
            </div>
          </div>

          <div class="field align-top">
            <span class="lab">{{ t("theme.preset") }}</span>
            <div class="theme-grid" role="radiogroup" :aria-label="t('theme.preset')">
              <button
                v-for="item in THEMES"
                :key="item.id"
                type="button"
                role="radio"
                :aria-checked="themeId === item.id"
                class="tcard"
                :class="{ on: themeId === item.id }"
                @click="setTheme(item.id)"
              >
                <!-- 跟随当前深浅模式实时展示的主题缩略窗 -->
                <div
                  class="tpreview"
                  :style="{
                    background: (resolvedMode === 'dark' ? item.dark : item.light).bg,
                    borderColor: (resolvedMode === 'dark' ? item.dark : item.light).muted + '44',
                  }"
                >
                  <div
                    class="tp-side"
                    :style="{
                      background: (resolvedMode === 'dark' ? item.dark : item.light).sidebar,
                    }"
                  >
                    <i
                      class="tp-dot"
                      :style="{
                        background: (resolvedMode === 'dark' ? item.dark : item.light).accent,
                      }"
                    ></i>
                    <i
                      class="tp-nav"
                      :style="{
                        background: (resolvedMode === 'dark' ? item.dark : item.light).muted,
                      }"
                    ></i>
                    <i
                      class="tp-nav short"
                      :style="{
                        background: (resolvedMode === 'dark' ? item.dark : item.light).muted,
                      }"
                    ></i>
                  </div>
                  <div class="tp-main">
                    <div
                      class="tp-head"
                      :style="{
                        background: (resolvedMode === 'dark' ? item.dark : item.light).text,
                      }"
                    ></div>
                    <div class="tp-row">
                      <i
                        class="tp-chk"
                        :style="{
                          background: (resolvedMode === 'dark' ? item.dark : item.light).accent,
                        }"
                      ></i>
                      <i
                        class="tp-line"
                        :style="{
                          background: (resolvedMode === 'dark' ? item.dark : item.light).text,
                        }"
                      ></i>
                    </div>
                    <div class="tp-row">
                      <i
                        class="tp-chk hollow"
                        :style="{
                          borderColor: (resolvedMode === 'dark' ? item.dark : item.light).muted,
                        }"
                      ></i>
                      <i
                        class="tp-line muted"
                        :style="{
                          background: (resolvedMode === 'dark' ? item.dark : item.light).muted,
                        }"
                      ></i>
                    </div>
                  </div>
                </div>

                <div class="tmeta">
                  <div class="tmeta-top">
                    <span class="tname">{{ t(`theme.${item.id}`) }}</span>
                    <span v-if="themeId === item.id" class="tactive">{{ t("theme.active") }}</span>
                  </div>
                  <span class="tdesc">{{ t(`theme.${item.id}Desc`) }}</span>
                </div>
              </button>
            </div>
          </div>

          <div class="field">
            <span class="lab">{{ t("set.uiLang") }}</span>
            <div class="seg" role="group" :aria-label="t('set.uiLang')">
              <button type="button" :class="{ on: locale === 'zh' }" @click="setLocale('zh')">
                中文
              </button>
              <button type="button" :class="{ on: locale === 'en' }" @click="setLocale('en')">
                English
              </button>
            </div>
          </div>
        </section>

        <!-- AI -->
        <section class="sec">
          <div class="sec-head">
            <h2>AI</h2>
            <span class="muted">{{ t("set.aiHint") }}</span>
          </div>

          <div class="field">
            <span class="lab">{{ t("set.endpoint") }}</span>
            <input v-model="form.aiBase" class="input" placeholder="https://api.deepseek.com/v1" />
          </div>
          <div class="field">
            <span class="lab">{{ t("set.model") }}</span>
            <input v-model="form.aiModel" class="input" placeholder="deepseek-chat" />
          </div>
          <div class="field">
            <span class="lab">API Key</span>
            <input v-model="form.aiKey" class="input" type="password" placeholder="sk-..." />
          </div>

          <div class="row indent">
            <button type="button" class="btn" :disabled="testing" @click="test">
              {{ testing ? t("set.testing") : t("set.test") }}
            </button>
            <span v-if="testResult" class="test-out" :class="{ bad: !testOk }">
              {{ testResult }}
            </span>
          </div>
        </section>

        <!-- 工作节奏 -->
        <section class="sec">
          <div class="sec-head">
            <h2>{{ t("set.rhythm") }}</h2>
          </div>
          <div class="field">
            <span class="lab">{{ t("set.workday") }}</span>
            <div class="inline">
              <input
                v-model.number="hours"
                class="input"
                type="number"
                min="1"
                max="16"
                step="0.5"
                style="width: 78px"
              />
              <span class="muted">{{ t("set.workdayHint") }}</span>
            </div>
          </div>
          <div class="field">
            <span class="lab">{{ t("set.reportLang") }}</span>
            <div class="seg" role="group">
              <button
                type="button"
                :class="{ on: form.reportLang === 'zh' }"
                @click="form.reportLang = 'zh'"
              >
                {{ t("report.langZh") }}
              </button>
              <button
                type="button"
                :class="{ on: form.reportLang === 'en' }"
                @click="form.reportLang = 'en'"
              >
                {{ t("report.langEn") }}
              </button>
              <button
                type="button"
                :class="{ on: form.reportLang === 'both' }"
                @click="form.reportLang = 'both'"
              >
                {{ t("report.langBoth") }}
              </button>
            </div>
          </div>
        </section>

        <!-- 数据 -->
        <section class="sec">
          <div class="sec-head">
            <h2>{{ t("set.data") }}</h2>
          </div>

          <div class="field">
            <span class="lab">{{ t("set.db") }}</span>
            <code class="path">{{ dbPath }}</code>
          </div>

          <div class="row indent">
            <button type="button" class="btn" :disabled="importing" @click="importKanri">
              {{ importing ? t("set.importing") : t("set.import") }}
            </button>
            <span class="muted">{{ t("set.importHint") }}</span>
          </div>
          <p v-if="importMsg" class="import-msg indent">{{ importMsg }}</p>
        </section>

        <!-- 关于 -->
        <section class="sec">
          <div class="sec-head">
            <h2>{{ t("set.about") }}</h2>
          </div>
          <p class="about">WorkPanel {{ version }} · {{ t("set.aboutText") }}</p>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
.view {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 26px 32px 52px;
  display: flex;
  justify-content: center;
}

.sheet {
  width: 100%;
  max-width: 740px;
  align-self: flex-start;
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
}

.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
}

.sec {
  padding: 20px 0;
  border-top: 1px solid var(--line);
}

.sec-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.sec-head h2 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
}

.sec-head .muted,
.row .muted {
  font-size: 12px;
  color: var(--text-3);
}

.field {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.field:last-child {
  margin-bottom: 0;
}

.field.align-top {
  align-items: start;
}

.field.align-top .lab {
  padding-top: 6px;
}

.lab {
  font-size: 12.5px;
  color: var(--text-3);
}

.indent {
  margin-left: 90px;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.tcard {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--surface);
  text-align: left;
  transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
}

.tcard:hover {
  border-color: var(--line-strong);
}

.tcard.on {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent);
}

.tpreview {
  height: 58px;
  border-radius: 6px;
  border: 1px solid;
  display: grid;
  grid-template-columns: 28% 1fr;
  overflow: hidden;
}

.tp-side {
  padding: 7px 6px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tp-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.tp-nav {
  height: 3.5px;
  width: 82%;
  border-radius: 2px;
  opacity: 0.42;
}

.tp-nav.short {
  width: 58%;
  opacity: 0.28;
}

.tp-main {
  padding: 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tp-head {
  height: 5px;
  width: 44%;
  border-radius: 2px;
  opacity: 0.82;
}

.tp-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.tp-chk {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

.tp-chk.hollow {
  background: transparent;
  border: 1px solid;
}

.tp-line {
  height: 3.5px;
  width: 74%;
  border-radius: 2px;
  opacity: 0.55;
}

.tp-line.muted {
  width: 56%;
  opacity: 0.35;
}

.tmeta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 2px;
}

.tmeta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.tname {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
}

.tactive {
  font-size: 10px;
  font-weight: 600;
  color: var(--accent);
}

.tdesc {
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.35;
}

.inline {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  flex-wrap: wrap;
}

.test-out {
  font-size: 12px;
  color: var(--ok);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.test-out.bad {
  color: var(--danger);
  white-space: normal;
}

.seg {
  display: inline-flex;
  gap: 2px;
  background: var(--sunken);
  padding: 2px;
  border-radius: 7px;
  justify-self: start;
}

.seg button {
  height: 26px;
  padding: 0 10px;
  border-radius: 5px;
  font-size: 12px;
  color: var(--text-3);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: background-color 120ms ease, color 120ms ease;
}

.seg button:hover {
  color: var(--text-2);
}

.seg button.on {
  background: var(--surface);
  color: var(--text);
  font-weight: 550;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.path {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 11.5px;
  color: var(--text-2);
  background: var(--sunken);
  padding: 5px 8px;
  border-radius: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: text;
}

.import-msg {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.5;
}

.about {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.6;
}

@media (max-width: 720px) {
  .theme-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .field {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .indent {
    margin-left: 0;
  }
}
</style>
