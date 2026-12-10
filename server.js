/* server.js — Optional. Serves the app AND a tiny sync API. No npm install needed.
   Run: node server.js  →  http://localhost:8080
   Demo only — not hardened for production. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'server-data.json');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain' };

const readData = () => { try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return {}; } };
const writeData = (d) => fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2));

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // GET /api/complaints → all complaints (for pull)
  if (url.pathname === '/api/complaints' && req.method === 'GET') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify(Object.values(readData())));
  }

  // POST /api/sync → one outbox item { op, id, payload } (for push)
  if (url.pathname === '/api/sync' && req.method === 'POST') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const item = JSON.parse(body);
        const data = readData();
        if (item.op === 'delete') delete data[item.id];
        else if (item.op === 'upsert' && item.payload && item.payload.id) {
          const cur = data[item.payload.id];
          if (!cur || (item.payload.updatedAt || '') >= (cur.updatedAt || '')) data[item.payload.id] = item.payload;
        }
        writeData(data);
        res.setHeader('Content-Type', 'application/json');
        res.end('{"ok":true}');
      } catch { res.statusCode = 400; res.end('{"ok":false}'); }
    });
    return;
  }

  // Static files
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.statusCode = 403; return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(buf);
  });
}).listen(PORT, () => console.log(`Complaint Desk running at http://localhost:${PORT}`));