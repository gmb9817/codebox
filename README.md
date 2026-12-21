# codebox

브라우저에서 단일 소스 파일을 편집하고 실행하는 한국어 코드 실행기입니다. GitHub Pages가 정적 파일을 제공하고, 사용자의 브라우저가 Web Worker 안에서 컴파일과 실행을 담당합니다. 실행 서버, Wandbox API, 외부 CDN, API 키가 필요하지 않습니다.

## 로컬에서 사용하기

Node.js 22.12 이상과 npm을 사용합니다.

```sh
npm ci
npm run dev
```

배포용 빌드는 `npm run build`로 만들고 `npm run preview`로 확인합니다. 빌드 결과물은 `dist/`입니다. 워커와 WebAssembly 파일을 불러오려면 HTTP 또는 HTTPS로 열어야 합니다. 탐색기에서 index.html을 직접 여는 방식은 지원하지 않습니다.

## GitHub Pages 배포

1. GitHub에서 저장소를 만들고 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다.
2. 이 프로젝트의 소스와 `package-lock.json`, `.github/workflows/pages.yml`을 `main` 또는 `master` 브랜치에 푸시합니다. 이미 푸시했다면 **Actions → Deploy Codebox to Pages → Run workflow**로 다시 실행할 수 있습니다.
3. 워크플로가 의존성을 설치하고 빌드한 뒤 Chromium에서 테스트합니다. 통과하면 `dist/`만 배포합니다. 공개 주소는 배포 작업의 **github-pages** 환경에서 확인합니다.

예를 들어 저장소 이름이 codebox라면 기본 프로젝트 주소는 `https://<계정>.github.io/codebox/`입니다. [GitHub Pages 워크플로 공식 문서](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)를 참고하세요.

## 실행 환경

| 언어 | 실행 도구 | 입력 방법 |
| --- | --- | --- |
| C++ | Clang 22, GNU C++11/14/17/20/23, libc++ | `cin`, `getline` |
| C | Clang 22, GNU C11/17/23 | `scanf`, `fgets` |
| Python | CPython 3.12 WASI | `input()`, `sys.stdin` |
| JavaScript | QuickJS | `readline()`, 전체 문자열 `stdin` |
| TypeScript | TypeScript 5.9 변환 후 QuickJS | JavaScript와 동일 |

- 처음 열거나 저장된 내용이 없는 언어로 바꾸면 코드와 표준 입력은 비어 있습니다. 편집기 왼쪽 위의 **code**를 누르면 공유, 복사, 다운로드, 예제 불러오기, 편집기 확대와 설정 메뉴가 열립니다.
- 실행 전에 편집기 옆의 `stdin` 칸에 표준 입력을 채웁니다. 실행 중 대화형 입력은 지원하지 않습니다. JS와 TS에서는 `console.log()`나 `print()`로 출력하며 `readline()`은 입력이 끝나면 `null`을 반환합니다.
- 표준 입력의 **+** 버튼으로 입력 탭을 추가하거나 복제 버튼으로 현재 입력을 복사합니다. **전체 실행**은 탭마다 새 프로그램을 순서대로 실행합니다. C와 C++은 한 번 컴파일한 결과를 사용합니다. 결과를 클릭하면 해당 탭이 열리고, 결과 옆의 ▶ 버튼을 누르면 그 입력만 다시 실행합니다.
- 입력을 바꾸면 해당 결과만, 코드나 컴파일 옵션을 바꾸면 모든 결과를 지웁니다. 입력 탭과 선택 위치는 언어별로 저장되며 공유 링크에는 모든 탭이 포함됩니다.
- C와 C++은 언어 표준, 경고 표시(`-Wall -Wextra`), 최적화(`-O2`), 경고를 오류로 처리하는 설정(`-Werror`)을 선택할 수 있습니다. 실행 환경에서 컴파일러 이름을 누르면 현재 설정을 확인하고 복사할 수 있습니다. 작은 화면에서는 상단의 실행 환경을 펼쳐 언어와 설정을 바꿉니다.
- 페이지를 열면 다섯 언어의 실행 도구를 같은 사이트에서 백그라운드로 내려받습니다. C/C++은 약 29MB, Python은 약 12MB이며, 전체 정적 파일은 약 48MB입니다. 실제 전송량은 압축과 브라우저 캐시에 따라 달라집니다. 다운로드 중에도 편집할 수 있고, 실행을 누르면 해당 언어의 준비만 기다립니다.
- 컴파일과 실행은 각각 최대 15초, 도구 로딩은 최대 120초입니다. 출력은 131,072 UTF-16 코드 단위까지 허용합니다. 기기 성능과 메모리에 따라 실행 가능 범위가 달라집니다.
- WASI 환경이라 네이티브 Linux용 프로그램, OS 프로세스, 네트워크, 외부 패키지, GCC 전용 헤더 등의 호환성을 보장하지 않습니다. JS/TS에는 DOM이나 Node.js API가 없으며 TypeScript는 타입 검사 없이 변환합니다.
- 언어별 코드와 입력은 브라우저의 localStorage에 저장됩니다. 공유 링크는 URL의 # 뒤에 코드와 입력을 압축해서 넣습니다. 암호화되지 않으므로 비밀 정보를 넣지 마세요. 공유 링크로 연 코드는 자동 실행과 자동 저장이 꺼집니다. 수정본은 새 링크로 공유하거나 파일로 내려받으세요.
- 전체 실행은 Ctrl+Enter, 현재 입력만 실행은 Ctrl+Shift+Enter, 중지는 Esc, 소스 다운로드는 Ctrl+S입니다. macOS에서는 Ctrl 대신 ⌘를 사용합니다.

## 검증

`npm run build` 후 Chrome이 설치된 컴퓨터에서 `npm test`를 실행합니다. 테스트는 로컬 미리보기 서버를 자동으로 시작하고 `/codebox/` 하위 경로에서 동작을 검증합니다. CI에서는 Playwright의 Chromium을 사용합니다.

빌드에 포함한 오픈 소스 고지는 사이트 설정의 **오픈 소스 라이선스** 또는 `dist/licenses.txt`에서 확인할 수 있습니다.
