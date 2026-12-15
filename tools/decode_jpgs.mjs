import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';

const SRC_DIR = path.resolve('LostKingdom_Updated/assets');
const TMP_DIR = path.resolve('tools/_tmp_env');
fs.mkdirSync(TMP_DIR, { recursive: true });

const FILES = [
  { src: 'enviroment texture.jpg', out: 'env_sheet.png' },
  { src: 'tree bush textures.jpg', out: 'bush_sheet.png' },
  { src: 'concep for environment.jpg', out: 'concept_env.png' },
];

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<!doctype html><html><body><script>
      window.decodeToPng = (srcUrl) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width; c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve({ w: img.width, h: img.height, dataUrl: c.toDataURL('image/png') });
        };
        img.onerror = reject;
        img.src = srcUrl;
      });
    </script></body></html>`);
    return;
  }
  const fp = path.join(SRC_DIR, urlPath.replace(/^\//, ''));
  if (fs.existsSync(fp)) {
    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    fs.createReadStream(fp).pipe(res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

await new Promise((r) => server.listen(5199, '127.0.0.1', r));

const chrome = spawn(
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=9229',
    '--user-data-dir=C:\\Temp\\cqa_dec',
    'http://127.0.0.1:5199/',
  ],
  { stdio: 'ignore' }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let page = null;
  for (let i = 0; i < 20; i++) {
    await sleep(250);
    try {
      const pages = await (await fetch('http://127.0.0.1:9229/json')).json();
      page = pages.find((p) => p.type === 'page' && p.url.includes('5199'));
      if (page) break;
    } catch {}
  }
  if (!page) throw new Error('Chrome failed to start');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 1;
  const call = (method, params = {}) =>
    new Promise((res) => {
      const cid = id++;
      const handler = (ev) => {
        const m = JSON.parse(ev.data);
        if (m.id === cid) {
          ws.removeEventListener('message', handler);
          res(m);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id: cid, method, params }));
    });
  await new Promise((r) => ws.addEventListener('open', r));
  await call('Runtime.enable');

  for (const f of FILES) {
    const r = await call('Runtime.evaluate', {
      expression: `window.decodeToPng('/${encodeURIComponent(f.src)}')`,
      awaitPromise: true,
      returnByValue: true,
    });
    const val = r.result.result.value;
    const b64 = val.dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(path.join(TMP_DIR, f.out), Buffer.from(b64, 'base64'));
    console.log(`Decoded ${f.src} -> ${f.out} (${val.w}x${val.h})`);
  }
  ws.close();
} finally {
  chrome.kill();
  server.close();
}
