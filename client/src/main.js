// main.js — App orchestrator

import {
  createNode, insertNode, findNode, deleteNode, renameNode,
  toggleFolder, clearTree, getTreeData, countStats,
  buildAscii, renderTree, setSelectedNode
} from './tree.js';

import {
  initEditor, selectFile, deselectFile,
  updateEditorFilename, getSelectedNodeId
} from './editor.js';

// ── DOM refs ──────────────────────────────────────────
const treeRoot       = document.getElementById('treeRoot');
const treeEmpty      = document.getElementById('treeEmpty');
const asciiPreview   = document.getElementById('asciiPreview');
const btnAddFolder   = document.getElementById('btnAddFolder');
const btnAddFile     = document.getElementById('btnAddFile');
const btnClear       = document.getElementById('btnClear');
const btnCopyAscii   = document.getElementById('btnCopyAscii');
const btnGenerate    = document.getElementById('btnGenerate');
const btnGenerateText= document.getElementById('btnGenerateText');
const targetDirInput = document.getElementById('targetDir');
const statFolders    = document.getElementById('statFolders');
const statFiles      = document.getElementById('statFiles');
const contextMenu    = document.getElementById('contextMenu');
const ctxAddFolder   = document.getElementById('ctxAddFolder');
const ctxAddFile     = document.getElementById('ctxAddFile');
const ctxRename      = document.getElementById('ctxRename');
const ctxDelete      = document.getElementById('ctxDelete');
const renameInput    = document.getElementById('renameInput');
const toastContainer = document.getElementById('toastContainer');

// ── State ─────────────────────────────────────────────
let ctxTargetId   = null;
let ctxTargetType = null;

// ── Toast ─────────────────────────────────────────────
function showToast(message, type = 'info', duration = 3500) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon"></span><span>${message}</span>`;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => toast.remove());
  }, duration);
}

// ── Refresh UI ─────────────────────────────────────────
function refresh() {
  // Re-render tree
  renderTree(treeRoot, treeEmpty, {
    onSelect:     handleNodeSelect,
    onRightClick: handleRightClick,
    onToggle:     handleToggle,
    onRename:     startInlineRename,
    onDelete:     handleDelete,
    onAddChild:   handleAddChild,
  });

  // Re-highlight selected
  setSelectedNode(getSelectedNodeId());

  // ASCII preview
  const ascii = buildAscii();
  if (ascii) {
    asciiPreview.innerHTML = colorizeAscii(ascii);
  } else {
    asciiPreview.innerHTML = '<span class="ascii-placeholder">Your tree will appear here…</span>';
  }

  // Stats
  const { folders, files } = countStats();
  statFolders.textContent = `${folders} folder${folders !== 1 ? 's' : ''}`;
  statFiles.textContent   = `${files} file${files !== 1 ? 's' : ''}`;

  // Generate button state
  const hasNodes = folders + files > 0;
  btnGenerate.disabled = !hasNodes || !targetDirInput.value.trim();
}

/** Colorize ASCII text with spans */
function colorizeAscii(text) {
  return text
    .split('\n')
    .map(line => {
      // Branch chars
      line = line
        .replace(/(├──|└──|│)/g, `<span class="ascii-branch">$1</span>`);
      // Folder emoji lines
      if (line.includes('📁') || line.includes('📂')) {
        line = line.replace(/(📁|📂\s*)([^\n<]+)/g, `$1<span class="ascii-folder">$2</span>`);
      } else if (line.trim() && !line.includes('ascii-branch')) {
        // Files
        line = line.replace(/([^\s<][^<]*)(<\/span>)?$/, `<span class="ascii-file">$1</span>$2`);
      }
      return line;
    })
    .join('\n');
}

// ── Add root nodes ─────────────────────────────────────
function addRootNode(type) {
  const defaultName = type === 'folder' ? 'new-folder' : 'new-file.txt';
  const node = createNode(defaultName, type, null);
  insertNode(node, null);
  refresh();
  // Auto-start rename
  setTimeout(() => {
    const row = document.querySelector(`.tree-node-row[data-id="${node.id}"]`);
    if (row) startInlineRename(node.id, row);
  }, 50);
}

btnAddFolder.addEventListener('click', () => addRootNode('folder'));
btnAddFile.addEventListener('click',   () => addRootNode('file'));

btnClear.addEventListener('click', () => {
  if (getTreeData().length === 0) return;
  clearTree();
  deselectFile();
  refresh();
  showToast('Tree cleared.', 'info');
});

// ── Child add ──────────────────────────────────────────
function handleAddChild(parentId, type) {
  const parent = findNode(parentId);
  if (!parent || parent.type !== 'folder') return;
  parent.open = true;

  const defaultName = type === 'folder' ? 'new-folder' : 'new-file.txt';
  const node = createNode(defaultName, type, parentId);
  insertNode(node, parentId);
  refresh();

  setTimeout(() => {
    const row = document.querySelector(`.tree-node-row[data-id="${node.id}"]`);
    if (row) startInlineRename(node.id, row);
  }, 50);
}

// ── Select ─────────────────────────────────────────────
function handleNodeSelect(id, type) {
  const node = findNode(id);
  if (!node) return;

  if (type === 'file') {
    selectFile(node);
    setSelectedNode(id);
  } else {
    // Folder: toggle
    handleToggle(id);
    deselectFile();
    setSelectedNode(null);
  }
}

