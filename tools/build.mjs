// content/articles/*.md  →  data/articles.js (사이트가 읽는 파일) 로 변환합니다.
// 사용법: node tools/build.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'content', 'articles');
const topics = JSON.parse(readFileSync(join(root, 'content', 'topics.json'), 'utf8'));
const { min, max } = topics.targetChars || { min: 3000, max: 3500 };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');

// 어휘가 본문에 처음 나오는 자리를 표시합니다(한글은 태그·속성에 없으므로 안전).
function highlight(html, vocab) {
  let out = html;
  for (const v of vocab) {
    const i = out.indexOf(v.word);
    if (i >= 0) out = out.slice(0, i) + '<mark class="vw">' + v.word + '</mark>' + out.slice(i + v.word.length);
  }
  return out;
}

function parse(file) {
  const raw = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: 머리말(---)이 없습니다`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const k of ['title', 'date', 'category', 'summary'])
    if (!meta[k]) throw new Error(`${file}: 머리말에 ${k}가 없습니다`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error(`${file}: date 형식은 YYYY-MM-DD`);
  if (file.replace(/\.md$/, '') !== meta.date) throw new Error(`${file}: 파일명과 date가 다릅니다`);

  let body = m[2].trim();
  // 맨 끝의 '## 참고한 자료' 구역: "- 제목 | https://주소" 형식. 본문 글자 수에서는 제외.
  const sources = [];
  const sm = body.match(/\n+## 참고한 자료\s*\n([\s\S]*)$/);
  if (sm) {
    body = body.slice(0, sm.index).trim();
    for (const line of sm[1].split('\n')) {
      const x = line.match(/^- (.+?)\s*\|\s*(https?:\/\/\S+)\s*$/);
      if (x) sources.push({ title: x[1].trim(), url: x[2] });
      else if (line.trim()) throw new Error(`${file}: 참고 자료 형식 오류 → "- 제목 | https://주소": ${line}`);
    }
  }
  // '## 오늘의 어휘' 구역: "- 단어 | 뜻풀이" 형식. 본문에 실제로 쓰인 단어여야 하며, 글자 수에서는 제외.
  const vocab = [];
  const vm = body.match(/\n+## 오늘의 어휘\s*\n([\s\S]*)$/);
  if (vm) {
    body = body.slice(0, vm.index).trim();
    for (const line of vm[1].split('\n')) {
      const x = line.match(/^- (.+?)\s*\|\s*(.+?)\s*$/);
      if (x) vocab.push({ word: x[1].trim(), meaning: x[2].trim() });
      else if (line.trim()) throw new Error(`${file}: 어휘 형식 오류 → "- 단어 | 뜻풀이": ${line}`);
    }
    for (const v of vocab)
      if (!body.includes(v.word)) console.warn(`⚠ ${file}: 어휘 '${v.word}'가 본문에 나오지 않습니다(본문에 자연스럽게 써야 합니다)`);
  }
  const html = [];
  let list = null;
  const flush = () => { if (list) { html.push(`<ul>${list.join('')}</ul>`); list = null; } };
  for (const block of body.split(/\n{2,}/)) {
    const lines = block.split('\n');
    if (lines.every((l) => /^- /.test(l))) {
      flush();
      html.push(`<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`);
    } else if (/^## /.test(block)) {
      html.push(`<h2>${inline(block.slice(3))}</h2>`);
    } else if (/^> /.test(block)) {
      html.push(`<blockquote>${inline(lines.map((l) => l.replace(/^> ?/, '')).join(' '))}</blockquote>`);
    } else {
      html.push(`<p>${inline(lines.join(' '))}</p>`);
    }
  }
  const plain = body.replace(/^## /gm, '').replace(/^- /gm, '').replace(/^> ?/gm, '').replace(/\*/g, '').replace(/\n+/g, '');
  const chars = [...plain].length;
  return {
    id: meta.date,
    date: meta.date,
    title: meta.title,
    category: meta.category,
    topic: meta.topic || meta.title,
    summary: meta.summary,
    sources,
    vocab,
    chars,
    minutes: Math.max(1, Math.round(chars / 330)),
    html: highlight(html.join('\n'), vocab),
  };
}

const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort();
const articles = files.map(parse).sort((a, b) => b.date.localeCompare(a.date));

let warn = 0;
for (const a of articles) {
  const bad = a.chars < min || a.chars > max;
  if (bad) warn++;
  console.log(`${a.date}  ${a.category}  ${a.chars}자 ${bad ? '⚠ 분량 범위(' + min + '~' + max + ') 벗어남' : 'OK'}  ${a.title}${a.sources.length ? '  [출처 ' + a.sources.length + '건]' : '  [출처 없음]'}${a.vocab.length ? '  [어휘 ' + a.vocab.length + '개]' : '  [어휘 없음]'}`);
}

// 최신 글의 출처 수 확인(이전에 게시한 글은 검사하지 않음)
const need = topics.minSources || 0;
const latest = articles[0];
if (latest && latest.date >= '2026-12-25' && latest.sources.length < need)
  console.warn(`⚠ ${latest.date}: 참고 자료가 ${latest.sources.length}건입니다(기준 ${need}건 이상). 관련 문서를 더 열어 읽고 추가한 뒤 다시 빌드하세요. 열 수 있는 자료가 정말 없으면 지어내지 말고 그대로 게시한 뒤 보고에 적습니다.`);

// 최신 글의 어휘가 이전 글과 겹치는지 확인
if (latest && latest.date >= '2026-12-25') {
  const used = new Set(articles.slice(1).flatMap((a) => a.vocab.map((v) => v.word)));
  for (const v of latest.vocab)
    if (used.has(v.word))
      console.warn(`⚠ ${latest.date}: 어휘 '${v.word}'는 이전 글에서 이미 다뤘습니다. 다른 단어로 바꾼 뒤 다시 빌드하세요.`);
}

mkdirSync(join(root, 'data'), { recursive: true });
const meta = articles.map(({ html, ...rest }) => rest);
writeFileSync(
  join(root, 'data', 'articles.js'),
  `// 자동 생성 파일입니다. 직접 고치지 말고 content/articles/*.md 를 고친 뒤 node tools/build.mjs 를 실행하세요.\nwindow.ARTICLES = ${JSON.stringify(articles)};\n`
);
writeFileSync(join(root, 'data', 'index.json'), JSON.stringify(meta, null, 1));
console.log(`\n총 ${articles.length}편 → data/articles.js` + (warn ? `  (분량 경고 ${warn}건)` : ''));
process.exit(0);
