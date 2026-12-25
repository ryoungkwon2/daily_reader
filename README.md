# 오늘의 읽기 (daily-reader)

하루 1편, 약 10분 분량의 한국어 읽을거리 사이트. 서버·계정·외부 서비스 없이 동작하는 정적 사이트입니다.

## 여는 방법
- **PC**: `node tools/serve.mjs` 실행 후 http://localhost:8080 (서버 없이 `index.html`을 더블클릭해도 열리지만, 기록은 주소별로 따로 저장되므로 한 가지 방법만 쓰세요.)
- **휴대폰**: PC와 같은 와이파이에서, 서버 실행 시 표시되는 `http://192.168.x.x:8080` 주소로 접속. PC가 켜져 있어야 합니다. 외부(LTE)에서 보려면 호스팅이 필요합니다(아래 '한계').
- 홈 화면에 추가하면 앱처럼 열립니다(manifest 포함).

## 구성
| 위치 | 역할 |
|---|---|
| `content/topics.json` | **주제 목록(여기만 고치면 방향이 바뀜)** |
| `content/articles/YYYY-MM-DD.md` | 글 원고 |
| `tools/build.mjs` | 원고 → `data/articles.js` 변환, 분량(3,000~3,500자) 검사 |
| `tools/next-topic.mjs` | 오늘 쓸 분야·주제 결정(분야 순환, 연속 중복 없음) |
| `tools/serve.mjs` | 로컬 서버 |
| `tools/notify.mjs`, `notify.config.json` | 아침 알림(ntfy), 기본은 꺼짐 |

## 주제 바꾸는 법
`content/topics.json`의 `categories`(순환 순서와 분야), 각 분야의 `topics`, `avoid`(금지 소재), `style`(문체)을 고치면 다음 날 글부터 반영됩니다. 이미 쓴 글은 바뀌지 않습니다.

## 매일 새 글
Claude 예약 작업 `daily-reader-new-article`이 매일 06:30경(최대 15분 지연) 실행되어 글을 쓰고 빌드합니다. **Claude 데스크톱 앱이 켜져 있고 PC가 깨어 있어야** 합니다. 꺼져 있었다면 다음 실행 때 보충됩니다. 수동 실행: 앱의 '예약됨'에서 지금 실행. 오늘 글이 없으면 사이트는 가장 최근 글을 안내문과 함께 보여 줍니다.

## 글 작성 방식
예약 작업이 웹에서 자유 이용 가능한 자료(위키백과, 공공기관 자료 등) 2~3개를 읽고 **새 문장으로 재구성**해 쓰며, 글 끝에 `## 참고한 자료` 구역(`- 제목 | https://주소`)을 붙입니다. 화면에는 "참고한 자료" 상자로 표시됩니다. 자료를 못 찾은 날은 출처 없이 확실한 내용만 씁니다.

**어휘 학습**: 글마다 본문에 중급 이상 단어 3개를 자연스럽게 넣고, 글 끝에 `## 오늘의 어휘` 구역(`- 단어 | 뜻풀이`)을 붙입니다. 본문에서는 해당 단어가 굵게 밑줄로 표시되고, 글 끝에 "오늘의 어휘" 상자로 뜻이 나옵니다. 단어가 본문에 없거나 이전 글에서 이미 다룬 단어면 `node tools/build.mjs`가 경고합니다. 지난 단어는 `어휘` 탭(어휘장)에 모이며, 단어를 누르면 뜻이 보입니다. 본문의 밑줄 친 단어를 누르면 그 자리에서 뜻이 펼쳐지고, 다시 누르면 닫힙니다.

**생각해 볼 문제**: 어휘 구역 앞에 `## 생각해 볼 문제` 구역을 두면 글 아래에 객관식 5문항(이해 2, 적용 2, 어휘 1)과 열린 질문 1개가 나옵니다. 작성 형식은 `content/topics.json`의 `style`에 있고, 형식이 틀리면 빌드가 멈추며 최신 글에 문제가 없으면 경고합니다. 보기 순서는 빌드할 때 섞입니다. 고른 답은 저장하지 않습니다.

## 알림 (모바일, 매일 08:00)
선택: **ntfy** (계정 불필요, 휴대폰 앱 설치).
- Claude 앱 푸시는 'Remote Control 연결 중일 때 작업 완료를 알리는' 용도라 정시 알림을 보장하지 못해 제외했습니다.
1. 휴대폰에 ntfy 앱 설치 후, 추측하기 어려운 토픽(예: `read-9f3k2x7q`)을 구독.
2. `notify.config.json`의 `topic`에 같은 값을, `siteUrl`에 접속 주소를 입력.
3. `node tools/notify.mjs --test`로 시험 → PowerShell에서 `tools\setup-notify.ps1` 실행하면 매일 08:00 작업이 등록됩니다.
전송 내용은 글 제목과 주소뿐이며 개인정보는 보내지 않습니다. 토픽 이름을 아는 사람은 누구나 구독할 수 있으니 길게 만드세요.

## 기록 동기화와 한계
- 기록은 각 기기 브라우저(localStorage)에 저장됩니다. 기기 간 자동 동기화는 서버가 필요해서 제외했습니다.
- 대안: 기록 탭의 **동기화 코드**를 복사해 다른 기기에서 [가져오기]. 두 기록을 합치며 삭제는 없습니다. 가끔 수동으로 해야 합니다.
- 브라우저 데이터를 지우면 기록이 사라지므로 코드를 보관해 두세요.
- 연속 일수는 '읽기 완료를 누른 날' 기준이며 기기의 현지 날짜를 씁니다.

## GitHub Pages로 공개하기 (어디서나 접속)
준비물은 모두 들어 있습니다(`.github/workflows/pages.yml`, `.gitignore`). 본인 GitHub 계정 로그인이 필요해 직접 한 번만 해 주세요.
1. GitHub에서 새 저장소 생성(예: `daily-reader`). 무료 Pages는 **공개(Public) 저장소**여야 하며, 글 내용이 공개됩니다.
2. 저장소 Settings → Pages → Source를 **GitHub Actions**로 설정.
3. 개인정보 보호: 커밋 이메일을 GitHub의 noreply 주소로 설정하세요(GitHub Settings → Emails에서 확인).
```powershell
cd <daily-reader 폴더 경로>
git init -b main
git config user.name "본인 GitHub 아이디"
git config user.email "아이디@users.noreply.github.com"
git add .
git commit -m "first publish"
git remote add origin https://github.com/아이디/daily-reader.git
git push -u origin main
```
4. 주소는 `https://아이디.github.io/daily-reader/`. 이 주소를 `notify.config.json`의 `siteUrl`에 넣으세요.
5. 매일 자동 게시: push가 일어나야 반영되므로, 위 설정을 마친 뒤 Claude에게 "예약 작업 끝에 git commit/push 추가"를 요청하면 됩니다. (`notify.config.json`은 `.gitignore`로 제외되어 올라가지 않습니다.)
주의: 사이트 주소와 기록(localStorage)은 주소별로 따로 저장되므로, 공개 후에는 PC·폰 모두 그 주소만 쓰세요.
