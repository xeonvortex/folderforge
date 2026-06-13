// tree.js — Tree data model + rendering

let treeData = []; // Array of root nodes
let nextId = 1;

/** Generate a new unique ID */
function genId() {
  return `node-${nextId++}`;
}

/** Get a file icon emoji based on extension */
function getFileIcon(name) {
  const ext = name.split('.').pop().toLowerCase();
  const map = {
    js: '📜', ts: '📘', jsx: '⚛️', tsx: '⚛️',
    html: '🌐', htm: '🌐', css: '🎨', scss: '🎨', sass: '🎨',
    json: '📋', yaml: '📋', yml: '📋',
    md: '📝', txt: '📄', readme: '📖',
    py: '🐍', rb: '💎', go: '🐹', rs: '🦀', java: '☕',
    c: '⚙️', cpp: '⚙️', h: '⚙️',
    png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', svg: '🖼️', ico: '🖼️',
    sh: '💻', bash: '💻', ps1: '💻', bat: '💻',
    gitignore: '🔧', env: '🔑', lock: '🔒',
    sql: '🗃️', db: '🗃️',
    zip: '📦', tar: '📦', gz: '📦',
  };
  return map[ext] || '📄';
}

/** Create a new node object */
export function createNode(name, type, parentId = null) {
  return {
    id: genId(),
    name,
    type, // 'folder' | 'file'
    parentId,
    children: type === 'folder' ? [] : null,
    content: type === 'file' ? '' : null,
    open: true,
  };
}

/** Insert a node into the tree (under parentId, or at root if null) */
export function insertNode(node, parentId = null) {
  node.parentId = parentId;
  if (!parentId) {
    treeData.push(node);
  } else {
    const parent = findNode(parentId);
    if (parent && parent.children) {
      parent.children.push(node);
    }
  }
}

/** Find a node by ID (recursive) */
export function findNode(id, nodes = treeData) {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children) {
      const found = findNode(id, n.children);
      if (found) return found;
    }
  }
  return null;
}

/** Delete a node by ID */
export function deleteNode(id, nodes = treeData, parentArr = null) {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) {
      nodes.splice(i, 1);
      return true;
    }
    if (nodes[i].children) {
      if (deleteNode(id, nodes[i].children, nodes[i])) return true;
    }
  }
  return false;
}

/** Rename a node */
export function renameNode(id, newName) {
  const node = findNode(id);
  if (node) node.name = newName;
}

/** Toggle folder open/closed */
export function toggleFolder(id) {
  const node = findNode(id);
  if (node && node.type === 'folder') node.open = !node.open;
}

/** Clear entire tree */
export function clearTree() {
  treeData = [];
}

/** Get the raw tree data (for serialization) */
export function getTreeData() {
  return treeData;
}

/** Count folders and files */
export function countStats(nodes = treeData) {
  let folders = 0, files = 0;
  for (const n of nodes) {
    if (n.type === 'folder') {
      folders++;
      const sub = countStats(n.children);
      folders += sub.folders;
      files += sub.files;
    } else {
      files++;
    }
  }
  return { folders, files };
}

/** Generate ASCII tree representation */
export function buildAscii(nodes = treeData, prefix = '', isLast = true, isRoot = true) {
  let result = '';
  if (isRoot && nodes.length === 0) return '';

  nodes.forEach((node, idx) => {
    const last = idx === nodes.length - 1;
    const connector = last ? '└── ' : '├── ';
    const childPrefix = prefix + (last ? '    ' : '│   ');

    if (isRoot) {
      result += `${prefix}${connector}<folder>${node.type === 'folder' ? '📁 ' : ''}${node.name}</folder>\n`;
    } else {
      result += `${prefix}${connector}${node.type === 'folder' ? '📁 ' : ''}${node.name}\n`;
    }

    if (node.children && node.children.length > 0) {
      result += buildAscii(node.children, childPrefix, last, false);
    }
  });
  return result;
}

