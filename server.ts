import fs from 'node:fs';
import path from 'node:path';
import { getRequestListener } from '@hono/node-server';
import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createRapiKuApi, type AttachmentStore } from './src/backend/api.ts';
import { createNodeSqliteExecutor } from './src/backend/db.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const ATTACHMENTS_DIR = path.resolve(DATA_DIR, 'attachments');

if (!fs.existsSync(ATTACHMENTS_DIR)) {
  fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
}

const dbExecutor = createNodeSqliteExecutor(path.join(DATA_DIR, 'rapiku-preview.db'));

const localAttachmentStore: AttachmentStore = {
  async put(key, data, contentType) {
    const targetPath = path.resolve(ATTACHMENTS_DIR, key);
    if (!targetPath.startsWith(ATTACHMENTS_DIR + path.sep)) {
      throw new Error('Path lampiran tidak diizinkan.');
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, data);
    fs.writeFileSync(`${targetPath}.meta.json`, JSON.stringify({ contentType }));
  },
  async get(key) {
    const targetPath = path.resolve(ATTACHMENTS_DIR, key);
    if (!targetPath.startsWith(ATTACHMENTS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      return null;
    }
    const data = fs.readFileSync(targetPath);
    let contentType = 'application/octet-stream';
    if (fs.existsSync(`${targetPath}.meta.json`)) {
      const meta = JSON.parse(fs.readFileSync(`${targetPath}.meta.json`, 'utf-8')) as { contentType?: string };
      if (meta.contentType) contentType = meta.contentType;
    }
    return { data: new Uint8Array(data), contentType };
  },
};

const honoApi = createRapiKuApi(() => dbExecutor, () => localAttachmentStore);
const honoListener = getRequestListener(honoApi.fetch);

async function start() {
  const app = express();
  app.set('trust proxy', true);

  app.all('/api/*', (req, res) => {
    return honoListener(req, res);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = void 0;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    prune() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay {
  constructor(err) {
    console.error("[vite]", err);
  }
}
`);
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RapiKu server running at http://localhost:${PORT}`);
  });
}

start();
