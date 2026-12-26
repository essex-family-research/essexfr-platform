// Safe, dependency-free markdown renderer for research notes.
//
// Security contract (OpenSpec establish-research-publishing-pipeline, PP-03):
//   * Author-supplied raw HTML is NEVER echoed: every text segment is HTML-
//     escaped, so literal tags render as text. The backend additionally rejects
//     raw HTML at write time (empty HTML allowlist).
//   * Only a fixed allowlist of tags is emitted: h2–h6, p, br, ul, ol, li,
//     blockquote, pre, code, strong, em, a, img.
//   * Link targets must be absolute http(s) URLs; image targets must be
//     same-origin /media/<uuid> paths (no external image hosts). Anything
//     else (javascript:, data:, relative paths, credentials) degrades to text.
//   * External links carry rel="noopener noreferrer"; images use
//     referrerpolicy="no-referrer" and loading="lazy".
// This module is the canonical renderer for the Wall preview and the public
// blog (change 3 must reuse it; behaviour is pinned by XSS corpus tests).

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(raw: string): string | null {
  const value = raw.trim();
  if (value.length === 0 || value.length > 2048) return null;
  if (/[\u0000-\u001F\u007F-\u009F\s]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Images are same-origin private media only (no external image hosts). */
function safeImageUrl(raw: string): string | null {
  const value = raw.trim();
  if (/^\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return value;
  return null;
}

function renderInline(input: string): string {
  // Tokenise code spans first so their content is never interpreted.
  const parts = input.split(/(`[^`\n]+`)/g);
  return parts
    .map((part) => {
      if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return renderInlineNoCode(part);
    })
    .join("");
}

function renderInlineNoCode(input: string): string {
  // Escape everything first, then apply a fixed set of inline patterns over
  // the escaped text. Because markup characters are already entities, no
  // author-controlled tag can survive.
  let out = escapeHtml(input);
  // Images: ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt: string, url: string) => {
    const safe = safeImageUrl(url.replace(/&amp;/g, "&"));
    if (!safe) return alt; // external or unsafe image → plain alt text
    return `<img src="${escapeHtml(safe)}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer">`;
  });
  // Links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, text: string, url: string) => {
    const safe = safeHttpUrl(url.replace(/&amp;/g, "&"));
    if (!safe) return text;
    return `<a href="${escapeHtml(safe)}" rel="noopener noreferrer">${text}</a>`;
  });
  // Strong then emphasis.
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");
  return out;
}

export function renderMarkdown(markdown: string): string {
  const source = markdown.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
  const lines = source.split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (/^```/.test(line.trim())) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    // Heading (# -> h2 so the page keeps a single h1 title)
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = Math.min(6, Math.max(2, heading[1].length + 1));
      out.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule: skipped (design system forbids divider lines)
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      i += 1;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote><p>${renderInline(quote.join(" "))}</p></blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+[.)]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Paragraph: gather until blank line or another block starter.
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^```/.test(lines[i].trim()) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p>${renderInline(para.join(" "))}</p>`);
  }

  return out.join("\n");
}
