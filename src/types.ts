export type Status = "todo" | "doing" | "done";

export interface Project {
  id: number;
  name: string;
  color: string;
  aliases: string[];
  archived: boolean;
  openTasks: number;
  todayMinutes: number;
  weekMinutes: number;
  totalMinutes: number;
}

export interface Task {
  id: number;
  projectId: number | null;
  projectName: string | null;
  color: string | null;
  title: string;
  note: string;
  status: Status;
  plannedDate: string | null;
  dueDate: string | null;
  estimateMin: number | null;
  todayMinutes: number;
  attachCount: number;
  doneAt: string | null;
  createdAt: string;
}

export interface Entry {
  id: number;
  taskId: number | null;
  projectId: number | null;
  projectName: string | null;
  color: string | null;
  taskTitle: string | null;
  day: string;
  minutes: number;
  note: string;
  startedAt: string | null;
  endedAt: string | null;
  attachCount: number;
}

export interface Attachment {
  id: number;
  ownerType: string;
  ownerId: number;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  dataUrl: string;
  createdAt: string;
}

/** 对话框里还没提交到数据库、或已被标记删除的图片 */
export interface AttachmentDraft {
  id?: number;
  dataUrl: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  removed?: boolean;
}

export interface TimerState {
  taskId: number | null;
  projectId: number | null;
  projectName: string | null;
  taskTitle: string | null;
  note: string;
  startedAt: string;
}

export interface Settings {
  aiBase: string;
  aiModel: string;
  aiKey: string;
  workdayMinutes: number;
  reportLang: "zh" | "en" | "both";
}

export interface Todo {
  id: number;
  title: string;
  note: string;
  status: Status;
  dueDate: string | null;
  sort: number;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TodoInput {
  id?: number;
  title: string;
  note: string;
  status: Status;
  dueDate: string | null;
}

export interface Stats {
  todayMinutes: number;
  weekMinutes: number;
  openTasks: number;
  openTodos: number;
  todayEntries: number;
  todayTasks: number;
}

export interface SeriesPoint {
  day: string;
  projectId: number | null;
  minutes: number;
}

export interface Snapshot {
  date: string;
  projects: Project[];
  tasks: Task[];
  todos: Todo[];
  entries: Entry[];
  timer: TimerState | null;
  settings: Settings;
  stats: Stats;
  series: SeriesPoint[];
}

export interface ReportLine {
  text: string;
  en: string | null;
  minutes: number;
  taskId: number | null;
}

export interface ReportGroup {
  projectId: number | null;
  name: string;
  color: string;
  minutes: number;
  lines: ReportLine[];
}

export interface Report {
  markdown: string;
  markdownZh: string;
  markdownEn: string;
  groups: ReportGroup[];
  totalMinutes: number;
  missingEn: string[];
}

export interface ImportResult {
  path: string;
  boards: number;
  cards: number;
  createdTasks: number;
  createdProjects: number;
  skipped: number;
}

export interface TaskInput {
  id?: number;
  projectId: number | null;
  title: string;
  note: string;
  status: Status;
  plannedDate: string | null;
  dueDate: string | null;
  estimateMin: number | null;
}

export interface EntryInput {
  id?: number;
  projectId: number | null;
  taskId: number | null;
  day: string;
  minutes: number;
  note: string;
}

export interface ProjectInput {
  id?: number;
  name: string;
  color: string;
  aliases: string[];
}
