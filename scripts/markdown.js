'use strict';

const { defaultTreeAdapter: tree, parseFragment, serialize } = require('parse5');
const { createReadStream } = require('node:fs');

const HTML = 'http://www.w3.org/1999/xhtml';

const CALLOUTS = {
  note: {
    label: '备注',
    icon: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>'
  },
  tip: {
    label: '提示',
    icon: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"/></svg>'
  },
  important: {
    label: '重要',
    icon: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>'
  },
  warning: {
    label: '警告',
    icon: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>'
  },
  caution: {
    label: '注意',
    icon: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>'
  }
};

const LANG_LABELS = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  jsx: 'JSX',
  tsx: 'TSX',
  go: 'Go',
  golang: 'Go',
  sql: 'SQL',
  pgsql: 'PostgreSQL',
  postgresql: 'PostgreSQL',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  zsh: 'Zsh',
  json: 'JSON',
  jsonc: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  toml: 'TOML',
  ini: 'INI',
  conf: 'Config',
  config: 'Config',
  nginx: 'Nginx',
  solidity: 'Solidity',
  sol: 'Solidity',
  py: 'Python',
  python: 'Python',
  rs: 'Rust',
  rust: 'Rust',
  c: 'C',
  cpp: 'C++',
  'c++': 'C++',
  java: 'Java',
  dockerfile: 'Dockerfile',
  docker: 'Dockerfile',
  html: 'HTML',
  xml: 'XML',
  css: 'CSS',
  scss: 'SCSS',
  styl: 'Stylus',
  stylus: 'Stylus',
  md: 'Markdown',
  markdown: 'Markdown',
  diff: 'Diff',
  http: 'HTTP',
  graphql: 'GraphQL',
  proto: 'Protobuf',
  protobuf: 'Protobuf',
  makefile: 'Makefile',
  cmake: 'CMake',
  text: 'Text',
  plaintext: 'Text',
  txt: 'Text'
};

const GENERIC_ALT_RE = /^(?:image(?:[-_\s]?\d+)?(?:\.\w{2,5})?|img(?:[-_\s]?\d+)?(?:\.\w{2,5})?|imgur|screenshot[\s_-]*\d*|pic(?:[-_\s]?\d+)?(?:\.\w{2,5})?|未命名.*|图片)$/i;

function element(tag, className, extraAttrs = []) {
  const attrs = [];
  if (className) attrs.push({ name: 'class', value: className });
  for (const attr of extraAttrs) attrs.push(attr);
  return tree.createElement(tag, HTML, attrs);
}

function attribute(node, name) {
  return node?.attrs?.find(attr => attr.name === name)?.value ?? '';
}

function setAttribute(node, name, value) {
  node.attrs ??= [];
  const existing = node.attrs.find(attr => attr.name === name);
  if (existing) {
    existing.value = value;
  } else {
    node.attrs.push({ name, value });
  }
}

function removeAttribute(node, name) {
  if (!node?.attrs) return;
  node.attrs = node.attrs.filter(attr => attr.name !== name);
}

function hasClass(node, name) {
  return attribute(node, 'class').split(/\s+/).includes(name);
}

function textContent(node) {
  if (node.nodeName === '#text') return node.value;
  return (node.childNodes ?? []).map(textContent).join('');
}

function replace(node, replacement) {
  tree.insertBefore(node.parentNode, replacement, node);
  tree.detachNode(node);
}

function isMeaningfulAlt(alt) {
  const text = (alt ?? '').trim();
  return text.length > 0 && !GENERIC_ALT_RE.test(text);
}

function extractDiagramTitle(source) {
  const accMatch = /^\s*accTitle\s*:\s*(.+)$/m.exec(source);
  if (accMatch) return accMatch[1].trim();
  const commentMatch = /^\s*%%\s*title\s*:\s*(.+)$/mi.exec(source);
  if (commentMatch) return commentMatch[1].trim();
  return '';
}

