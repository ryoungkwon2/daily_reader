// 로컬 서버: PC에서는 http://localhost:8080, 같은 와이파이의 휴대폰에서는 아래에 표시되는 주소로 접속합니다.
// 사용법: node tools/serve.mjs [포트]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { dirname, join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || process.env.PORT || 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.ico': 'image/x-icon',
};
// 사이트 공개에 필요한 파일만 내보냄(작성 도구·원고·설정 파일은 노출하지 않음)
const allowed = (rel) => /^(index\.html|style\.css|app\.js|icon\.svg|icon-(180|192|512)\.png|manifest\.webmanifest|data\/articles\.js)$/.test(rel);

createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const rel = normalize(p).replace(/^[\\/]+/, '').split(sep).join('/');
    if (!allowed(rel)) { res.writeHead(404).end('Not found'); return; }
    const file = join(root, rel);
    await stat(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(file));
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, '0.0.0.0', () => {
  console.log(`\n오늘의 읽기 서버 실행 중`);
  console.log(`  PC      : http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces()))
    for (const n of list || []) if (n.family === 'IPv4' && !n.internal) console.log(`  휴대폰  : http://${n.address}:${port}   (같은 와이파이일 때)`);
  console.log('\n종료하려면 Ctrl+C');
});
