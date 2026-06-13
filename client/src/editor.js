// editor.js — File content editor panel logic

let selectedNodeId = null;
let onContentChange = null;

const editorEl = document.getElementById('fileContentEditor');
const filenameEl = document.getElementById('editorFilename');
const hintEl = document.getElementById('editorHint');
const charsEl = document.getElementById('editorChars');

/** Initialize editor with a content-change callback */
export function initEditor(onChange) {
  onContentChange = onChange;

  editorEl.addEventListener('input', () => {
    const val = editorEl.value;
    charsEl.textContent = `${val.length} char${val.length !== 1 ? 's' : ''}`;
    if (onContentChange && selectedNodeId) {
      onContentChange(selectedNodeId, val);
    }
  });

  editorEl.addEventListener('keydown', e => {
    // Tab inserts spaces instead of focusing next element
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = editorEl.selectionStart;
      const end = editorEl.selectionEnd;
      editorEl.value = editorEl.value.substring(0, start) + '  ' + editorEl.value.substring(end);
      editorEl.selectionStart = editorEl.selectionEnd = start + 2;
    }
  });
}

/** Select a file node and load its content into the editor */
export function selectFile(node) {
  selectedNodeId = node.id;
  editorEl.disabled = false;
  editorEl.value = node.content || '';
  filenameEl.textContent = node.name;
  hintEl.textContent = `Editing: ${node.name}`;
  charsEl.textContent = `${editorEl.value.length} chars`;
  editorEl.focus();
}

/** Deselect / clear the editor */
export function deselectFile() {
  selectedNodeId = null;
  editorEl.disabled = true;
  editorEl.value = '';
  filenameEl.textContent = 'No file selected';
  hintEl.textContent = 'Select a file node to start editing';
  charsEl.textContent = '0 chars';
}

/** Update the filename displayed (after rename) */
export function updateEditorFilename(name) {
  if (selectedNodeId) filenameEl.textContent = name;
}

export function getSelectedNodeId() {
  return selectedNodeId;
}