function detectCodeLang(code) {
  const explicit = attribute(code, 'lang').trim();
  if (explicit) return explicit.toLowerCase();
  const classes = attribute(code, 'class').split(/\s+/);
  for (const cls of classes) {
    if (cls.startsWith('language-')) return cls.slice('language-'.length).toLowerCase();
    if (cls.startsWith('lang-')) return cls.slice('lang-'.length).toLowerCase();
  }
  return '';
}

function formatLangLabel(rawLang) {
  if (!rawLang) return 'Code';
  if (LANG_LABELS[rawLang]) return LANG_LABELS[rawLang];
  return rawLang.length <= 4 ? rawLang.toUpperCase() : rawLang[0].toUpperCase() + rawLang.slice(1);
}

function formatDiagram(pre) {
  const code = pre.childNodes[0];
  if (pre.childNodes.length !== 1 || code?.tagName !== 'code') return false;
  if (!hasClass(code, 'language-mermaid') && !hasClass(code, 'mermaid') && attribute(code, 'lang') !== 'mermaid') {
    return false;
  }

  const rawSource = textContent(code);
  const diagramTitle = extractDiagramTitle(rawSource);

  const figureAttrs = [];
  if (diagramTitle) figureAttrs.push({ name: 'data-diagram-title', value: diagramTitle });
  const figure = element('figure', 'markdown-diagram', figureAttrs);

  const bar = element('div', 'markdown-diagram-bar');
  const titleEl = element('span', 'markdown-diagram-title');
  tree.insertText(titleEl, diagramTitle || 'Diagram');

  const actions = element('div', 'markdown-diagram-actions');
  const zoomBtn = element('button', 'markdown-diagram-btn', [
    { name: 'type', value: 'button' },
    { name: 'data-diagram-action', value: 'zoom' },
    { name: 'aria-label', value: '放大查看图表' }
  ]);
  tree.insertText(zoomBtn, '放大');

  const sourceBtn = element('button', 'markdown-diagram-btn', [
    { name: 'type', value: 'button' },
    { name: 'data-diagram-action', value: 'source' },
    { name: 'aria-expanded', value: 'false' }
  ]);
  tree.insertText(sourceBtn, '源码');

  tree.appendChild(actions, zoomBtn);
  tree.appendChild(actions, sourceBtn);
  tree.appendChild(bar, titleEl);
  tree.appendChild(bar, actions);

  const fallback = element('details', 'markdown-diagram-fallback');
  const summary = tree.createElement('summary', HTML, []);
  const source = element('pre', 'markdown-diagram-source');
  tree.insertText(summary, '查看图表源码');
  tree.insertText(source, rawSource);
  tree.appendChild(fallback, summary);
  tree.appendChild(fallback, source);

  tree.appendChild(figure, bar);
  tree.appendChild(figure, fallback);
  replace(pre, figure);
  return true;
}

function formatCodeBlock(pre) {
  if (hasClass(pre, 'markdown-diagram-source')) return false;
  if (hasClass(pre.parentNode, 'markdown-codeblock')) return false;

  const code = pre.childNodes.find(node => node.tagName === 'code');
  if (!code) return false;

  const rawLang = detectCodeLang(code);
  const label = formatLangLabel(rawLang);

  const wrapper = element('div', 'markdown-codeblock', [
    { name: 'data-lang', value: label }
  ]);
  const header = element('div', 'markdown-codeblock-header');
  const dots = element('span', 'markdown-codeblock-dots', [{ name: 'aria-hidden', value: 'true' }]);
  for (let i = 0; i < 3; i++) {
    tree.appendChild(dots, tree.createElement('i', HTML, []));
  }
  const langSpan = element('span', 'markdown-codeblock-lang');
  tree.insertText(langSpan, label);

  tree.appendChild(header, dots);
  tree.appendChild(header, langSpan);

  replace(pre, wrapper);
  tree.appendChild(wrapper, header);
  tree.appendChild(wrapper, pre);
  return true;
}

