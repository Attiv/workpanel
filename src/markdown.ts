import { escapeHtml } from "./utils";

const SAFE_URL_RE = /^(https?:\/\/|mailto:)/i;
const TASK_ITEM_RE = /^(\s*[-*+]\s+)\[([ xX])\](\s+)(.*)$/;

function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!SAFE_URL_RE.test(trimmed)) return null;
  return escapeHtml(trimmed);
}

/** 渲染行内 Markdown：行内代码、链接、粗体、斜体、删除线 */
export function renderMarkdownInline(raw: string): string {
  if (!raw) return "";
  const tokens: string[] = [];
  const hold = (html: string) => {
    const idx = tokens.push(html) - 1;
    return `\u0000MD${idx}\u0000`;
  };

  let s = escapeHtml(raw);

  // 1. 先提取行内代码，防止内部星号/下划线被误解析
  s = s.replace(/`([^`\n]+)`/g, (_m, code: string) => hold(`<code class="md-code">${code}</code>`));

  // 2. Markdown 链接 [text](url)
  s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
    const safe = sanitizeUrl(url.replace(/&amp;/g, "&"));
    if (!safe) return `${label} (${url})`;
    return hold(`<a class="md-link" href="${safe}" data-ext-url="${safe}">${label}</a>`);
  });

  // 3. 裸 http(s) 链接自动识别
  s = s.replace(/(^|[\s(（])(https?:\/\/[^\s<>)）]+)/g, (_m, pre: string, url: string) => {
    const clean = url.replace(/[.,;:!?，。；：！？]+$/, "");
    const trail = url.slice(clean.length);
    const safe = sanitizeUrl(clean.replace(/&amp;/g, "&"));
    if (!safe) return `${pre}${url}`;
    return `${pre}${hold(`<a class="md-link" href="${safe}" data-ext-url="${safe}">${clean}</a>`)}${trail}`;
  });

  // 4. 粗体 / 删除线 / 斜体
  s = s.replace(/\*\*([^\n*](?:[^\n]*?[^\n*])?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^\n_](?:[^\n]*?[^\n_])?)__/g, "<strong>$1</strong>");
  s = s.replace(/~~([^\n~](?:[^\n]*?[^\n~])?)~~/g, "<del>$1</del>");
  s = s.replace(/(^|[^*])\*([^\n*](?:[^\n]*?[^\n*])?)\*(?!\*)/g, "$1<em>$2</em>");

  return s.replace(/\u0000MD(\d+)\u0000/g, (_m, i: string) => tokens[Number(i)] ?? "");
}

/** 渲染块级 Markdown：代码块、标题、任务清单、列表、引用、分割线与段落 */
export function renderMarkdown(raw: string, interactiveTasks = false): string {
  const src = (raw || "").replace(/\r\n?/g, "\n").trim();
  if (!src) return "";

  const lines = src.split("\n");
  const out: string[] = [];
  let i = 0;
  let taskIndex = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 空行跳过
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 围栏代码块 ```
    const fence = line.match(/^```([\w-]*)\s*$/);
    if (fence) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      out.push(`<pre class="md-pre"><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    // 水平分割线
    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      out.push('<hr class="md-hr" />');
      i += 1;
      continue;
    }

    // 标题 # / ## / ###
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      out.push(`<div class="md-h md-h${level}">${renderMarkdownInline(heading[2].trim())}</div>`);
      i += 1;
      continue;
    }

    // 引用 >
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      out.push(
        `<blockquote class="md-quote">${quoteLines.map((l) => renderMarkdownInline(l)).join("<br />")}</blockquote>`,
      );
      continue;
    }

    // 任务子清单 - [ ] / - [x]
    if (TASK_ITEM_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].match(TASK_ITEM_RE);
        if (!m) break;
        const checked = m[2].toLowerCase() === "x";
        const idx = taskIndex++;
        const body = renderMarkdownInline(m[4]);
        const checkSvg = checked
          ? '<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>'
          : "";
        if (interactiveTasks) {
          items.push(
            `<li class="md-task-item${checked ? " is-checked" : ""}">` +
              `<button type="button" class="md-task-box${checked ? " on" : ""}" data-md-task-index="${idx}" aria-pressed="${checked ? "true" : "false"}">${checkSvg}</button>` +
              `<span class="md-task-text">${body}</span></li>`,
          );
        } else {
          items.push(
            `<li class="md-task-item${checked ? " is-checked" : ""}">` +
              `<span class="md-task-box${checked ? " on" : ""}" aria-hidden="true">${checkSvg}</span>` +
              `<span class="md-task-text">${body}</span></li>`,
          );
        }
        i += 1;
      }
      out.push(`<ul class="md-tasks">${items.join("")}</ul>`);
      continue;
    }

    // 无序列表
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i]) && !TASK_ITEM_RE.test(lines[i])) {
        items.push(`<li>${renderMarkdownInline(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul class="md-ul">${items.join("")}</ul>`);
      continue;
    }

    // 有序列表
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderMarkdownInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol class="md-ol">${items.join("")}</ol>`);
      continue;
    }

    // 普通段落（连续非特殊行合并）
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(lines[i]) &&
      !TASK_ITEM_RE.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      para.push(renderMarkdownInline(lines[i]));
      i += 1;
    }
    if (para.length) {
      out.push(`<p class="md-p">${para.join("<br />")}</p>`);
    }
  }

  return out.join("");
}

/** 切换原始 Markdown 文本中第 targetIndex 个 - [ ] / - [x] 复选框 */
export function toggleMarkdownTask(raw: string, targetIndex: number): string {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  let inFence = false;
  let seen = 0;

  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = lines[i].match(TASK_ITEM_RE);
    if (!m) continue;
    if (seen === targetIndex) {
      const nextMark = m[2].toLowerCase() === "x" ? " " : "x";
      lines[i] = `${m[1]}[${nextMark}]${m[3]}${m[4]}`;
      break;
    }
    seen += 1;
  }

  return lines.join("\n");
}

/** 用于单行紧凑摘要的 Markdown 轻渲染（剥离块级符号，保留行内格式） */
export function renderMarkdownCompact(raw: string): string {
  const first = (raw || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !/^```/.test(l));
  if (!first) return "";
  const cleaned = first
    .replace(/^#{1,3}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^[-*+]\s+\[[ xX]\]\s+/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/^\d+\.\s+/, "");
  return renderMarkdownInline(cleaned);
}
