// REBUILD live audience dashboard — zero-dependency Node.js server (Node 18+)
// Audience:  /join      (mobile, no account, anonymous)
// Presenter: /screen    (real-time dashboard via Server-Sent Events)
// Calculator:/calculator
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'rebuild-admin';
const MAX_RESPONSES = 3000;
const PUB = path.join(__dirname, 'public');

const MOTIVATIONS = ['cash', 'discount', 'points', 'environment'];
const YNM = ['yes', 'maybe', 'no'];

// In-memory store: one response per anonymous browser id. Nothing personal is collected.
let responses = new Map();
let sessionStarted = new Date().toISOString();
const clients = new Set();

function aggregate() {
  const n = responses.size;
  const motivation = { cash: 0, discount: 0, points: 0, environment: 0 };
  const wouldUse = { yes: 0, maybe: 0, no: 0 };
  const convenient = { yes: 0, maybe: 0, no: 0 };
  const importance = [0, 0, 0, 0, 0];
  let tires = 0, impSum = 0, impN = 0;
  for (const r of responses.values()) {
    tires += r.tires;
    if (r.motivation) motivation[r.motivation]++;
    if (r.wouldUse) wouldUse[r.wouldUse]++;
    if (r.convenient) convenient[r.convenient]++;
    if (r.importance) { importance[r.importance - 1]++; impSum += r.importance; impN++; }
  }
  return { participants: n, tiresPledged: tires, motivation, wouldUse, convenient, importance,
           importanceAvg: impN ? impSum / impN : 0, sessionStarted, updated: new Date().toISOString() };
}

function broadcast() {
  const data = `data: ${JSON.stringify(aggregate())}\n\n`;
  for (const res of clients) { try { res.write(data); } catch (e) { clients.delete(res); } }
}

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req, cb) {
  let data = '';
  req.on('data', (c) => { data += c; if (data.length > 4000) { req.destroy(); } });
  req.on('end', () => { try { cb(JSON.parse(data || '{}')); } catch (e) { cb(null); } });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const ROUTES = { '/': 'index.html', '/join': 'join.html', '/screen': 'screen.html', '/calculator': 'calculator.html' };

function serveStatic(req, res, pathname) {
  const file = ROUTES[pathname] || pathname.replace(/^\/+/, '');
  const full = path.normalize(path.join(PUB, file));
  if (!full.startsWith(PUB)) return send(res, 403, { error: 'forbidden' });
  fs.readFile(full, (err, buf) => {
    if (err) return send(res, 404, 'Not found', 'text/plain');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' });
    res.end(buf);
  });
}

const rate = new Map(); // simple per-IP limiter
function limited(ip) {
  const now = Date.now(), w = rate.get(ip) || [];
  const recent = w.filter((t) => now - t < 10000);
  recent.push(now); rate.set(ip, recent);
  return recent.length > 400; // generous: a whole room on one Wi-Fi can share one IP
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (p === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(aggregate())}\n\n`);
    clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => { clearInterval(ping); clients.delete(res); });
    return;
  }
  if (p === '/api/stats' && req.method === 'GET') return send(res, 200, aggregate());

  if (p === '/api/response' && req.method === 'POST') {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (limited(ip)) return send(res, 429, { error: 'Too many requests' });
    return readBody(req, (b) => {
      if (!b || typeof b.id !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(b.id)) return send(res, 400, { error: 'bad request' });
      if (!responses.has(b.id) && responses.size >= MAX_RESPONSES) return send(res, 503, { error: 'session full' });
      const tires = Math.max(0, Math.min(8, Math.round(Number(b.tires) || 0)));
      const r = {
        tires,
        motivation: MOTIVATIONS.includes(b.motivation) ? b.motivation : null,
        wouldUse: YNM.includes(b.wouldUse) ? b.wouldUse : null,
        importance: [1, 2, 3, 4, 5].includes(Number(b.importance)) ? Number(b.importance) : null,
        convenient: YNM.includes(b.convenient) ? b.convenient : null,
      };
      responses.set(b.id, r);
      broadcast();
      send(res, 200, { ok: true });
    });
  }

  if (p === '/api/reset' && req.method === 'POST') {
    return readBody(req, (b) => {
      const key = (b && b.key) || '';
      const ok = key.length === ADMIN_KEY.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(ADMIN_KEY));
      if (!ok) return send(res, 403, { error: 'wrong key' });
      responses = new Map(); sessionStarted = new Date().toISOString();
      broadcast();
      send(res, 200, { ok: true });
    });
  }

  if (req.method === 'GET') return serveStatic(req, res, p);
  send(res, 405, { error: 'method not allowed' });
});

server.listen(PORT, () => console.log(`REBUILD live dashboard on http://localhost:${PORT}  (join: /join, screen: /screen)`));