function formatCallout(quote) {
  const paragraph = quote.childNodes.find(node => node.tagName || node.value?.trim());
  if (paragraph?.tagName !== 'p') return false;
  const [marker, next] = paragraph.childNodes;
  if (marker?.nodeName !== '#text') return false;

  const match = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(\r?\n|$)/i.exec(marker.value);
  if (!match || (!match[2] && next && next.tagName !== 'br')) return false;

  const type = match[1].toLowerCase();
  const meta = CALLOUTS[type];
  const callout = element('aside', `markdown-callout markdown-callout-${type}`);
  const title = element('p', 'markdown-callout-title');

  const iconFrag = parseFragment(meta.icon);
  for (const child of [...iconFrag.childNodes]) {
    tree.detachNode(child);
    tree.appendChild(title, child);
  }
  const labelSpan = tree.createElement('span', HTML, []);
  tree.insertText(labelSpan, meta.label);
  tree.appendChild(title, labelSpan);
  tree.appendChild(callout, title);

  marker.value = marker.value.slice(match[0].length);
  if (!marker.value) tree.detachNode(marker);
  if (!match[2] && next) tree.detachNode(next);
  if (!paragraph.childNodes.length) tree.detachNode(paragraph);

  for (const child of [...quote.childNodes]) {
    tree.detachNode(child);
    tree.appendChild(callout, child);
  }
  replace(quote, callout);
  return true;
}

function normalizeImageStyle(img) {
  const rawStyle = attribute(img, 'style');
  if (!rawStyle) return '';

  let maxWidth = '';
  const kept = [];
  for (const decl of rawStyle.split(';')) {
    const part = decl.trim();
    if (!part) continue;
    const zoomMatch = /^zoom\s*:\s*(\d+(?:\.\d+)?)%$/i.exec(part);
    if (zoomMatch) {
      const pct = Math.min(100, Math.max(25, Number(zoomMatch[1])));
      maxWidth = `${pct}%`;
      continue;
    }
    if (/^display\s*:\s*inline-block$/i.test(part)) continue;
    kept.push(part);
  }

  if (kept.length) {
    setAttribute(img, 'style', kept.join('; '));
  } else {
    removeAttribute(img, 'style');
  }
  return maxWidth;
}

function buildImageLink(img) {
  const src = attribute(img, 'src').trim();
  const alt = attribute(img, 'alt').trim();
  const attrs = [
    { name: 'href', value: src },
    { name: 'data-fancybox', value: 'post-gallery' },
    { name: 'pjax-fancybox', value: '' }
  ];
  if (isMeaningfulAlt(alt)) {
    attrs.push({ name: 'data-caption', value: alt });
  }
  const link = element('a', 'fancybox markdown-image-link', attrs);
  tree.appendChild(link, img);
  return { link, alt, src };
}

