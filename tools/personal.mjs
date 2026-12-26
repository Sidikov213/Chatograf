// Loopback only. No configuration, auth or API routes on this server.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const file = await readFile(new URL('../private-web/Chatograf-Year.html', import.meta.url));
const server = createServer((req, res) => {
  const local = '127.0.0.1:' + server.address().port;
  if (req.method !== 'GET' || req.headers.host !== local || req.url !== '/' ||
      !['none','same-origin',undefined].includes(req.headers['sec-fetch-site'])) {
    res.writeHead(403);
    res.end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Content-Security-Policy': "frame-ancestors 'none'",
  });
  res.end(file);
});
server.listen(0,'127.0.0.1',()=>console.log('Чатограф · http://127.0.0.1:'+server.address().port+'/'));