/** Render tree into a <ul> element */
export function renderTree(containerEl, emptyEl, callbacks) {
  const { onSelect, onRightClick, onToggle, onRename, onDelete, onAddChild } = callbacks;

  // Show/hide empty state
  if (treeData.length === 0) {
    emptyEl.style.display = 'flex';
    containerEl.style.display = 'none';
    return;
  }
  emptyEl.style.display = 'none';
  containerEl.style.display = 'block';

  // Full re-render
  containerEl.innerHTML = '';

  function renderNodes(nodes, parentEl) {
    nodes.forEach(node => {
      const li = document.createElement('li');
      li.className = 'tree-node';
      li.dataset.id = node.id;
      li.dataset.type = node.type;

      const row = document.createElement('div');
      row.className = 'tree-node-row';
      row.dataset.id = node.id;

      // Toggle button for folders
      if (node.type === 'folder') {
        const toggle = document.createElement('span');
        toggle.className = `node-toggle ${node.open ? 'open' : ''}`;
        toggle.innerHTML = `<svg viewBox="0 0 10 10" fill="currentColor"><path d="M3 2l4 3-4 3V2z"/></svg>`;
        toggle.addEventListener('click', e => {
          e.stopPropagation();
          onToggle(node.id);
        });
        row.appendChild(toggle);
      } else {
        const ph = document.createElement('span');
        ph.className = 'node-toggle-placeholder';
        row.appendChild(ph);
      }

      // Icon
      const icon = document.createElement('span');
      icon.className = 'node-icon';
      icon.textContent = node.type === 'folder' ? (node.open ? '📂' : '📁') : getFileIcon(node.name);
      row.appendChild(icon);

      // Label
      const label = document.createElement('span');
      label.className = `node-label ${node.type === 'folder' ? 'folder-label' : ''}`;
      label.textContent = node.name;
      row.appendChild(label);

      // Action buttons
      const actions = document.createElement('div');
      actions.className = 'node-actions';

      if (node.type === 'folder') {
        const addFolderBtn = document.createElement('button');
        addFolderBtn.className = 'node-action-btn';
        addFolderBtn.title = 'Add subfolder';
        addFolderBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2 6a2 2 0 012-2h4l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6z"/></svg>`;
        addFolderBtn.addEventListener('click', e => {
          e.stopPropagation();
          onAddChild(node.id, 'folder');
        });

        const addFileBtn = document.createElement('button');
        addFileBtn.className = 'node-action-btn';
        addFileBtn.title = 'Add file';
        addFileBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clip-rule="evenodd"/></svg>`;
        addFileBtn.addEventListener('click', e => {
          e.stopPropagation();
          onAddChild(node.id, 'file');
        });

        actions.appendChild(addFolderBtn);
        actions.appendChild(addFileBtn);
      }

      const renameBtn = document.createElement('button');
      renameBtn.className = 'node-action-btn';
      renameBtn.title = 'Rename';
      renameBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/></svg>`;
      renameBtn.addEventListener('click', e => {
        e.stopPropagation();
        onRename(node.id, row);
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'node-action-btn delete-btn';
      deleteBtn.title = 'Delete';
      deleteBtn.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>`;
      deleteBtn.addEventListener('click', e => {
        e.stopPropagation();
        onDelete(node.id);
      });

      actions.appendChild(renameBtn);
      actions.appendChild(deleteBtn);
      row.appendChild(actions);

      // Events
      row.addEventListener('click', () => onSelect(node.id, node.type));
      row.addEventListener('contextmenu', e => {
        e.preventDefault();
        onRightClick(e, node.id, node.type);
      });

      li.appendChild(row);

      // Children (if folder and open)
      if (node.type === 'folder' && node.open && node.children?.length > 0) {
        const childUl = document.createElement('ul');
        childUl.className = 'tree-list';
        renderNodes(node.children, childUl);
        li.appendChild(childUl);
      }

      parentEl.appendChild(li);
    });
  }

  renderNodes(treeData, containerEl);
}

/** Mark a node row as selected */
export function setSelectedNode(id) {
  document.querySelectorAll('.tree-node-row.selected').forEach(el => el.classList.remove('selected'));
  if (id) {
    const row = document.querySelector(`.tree-node-row[data-id="${id}"]`);
    if (row) row.classList.add('selected');
  }
}
