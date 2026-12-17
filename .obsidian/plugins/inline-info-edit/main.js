const { Plugin, MarkdownView, Notice } = require('obsidian');

const body = '.cm-callout .callout[data-callout="info"] > .callout-content';
const skip = 'a,button,input,textarea,pre,code,.internal-embed,.math,.embed-actions,[contenteditable="plaintext-only"]';

// Match only literal text in the current block. Never guess between repeated strings.
function locate(editor, block, node, value) {
  const start = editor.offsetToPos(editor.cm.posAtDOM(block)).line;
  if (!/^\s*>\s*\[!info\]/i.test(editor.getLine(start))) return;
  const matches = [];
  for (let line = start + 1; line < editor.lineCount(); line++) {
    const raw = editor.getLine(line);
    if (!/^\s*>/.test(raw)) break;
    if (/^\s*>\s*!\[/.test(raw)) continue;
    for (let ch = raw.indexOf(value); ch >= 0; ch = raw.indexOf(value, ch + value.length)) {
      matches.push({ line, ch });
    }
  }
  if (matches.length === 1) return matches[0];
  const walker = block.ownerDocument.createTreeWalker(block.querySelector('.callout-content'), 4);
  const nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.data === node.data && !n.parentElement.closest(skip)) nodes.push(n);
  }
  if (nodes.length === matches.length) return matches[nodes.indexOf(node)];
}

module.exports = class InlineInfoEdit extends Plugin {
  onload() {
    this.registerDomEvent(document, 'click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!target.closest(body) || target.closest(skip) || !window.getSelection().isCollapsed) return;
      const view = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (!view?.containerEl.contains(target)) return;
      const range = document.caretRangeFromPoint(event.clientX, event.clientY);
      const node = range?.startContainer;
      if (node?.nodeType !== 3 || !target.contains(node) || node.parentElement.closest(skip)) return;
      const value = node.data.trim();
      if (!value) return;
      const editor = view.editor;
      const block = target.closest('.cm-callout');
      const from = locate(editor, block, node, value);
      if (!from) return;
      event.preventDefault();
      event.stopPropagation();
      const offset = node.data.indexOf(value);
      const caret = Math.max(0, Math.min(value.length, range.startOffset - offset));
      const field = document.createElement('span');
      field.contentEditable = 'plaintext-only';
      field.className = 'inline-info-edit';
      field.textContent = value;
      const part = offset ? node.splitText(offset) : node;
      if (part.length > value.length) part.splitText(value.length);
      part.replaceWith(field);
      const file = view.file;
      const blockStart = editor.cm.posAtDOM(block);
      const original = editor.getLine(from.line);
      const finish = save => {
        if (this.finish !== finish) return;
        this.finish = null;
        const next = field.textContent.replace(/\u00a0/g, ' ');
        field.replaceWith(part);
        if (!save || next === value) return;
        if (view.file !== file || editor.getLine(from.line) !== original) {
          new Notice('원문이 변경되어 덮어쓰지 않았습니다. 입력한 내용\n' + next, 0);
          return;
        }
        const end = { line: from.line, ch: from.ch + value.length };
        const scroller = editor.cm.scrollDOM;
        const top = scroller.scrollTop;
        editor.replaceRange(next, from, end);
        // Live Preview rebuilds the widget from [!info]- after a source change.
        let frames = 0;
        const restore = () => {
          if (view.file !== file || !scroller.isConnected) return;
          const row = [...scroller.querySelectorAll('.cm-callout')].find(el =>
            editor.cm.posAtDOM(el) === blockStart);
          const title = row?.querySelector('.callout.is-collapsed > .callout-title');
          if (title) {
            title.click();
            requestAnimationFrame(() => { scroller.scrollTop = top; });
          } else if (++frames < 8) requestAnimationFrame(restore);
        };
        requestAnimationFrame(restore);
      };
      this.finish = finish;
      field.addEventListener('blur', () => finish(true), { once: true });
      field.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.isComposing || e.keyCode === 229) return;
        if (['Enter', 'Escape'].includes(e.key) || ((e.ctrlKey || e.metaKey) && e.key === 's')) {
          e.preventDefault();
          finish(e.key !== 'Escape');
        }
      });
      field.addEventListener('paste', e => {
        e.preventDefault();
        e.stopPropagation();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/[\r\n]+/g, ' '));
      });
      field.focus({ preventScroll: true });
      window.getSelection().collapse(field.firstChild, caret);
    }, true);
    this.register(() => this.finish?.(true));
  }
};
