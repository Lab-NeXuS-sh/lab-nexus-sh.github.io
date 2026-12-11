# NEXUS LAB. | 국립공주대학교

Next-generation Energy eXchange & Utilization Systems의 공식 연구실 홈페이지 소스입니다.

## 로컬 미리보기

Node.js가 설치된 환경에서 저장소 루트에서 실행합니다. 패키지 설치는 필요 없습니다.

```sh
node scripts/build.mjs
node scripts/serve.mjs
```

브라우저에서 [로컬 미리보기](http://127.0.0.1:4173/)를 엽니다. 서버를 종료할 때는 터미널에서 Ctrl+C를 누릅니다. 다른 포트가 필요하면 `node scripts/serve.mjs 4174`처럼 번호를 지정합니다.

## 콘텐츠 관리

관리자는 Pages CMS의 한국어 메뉴에서 구성원, 졸업생, 논문, 공지, 사진 갤러리, 장비, 연구 분야, 수주 실적, 공동연구 기관, 메인 슬라이드, 소개 및 연락처를 편집합니다. 메뉴 안의 항목 목록에서 추가, 수정, 삭제 및 순서 변경을 할 수 있습니다.

- 게시글 주소 ID는 공지와 갤러리 전체에서 중복되지 않아야 합니다. 주소를 유지하려면 글을 수정할 때 기존 ID를 그대로 두세요. 작성일을 비워 두면 날짜가 확인된 글 뒤에 놓입니다.
- 게시글에는 대표 이미지 한 장과 본문 사진을 여러 장 등록할 수 있습니다. 각 본문 사진에 대체 텍스트와 선택 설명을 입력할 수 있습니다.
- 공동연구 기관과 수주 실적은 해당 항목을 관리하는 메뉴에서 편집합니다. 홈의 주요 논문 슬라이드는 주요 논문으로 지정한 최신 논문을 표시합니다.
- 이미지는 CMS의 **홈페이지 이미지**에서 업로드하거나 이미지 입력란에서 선택합니다. 교체할 때 새 이미지를 선택하고 저장합니다. 여러 곳에서 쓰는 이미지 파일을 삭제하기 전에는 각 항목의 이미지 참조를 확인하세요.
- 로컬에서 편집하는 경우 `data/`의 JSON을 수정하고 `node scripts/build.mjs`를 실행합니다. 이미지 경로에는 `/assets/images/`로 시작하는 공개 경로를 사용합니다. 배포 산출물은 HTML, 사이트맵, 로봇 설정과 공개 자산으로 구성됩니다.

## 자료 출처

연구실 소개, 연구 주제, 구성원, 공개 교수 연락처, 행사와 이미지의 출처는 [기존 Framer 홈페이지](https://knu-nexus.framer.website/)입니다. 논문 서지는 [ACS Publications](https://doi.org/10.1021/acsenergylett.2c02656)에서도 확인했습니다. 장비 정보와 행사 작성일은 확인 자료가 생기면 추가할 수 있습니다.

공동연구 기관 로고 출처는 [Imperial](https://commons.wikimedia.org/wiki/File:Imperial_College_London_new_logo.png), [Stanford](https://commons.wikimedia.org/wiki/File:Stanford_wordmark_(2012).svg), [Northwestern](https://commons.wikimedia.org/wiki/File:Northwestern_University_wordmark.svg), [Argonne](https://commons.wikimedia.org/wiki/File:Argonne_National_Laboratory_logo.svg)입니다.

## 승인 후 Pages CMS 연결

1. 검토 및 배포 승인이 끝나면 이 변경 세트를 저장소의 `main`에 반영합니다. 저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 변경합니다. 소스를 변경한 후 **Actions → 연구실 홈페이지 빌드 및 배포 → Run workflow**에서 `main`의 최초 빌드를 실행할 수 있습니다.
2. [Pages CMS](https://app.pagescms.org/)에서 GitHub로 로그인합니다. 조직의 관리 권한으로 Pages CMS GitHub App을 설치하고 허용 저장소를 `Lab-NeXuS-sh/lab-nexus-sh.github.io`로 지정합니다. 편집 계정은 이 저장소에 쓰기 권한이 필요합니다.
3. Pages CMS에서 저장소와 `main` 브랜치를 선택합니다. 저장소 루트의 `.pages.yml`을 읽으면 한국어 편집 메뉴와 이미지 라이브러리가 표시됩니다.
4. 기존 논문 또는 갤러리를 열어 값과 이미지가 보이는지 확인합니다. 공개 변경이 가능한 시점에 저장하면 Pages CMS가 커밋을 만들고, `main`의 새 커밋을 받은 GitHub Actions가 공개 사이트를 다시 빌드합니다. 직접 커밋이 제한된 저장소라면 편집 브랜치에서 저장한 뒤 PR을 병합하면 반영됩니다.

연결에는 GitHub 로그인과 GitHub App 설치를 사용합니다. 별도 비밀번호나 API 키를 등록할 필요가 없습니다. [Pages CMS 시작 안내](https://pagescms.org/docs/quick-start/) · [GitHub Pages 워크플로 문서](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
