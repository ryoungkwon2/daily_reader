// 아침 알림 보내기 (ntfy). notify.config.json 의 topic 이 비어 있으면 아무것도 보내지 않습니다.
// 사용법: node tools/notify.mjs [--test]
// 보내는 내용: 오늘 글 제목 + 사이트 주소뿐. 이름·이메일 등 개인정보는 포함하지 않습니다.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfgPath = join(root, 'notify.config.json');
const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
if (!cfg.topic) { console.log('notify.config.json 의 topic 이 비어 있어 알림을 보내지 않았습니다.'); process.exit(0); }

const src = readFileSync(join(root, 'data', 'articles.js'), 'utf8');
const articles = JSON.parse(src.slice(src.indexOf('[')).replace(/;\s*$/, ''));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const a = articles.find((x) => x.date <= today) || articles[0];
const test = process.argv.includes('--test');

const res = await fetch(`${cfg.server || 'https://ntfy.sh'}/${encodeURIComponent(cfg.topic)}`, {
  method: 'POST',
  headers: {
    Title: test ? 'Test' : 'Daily Reading',
    Tags: 'books',
    ...(cfg.siteUrl ? { Click: cfg.siteUrl } : {}),
  },
  body: test ? '알림 연결 테스트입니다.' : `오늘의 글: ${a.title} (약 ${a.minutes}분)`,
});
console.log(res.ok ? '알림을 보냈습니다.' : `실패: HTTP ${res.status}`);
process.exit(res.ok ? 0 : 1);
