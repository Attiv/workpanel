<script setup lang="ts">
import { computed, ref, watch } from "vue";
import Icon from "./Icon.vue";
import MarkdownView from "./MarkdownView.vue";
import {
  openProjectModal,
  openTaskModal,
  setView,
  startTask,
  state,
} from "../store";
import { fmtDayShort, fmtDur, shiftISO, weekdayName, parseISO } from "../utils";
import { t } from "../i18n";
import type { Project } from "../types";

const selectedId = ref<number | null>(state.snap?.projects[0]?.id ?? null);

watch(
  () => state.snap?.projects,
  (list) => {
    if (!list?.length) {
      selectedId.value = null;
      return;
    }
    if (!list.some((p) => p.id === selectedId.value)) selectedId.value = list[0].id;
  },
);

const project = computed(
  () => state.snap?.projects.find((p) => p.id === selectedId.value) ?? null,
);

const days = computed(() => {
  const out: { iso: string; label: string; weekday: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const iso = shiftISO(state.date, -i);
    out.push({ iso, label: fmtDayShort(iso), weekday: weekdayName(parseISO(iso)) });
  }
  return out;
});

const bars = computed(() => {
  const series = state.snap?.series ?? [];
  const rows = days.value.map((d) => {
    const minutes = series
      .filter((s) => s.day === d.iso && s.projectId === selectedId.value)
      .reduce((sum, s) => sum + s.minutes, 0);
    return { ...d, minutes };
  });
  const max = Math.max(30, ...rows.map((r) => r.minutes));
  return rows.map((r) => ({ ...r, pct: Math.round((r.minutes / max) * 100) }));
});

const todayTasks = computed(() =>
  (state.snap?.tasks ?? []).filter(
    (t) => t.projectId === selectedId.value && t.plannedDate === state.date && t.status !== "done",
  ),
);

const openTasks = computed(() =>
  (state.snap?.tasks ?? []).filter(
    (t) =>
      t.projectId === selectedId.value &&
      t.status !== "done" &&
      !(t.plannedDate === state.date),
  ),
);

function pick(p: Project) {
  selectedId.value = p.id;
}
</script>

<template>
  <section class="view">
    <aside class="index">
      <div class="index-head">
        <h1>{{ t("proj.title") }}</h1>
        <span class="muted num">{{ state.snap?.projects.length || 0 }}</span>
        <div style="flex: 1"></div>
        <button
          type="button"
          class="btn icon ghost"
          :title="t('proj.new')"
          :aria-label="t('proj.new')"
          @click="openProjectModal()"
        >
          <Icon name="plus" :size="14" />
        </button>
      </div>

      <div class="list">
        <button
          v-for="p in state.snap?.projects || []"
          :key="p.id"
          type="button"
          class="row"
          :class="{ on: p.id === selectedId }"
          @click="pick(p)"
        >
          <span class="bar" :style="{ background: p.color }"></span>
          <span class="pname">{{ p.name }}</span>
          <span class="pnum num">{{ p.weekMinutes ? fmtDur(p.weekMinutes) : "—" }}</span>
        </button>
        <p v-if="!state.snap?.projects.length" class="empty">{{ t("proj.empty") }}</p>
      </div>
    </aside>

    <div class="detail-scroll">
      <div v-if="project" class="detail">
        <div class="d-head">
          <span class="dot" :style="{ background: project.color }"></span>
          <h2>{{ project.name }}</h2>
          <button
            type="button"
            class="btn ghost icon"
            :title="t('proj.edit')"
            :aria-label="t('proj.edit')"
            @click="openProjectModal(project)"
          >
            <Icon name="edit" :size="13" />
          </button>
          <div style="flex: 1"></div>
          <button type="button" class="btn" @click="openTaskModal(undefined, 'today')">
            {{ t("proj.addTask") }}
          </button>
        </div>

        <div class="metrics">
          <div class="metric">
            <span>{{ t("proj.week") }}</span>
            <b class="num">{{ fmtDur(project.weekMinutes) }}</b>
          </div>
          <div class="metric">
            <span>{{ t("proj.today") }}</span>
            <b class="num">{{ fmtDur(project.todayMinutes) }}</b>
          </div>
          <div class="metric">
            <span>{{ t("proj.open") }}</span>
            <b class="num">{{ project.openTasks }}</b>
          </div>
          <div class="metric">
            <span>{{ t("proj.total") }}</span>
            <b class="num">{{ fmtDur(project.totalMinutes) }}</b>
          </div>
        </div>

        <div class="block">
          <div class="block-title">{{ t("proj.last7") }}</div>
          <div class="bars">
            <div v-for="b in bars" :key="b.iso" class="bcol" :title="`${b.label} ${fmtDur(b.minutes)}`">
              <div class="bfill-wrap">
                <div class="bfill" :style="{ height: Math.max(3, b.pct) + '%' }"></div>
              </div>
              <span class="blabel">{{ b.weekday }}</span>
            </div>
          </div>
        </div>

        <div class="block">
          <div class="block-title">
            {{ t("proj.plannedToday") }}
            <span v-if="!todayTasks.length" class="muted">{{ t("proj.nonePlanned") }}</span>
          </div>
          <div v-if="todayTasks.length" class="tasks">
            <div v-for="task in todayTasks" :key="task.id" class="trow" @click="openTaskModal(task)">
              <span class="dot" :style="{ background: project.color }"></span>
              <div class="tmain">
                <span class="tname">{{ task.title }}</span>
                <span v-if="task.note?.trim()" class="tnote">
                  <MarkdownView :content="task.note" mode="compact" />
                </span>
              </div>
              <span v-if="task.todayMinutes" class="num muted">{{ fmtDur(task.todayMinutes) }}</span>
              <button
                type="button"
                class="play"
                :class="{ on: state.snap?.timer?.taskId === task.id }"
                :title="t('proj.start')"
                :aria-label="t('proj.start')"
                @click.stop="startTask(task)"
              >
                <Icon
                  :name="state.snap?.timer?.taskId === task.id ? 'stop' : 'play'"
                  :size="8"
                />
              </button>
            </div>
          </div>
        </div>

        <div class="block">
          <div class="block-title">
            {{ t("proj.otherOpen") }}
            <span v-if="!openTasks.length" class="muted">{{ t("proj.allClear") }}</span>
          </div>
          <div v-if="openTasks.length" class="tasks">
            <div v-for="task in openTasks" :key="task.id" class="trow" @click="openTaskModal(task)">
              <span class="dot" :style="{ background: project.color }"></span>
              <div class="tmain">
                <span class="tname">{{ task.title }}</span>
                <span v-if="task.note?.trim()" class="tnote">
                  <MarkdownView :content="task.note" mode="compact" />
                </span>
              </div>
              <span v-if="task.plannedDate" class="num muted">
                {{ fmtDayShort(task.plannedDate) }}
              </span>
            </div>
          </div>
        </div>

        <button type="button" class="all" @click="setView('tasks')">
          {{ t("proj.seeAll") }}<Icon name="arrow" :size="12" />
        </button>
      </div>

      <div v-else class="empty-detail">
        <p>{{ t("proj.pick") }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.view {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
}

.index {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--line);
  padding: 20px 10px 14px;
  gap: 10px;
}

