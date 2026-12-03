<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { save } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import * as api from "../api";
import Icon from "./Icon.vue";
import MarkdownView from "./MarkdownView.vue";
import { renderMarkdownInline } from "../markdown";
import { state, toast } from "../store";
import { escapeHtml, fmtDayShort, fmtDur, parseISO, weekdayName } from "../utils";
import { locale, t } from "../i18n";
import type { Report, ReportLine } from "../types";

type Lang = "zh" | "en" | "both";
type Range = "day" | "week" | "custom";

const range = ref<Range>("day");
const lang = ref<Lang>((state.snap?.settings.reportLang as Lang) || "both");
const d0 = ref(state.date);
const d1 = ref(state.date);
const report = ref<Report | null>(null);
const loading = ref(false);
const summarizing = ref(false);
const exportOpen = ref(false);
const exportWrapEl = ref<HTMLElement | null>(null);

function weekStart(iso: string): string {
  const d = parseISO(iso);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function applyRange() {
  if (range.value === "day") {
    d0.value = state.date;
    d1.value = state.date;
  } else if (range.value === "week") {
    d0.value = weekStart(state.date);
    d1.value = state.date;
  }
}

async function load() {
  loading.value = true;
  try {
    report.value = await api.buildReport(d0.value, d1.value, lang.value);
  } catch (e) {
    toast(String(e), "err");
  } finally {
    loading.value = false;
  }
}

function setRange(r: Range) {
  range.value = r;
  applyRange();
  load();
}

watch([d0, d1], () => {
  if (range.value === "custom") load();
});

watch(lang, () => load());

watch(
  () => state.date,
  () => {
    if (range.value !== "custom") {
      applyRange();
      load();
    }
  },
);

function onDocPointerDown(e: PointerEvent) {
  if (!exportOpen.value) return;
  if (exportWrapEl.value && !exportWrapEl.value.contains(e.target as Node)) {
    exportOpen.value = false;
  }
}

function onDocKeydown(e: KeyboardEvent) {
  if (exportOpen.value && e.key === "Escape") {
    exportOpen.value = false;
  }
}

onMounted(() => {
  applyRange();
  load();
  window.addEventListener("pointerdown", onDocPointerDown);
  window.addEventListener("keydown", onDocKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", onDocPointerDown);
  window.removeEventListener("keydown", onDocKeydown);
});

/** 报告正文的语言跟「语言」选择走，界面语言只影响按钮和标签 */
const docLang = computed<"zh" | "en">(() => (lang.value === "en" ? "en" : "zh"));

const docTitle = computed(() => {
  if (lang.value === "zh") return t("report.docZh");
  if (lang.value === "en") return t("report.docEn");
  return locale.value === "en" ? t("report.docEn") : t("report.docZh");
});

const heading = computed(() => {
  if (d0.value === d1.value) return `${d0.value} ${weekdayName(parseISO(d0.value))}`;
  const sep = docLang.value === "en" ? " – " : " 至 ";
  return `${fmtDayShort(d0.value)}${sep}${fmtDayShort(d1.value)}`;
});

const lineCount = computed(() =>
  (report.value?.groups || []).reduce((n, g) => n + g.lines.length, 0),
);

const aiReady = computed(() => !!state.snap?.settings.aiKey);

async function summarizeEn(force = false) {
  const r = report.value;
  if (!r) return;
  const texts = force
    ? Array.from(new Set(r.groups.flatMap((g) => g.lines.map((l) => l.text))))
    : r.missingEn;
  if (!texts.length) return;
  summarizing.value = true;
  try {
    await api.translateMissing(texts, force);
    await load();
    toast(t(force ? "report.repolished" : "report.translated"));
  } catch (e) {
    toast(String(e), "err");
  } finally {
    summarizing.value = false;
  }
}

async function copyLang(which: "zh" | "en") {
  if (!report.value) return;
  const text = which === "zh" ? report.value.markdownZh : report.value.markdownEn;
  try {
    await navigator.clipboard.writeText(text);
    const missing = which === "en" ? report.value.missingEn.length : 0;
    if (missing) toast(t("report.copyEnMissing", { n: missing }));
    else toast(t(which === "zh" ? "report.copiedZh" : "report.copiedEn"));
  } catch {
    toast(t("report.copyFail"), "err");
  }
}

/** 点某一条的中文 / 英文行，只复制那一条的文字（点链接时让链接正常打开） */
async function copyLine(e: MouseEvent, line: ReportLine, which: "zh" | "en") {
  if ((e.target as HTMLElement).closest("a")) return;
  if (which === "en" && !line.en) {
    toast(t("report.lineNoEn"));
    return;
  }
  if (window.getSelection()?.toString().trim()) return;
  const text = (which === "zh" ? line.text : line.en) ?? "";
  try {
    await navigator.clipboard.writeText(text);
    const brief = text.length > 24 ? `${text.slice(0, 24)}…` : text;
    toast(t("report.lineCopied", { text: brief }));
  } catch {
    toast(t("report.copyFail"), "err");
  }
}

function buildHtml(): string {
  const r = report.value;
  if (!r) return "";
  const sections = r.groups
    .map((g) => {
      const lines = g.lines
        .map((l) => {
          if (lang.value === "en") {
            const text = renderMarkdownInline(l.en || l.text);
            return `<div class="line"><div><div class="zh">${text}</div></div><div class="m">${fmtDur(l.minutes)}</div></div>`;
          }
          const en =
            lang.value === "both" && l.en
              ? `<div class="en">${renderMarkdownInline(l.en)}</div>`
              : "";
          return `<div class="line"><div><div class="zh">${renderMarkdownInline(l.text)}</div>${en}</div><div class="m">${fmtDur(l.minutes)}</div></div>`;
        })
        .join("");
      return `<section><h2><i style="background:${g.color}"></i>${escapeHtml(g.name)}<span>${fmtDur(g.minutes)}</span></h2>${lines}</section>`;
    })
    .join("");

  const en = docLang.value === "en";
  const title = en ? "Daily report" : "工作日报";
  const sub = en
    ? `${heading.value} · ${lineCount.value} lines · ${fmtDur(r.totalMinutes)} total`
    : `${heading.value} · ${lineCount.value} 条 · 合计 ${fmtDur(r.totalMinutes)}`;
  const foot = en ? `Total ${fmtDur(r.totalMinutes)}` : `合计 ${fmtDur(r.totalMinutes)}`;

  return `<!doctype html><html lang="${en ? "en" : "zh-CN"}"><head><meta charset="utf-8"><title>${title} ${d0.value}</title>
<style>
body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;max-width:720px;margin:48px auto;padding:0 24px;color:#14181f;line-height:1.65}
h1{font-size:20px;font-weight:600;margin:0 0 4px}
.sub{color:#687280;font-size:13px;margin-bottom:28px}
section{margin-bottom:22px}
h2{font-size:13px;font-weight:600;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid #e1e6ed;display:flex;align-items:center;gap:6px}
h2 i{width:7px;height:7px;border-radius:50%}
h2 span{margin-left:auto;font-weight:500;color:#4b5563}
.line{display:flex;gap:12px;padding:3px 0;font-size:13.5px}
.line>div:first-child{flex:1}
.en{color:#687280;font-size:12.5px;margin-top:1px}
.m{color:#4b5563;font-size:12px;white-space:nowrap;padding-top:2px}
code{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:0.9em;background:#f0f2f6;padding:1px 4px;border-radius:4px}
a{color:#2563eb;text-decoration:underline}
footer{margin-top:26px;padding-top:10px;border-top:1px solid #e1e6ed;font-size:13px;color:#4b5563}
</style></head><body>
<h1>${title}</h1>
<div class="sub">${sub}</div>
${sections}
<footer>${foot}</footer>
</body></html>`;
}

async function exportMd() {
  exportOpen.value = false;
  if (!report.value) return;
  const path = await save({
    defaultPath: `${t("report.filePrefix")}-${d0.value}.md`,
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });
  if (!path) return;
  await api.saveTextFile(path, report.value.markdown);
  toast(t("report.exportedMd"));
}

async function exportHtml() {
  exportOpen.value = false;
  const path = await save({
    defaultPath: `${t("report.filePrefix")}-${d0.value}.html`,
    filters: [{ name: "HTML", extensions: ["html"] }],
  });
  if (!path) return;
  await api.saveTextFile(path, buildHtml());
  toast(t("report.exportedHtml"));
}

async function print() {
  exportOpen.value = false;
  try {
    const path = await api.writeTempHtml(buildHtml());
    await openPath(path);
  } catch (e) {
    toast(String(e), "err");
  }
}
</script>

<template>
  <section class="view">
    <div class="shell">
      <header class="head">
        <h1>{{ t("report.title") }}</h1>
        <div style="flex: 1"></div>
        <div class="seg" role="group">
          <button type="button" :class="{ on: range === 'day' }" @click="setRange('day')">
            {{ t("report.day") }}
          </button>
          <button type="button" :class="{ on: range === 'week' }" @click="setRange('week')">
            {{ t("report.week") }}
          </button>
          <button type="button" :class="{ on: range === 'custom' }" @click="setRange('custom')">
            {{ t("report.custom") }}
          </button>
        </div>
        <div v-if="range === 'custom'" class="dates">
          <input v-model="d0" type="date" class="input" />
          <span class="muted">—</span>
          <input v-model="d1" type="date" class="input" />
        </div>
      </header>

      <div class="toolbar">
        <div class="seg" role="group">
          <button type="button" :class="{ on: lang === 'zh' }" @click="lang = 'zh'">
            {{ t("report.langZh") }}
          </button>
          <button type="button" :class="{ on: lang === 'en' }" @click="lang = 'en'">
            {{ t("report.langEn") }}
          </button>
          <button type="button" :class="{ on: lang === 'both' }" @click="lang = 'both'">
            {{ t("report.langBoth") }}
          </button>
        </div>

        <span class="meta num">
          {{ t("report.meta", { n: lineCount, total: fmtDur(report?.totalMinutes || 0) }) }}
        </span>

        <div style="flex: 1"></div>

        <button
          v-if="report?.missingEn.length"
          type="button"
          class="btn"
          :class="{ primary: aiReady }"
          :disabled="summarizing || !aiReady"
          :title="aiReady ? t('report.aiTitle') : t('report.aiNeedKey')"
          @click="summarizeEn()"
        >
          <Icon name="sparkle" :size="12" />
          {{
            summarizing
              ? t("report.translating")
              : t("report.aiTranslate", { n: report.missingEn.length })
          }}
        </button>
        <button
          v-else-if="aiReady && lineCount && lang !== 'zh'"
          type="button"
          class="btn"
          :disabled="summarizing"
          :title="t('report.repolishTitle')"
          @click="summarizeEn(true)"
        >
          <Icon name="sparkle" :size="12" />
          {{ summarizing ? t("report.translating") : t("report.repolish") }}
        </button>

        <button type="button" class="btn" :title="t('report.copyZhTitle')" @click="copyLang('zh')">
          {{ t("report.copyZh") }}
        </button>
        <button type="button" class="btn" :title="t('report.copyEnTitle')" @click="copyLang('en')">
          {{ t("report.copyEn") }}
        </button>

        <div ref="exportWrapEl" class="export-wrap">
          <button
            type="button"
            class="btn"
            :aria-expanded="exportOpen"
            @click="exportOpen = !exportOpen"
          >
            <Icon name="download" :size="12" />
            <span>{{ t("report.export") }}</span>
            <Icon name="chevronDown" :size="11" />
          </button>
          <Transition name="pop">
            <div v-if="exportOpen" class="export-menu" role="menu">
              <button type="button" role="menuitem" @click="exportMd">
                <Icon name="doc" :size="12" />{{ t("report.exportMd") }}
              </button>
              <button type="button" role="menuitem" @click="exportHtml">
                <Icon name="download" :size="12" />{{ t("report.exportHtml") }}
              </button>
              <button type="button" role="menuitem" @click="print">
                <Icon name="printer" :size="12" />{{ t("report.print") }}
              </button>
            </div>
          </Transition>
        </div>
      </div>

      <div class="scroll">
        <article class="paper">
          <div class="p-head">
            <h2>{{ docTitle }}</h2>
            <div class="sub">{{ heading }}</div>
          </div>

          <p v-if="!loading && !lineCount" class="empty">{{ t("report.empty") }}</p>

          <section v-for="g in report?.groups || []" :key="g.name" class="group">
            <div class="g-head">
              <i class="dot" :style="{ background: g.color }"></i>
              <h3>{{ g.name }}</h3>
              <span class="g-min num">{{ fmtDur(g.minutes) }}</span>
            </div>
            <div v-for="(l, i) in g.lines" :key="i" class="line">
              <div class="l-body">
                <div
                  v-if="lang !== 'en'"
                  class="l-zh copyable"
                  :title="t('report.lineCopyHint')"
                  @click="copyLine($event, l, 'zh')"
                >
                  <MarkdownView :content="l.text" mode="inline" />
                </div>
                <div
                  v-if="lang !== 'zh'"
                  class="l-en copyable"
                  :class="{ missing: lang === 'both' && !l.en }"
                  :title="t('report.lineCopyHint')"
                  @click="copyLine($event, l, 'en')"
                >
                  <MarkdownView
                    v-if="l.en || lang === 'en'"
                    :content="l.en || l.text"
                    mode="inline"
                  />
                  <span v-else>{{ t("report.missingEn") }}</span>
                </div>
              </div>
              <span class="l-min num">{{ fmtDur(l.minutes) }}</span>
            </div>
          </section>

          <div class="p-foot">
            <span>{{ t("report.total") }}</span>
            <b class="num">{{ fmtDur(report?.totalMinutes || 0) }}</b>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.view {
  height: 100%;
  min-height: 0;
  padding: 22px 28px 20px;
  display: flex;
  justify-content: center;
}

.shell {
  width: 100%;
  max-width: 820px;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  flex-wrap: wrap;
}

.head h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
}

.seg {
  display: flex;
  gap: 2px;
  background: var(--sunken);
  padding: 2px;
  border-radius: 7px;
}

.seg button {
  height: 25px;
  padding: 0 10px;
  border-radius: 5px;
  font-size: 12px;
  color: var(--text-3);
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

.dates {
  display: flex;
  align-items: center;
  gap: 5px;
}

.dates .input {
  height: 28px;
  font-size: 12px;
  width: 132px;
}

.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  flex: none;
}

.meta {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
}

.export-wrap {
  position: relative;
}

.export-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 144px;
  padding: 5px;
  border-radius: 9px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  box-shadow: var(--shadow-lift);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 40;
}

