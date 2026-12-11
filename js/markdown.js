import { escapeHtml } from './constants.js';

/**
 * 驗證 URL 僅允許 http:// 或 https:// 協議，防止 javascript:/data: XSS
 */
export function sanitizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim().replace(/&amp;/g, '&');
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * 渲染單行內嵌 Markdown（已先進行 HTML 轉義）
 * 所有生成的 HTML 標籤均先以佔位符隔離，避免後續正則破壞屬性或重複套嵌
 */
function renderInline(escapedText) {
  const tokens = [];
  const stash = (html) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000TOK_${idx}\u0000`;
  };

  // 1. 內嵌程式碼
  let text = escapedText.replace(/`([^`\n]+)`/g, (_, code) =>
    stash(`<code class="md-inline-code">${code}</code>`)
  );

  // 2. 圖片 ![alt](url)
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
    const safeUrl = sanitizeUrl(url);
    if (!safeUrl) {
      return stash(`<span class="md-bad-link">[無效圖片連結]</span>`);
    }
    const safeAlt = alt || '帖子圖片';
    const caption = alt ? `<figcaption>${safeAlt}</figcaption>` : '';
    return stash(
      `<figure class="md-figure"><img class="md-image" src="${escapeHtml(safeUrl)}" alt="${safeAlt}" loading="lazy" referrerpolicy="no-referrer" data-lightbox-src="${escapeHtml(safeUrl)}" />${caption}</figure>`
    );
  });

  // 3. 連結 [label](url)
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const safeUrl = sanitizeUrl(url);
    if (!safeUrl) return label;
    return stash(
      `<a class="md-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`
    );
  });

  // 4. 自動辨識裸網址
  text = text.replace(/(^|[\s(])(https?:\/\/[^\s<)"'\u0000]+)/g, (match, prefix, url) => {
    let cleanUrl = url;
    let trailing = '';
    while (/[.,!?;:)\]]$/.test(cleanUrl)) {
      trailing = cleanUrl.slice(-1) + trailing;
      cleanUrl = cleanUrl.slice(0, -1);
    }
    const safeUrl = sanitizeUrl(cleanUrl);
    if (!safeUrl) return match;
    return `${prefix}${stash(
      `<a class="md-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(cleanUrl)}</a>`
    )}${trailing}`;
  });

  // 5. 粗體、斜體、刪除線（不會誤觸已被隔離的 URL/HTML 屬性）
  text = text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  text = text.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

  // 6. 還原所有佔位符
  text = text.replace(/\u0000TOK_(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
  return text;
}

/**
 * 嚴格防 XSS 的輕量級 Markdown 渲染器
 */
export function renderMarkdown(source) {
  if (!source) return '';
  const normalized = String(source).replace(/\r\n?/g, '\n');

  const codeBlocks = [];
  const withoutCode = normalized.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    const safeLang = escapeHtml((lang || '').trim());
    const safeCode = escapeHtml(code.replace(/\n$/, ''));
    const langLabel = safeLang
      ? `<span class="md-code-lang">${safeLang}</span>`
      : '<span class="md-code-lang">code</span>';
    codeBlocks.push(
      `<div class="md-code-wrap"><div class="md-code-head">${langLabel}<button type="button" class="md-copy-btn" data-copy-code>複製</button></div><pre class="md-pre"><code>${safeCode}</code></pre></div>`
    );
    return `\n\u0000CODEBLOCK_${idx}\u0000\n`;
  });

  const lines = withoutCode.split('\n');
  const htmlParts = [];
  let inUl = false;
  let inOl = false;
  let quoteBuffer = [];
  let paraBuffer = [];

  const flushParagraph = () => {
    if (!paraBuffer.length) return;
    const joined = paraBuffer.map((l) => renderInline(escapeHtml(l))).join('<br />');
    htmlParts.push(`<p>${joined}</p>`);
    paraBuffer = [];
  };

  const flushLists = () => {
    if (inUl) {
      htmlParts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlParts.push('</ol>');
      inOl = false;
    }
  };

  const flushQuote = () => {
    if (!quoteBuffer.length) return;
    const inner = quoteBuffer.map((l) => renderInline(escapeHtml(l))).join('<br />');
    htmlParts.push(`<blockquote>${inner}</blockquote>`);
    quoteBuffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    const cbMatch = trimmed.match(/^\u0000CODEBLOCK_(\d+)\u0000$/);
    if (cbMatch) {
      flushParagraph();
      flushLists();
      flushQuote();
      htmlParts.push(codeBlocks[Number(cbMatch[1])] || '');
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      flushLists();
      flushQuote();
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      flushLists();
      flushQuote();
      htmlParts.push('<hr />');
      continue;
    }

    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      flushParagraph();
      flushLists();
      flushQuote();
      const level = Math.min(4, hMatch[1].length + 1);
      htmlParts.push(`<h${level}>${renderInline(escapeHtml(hMatch[2].trim()))}</h${level}>`);
      continue;
    }

    const qMatch = line.match(/^>\s?(.*)$/);
    if (qMatch) {
      flushParagraph();
      flushLists();
      quoteBuffer.push(qMatch[1]);
      continue;
    } else {
      flushQuote();
    }

    const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push('<ul>');
        inUl = true;
      }
      htmlParts.push(`<li>${renderInline(escapeHtml(ulMatch[1]))}</li>`);
      continue;
    }

    const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push('<ol>');
        inOl = true;
      }
      htmlParts.push(`<li>${renderInline(escapeHtml(olMatch[1]))}</li>`);
      continue;
    }

    flushLists();
    paraBuffer.push(line);
  }

  flushParagraph();
  flushLists();
  flushQuote();

  return htmlParts.join('\n');
}

/**
 * 提取純文字摘要（供貼文列表卡片預覽）
 */
export function extractExcerpt(markdown, maxLen = 150) {
  if (!markdown) return '';
  let plain = String(markdown)
    .replace(/```[\s\S]*?```/g, ' [程式碼] ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt) => (alt ? ` [圖片：${alt}] ` : ' [圖片] '))
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_~>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length > maxLen) {
    plain = `${plain.slice(0, maxLen).trim()}…`;
  }
  return plain;
}

/**
 * 從 Markdown 中擷取第一張合法圖片 URL（作為貼文卡片縮圖提示）
 */
export function extractFirstImage(markdown) {
  if (!markdown) return null;
  const match = String(markdown).match(/!\[[^\]]*\]\(([^)\s]+)\)/);
  if (!match) return null;
  return sanitizeUrl(match[1]);
}