// ── Toggle folder ──────────────────────────────────────
function handleToggle(id) {
  toggleFolder(id);
  refresh();
}

// ── Delete ─────────────────────────────────────────────
function handleDelete(id) {
  const node = findNode(id);
  if (!node) return;
  const label = node.name;
  deleteNode(id);

  // If deleting selected file, clear editor
  if (getSelectedNodeId() === id) deselectFile();

  refresh();
  showToast(`Deleted "${label}"`, 'info');
}

// ── Inline Rename ──────────────────────────────────────
function startInlineRename(id, rowEl) {
  const node = findNode(id);
  if (!node) return;

  const rect = rowEl.querySelector('.node-label')?.getBoundingClientRect() || rowEl.getBoundingClientRect();

  renameInput.style.display = 'block';
  renameInput.style.left = `${rect.left}px`;
  renameInput.style.top  = `${rect.top}px`;
  renameInput.style.width = `${Math.max(rect.width, 140)}px`;
  renameInput.value = node.name;
  renameInput.dataset.nodeId = id;
  renameInput.focus();
  renameInput.select();
}

function commitRename() {
  const id = renameInput.dataset.nodeId;
  const newName = renameInput.value.trim();
  renameInput.style.display = 'none';

  if (!id || !newName) return;

  const node = findNode(id);
  if (!node) return;

  const oldName = node.name;
  renameNode(id, newName);

  // Update editor filename if this is the selected file
  if (getSelectedNodeId() === id) {
    updateEditorFilename(newName);
  }

  refresh();
  if (oldName !== newName) {
    showToast(`Renamed to "${newName}"`, 'info');
  }
}

renameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter')  { e.preventDefault(); commitRename(); }
  if (e.key === 'Escape') { renameInput.style.display = 'none'; }
});
renameInput.addEventListener('blur', commitRename);

// ── Context Menu ───────────────────────────────────────
function handleRightClick(e, id, type) {
  ctxTargetId   = id;
  ctxTargetType = type;

  // Show/hide folder-only items
  ctxAddFolder.style.display = type === 'folder' ? 'flex' : 'none';
  ctxAddFile.style.display   = type === 'folder' ? 'flex' : 'none';

  const x = Math.min(e.clientX, window.innerWidth  - 180);
  const y = Math.min(e.clientY, window.innerHeight - 160);
  contextMenu.style.left    = `${x}px`;
  contextMenu.style.top     = `${y}px`;
  contextMenu.classList.add('visible');
}

function hideContextMenu() {
  contextMenu.classList.remove('visible');
  ctxTargetId = null;
}

document.addEventListener('click', hideContextMenu);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    hideContextMenu();
    renameInput.style.display = 'none';
  }
});

ctxAddFolder.addEventListener('click', () => {
  if (ctxTargetId) handleAddChild(ctxTargetId, 'folder');
  hideContextMenu();
});

ctxAddFile.addEventListener('click', () => {
  if (ctxTargetId) handleAddChild(ctxTargetId, 'file');
  hideContextMenu();
});

ctxRename.addEventListener('click', () => {
  if (ctxTargetId) {
    const row = document.querySelector(`.tree-node-row[data-id="${ctxTargetId}"]`);
    if (row) startInlineRename(ctxTargetId, row);
  }
  hideContextMenu();
});

ctxDelete.addEventListener('click', () => {
  if (ctxTargetId) handleDelete(ctxTargetId);
  hideContextMenu();
});

// ── Copy ASCII ─────────────────────────────────────────
btnCopyAscii.addEventListener('click', () => {
  const ascii = buildAscii();
  if (!ascii) {
    showToast('Nothing to copy yet.', 'info');
    return;
  }
  navigator.clipboard.writeText(ascii).then(() => {
    showToast('ASCII tree copied!', 'success');
  }).catch(() => {
    showToast('Copy failed.', 'error');
  });
});

// ── Target dir → enable Generate ──────────────────────
targetDirInput.addEventListener('input', refresh);

// ── Generate ───────────────────────────────────────────
btnGenerate.addEventListener('click', async () => {
  const targetDir = targetDirInput.value.trim();
  if (!targetDir) {
    showToast('Please enter a target directory.', 'error');
    return;
  }

  const tree = getTreeData();
  if (!tree.length) {
    showToast('Tree is empty — add some folders or files first.', 'error');
    return;
  }

  // Loading state
  btnGenerate.classList.add('loading');
  btnGenerate.disabled = true;
  btnGenerateText.textContent = 'Generating…';

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir, tree }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || `Server error ${res.status}`);
    }

    showToast(`✨ Generated ${data.folders} folders & ${data.files} files in "${targetDir}"`, 'success', 5000);
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error', 5000);
  } finally {
    btnGenerate.classList.remove('loading');
    btnGenerateText.textContent = 'Generate on Disk';
    refresh(); // re-enable button
  }
});

// ── Editor init ────────────────────────────────────────
initEditor((nodeId, content) => {
  const node = findNode(nodeId);
  if (node) node.content = content;
});

// ── Initial render ─────────────────────────────────────
refresh();

// ── Keyboard shortcuts ─────────────────────────────────
document.addEventListener('keydown', e => {
  // Ctrl/Cmd + Enter → generate
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (!btnGenerate.disabled) btnGenerate.click();
  }
});
