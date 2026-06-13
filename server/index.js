const express = require('express');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');

const app  = express();
const DEFAULT_PORT = 3001;

// Allow both web dev mode (Vite on 5173) and Electron (same origin)
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// ── Health check ──────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Recursive tree writer ─────────────────────────────
function writeTree(nodes, currentDir) {
  let folders = 0;
  let files   = 0;

  for (const node of nodes) {
    const safeName = node.name.replace(/[/\\]/g, '_').trim() || '_unnamed';
    const fullPath = path.join(currentDir, safeName);

    if (node.type === 'folder') {
      fs.mkdirSync(fullPath, { recursive: true });
      folders++;
      if (Array.isArray(node.children) && node.children.length > 0) {
        const sub = writeTree(node.children, fullPath);
        folders += sub.folders;
        files   += sub.files;
      }
    } else if (node.type === 'file') {
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, node.content || '', 'utf-8');
      files++;
    }
  }
  return { folders, files };
}

// ── POST /api/generate ────────────────────────────────
app.post('/api/generate', (req, res) => {
  const { targetDir, tree } = req.body;

  if (!targetDir || typeof targetDir !== 'string') {
    return res.status(400).json({ error: 'targetDir is required and must be a string.' });
  }
  if (!Array.isArray(tree) || tree.length === 0) {
    return res.status(400).json({ error: 'tree must be a non-empty array.' });
  }

  const absTarget = path.resolve(targetDir);

  try {
    fs.mkdirSync(absTarget, { recursive: true });
    const { folders, files } = writeTree(tree, absTarget);
    console.log(`[✓] Generated ${folders} folders, ${files} files → ${absTarget}`);
    return res.json({ success: true, targetDir: absTarget, folders, files });
  } catch (err) {
    console.error('[✗] Generation failed:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── startServer: called directly OR from Electron ────
function startServer(port = DEFAULT_PORT, staticDir = null) {
  // Serve built Vite files when running inside Electron
  if (staticDir) {
    app.use(express.static(staticDir));
    // SPA fallback — must come AFTER /api routes
    app.get('*', (req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', () => {
      console.log(`\n  🗂  FolderForge API running at http://localhost:${port}`);
      if (!staticDir) console.log(`     Frontend: http://localhost:5173\n`);
      resolve(server);
    });
    server.on('error', reject);
  });
}

// ── Run directly (web dev mode) ───────────────────────
if (require.main === module) {
  startServer(DEFAULT_PORT).catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
