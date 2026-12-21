// 오늘(또는 지정 날짜) 쓸 분야와 주제를 정합니다.
// 사용법: node tools/next-topic.mjs [YYYY-MM-DD]
// 규칙: 가장 최근 글의 분야 다음 분야로 순환(같은 분야 연속 금지), 그 분야에서 아직 안 쓴 주제를 첫 번째로 선택.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'content', 'articles');
const cfg = JSON.parse(readFileSync(join(root, 'content', 'topics.json'), 'utf8'));
const cats = cfg.categories;

const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const date = process.argv[2] || kst;

const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort();
const arts = files.map((f) => {
  const t = readFileSync(join(dir, f), 'utf8');
  const g = (k) => (t.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim();
  return { date: f.slice(0, 10), title: g('title'), category: g('category'), topic: g('topic') };
});

const exists = arts.find((a) => a.date === date);
const prev = arts.filter((a) => a.date < date).pop();
let idx = prev ? (cats.findIndex((c) => c.name === prev.category) + 1) % cats.length : 0;
if (prev && cats.findIndex((c) => c.name === prev.category) < 0) idx = 0;
const cat = cats[idx];

const usedTopics = new Set(arts.flatMap((a) => [a.topic, a.title]).filter(Boolean));
const pick = cat.topics.find((t) => !usedTopics.has(t));

console.log(JSON.stringify({
  date,
  alreadyExists: !!exists,
  category: cat.name,
  topic: pick || null,
  topicNote: pick ? '목록에서 선택' : '목록이 소진됨: 이 분야에서 최근 글과 겹치지 않는 새 주제를 직접 정할 것',
  recentTitles: arts.slice(-10).map((a) => `${a.date} [${a.category}] ${a.title}`),
  avoid: cfg.avoid,
  style: cfg.style,
  targetChars: cfg.targetChars,
}, null, 2));
