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

// '## 생각해 볼 문제' 구역. 문제마다 빈 줄로 구분:
//   Q: [이해] 질문 / - 오답 / * 정답 / 해설: 설명      마지막 덩어리: "열린 질문: ..."
function parseQuiz(file, date, text) {
  const quiz = [];
  let think = '';
  for (const block of text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)) {
    if (block.startsWith('열린 질문:')) { think = block.slice(6).trim(); continue; }
    const q = { type: '', question: '', choices: [], answer: -1, explain: '' };
    let right = 0;
    for (const line of block.split('\n')) {
      let x;
      if ((x = line.match(/^Q:\s*(?:\[(.+?)\]\s*)?(.+)$/))) { q.type = x[1] || ''; q.question = x[2].trim(); }
      else if ((x = line.match(/^([-*]) (.+)$/))) { if (x[1] === '*') { q.answer = q.choices.length; right++; } q.choices.push(x[2].trim()); }
      else if ((x = line.match(/^해설:\s*(.+)$/))) q.explain = x[1].trim();
      else throw new Error(`${file}: 문제 형식 오류: ${line}`);
    }
    if (!q.question || q.choices.length !== 4 || right !== 1 || !q.explain)
      throw new Error(`${file}: 문제마다 'Q:' 1줄, 보기 4개('- ' 3개와 정답 '* ' 1개), '해설:' 1줄이 필요합니다 → ${q.question || block}`);
    // 정답 위치가 한쪽에 몰리지 않도록 날짜·문항 번호로 보기 순서를 섞습니다(빌드할 때마다 같은 결과).
    let seed = [...`${date}#${quiz.length}`].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = (seed >>> 16) % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    quiz.push({ ...q, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer) });
  }
  return { quiz, think };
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
  // 본문 뒤의 부록 구역(문제·어휘·참고 자료)은 순서와 관계없이 떼어 내며, 본문 글자 수에서 제외.
  const parts = body.split(/\n+## (생각해 볼 문제|오늘의 어휘|참고한 자료)[ \t]*(?=\n|$)/);
  body = parts[0].trim();
  const extra = {};
  for (let i = 1; i < parts.length; i += 2) extra[parts[i]] = parts[i + 1].trim();
  const sources = [];
  for (const line of (extra['참고한 자료'] || '').split('\n')) {
    const x = line.match(/^- (.+?)\s*\|\s*(https?:\/\/\S+)\s*$/);
    if (x) sources.push({ title: x[1].trim(), url: x[2] });
    else if (line.trim()) throw new Error(`${file}: 참고 자료 형식 오류 → "- 제목 | https://주소": ${line}`);
  }
  const { quiz, think } = parseQuiz(file, meta.date, extra['생각해 볼 문제'] || '');
  // '## 오늘의 어휘' 구역: "- 단어 | 뜻풀이" 형식. 본문에 실제로 쓰인 단어여야 함.
  const vocab = [];
  for (const line of (extra['오늘의 어휘'] || '').split('\n')) {
    const x = line.match(/^- (.+?)\s*\|\s*(.+?)\s*$/);
    if (x) vocab.push({ word: x[1].trim(), meaning: x[2].trim() });
    else if (line.trim()) throw new Error(`${file}: 어휘 형식 오류 → "- 단어 | 뜻풀이": ${line}`);
  }
  for (const v of vocab)
    if (!body.includes(v.word)) console.warn(`⚠ ${file}: 어휘 '${v.word}'가 본문에 나오지 않습니다(본문에 자연스럽게 써야 합니다)`);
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
    quiz,
    think,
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
  console.log(`${a.date}  ${a.category}  ${a.chars}자 ${bad ? '⚠ 분량 범위(' + min + '~' + max + ') 벗어남' : 'OK'}  ${a.title}${a.sources.length ? '  [출처 ' + a.sources.length + '건]' : '  [출처 없음]'}${a.vocab.length ? '  [어휘 ' + a.vocab.length + '개]' : '  [어휘 없음]'}${a.quiz.length ? '  [문제 ' + a.quiz.length + '개]' : ''}`);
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

// 최신 글의 문제 구성 확인
if (latest && latest.date >= '2026-12-25' && (latest.quiz.length !== 5 || !latest.think))
  console.warn(`⚠ ${latest.date}: '## 생각해 볼 문제'에는 객관식 5문항과 '열린 질문:' 1개가 필요합니다(현재 ${latest.quiz.length}문항, 열린 질문 ${latest.think ? '있음' : '없음'}). 추가한 뒤 다시 빌드하세요.`);

mkdirSync(join(root, 'data'), { recursive: true });
const meta = articles.map(({ html, quiz, think, ...rest }) => rest);
writeFileSync(
  join(root, 'data', 'articles.js'),
  `// 자동 생성 파일입니다. 직접 고치지 말고 content/articles/*.md 를 고친 뒤 node tools/build.mjs 를 실행하세요.\nwindow.ARTICLES = ${JSON.stringify(articles)};\n`
);
writeFileSync(join(root, 'data', 'index.json'), JSON.stringify(meta, null, 1));
console.log(`\n총 ${articles.length}편 → data/articles.js` + (warn ? `  (분량 경고 ${warn}건)` : ''));
process.exit(0);
