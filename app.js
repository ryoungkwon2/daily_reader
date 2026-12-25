(function () {
  'use strict';

  var ARTICLES = (window.ARTICLES || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
  var $app = document.getElementById('app');
  var $progress = document.querySelector('#progress i');
  var $pill = document.getElementById('pill');
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------- 날짜 도우미 (기기의 현지 시간 기준) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
  function todayStr() { return fmt(new Date()); }
  function longDate(s) { var d = parse(s); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; }
  function shortDate(s) { var d = parse(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 저장소: 기록 ---------- */
  // days: { '2026-12-21': ['2026-12-21', ...] }  (읽은 날짜 → 그날 완료한 글 id 목록)
  var KEY = 'dr.records.v1';
  function loadRec() {
    try { var r = JSON.parse(localStorage.getItem(KEY)); if (r && r.days) return r; } catch (e) {}
    return { days: {} };
  }
  var rec = loadRec();
  function saveRec() { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} }
  function readIds() {
    var set = {};
    Object.keys(rec.days).forEach(function (d) { rec.days[d].forEach(function (id) { set[id] = d; }); });
    return set;
  }
  function readDates() { return Object.keys(rec.days).filter(function (d) { return rec.days[d].length; }).sort(); }
  function currentStreak() {
    var set = {}; readDates().forEach(function (d) { set[d] = 1; });
    var t = todayStr(), cur = set[t] ? t : addDays(t, -1), n = 0;
    while (set[cur]) { n++; cur = addDays(cur, -1); }
    return n;
  }
  function longestStreak() {
    var ds = readDates(), best = 0, run = 0, prev = null;
    ds.forEach(function (d) { run = (prev && addDays(prev, 1) === d) ? run + 1 : 1; if (run > best) best = run; prev = d; });
    return best;
  }
  function markRead(id) {
    var t = todayStr();
    var firstToday = !(rec.days[t] && rec.days[t].length);
    var had = readIds()[id];
    rec.days[t] = rec.days[t] || [];
    if (!had) rec.days[t].push(id);
    saveRec();
    return { firstToday: firstToday, newArticle: !had };
  }

  /* ---------- 저장소: 설정 ---------- */
  var SIZES = [16, 18, 20, 22, 24, 27, 30];
  var SIZE_NAMES = ['아주 작게', '작게', '보통', '크게', '더 크게', '아주 크게', '최대'];
  function loadSet() { try { return JSON.parse(localStorage.getItem('dr.settings') || '{}'); } catch (e) { return {}; } }
  var settings = loadSet();
  function saveSet() { try { localStorage.setItem('dr.settings', JSON.stringify(settings)); } catch (e) {} }
  function currentSize() { return settings.size || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 20; }
  function sizeIndex() {
    var cur = currentSize(), best = 0;
    SIZES.forEach(function (s, i) { if (Math.abs(s - cur) < Math.abs(SIZES[best] - cur)) best = i; });
    return best;
  }
  function applySettings() {
    var r = document.documentElement;
    if (settings.theme && settings.theme !== 'auto') r.setAttribute('data-theme', settings.theme); else r.removeAttribute('data-theme');
    if (settings.font === 'serif') r.setAttribute('data-font', 'serif'); else r.removeAttribute('data-font');
    if (settings.size) r.style.setProperty('--fs', settings.size + 'px'); else r.style.removeProperty('--fs');
    var dark = settings.theme === 'dark' || ((!settings.theme || settings.theme === 'auto') && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#17181a' : '#fbf8f2';
  }
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(applySettings);
  }

  /* ---------- 응원 문구 ---------- */
  function cheer(n, comeback) {
    if (n === 1) return comeback ? '다시 시작했어요. 멈췄다가 돌아오는 것도 습관의 일부예요.' : '첫 걸음을 뗐어요. 내일도 만나요!';
    if (n === 2) return '이틀째예요. 좋은 시작이에요.';
    if (n === 3) return '사흘 연속! 습관의 싹이 보이기 시작해요.';
    if (n < 7) return '꾸준함이 차곡차곡 쌓이고 있어요.';
    if (n === 7) return '일주일을 꽉 채웠어요. 정말 대단해요!';
    if (n < 14) return '읽는 리듬이 자리 잡고 있어요.';
    if (n === 14) return '2주 연속! 이제 습관이라 불러도 좋아요.';
    if (n < 21) return '하루 10분이 점점 자연스러워지고 있어요.';
    if (n === 21) return '3주 연속! 하루 10분이 생활이 되었어요.';
    if (n < 30) return '한 달이 눈앞이에요. 이 기세 그대로 가요.';
    if (n === 30) return '한 달 연속! 정말 멋진 기록이에요.';
    if (n < 100) return '이제 읽는 사람이 되셨네요. 이 흐름을 이어 가요.';
    if (n === 100) return '100일 연속! 박수를 보냅니다.';
    if (n < 365) return '놀라운 꾸준함이에요. 정말 존경스러워요.';
    if (n === 365) return '1년 연속 읽기! 대단한 기록입니다.';
    return '당신의 꾸준함에 박수를 보냅니다.';
  }

  /* ---------- 화면 조각 ---------- */
  function todayArticle() {
    var t = todayStr();
    for (var i = 0; i < ARTICLES.length; i++) if (ARTICLES[i].date <= t) return ARTICLES[i];
    return ARTICLES[ARTICLES.length - 1] || null;
  }
  function byDate(d) { for (var i = 0; i < ARTICLES.length; i++) if (ARTICLES[i].date === d) return ARTICLES[i]; return null; }
  function setTab(name) {
    document.querySelectorAll('#tabs a').forEach(function (a) {
      if (a.dataset.tab === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  function doneBoxHTML(a) {
    var done = !!readIds()[a.id];
    if (!done) {
      return '<section class="done-box" id="doneBox" aria-label="읽기 완료"><h3>끝까지 읽으셨나요?</h3><p>버튼을 누르면 오늘의 읽기가 기록됩니다.</p>' +
        '<button class="btn primary" id="doneBtn" type="button">✓ 읽기 완료</button></section>';
    }
    return doneDoneHTML(false);
  }
  function doneDoneHTML(justNow, info) {
    var n = currentStreak();
    var comeback = !!(info && info.comeback);
    var head = n + '일 연속 읽기 완료!';
    var sub = '';
    if (justNow && info && !info.firstToday) sub = '오늘은 이미 기록되어 있어요. 글 수만 늘었어요.';
    return '<section class="done-box is-done" id="doneBox" aria-label="읽기 완료" role="status"><p class="big">' + esc(head) + '</p>' +
      '<p class="msg">' + esc(cheer(n, comeback)) + '</p>' + (sub ? '<p class="small">' + esc(sub) + '</p>' : '') +
      '<p class="small">총 ' + Object.keys(readIds()).length + '편 읽음 · 최장 ' + longestStreak() + '일 연속</p></section>';
  }

  // 뜻풀이에 '예:'가 있으면 예문을 다음 줄에 따로 보여 줍니다.
  function meaningHTML(m) {
    var i = m.indexOf(' 예:');
    return i < 0 ? esc(m) : esc(m.slice(0, i)) + '<span class="ex">' + esc(m.slice(i + 1)) + '</span>';
  }

  function vocabHTML(a) {
    if (!a.vocab || !a.vocab.length) return '';
    return '<aside class="vocab" aria-label="오늘의 어휘"><h2>오늘의 어휘</h2><p>본문의 밑줄 친 단어를 누르면 그 자리에서 뜻을 볼 수 있어요. 오늘 한 번 직접 써 보세요.</p><dl>' +
      a.vocab.map(function (v) { return '<dt>' + esc(v.word) + '</dt><dd>' + meaningHTML(v.meaning) + '</dd>'; }).join('') + '</dl></aside>';
  }

  function quizHTML(a) {
    if (!a.quiz || !a.quiz.length) return '';
    return '<section class="quiz" aria-label="생각해 볼 문제"><h2>생각해 볼 문제</h2><p class="hint">보기를 누르면 정답과 해설이 나옵니다. 풀지 않아도 읽기 완료는 할 수 있어요.</p>' +
      a.quiz.map(function (q, i) {
        return '<div class="q" data-q="' + i + '"><p class="qt">' + (q.type ? '<span class="chip">' + esc(q.type) + '</span> ' : '') + (i + 1) + '. ' + esc(q.question) + '</p>' +
          q.choices.map(function (c, j) { return '<button type="button" class="choice" data-c="' + j + '">' + esc(c) + '</button>'; }).join('') +
          '<div class="explain" aria-live="polite"></div></div>';
      }).join('') +
      '<p class="score" role="status"></p>' +
      (a.think ? '<div class="think"><b>더 생각해 보기</b><p>' + esc(a.think) + '</p></div>' : '') + '</section>';
  }
  function bindQuiz(a) {
    var solved = 0, right = 0;
    $app.querySelectorAll('.quiz .q').forEach(function (box) {
      var q = a.quiz[+box.dataset.q];
      var buttons = box.querySelectorAll('.choice');
      buttons.forEach(function (b) {
        b.addEventListener('click', function () {
          if (box.classList.contains('solved')) return;
          box.classList.add('solved');
          var ok = +b.dataset.c === q.answer;
          solved++; if (ok) right++;
          buttons.forEach(function (x) {
            x.setAttribute('aria-disabled', 'true');
            if (+x.dataset.c === q.answer) { x.classList.add('right'); x.insertAdjacentHTML('beforeend', '<span class="mk">✓ 정답</span>'); }
          });
          if (!ok) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<span class="mk">✕ 내 선택</span>'); }
          box.querySelector('.explain').innerHTML = '<b>' + (ok ? '맞았어요.' : '아쉬워요.') + '</b> ' + esc(q.explain);
          if (solved === a.quiz.length) $app.querySelector('.quiz .score').textContent = a.quiz.length + '문제 중 ' + right + '문제를 맞혔어요.';
        });
      });
    });
  }

  /* ---------- 본문 단어 뜻 펼치기 ---------- */
  function closeWordPops() {
    document.querySelectorAll('.vpop').forEach(function (p) { p.remove(); });
    document.querySelectorAll('mark.vw[aria-expanded="true"]').forEach(function (m) { m.setAttribute('aria-expanded', 'false'); });
  }
  function bindWords(a) {
    var body = document.getElementById('body');
    body.querySelectorAll('mark.vw').forEach(function (mark) {
      var word = mark.textContent;
      var v = (a.vocab || []).filter(function (x) { return x.word === word; })[0];
      if (!v) return;
      mark.setAttribute('role', 'button');
      mark.setAttribute('tabindex', '0');
      mark.setAttribute('aria-expanded', 'false');
      var pop = null;
      function toggle() {
        var open = mark.getAttribute('aria-expanded') === 'true';
        closeWordPops();
        if (open) return;
        pop = document.createElement('div');
        pop.className = 'vpop';
        pop.setAttribute('role', 'status');
        pop.innerHTML = '<b>' + esc(v.word) + '</b> ' + meaningHTML(v.meaning);
        pop.style.top = (mark.getBoundingClientRect().bottom - body.getBoundingClientRect().top + 6) + 'px';
        pop.addEventListener('click', toggle);
        body.appendChild(pop);
        mark.setAttribute('aria-expanded', 'true');
      }
      mark.addEventListener('click', toggle);
      mark.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
  }
  var lastWidth = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth !== lastWidth) { lastWidth = window.innerWidth; closeWordPops(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeWordPops(); });

  function sourcesHTML(a) {
    if (!a.sources || !a.sources.length) return '';
    return '<aside class="sources" aria-label="참고한 자료"><h2>참고한 자료</h2><p>아래 자료를 바탕으로 새로 정리한 글입니다. 더 깊이 알고 싶다면 원문을 확인해 보세요.</p><ul>' +
      a.sources.map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + '</a></li>'; }).join('') + '</ul></aside>';
  }

  /* ---------- 라우트: 글 ---------- */
  function renderArticle(a, opts) {
    opts = opts || {};
    setTab(opts.tab || 'today');
    if (!a) {
      $app.innerHTML = '<p class="empty">아직 올라온 글이 없습니다.</p>';
      return;
    }
    var idx = ARTICLES.indexOf(a);
    var newer = ARTICLES[idx - 1], older = ARTICLES[idx + 1];
    var t = todayStr();
    var stale = opts.isToday && a.date < t;
    var s = currentStreak();
    var html = '';
    if (opts.isToday) {
      html += '<div class="streak-strip" aria-label="요약">' +
        '<div class="stat"><b>' + s + '일</b><span>연속 읽기</span></div>' +
        '<div class="stat"><b>' + Object.keys(readIds()).length + '편</b><span>읽은 글</span></div>' +
        '<div class="stat"><b>' + (rec.days[t] && rec.days[t].length ? '완료' : '대기') + '</b><span>오늘 읽기</span></div></div>';
    }
    html += '<article class="article" id="article">' +
      (stale ? '<p class="notice">오늘 글이 아직 올라오지 않아 가장 최근 글을 보여 드려요.</p>' : '') +
      '<div class="meta"><span class="chip">' + esc(a.category) + '</span><span>' + esc(longDate(a.date)) + '</span><span>약 ' + a.minutes + '분</span></div>' +
      '<h1>' + esc(a.title) + '</h1><p class="lead">' + esc(a.summary) + '</p>' +
      '<div class="body" id="body">' + a.html + '</div>' +
      quizHTML(a) + vocabHTML(a) + sourcesHTML(a) + '<div id="doneWrap">' + doneBoxHTML(a) + '</div>' +
      '<nav class="pager" aria-label="이전 다음 글">' +
      (older ? '<a href="#/a/' + older.date + '"><small>← 이전 글</small>' + esc(older.title) + '</a>' : '<span class="gap"></span>') +
      (newer ? '<a href="#/a/' + newer.date + '"><small>다음 글 →</small>' + esc(newer.title) + '</a>' : '<span class="gap"></span>') +
      '</nav></article>';
    $app.innerHTML = html;
    document.title = a.title + ' · 오늘의 읽기';
    window.scrollTo(0, 0);
    bindWords(a);
    bindQuiz(a);

    var btn = document.getElementById('doneBtn');
    if (btn) btn.addEventListener('click', function () {
      var hadStreak = longestStreak() > 0 && currentStreak() === 0;
      var info = markRead(a.id);
      info.comeback = hadStreak;
      document.getElementById('doneWrap').innerHTML = doneDoneHTML(true, info);
      document.getElementById('doneBox').scrollIntoView({ block: 'center', behavior: 'smooth' });
      var stats = document.querySelectorAll('.streak-strip .stat b');
      if (stats.length === 3) { stats[0].textContent = currentStreak() + '일'; stats[1].textContent = Object.keys(readIds()).length + '편'; stats[2].textContent = '완료'; }
    });
    startProgress();
  }

  /* ---------- 읽기 진행률 ---------- */
  var progressOn = false, ticking = false, currentMinutes = 10;
  function startProgress() {
    var a = ARTICLES.filter(function (x) { return location.hash.indexOf(x.date) >= 0; })[0] || todayArticle();
    currentMinutes = a ? a.minutes : 10;
    progressOn = true;
    $pill.hidden = false;
    updateProgress();
  }
  function stopProgress() { progressOn = false; $progress.style.width = '0'; $pill.hidden = true; }
  function updateProgress() {
    ticking = false;
    if (!progressOn) return;
    var el = document.getElementById('body');
    if (!el) return;
    var r = el.getBoundingClientRect();
    var total = r.height - window.innerHeight * 0.6;
    var p = total <= 0 ? 1 : Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.1) / total));
    $progress.style.width = (p * 100).toFixed(1) + '%';
    var left = Math.max(0, Math.ceil(currentMinutes * (1 - p)));
    $pill.textContent = p >= 0.995 ? '다 읽었어요 ✓' : Math.round(p * 100) + '% · 약 ' + left + '분 남음';
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); } }, { passive: true });
  window.addEventListener('resize', updateProgress);

  /* ---------- 라우트: 지난 글 ---------- */
  var filterCat = '';
  function renderArchive() {
    setTab('archive');
    document.title = '지난 글 · 오늘의 읽기';
    var ids = readIds();
    var cats = []; ARTICLES.forEach(function (a) { if (cats.indexOf(a.category) < 0) cats.push(a.category); });
    var items = ARTICLES.filter(function (a) { return !filterCat || a.category === filterCat; });
    var html = '<h1 class="page-title">지난 글</h1><p class="sub">지금까지 올라온 ' + ARTICLES.length + '편입니다. ✓ 표시는 읽기 완료한 글이에요.</p>';
    html += '<div class="filters" role="group" aria-label="분야 선택"><button type="button" data-cat="" aria-pressed="' + (!filterCat) + '">전체</button>' +
      cats.map(function (c) { return '<button type="button" data-cat="' + esc(c) + '" aria-pressed="' + (filterCat === c) + '">' + esc(c) + '</button>'; }).join('') + '</div>';
    html += items.length ? '<ul class="list">' + items.map(function (a) {
      return '<li><a href="#/a/' + a.date + '"><span class="d"><span class="chip">' + esc(a.category) + '</span><span>' + esc(shortDate(a.date)) + '</span><span>약 ' + a.minutes + '분</span>' +
        (ids[a.id] ? '<span class="ok">✓ 읽음</span>' : '') + '</span><span class="t">' + esc(a.title) + '</span></a></li>';
    }).join('') + '</ul>' : '<p class="empty">이 분야의 글은 아직 없어요.</p>';
    $app.innerHTML = html;
    $app.querySelectorAll('.filters button').forEach(function (b) {
      b.addEventListener('click', function () { filterCat = b.dataset.cat; renderArchive(); });
    });
    window.scrollTo(0, 0);
  }

  /* ---------- 라우트: 어휘장 ---------- */
  function renderWords() {
    setTab('words');
    document.title = '어휘장 · 오늘의 읽기';
    var items = [];
    ARTICLES.forEach(function (a) { (a.vocab || []).forEach(function (v) { items.push({ v: v, a: a }); }); });
    var html = '<div class="words"><h1 class="page-title">어휘장</h1><p class="sub">지금까지 나온 ' + items.length + '개입니다. 뜻을 먼저 떠올린 뒤 단어를 눌러 확인해 보세요.</p>';
    html += items.length ? '<ul>' + items.map(function (x) {
      return '<li><details><summary>' + esc(x.v.word) + '</summary><p>' + meaningHTML(x.v.meaning) + '</p>' +
        '<a href="#/a/' + x.a.date + '">' + esc(shortDate(x.a.date)) + ' · ' + esc(x.a.title) + '</a></details></li>';
    }).join('') + '</ul>' : '<p class="empty">아직 모인 단어가 없어요.</p>';
    $app.innerHTML = html + '</div>';
    window.scrollTo(0, 0);
  }

  /* ---------- 라우트: 기록 ---------- */
  var calMonth = null, selDay = null;
  function renderStats() {
    setTab('stats');
    document.title = '기록 · 오늘의 읽기';
    if (!calMonth) { var n = new Date(); calMonth = { y: n.getFullYear(), m: n.getMonth() }; }
    var ids = readIds(), dates = readDates();
    var html = '<h1 class="page-title">나의 읽기 기록</h1>' +
      '<div class="cards"><div class="card"><b>' + currentStreak() + '일</b><span>현재 연속 읽기</span></div>' +
      '<div class="card"><b>' + Object.keys(ids).length + '편</b><span>총 읽은 글</span></div>' +
      '<div class="card"><b>' + longestStreak() + '일</b><span>최장 연속</span></div>' +
      '<div class="card"><b>' + dates.length + '일</b><span>읽은 날</span></div></div>';
    html += '<section class="panel"><h2>달력</h2><div id="cal"></div><div class="day-detail" id="dayDetail" aria-live="polite">날짜를 누르면 그날 읽은 글이 보여요.</div></section>';
    html += '<section class="panel"><h2>최근 읽은 기록</h2>' + recentList(ids) + '</section>';
    html += '<section class="panel sync"><h2>PC와 휴대폰 기록 맞추기</h2>' +
      '<p>이 사이트는 서버를 쓰지 않아서 기록이 각 기기의 브라우저 안에 저장돼요. 기기끼리 맞추려면 아래 <b>동기화 코드</b>를 복사해 다른 기기에 붙여 넣고 [가져오기]를 누르세요. 두 기록이 합쳐지고, 지워지는 기록은 없어요.</p>' +
      '<div class="actions"><button class="btn small primary" id="exp" type="button">내 코드 만들기</button><button class="btn small" id="cp" type="button">복사</button><button class="btn small" id="imp" type="button">가져오기</button></div>' +
      '<textarea id="code" spellcheck="false" aria-label="동기화 코드" placeholder="여기에 코드를 만들거나 붙여 넣으세요"></textarea><p class="toast" id="toast" role="status"></p></section>';
    $app.innerHTML = html;
    drawCal();
    document.getElementById('exp').addEventListener('click', function () { document.getElementById('code').value = exportCode(); toast('코드를 만들었어요. [복사]를 눌러 다른 기기에 붙여 넣으세요.'); });
    document.getElementById('cp').addEventListener('click', function () {
      var ta = document.getElementById('code'); if (!ta.value) ta.value = exportCode();
      ta.select();
      var done = function () { toast('복사했어요.'); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done, function () { document.execCommand('copy'); done(); });
      else { try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했어요. 글자를 길게 눌러 직접 복사해 주세요.', true); } }
    });
    document.getElementById('imp').addEventListener('click', function () {
      var r = importCode(document.getElementById('code').value);
      if (r.ok) { toast('가져왔어요. 새로 합쳐진 읽은 날 ' + r.added + '일.'); setTimeout(renderStats, 900); } else toast(r.msg, true);
    });
    window.scrollTo(0, 0);
  }
  function recentList(ids) {
    var ds = readDates().reverse().slice(0, 7);
    if (!ds.length) return '<p class="empty" style="padding:0">아직 읽은 기록이 없어요. 오늘 글을 읽고 [읽기 완료]를 눌러 보세요.</p>';
    return '<ul class="list">' + ds.map(function (d) {
      return '<li><a href="#/' + (byDate(rec.days[d][0]) ? 'a/' + rec.days[d][0] : 'archive') + '"><span class="d">' + esc(shortDate(d)) + '</span><span class="t">' +
        rec.days[d].map(function (id) { var a = byDate(id); return esc(a ? a.title : id); }).join('<br>') + '</span></a></li>';
    }).join('') + '</ul>';
  }
  function drawCal() {
    var y = calMonth.y, m = calMonth.m, first = new Date(y, m, 1), last = new Date(y, m + 1, 0).getDate();
    var t = todayStr();
    var h = '<div class="cal-head"><button type="button" id="prevM" aria-label="이전 달">‹</button><strong>' + y + '년 ' + (m + 1) + '월</strong><button type="button" id="nextM" aria-label="다음 달">›</button></div><div class="cal" role="grid">';
    WD.forEach(function (w) { h += '<div class="wd" role="columnheader">' + w + '</div>'; });
    for (var i = 0; i < first.getDay(); i++) h += '<div></div>';
    for (var d = 1; d <= last; d++) {
      var s = y + '-' + pad(m + 1) + '-' + pad(d), rd = rec.days[s] && rec.days[s].length;
      h += '<button type="button" class="day' + (rd ? ' read' : '') + (s === t ? ' today' : '') + (s === selDay ? ' sel' : '') + '" data-d="' + s + '" aria-label="' + (m + 1) + '월 ' + d + '일' + (rd ? ', 읽음' : '') + '"' + '>' + d + '</button>';
    }
    h += '</div>';
    document.getElementById('cal').innerHTML = h;
    document.getElementById('prevM').onclick = function () { calMonth = m === 0 ? { y: y - 1, m: 11 } : { y: y, m: m - 1 }; drawCal(); };
    document.getElementById('nextM').onclick = function () { calMonth = m === 11 ? { y: y + 1, m: 0 } : { y: y, m: m + 1 }; drawCal(); };
    document.querySelectorAll('.cal .day').forEach(function (b) {
      b.addEventListener('click', function () {
        selDay = b.dataset.d; var list = rec.days[selDay] || [];
        document.querySelectorAll('.cal .day').forEach(function (x) { x.classList.toggle('sel', x === b); });
        document.getElementById('dayDetail').innerHTML = list.length
          ? esc(shortDate(selDay)) + ' 읽은 글' + list.map(function (id) { var a = byDate(id); return '<a href="#/a/' + esc(id) + '">' + esc(a ? a.title : id) + '</a>'; }).join('')
          : esc(shortDate(selDay)) + '에는 읽은 글이 없어요.';
      });
    });
  }
  function toast(msg, err) { var t = document.getElementById('toast'); if (t) { t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); } }

  /* ---------- 동기화 코드 ---------- */
  function b64e(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  function exportCode() { return 'DR1.' + b64e(JSON.stringify({ d: rec.days })); }
  function importCode(raw) {
    raw = (raw || '').replace(/\s+/g, '');
    if (raw.indexOf('DR1.') !== 0) return { ok: false, msg: '코드가 올바르지 않아요. DR1. 로 시작하는 코드를 붙여 넣어 주세요.' };
    var obj;
    try { obj = JSON.parse(b64d(raw.slice(4))); } catch (e) { return { ok: false, msg: '코드를 읽을 수 없어요. 끝까지 정확히 복사했는지 확인해 주세요.' }; }
    if (!obj || typeof obj.d !== 'object') return { ok: false, msg: '코드 내용이 올바르지 않아요.' };
    var added = 0;
    Object.keys(obj.d).forEach(function (day) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(obj.d[day])) return;
      if (!rec.days[day]) { rec.days[day] = []; added++; }
      obj.d[day].forEach(function (id) { if (typeof id === 'string' && id.length < 40 && rec.days[day].indexOf(id) < 0) rec.days[day].push(id); });
    });
    saveRec();
    return { ok: true, added: added };
  }

  /* ---------- 라우터 ---------- */
  function route() {
    var h = location.hash || '#/';
    stopProgress();
    document.title = '오늘의 읽기';
    var m;
    if ((m = h.match(/^#\/a\/(\d{4}-\d{2}-\d{2})$/))) {
      var a = byDate(m[1]);
      if (a) renderArticle(a, { tab: a === todayArticle() ? 'today' : 'archive' });
      else { setTab('archive'); $app.innerHTML = '<p class="empty">없는 글입니다. <a href="#/archive">지난 글 목록</a>으로 가 보세요.</p>'; }
    } else if (h === '#/archive') renderArchive();
    else if (h === '#/words') renderWords();
    else if (h === '#/stats') renderStats();
    else renderArticle(todayArticle(), { isToday: true, tab: 'today' });
  }
  window.addEventListener('hashchange', route);

  /* ---------- 설정 대화상자 ---------- */
  var dlg = document.getElementById('settings');
  function syncSettingsUI() {
    document.getElementById('sizeOut').textContent = SIZE_NAMES[sizeIndex()];
    document.querySelectorAll('[data-theme-opt]').forEach(function (b) { b.setAttribute('aria-checked', String((settings.theme || 'auto') === b.dataset.themeOpt)); });
    document.querySelectorAll('[data-font-opt]').forEach(function (b) { b.setAttribute('aria-checked', String((settings.font || 'sans') === b.dataset.fontOpt)); });
  }
  document.getElementById('openSettings').addEventListener('click', function () {
    syncSettingsUI();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  function step(delta) {
    var i = Math.min(SIZES.length - 1, Math.max(0, sizeIndex() + delta));
    closeWordPops(); settings.size = SIZES[i]; saveSet(); applySettings(); syncSettingsUI(); updateProgress();
  }
  document.getElementById('sizeDown').addEventListener('click', function () { step(-1); });
  document.getElementById('sizeUp').addEventListener('click', function () { step(1); });
  document.querySelectorAll('[data-theme-opt]').forEach(function (b) {
    b.addEventListener('click', function () { settings.theme = b.dataset.themeOpt; saveSet(); applySettings(); syncSettingsUI(); });
  });
  document.querySelectorAll('[data-font-opt]').forEach(function (b) {
    b.addEventListener('click', function () { closeWordPops(); settings.font = b.dataset.fontOpt; saveSet(); applySettings(); syncSettingsUI(); updateProgress(); });
  });

  applySettings();
  route();
})();