function buildImageFigure(img) {
  const maxWidth = normalizeImageStyle(img);
  const src = attribute(img, 'src').trim();
  const isSvg = /\.svg(?:[?#]|$)/i.test(src);

  const figureClasses = ['markdown-figure', 'gallery'];
  if (isSvg) figureClasses.push('markdown-figure-svg');

  const figureAttrs = [{ name: 'data-group', value: 'post-gallery' }];
  if (maxWidth) {
    figureAttrs.push({ name: 'style', value: `--figure-max-width: ${maxWidth}` });
  }

  const figure = element('figure', figureClasses.join(' '), figureAttrs);
  const { link, alt } = buildImageLink(img);
  tree.appendChild(figure, link);

  if (isMeaningfulAlt(alt)) {
    const caption = element('figcaption', 'markdown-figcaption');
    tree.insertText(caption, alt);
    tree.appendChild(figure, caption);
  }
  return figure;
}

function isImageOnlyContainer(node) {
  const imgs = [];
  for (const child of node.childNodes ?? []) {
    if (child.nodeName === '#text') {
      if (child.value.trim()) return null;
      continue;
    }
    if (child.tagName === 'br') continue;
    if (child.tagName === 'img' && attribute(child, 'src').trim()) {
      imgs.push(child);
      continue;
    }
    return null;
  }
  return imgs.length ? imgs : null;
}

function formatImageParagraph(p) {
  const imgs = isImageOnlyContainer(p);
  if (!imgs) return false;

  if (imgs.length === 1) {
    const img = imgs[0];
    tree.detachNode(img);
    replace(p, buildImageFigure(img));
    return true;
  }

  const cols = Math.min(3, imgs.length);
  const gallery = element('div', 'markdown-gallery', [
    { name: 'data-cols', value: String(cols) }
  ]);
  for (const img of imgs) {
    tree.detachNode(img);
    tree.appendChild(gallery, buildImageFigure(img));
  }
  replace(p, gallery);
  return true;
}

function formatStandaloneImage(img) {
  const src = attribute(img, 'src').trim();
  if (!src) return false;
  const parent = img.parentNode;
  if (!parent) return false;
  if (parent.tagName === 'a' || hasClass(parent, 'markdown-figure')) return false;

  if (parent.tagName === 'p') {
    // Mixed text + inline image paragraph: wrap with fancybox link without nesting figure inside p
    normalizeImageStyle(img);
    const parentNext = img;
    const attrs = [
      { name: 'href', value: src },
      { name: 'data-fancybox', value: 'post-gallery' },
      { name: 'pjax-fancybox', value: '' }
    ];
    const alt = attribute(img, 'alt').trim();
    if (isMeaningfulAlt(alt)) attrs.push({ name: 'data-caption', value: alt });
    const link = element('a', 'fancybox markdown-image-link markdown-inline-image-link', attrs);
    replace(parentNext, link);
    tree.appendChild(link, img);
    return true;
  }

  const placeholder = element('span', '__tmp');
  replace(img, placeholder);
  const figure = buildImageFigure(img);
  replace(placeholder, figure);
  return true;
}

function formatMarkdown(html) {
  if (!html || !/<(?:table|blockquote|pre|img)\b/i.test(html)) return html;

  const fragment = parseFragment(html);
  let changed = false;

  function visit(node) {
    if (hasClass(node, 'highlight') || node.tagName === 'code') return;

    if (node.tagName === 'p' && formatImageParagraph(node)) {
      changed = true;
      return;
    }

    for (const child of [...(node.childNodes ?? [])]) visit(child);

    if (node.tagName === 'pre') {
      if (formatDiagram(node)) {
        changed = true;
      } else if (formatCodeBlock(node)) {
        changed = true;
      }
      return;
    }

    if (node.tagName === 'blockquote') {
      changed = formatCallout(node) || changed;
      return;
    }

    if (node.tagName === 'img') {
      changed = formatStandaloneImage(node) || changed;
      return;
    }

    if (node.tagName === 'table' && !hasClass(node.parentNode, 'markdown-table')) {
      const wrapper = element('div', 'markdown-table');
      replace(node, wrapper);
      tree.appendChild(wrapper, node);
      changed = true;
    }
  }

  visit(fragment);
  return changed ? serialize(fragment) : html;
}

hexo.extend.filter.register('after_post_render', function (data) {
  if (!/\.(?:md|markdown|mkd|mkdn|mdwn|mdown)$/i.test(data.source ?? '')) return data;

  for (const field of ['content', 'excerpt', 'more']) {
    if (typeof data[field] === 'string') data[field] = formatMarkdown(data[field]);
  }
  return data;
}, 5);

hexo.extend.generator.register('mermaid-assets', () => [
  {
    path: 'js/vendor/mermaid.min.js',
    data: () => createReadStream(require.resolve('mermaid/dist/mermaid.min.js'))
  },
  {
    path: 'js/vendor/mermaid.LICENSE.txt',
    data: () => createReadStream(require.resolve('mermaid/LICENSE'))
  }
]);

const root = hexo.config.root;
hexo.extend.injector.register('head_end', `<link rel="stylesheet" href="${root}css/markdown.css">`);
hexo.extend.injector.register('body_end', `<script type="module" src="${root}js/markdown-diagrams.js"></script>`);