.index-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px;
}

.index-head h1 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}

.list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 33px;
  padding: 0 8px;
  border-radius: 7px;
  font-size: 13px;
  color: var(--text-2);
  border: 1px solid transparent;
  transition: background-color 120ms ease, color 120ms ease;
}

.row:hover {
  background: var(--sunken);
  color: var(--text);
}

.row.on {
  background: var(--sunken);
  color: var(--text);
  font-weight: 550;
}

.bar {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  flex: none;
}

.pname {
  flex: 1;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pnum {
  font-size: 11px;
  color: var(--text-3);
}

.detail-scroll {
  min-height: 0;
  overflow-y: auto;
  padding: 24px 36px 44px;
  display: flex;
  justify-content: center;
}

.detail {
  width: 100%;
  max-width: 720px;
  align-self: flex-start;
}

.d-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.d-head h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
}

.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin: 18px 0 6px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

.metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.metric span {
  font-size: 11.5px;
  color: var(--text-3);
}

.metric b {
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -0.01em;
}

.block {
  margin-top: 22px;
}

.block-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
  font-weight: 550;
  color: var(--text-3);
  margin-bottom: 10px;
}

.bars {
  display: flex;
  gap: 8px;
  height: 70px;
}

.bcol {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.bfill-wrap {
  flex: 1;
  display: flex;
  align-items: flex-end;
  background: var(--sunken);
  border-radius: 5px;
  overflow: hidden;
}

.bfill {
  width: 100%;
  background: var(--accent);
  opacity: 0.8;
  border-radius: 4px;
  transition: height 0.25s ease;
}

.blabel {
  text-align: center;
  font-size: 11px;
  color: var(--text-3);
}

.tasks {
  border-top: 1px solid var(--line);
}

.trow {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 6px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  color: var(--text);
  cursor: pointer;
  transition: background-color 110ms ease;
}

.trow:hover {
  background: var(--sunken);
}

.tmain {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
  overflow: hidden;
}

.tname {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tnote {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 0 1 auto;
  min-width: 0;
}

.play {
  width: 21px;
  height: 21px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  display: grid;
  place-items: center;
  color: var(--text-3);
  transition: opacity 120ms ease, color 120ms ease, border-color 120ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .play {
    opacity: 0;
  }
  .trow:hover .play,
  .trow:focus-within .play,
  .play.on {
    opacity: 1;
  }
}

.play:hover,
.play.on {
  color: var(--accent);
  border-color: var(--accent);
}

.all {
  margin-top: 22px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--accent);
}

.all:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.empty,
.empty-detail p {
  color: var(--text-3);
  font-size: 12.5px;
  padding: 20px 10px;
}

.empty-detail {
  width: 100%;
  display: grid;
  place-items: center;
}

@media (max-width: 720px) {
  .view {
    grid-template-columns: 176px minmax(0, 1fr);
  }
  .detail-scroll {
    padding: 20px 20px 36px;
  }
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
