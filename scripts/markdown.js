'use strict';

const { defaultTreeAdapter: tree, parseFragment, serialize } = require('parse5');
const { createReadStream } = require('node:fs');

const HTML = 'http://www.w3.org/1999/xhtml';
const calloutLabels = {
  note: '备注',
  tip: '提示',
  important: '重要',
  warning: '警告',
  caution: '注意'
};

function element(tag, className) {
  return tree.createElement(tag, HTML, [{ name: 'class', value: className }]);
}

function attribute(node, name) {
  return node?.attrs?.find(attr => attr.name === name)?.value ?? '';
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

function formatDiagram(pre) {
  const code = pre.childNodes[0];
  if (pre.childNodes.length !== 1 || code?.tagName !== 'code') return false;
  if (!hasClass(code, 'language-mermaid') && !hasClass(code, 'mermaid') && attribute(code, 'lang') !== 'mermaid') {
    return false;
  }

  const figure = element('figure', 'markdown-diagram');
  const fallback = element('details', 'markdown-diagram-fallback');
  const summary = tree.createElement('summary', HTML, []);
  const source = element('pre', 'markdown-diagram-source');
  tree.insertText(summary, '查看图表源码');
  tree.insertText(source, textContent(code));
  tree.appendChild(fallback, summary);
  tree.appendChild(fallback, source);
  tree.appendChild(figure, fallback);
  replace(pre, figure);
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
  const callout = element('aside', `markdown-callout markdown-callout-${type}`);
  const title = element('p', 'markdown-callout-title');
  tree.insertText(title, calloutLabels[type]);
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

function formatMarkdown(html) {
  if (!html || !/<(?:table|blockquote|pre)\b/i.test(html)) return html;

  const fragment = parseFragment(html);
  let changed = false;

  function visit(node) {
    if (hasClass(node, 'highlight') || node.tagName === 'code') return;
    for (const child of [...(node.childNodes ?? [])]) visit(child);

    if (node.tagName === 'pre') changed = formatDiagram(node) || changed;
    if (node.tagName === 'blockquote') changed = formatCallout(node) || changed;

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