.export-menu button {
  height: 29px;
  padding: 0 9px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
  transition: background-color 110ms ease, color 110ms ease;
}

.export-menu button:hover {
  background: var(--sunken);
  color: var(--text);
}

.pop-enter-active,
.pop-leave-active {
  transition: opacity 120ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top right;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.97);
}

.scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  padding: 4px 0 18px;
}

.paper {
  width: 100%;
  max-width: 740px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r);
  padding: 28px 34px 22px;
  align-self: flex-start;
  user-select: text;
}

.p-head {
  margin-bottom: 22px;
}

.p-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}

.sub {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 3px;
}

.group {
  margin-bottom: 20px;
}

.g-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding-bottom: 7px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 8px;
}

.g-head h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.g-min {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--text-3);
}

.line {
  display: flex;
  gap: 14px;
  padding: 5px 0 5px 13px;
  position: relative;
}

.line::before {
  content: "";
  position: absolute;
  left: 2px;
  top: 12px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--line-strong);
}

.l-body {
  flex: 1;
  min-width: 0;
}

.copyable {
  cursor: copy;
  border-radius: 4px;
  transition: background-color 110ms ease, box-shadow 110ms ease;
}

.copyable:hover {
  background: var(--sunken);
  box-shadow: 0 0 0 3px var(--sunken);
}

.l-zh {
  font-size: 13.5px;
  line-height: 1.58;
  color: var(--text);
}

.l-en {
  font-size: 12.5px;
  line-height: 1.52;
  color: var(--text-3);
  margin-top: 2px;
}

.l-en.missing {
  color: var(--text-3);
  opacity: 0.7;
  font-style: italic;
}

.l-min {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  padding-top: 2px;
}

.p-foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  border-top: 1px solid var(--line);
  padding-top: 12px;
  margin-top: 8px;
  font-size: 12.5px;
  color: var(--text-2);
}

.p-foot b {
  font-weight: 600;
  color: var(--text);
  font-size: 14px;
}

.empty {
  color: var(--text-3);
  font-size: 13px;
  text-align: center;
  padding: 44px 0;
}
</style>
