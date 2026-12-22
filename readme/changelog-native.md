# Changelog (KEND-NATIVE)

KEND-NATIVE React Native WebView 앱의 주요 변경사항을 날짜별로 기록한다.

> - 이 파일은 kend / kend-seller / kend-native 저장소에서 수동으로 동기화한다.
> - 최신 내용이 위로 오도록 역순(최신순)으로 작성한다.

---

## 2026-12-22

### [KEND-NATIVE] Sentry 크래시·에러 수집 연동 (출시 체크리스트 — 운영 빌드 전 native 마지막 항목)

- **목적**: 사용자 기기에서 앱이 꺼지거나 에러가 나도 알 방법이 없었음(빌드 26 실행 직후 크래시도 직접 설치해 보고서야 발견) → 출시 전 크래시 모니터링 확보
- Sentry 조직 `aidenotion` / 프로젝트 `kend-native` (처음에 기본값 `react-native`로 생성 → slug 변경, `app.json` 반영). 저장소(GitHub) 연결은 하지 않음
- **구현**:
  - `@sentry/react-native` 설치, `app.json`에 Expo config plugin(빌드 시 소스맵·디버그 심볼 업로드), `metro.config.js` 신설(`getSentryExpoConfig`)
  - `app/_layout.tsx`: `Sentry.init` + `Sentry.wrap` — **에러 모니터링만**(성능 추적 0, 세션 리플레이 없음 — 개인정보 노출 방지), `sendDefaultPii: false`, 로컬 개발(`__DEV__`)에서는 비활성
  - environment: 운영 앱(`kend.co.kr`) = `production`, Kend Dev = `development`
  - 빌드 업로드용 `SENTRY_AUTH_TOKEN`(Organization Token)을 EAS env `preview`·`production`에 secret으로 등록
- **테스트 (iOS Kend Dev 빌드 `a332116`)** ✅ Sentry Releases에 `1.0.0 (28)` 자동 등록, 앱 실행 세션 수집·Crash Free Session Rate 100% 확인
  - 미확인: 실제 에러 발생 시 코드 줄 번호 표시(소스맵), environment 필터 표시 — 에러가 아직 0건이라 확인 불가. 운영 빌드 이후 실제 에러로 확인 예정
- 운영 앱(빌드 28)은 Sentry 이전 빌드라 미수집 — 운영 빌드 29부터 수집

---

## 2026-12-16

### [KEND-NATIVE] 앱 외부 링크 갇힘 방지 — 결제·로그인 외 외부 사이트는 인앱 브라우저로 (출시 체크리스트 P0 #3)

- **문제**: kend 화면에서 외부 사이트(사업자정보 확인 등) 링크를 누르면 WebView 안에서 열려, kend로 돌아올 UI가 없어 갇힘 (Apple 심사 리스크)
- **수정** (`app/index.tsx`): kend 화면에서 외부 도메인으로 최상위 이동 시, 결제·로그인 도메인(`IN_APP_EXTERNAL_HOSTS`: Toss `toss.im`·`tosspayments.com`, `supabase.co`, 구글·카카오·네이버·Apple 로그인)이 아니면 `expo-web-browser`(SFSafariViewController)로 열고 WebView는 kend에 머묾. 닫으면 kend로 복귀
  - 결제창 진입 후 카드사 인증처럼 현재 화면이 이미 외부인 경우, iframe, 뒤로가기 이동은 대상 아님 (카드사 도메인은 목록 관리 불가)
  - `expo-web-browser`는 기존 의존성이라 새 네이티브 모듈 추가 없음
- **테스트 (iOS Kend Dev 빌드 `6bcbe0f`)** ✅ 사업자정보 확인 링크 인앱 브라우저·닫으면 복귀 / 카카오·네이버·구글·Apple 로그인 앱 내 정상 / 결제·카드사 인증·KB Pay 열림 정상 / 그 밖의 외부 링크 인앱 브라우저
- 새 결제·로그인 도메인이 생기면 `IN_APP_EXTERNAL_HOSTS`에 추가 필요
- **운영 빌드는 kend 요청에 따라 Sentry 연동까지 끝낸 뒤 한 번에**(kend 체크리스트 #28) — 그때까지 Dev 빌드에서만 확인

---

## 2026-12-14

### [KEND-NATIVE] 카드앱이 열리지 않던 문제 수정 — WebView originWhitelist

- **증상**: Dev 앱 결제에서 KB Pay 결제를 눌러도 무반응 (2026-10-28 카드앱 스킴 핸드오프 수정이 실제로는 한 번도 동작하지 않고 있었음)
- **원인**: `originWhitelist={["https://*"]}` — 화이트리스트에 안 맞는 URL(카드앱 스킴 `kb-acp://` 등, App Store `itms-apps://`)은 react-native-webview가 우리 `onShouldStartLoadWithRequest`를 건너뛰고 직접 `canOpenURL` → `openURL`로 처리함. `canOpenURL`은 `LSApplicationQueriesSchemes`에 없는 스킴이나 설치 안 된 앱에 false → 조용히 끝남
- **수정** (`app/index.tsx`): `originWhitelist={["*"]}`로 모든 URL을 핸들러로 보내고, 비 http(s) 스킴은 `Linking.openURL`로 넘김. `about:`·`data:`·`blob:`·`javascript:`는 WebView가 그대로 처리
- **테스트 (iOS Kend Dev)** ✅ KB Pay 앱 열림(오프로드 상태였던 앱을 다시 받은 뒤 확인), 미설치 시 결제 페이지 하단 앱 설치 링크 → App Store 이동, KB스타뱅킹 "앱을 여시겠습니까?" 후 열림

### [KEND-NATIVE] 결제 복귀 후 뒤로가기 갇힘 수정 — kend NAV_STATE / kendGoBack 연동

- **증상**: 결제창에서 취소 후 돌아온 화면에서 iOS 스와이프가 "넘어가는 듯하다 제자리" — 바로 뒤 기록이 끝난 결제창이라 native가 backforward를 취소하던 것. 헤더 뒤로가기도 같은 이유로 막혀 갇힘
- kend와 역할 분담 (kend 커밋 `036b19c`·`d604148`, 계약: kend `app/lib/go-back.ts`):
  - kend → native `NAV_STATE` (`inAppHistory`·`isTabRoot`·`path`, 화면 이동마다)
  - native → kend `window.kendGoBack()` (앱 안 기록이 있으면 한 칸 뒤로, 없으면 상위 화면으로)
- **수정** (`app/index.tsx`):
  - iOS 스와이프: 앱 안 기록이 있고 입력 폼 구간이 아닐 때만 허용. 외부 도메인·결제 콜백 URL은 항상 차단, 새 문서 로드 중(NAV_STATE 수신 전)도 차단
  - backforward로 결제·외부 URL 진입을 취소할 때 `kendGoBack()` 호출 → 제자리 대신 상위 화면
  - Android 하드웨어 백: kend 화면이면 `kendGoBack`(폼 구간은 확인 Alert 후), 탭 맨 위는 앱 안 기록이 있을 때만 WebView back·아니면 기본 동작(앱 종료), 외부 화면은 기존대로 무시
  - NAV_STATE를 못 받는 이전 웹 버전은 기존 로직으로 fallback (kend 결제 콜백 URL 진입도 결제 복귀로 감지하도록 보강)
- 설계 문서 `active/native-swipe-blacklist.md` 현행화
- **테스트 (iOS Kend Dev, kend dev 서버)**:
  - ✅ 상품상세 → 결제창 취소 → 상품상세: 스와이프 꺼짐, 헤더 뒤로 → 홈 / 결제 없이 상품상세: 이전 상품목록으로
  - ✅ 장바구니 → 결제창 취소 → 장바구니: 스와이프 꺼짐, 헤더 뒤로 → 홈
  - ✅ 결제 완료 → 주문내역, 스와이프로 Toss 안 감
  - ✅ 입력 폼(로그인·자녀 입력) 스와이프 차단, 구글/네이버 로그인 정상
  - ⏸️ 결제 실패 복귀 — 테스트 모드에서 실패 케이스를 만들 수 없어 미확인
  - ⚠️ 장바구니 취소 시 "결제가 취소되었습니다" 배너 미표시 — Safari에서도 동일해 **kend 이슈로 전달** (Toss가 failUrl 대신 history back으로 돌아오면 `/payments/fail`의 실패 처리·재고 복원도 건너뛸 수 있음)
- Android 출시 전 확인: 외부 화면 하드웨어 백 무시 유지로 카카오·네이버·구글 로그인 화면에 닫기 UI가 없으면 갇히는지

### [KEND-NATIVE] 개발 앱(Kend Dev) iOS 빌드 — 위 두 수정 반영

- EAS `preview` 프로필 iOS 빌드 (`3addda9`, 빌드 번호 28 — preview는 autoIncrement 없음). **운영 앱에는 아직 미반영** (운영 TestFlight는 빌드 28, `1815704`)

### [KEND-NATIVE] 스플래시 리뉴얼 실기기 확인

- buildNumber 24에서 바꾼 스플래시·첫 로딩 인터랙션(오렌지 점 3개) 정상 표시 확인 ✅

---

## 2026-12-11

### [KEND-NATIVE] 백그라운드 흰 화면 수정 — 개발 앱 실기기 확인 완료 처리

- 개발 앱(2026-12-10 `preview` 빌드)을 실기기에서 사용하는 동안 장시간 백그라운드 후 복귀 시 흰 화면 **미발생 확인** ✅
- 단, WebView 프로세스를 강제로 종료하는 재현 테스트(시뮬레이터 `pkill -f com.apple.WebKit.WebContent`)는 하지 않음 — 실사용 관찰 기준으로 완료 처리
- Android(`onRenderProcessGone`) 쪽은 Android 재빌드 전이라 미확인

---

## 2026-12-10

### [KEND-NATIVE] 개발 앱(Kend Dev) iOS 빌드 — 백그라운드 흰 화면 수정 반영

- 직전 개발 앱 빌드(2026-11-24, `afb738a`)에는 푸시 알림만 있고 백그라운드 흰 화면 수정(`1815704`)이 빠져 있었음 → 운영 빌드 28과 같은 코드로 맞추기 위해 재빌드
- EAS `preview` 프로필(internal 배포, 번들 ID `com.kend.app.dev`, kend 개발 서버) iOS 빌드 완료 — 빌드 번호 28 (`preview`는 autoIncrement가 없어 `app.json` 값을 그대로 사용, 운영 빌드 28과는 별개 빌드)
- 기존 애드혹 프로비저닝 프로파일 재사용(등록 기기 변경 없음)
- **실기기 설치·장시간 백그라운드 재현 테스트 결과는 아직 미기재**
- 같은 날 kend에서 공유 문서(changelog·milestones·roadmap) sync 반영

---

## 2026-11-25

### [KEND-NATIVE] 장시간 백그라운드 후 복귀 시 흰 화면 수정

- **증상**: iOS가 메모리 확보를 위해 백그라운드로 간 앱의 WebView 콘텐츠 프로세스를 종료시키는데, 앱 자체는 살아있어 포그라운드로 복귀하면 흰 화면만 남는 문제
- **수정** (`app/index.tsx`): iOS `onContentProcessDidTerminate`, Android `onRenderProcessGone`(미처리 시 OS가 앱 자체를 종료함) 핸들러 추가 — 감지 시 로딩 표시 후 보던 화면을 reload
- 아래 buildNumber 28에 포함해 배포. **실기기 장시간 백그라운드 재현 테스트는 별도 확인 필요** (이번 배포에서 확인된 건 푸시 알림 수신 쪽)

### [KEND-NATIVE] iOS buildNumber 28 빌드·배포 — 푸시 알림 + 백그라운드 흰 화면 수정

- 아래 푸시 알림(2026-11-20)과 위 흰 화면 수정 포함해 iOS production 빌드 28 → App Store Connect 업로드
- **TestFlight에서 푸시 알림 수신 확인** ✅ (백그라운드 흰 화면 수정은 테스트 체크리스트 미수행)
- Android는 이번 빌드에 포함되지 않음 (versionCode 23 유지) — Android 쪽 반영은 추후 과제

---

## 2026-11-20

### [KEND-NATIVE] 앱 푸시 알림 추가 — expo-notifications 브릿지

- `expo-notifications` 설치 및 config plugin 등록 (iOS 푸시 권한 entitlement 추가)
- 웹↔네이티브 브릿지(`lib/push.ts`) 신설 — 웹 요청에 응답:
  - `GET_PUSH_STATUS`: OS 팝업 없이 현재 권한 상태 + 푸시 토큰 조회
  - `REQUEST_PUSH_PERMISSION`: OS 권한 팝업 표시
  - `OPEN_APP_SETTINGS`: 설정 앱의 앱 권한 화면으로 이동
  - 토큰 저장 자체는 웹이 사용자 세션으로 처리 (kend `push-notification-plan.md` 브릿지 규약을 따름)
- 알림 탭 시 `data.url`(앱 내 경로)을 WebView에서 열도록 처리 — 앱이 꺼져 있던 상태에서 탭했다면 첫 로드 완료 후 이동
- 앱이 켜져 있는 상태로 수신한 알림도 배너로 표시, Android 알림 채널 생성
- iOS는 2026-11-25 buildNumber 28 배포로 TestFlight 수신 확인. **Android는 테스트 상태 미기재**

---

## 2026-11-18

### [KEND-NATIVE] 운영 앱 buildNumber 26 실행 직후 크래시 — 빌드 이미지 원인 파악 및 27로 수정 배포

- **buildNumber 26**: 아래(2026-11-13) 운영/개발 앱 분리 반영해 배포했으나, EAS `production` 프로필의 `ios.image: "latest"`가 iOS 27 SDK(최신 Xcode) 이미지로 넘어가면서 UIScene 생명주기를 채택하지 않은 앱이 실행 직후 바로 종료됨(`_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`)
- **원인**: 정상 동작이 확인된 개발 빌드(`preview` 프로필)는 같은 이미지 고정이 없어 문제가 없었음 — `production`에만 걸려 있던 `ios.image: "latest"` 지정이 원인
- **수정** (`eas.json`): `production`의 `ios.image: "latest"` 지정 제거, EAS 기본 이미지로 통일. UIScene 생명주기 자체 적용은 별도 과제로 남김
- **buildNumber 27**로 재빌드·배포 후 **운영 주소(`kend.co.kr`) 정상 접속 실기기 확인** ✅

---

## 2026-11-13

### [KEND-NATIVE] 운영 앱 / 개발 앱 분리 — 빌드 프로필별 웹 주소·번들 ID·스킴

- `app.json`(정적) → `app.config.ts`(동적 설정)로 전환. 환경변수 `APP_VARIANT=development`면 "Kend Dev"(번들 ID `com.kend.app.dev`, 스킴 `kend-dev`, kend 개발 서버 주소), 아니면 운영 "Kend"(`com.kend.app`, 스킴 `kend`, `https://kend.co.kr`)
- `eas.json`: `development`/`preview` 프로필에 `APP_VARIANT=development` 환경변수 지정, `production`은 운영값 사용
- `app/index.tsx`: 하드코딩돼 있던 `WEB_APP_URL`/`KEND_HOST`(`kend-seven.vercel.app`)를 설정값에서 읽어오도록 변경, 호스트는 URL에서 자동 계산
- 운영 앱이 바라보는 주소가 Vercel 프리뷰(`kend-seven.vercel.app`)에서 정식 도메인(`kend.co.kr`)으로 전환됨 — 접속 확인은 위 2026-11-18 buildNumber 27 항목 참고

---

## 2026-10-28

### [KEND-NATIVE] 카드앱 스킴 핸드오프 수정 + 카메라/사진 권한 문구 구체화 (Guideline 5.1.1 대응)

- **증상/원인**: 앱스킴 핸드오프 시 `Linking.canOpenURL()` 확인 후에만 `openURL()`을 호출하던 기존 방식이, 미등록 카드앱 스킴이나 `itms-apps://` 스토어 폴백 링크를 `canOpenURL`이 지원 안 함으로 판단해 막아버려 핸드오프가 안 되는 경우가 있었음
- **수정** (`app/index.tsx`): `canOpenURL` 체크를 제거하고 `openURL`을 직접 호출하도록 변경
- **수정** (`app.json`): iOS 카메라/사진 라이브러리 권한 문구에 실제 사용처(프로필 사진, 자녀 정보, 리뷰 작성)를 구체적으로 명시 — Apple Guideline 5.1.1(데이터 수집 목적 명확화) 대응

### [KEND-NATIVE] iOS buildNumber 25 / Android versionCode 23 빌드·배포

- 위 카드앱 스킴·권한 문구 수정 포함 EAS production 빌드

---

## 2026-10-27

### [KEND-NATIVE] 스플래시 화면 리뉴얼(Direction A) — 코너 쿼터서클 수정 + 로딩 인터랙션 추가

- **배경**: 기존 스플래시 코너의 쿼터서클이 디자인 의도(opacity 0.04의 은은한 워터마크)와 다르게 완전 불투명으로 렌더되어 투박해 보이는 문제 발견. Claude Design 캔버스로 3가지 리뉴얼 방향(미니멀 리파인 / 브랜드 그라디언트 / 성장 마크)을 시안으로 제시, Direction A(미니멀 리파인) 선택
- **수정** (`assets/images/kend-splash-1080x1920.png`, `kend-splash.svg`): 코너 쿼터서클 → 얇은 아크 라인 + 오렌지 포인트 점으로 교체, 언더라인도 네이비 → 오렌지로 변경. SVG 소스를 PNG와 동일한 1080x1920 좌표계로 재정렬 (기존엔 375x812라 PNG와 비율이 달라 소스 역할을 못 하고 있었음)
- **로딩 인터랙션 추가** (`app/index.tsx`): 네이티브 스플래시를 마운트 직후 바로 내리고, 같은 배경색의 브랜드 로딩 오버레이(`FirstLoadOverlay`)가 이어받아 WebView 첫 로드가 끝날 때까지 로고 진입 애니메이션 + 오렌지 점 3개 로딩 인디케이터를 보여주도록 변경 (기존엔 첫 로드 중 아무 인터랙션 없이 네이티브 스플래시만 떠 있었음, `react-native-reanimated` 사용 — 새 의존성 추가 없음). 페이지 전환 시 로딩 오버레이도 기존 `ActivityIndicator`(네이비)에서 동일한 점 인디케이터(오렌지)로 교체해 톤 통일

### [KEND-NATIVE] iOS buildNumber 24 / Android versionCode 22 빌드·배포

- 위 스플래시 리뉴얼 포함 EAS production 빌드
- iOS: App Store Connect 업로드 완료. Android: AAB를 Play Console에 수동 업로드 안내
- **실기기로 스플래시·로딩 인터랙션 확인 예정이었으나, 이후 세션 기록에 결과 미기재** — 다음 확인 필요

---

## 2026-09-15

### [KEND-NATIVE] 위치정보 네이티브 기능 추가 — expo-location 브릿지

- **목적**: 웹(kend)이 사용자 현재 위치(위도/경도)를 가져와야 하는 화면(예: 배송지 찾기)에서, WebView 안에서는 브라우저 Geolocation API가 제한적이라 네이티브 위치 API를 브릿지로 노출
- **웹→네이티브 요청**: 웹이 `window.ReactNativeWebView.postMessage(JSON.stringify({ type: "REQUEST_LOCATION", requestId }))`로 요청하면 `onMessage`(`handleWebViewMessage`)가 타입별로 분기, `REQUEST_LOCATION`을 처리
- **권한 요청 → 좌표 응답**: `expo-location`의 `requestForegroundPermissionsAsync` → `getCurrentPositionAsync`(`Accuracy.Balanced`) 실행, 결과를 `LOCATION_RESULT`(`lat`/`lng`) 또는 에러(`PERMISSION_DENIED`/`LOCATION_UNAVAILABLE`)로 응답
- **네이티브→웹 응답 경로**: `WebView.postMessage`는 iOS(`window`)/Android(`document`) 이벤트 위치가 갈라지는 플랫폼 차이가 있어, 대신 `injectJavaScript`로 웹이 설치해둔 전역 콜백(`window.__kendNativeBridge.receive`)을 직접 호출하는 방식 채택
- **설정**: `app.json`에 iOS `NSLocationWhenInUseUsageDescription` 권한 문구 추가, `expo-location` config plugin 등록. `package.json`에 `expo-location` 의존성 추가
- iOS 실기기 테스트 완료 — 정상 동작 확인. **Android는 아직 실기기 테스트 미수행**

### [KEND-NATIVE] iOS buildNumber 23 / Android versionCode 21 빌드·배포

- 위 위치정보 기능 포함해 EAS production 빌드(iOS·Android 둘 다 `autoIncrement`로 각각 23/21 부여)
- iOS: App Store Connect 업로드 성공(TestFlight, Apple 처리 완료 후 실기기 테스트로 위치 기능 동작 확인)
- Android: AAB(`https://expo.dev/artifacts/eas/2X7E4ZgOMmArwnSPrnQwyqoKToBYVBJKrtEqQ14GlBY.aab`)를 Play Console에 수동 업로드 예정 — 업로드 및 실기기 테스트 아직 미수행

---

## 2026-09-11

### [KEND-NATIVE] iOS 카드앱(페이북/ISP) 결제 딥링크·팝업 핸드오프 수정

- **증상**: BC카드/페이북 결제 테스트 중, 페이북 웹 결제창에서 "결제하기"를 눌러도 카드사 인증(ISP) 화면으로 못 넘어가고 "결제 후 결제완료를 눌러주세요" 대기 화면에서 멈춤. 페이북 앱이 설치돼 있어도 열리지 않음
- **원인 1 — 앱스킴 미핸드오프**: `onShouldStartLoadWithRequest`가 `paybooc://` 같은 비-http(s) 요청을 로딩 오버레이 로직에서 제외만 시키고 `return true`로 끝나, iOS WKWebView가 커스텀 스킴을 OS로 위임하지 않아 네비게이션이 조용히 무시됨
- **원인 2 — `LSApplicationQueriesSchemes` 미등록**: 등록이 없으면 `Linking.canOpenURL()`이 앱 설치 여부와 무관하게 항상 `false` 반환
- **원인 3 — 팝업 미지원**: BC카드/페이북 ISP 인증창은 `window.open()`으로 팝업을 띄우는데, `react-native-webview`는 멀티윈도우를 지원하지 않아 호출 자체가 무시됨(팝업이 아예 뜨지 않음)
- **수정** (`app/index.tsx`):
  - `handleShouldStartLoad`: http(s)가 아닌 요청은 `Linking.canOpenURL()` 확인 후 `Linking.openURL()`로 OS에 위임, WebView 자체 네비게이션은 `return false`로 차단
  - `injectedJavaScriptBeforeContentLoaded`(`POPUP_REDIRECT_SCRIPT`)로 `window.open`을 `window.location.href` 이동으로 치환 → 위 앱스킴 핸드오프로 자연스럽게 이어짐
- **수정** (`app.json`): `ios.infoPlist.LSApplicationQueriesSchemes`에 국내 PG/카드사 앱 스킴 등록 (`supertoss`, `kakaotalk`, `ispmobile`, `kb-acp`, `paybooc`, `kftc-bankpay`, `lotteappcard`, `mpocket.online.ansimclick`, `samsungpay` 등)
- Android는 `intent://` 스킴을 `react-native-webview`가 자체 처리하는 경우가 많아 기존에도 동작했을 가능성 있음 — iOS 수정 후 동일 시나리오로 재테스트 필요

### [KEND-NATIVE] iOS buildNumber 22 / Android versionCode 20 빌드·배포

- 위 결제 딥링크·팝업 수정 포함해 EAS production 빌드(iOS·Android 둘 다 `autoIncrement`로 각각 22/20 부여)
- iOS: App Store Connect 업로드 성공(TestFlight, Apple 처리 대기)
- Android: AAB를 Play Console에 수동 업로드해 배포 확인
- **미확인**: 실기기에서 BC카드/페이북 결제 흐름 재테스트는 아직 수행 안 함

---

## 2026-09-10

### [KEND-NATIVE] 결제 리다이렉트 구간 뒤로가기 차단 — 소진된 Toss 세션 복귀 방지

- **증상**: 앱 결제 테스트 중 발견 — Toss 결제창(전체 페이지 이동)에서 취소 후 뒤로가기를 누르면 이미 소진된 Toss 세션 URL로 돌아가 "이미 종료된 세션입니다" 에러 페이지가 뜸. 기존 차단(`BACK_BLOCKED_REGEX`)은 kend 경로(`/payments/*`)만 커버, 외부 도메인(pay.toss.im 등)과 결제 종료 랜딩 URL은 미커버
- **뒤로가기 차단을 2종류로 분리** (`app/index.tsx`):
  - `isPaymentFlowUrl` — kend 아닌 모든 외부 도메인 + `/payments/*` + `payment_success`/`payment_error`/`payment_cancelled` 쿼리 랜딩. Android 하드웨어 back도 확인 Alert 없이 조용히 무시 (외부 페이지엔 자체 취소 UI 존재)
  - `isFormFlowUrl` — `/auth/*`, `/children/(submit|:id/edit|:id/growth)`. 기존대로 확인 Alert
- **결제 직후 복귀 화면 가드** (`justReturnedFromPaymentRef`): kend가 URL 쿼리를 클라이언트에서 제거한 뒤에도 "외부→kend 복귀 직후"임을 추적해 뒤로가기 계속 차단, 다른 pathname 이동 시 해제
- **iOS back/forward 원천 차단**: `onShouldStartLoadWithRequest`에서 `navigationType === "backforward"`이고 현재 kend에 있는데 대상이 결제 리다이렉트 URL이면 `return false`
- **흰 화면 깜빡임 완화**: kend↔외부(결제창) http(s) 최상위 전환 시 debounce 없이 즉시 로딩 오버레이 + 8초 안전 타임아웃
- 상세: [active/native-swipe-blacklist.md](./active/native-swipe-blacklist.md), 배포/테스트 체크리스트: [todo/native-payment-webview-handoff.md](./todo/native-payment-webview-handoff.md)

### [KEND-NATIVE] iOS·Android 재빌드 및 테스트 트랙 배포

- iOS buildNumber 20 — EAS 빌드 성공, App Store Connect 업로드 완료 (TestFlight)
- Android versionCode 18 — EAS 빌드(AAB) 성공, Play Console 수동 업로드 후 **내부 테스트 트랙 출시**
- 둘 다 SDK 57 + 위 결제 뒤로가기 수정 포함. Android는 SDK 57로 targetSdkVersion 36(Android 16) 충족 — Google Play의 2026-08-31 대상 API 정책은 프로덕션 승격 시 해제됨
- **Android 개발자 인증**(2026-09-30 기한): 패키지 이름·서명 키가 Play Console에서 자동 등록되어 요구사항 충족 완료
- **미확인**: 결제 취소→복귀, 소셜 로그인 회귀 등 실기기 테스트 체크리스트(위 handoff 문서)는 아직 수행 안 함

---

## 2026-08-25

### [KEND-NATIVE] Expo SDK 53→57 업그레이드 — Apple iOS 26 SDK(Xcode 26) 필수 정책 대응

- **발단**: TestFlight 빌드가 90일 경과로 만료되어 재배포 시도 → 기존 빌드(13번, SDK 53/Xcode 구버전)로 App Store Connect 제출 시 `90725: SDK version issue` 거부. Apple이 모든 iOS/iPadOS 앱에 iOS 26 SDK(Xcode 26 이상) 빌드를 요구하기 시작함
- **부수 이슈 1**: 재배포 과정에서 App Store Connect API 키가 403으로 거부됨 → 원인은 Apple Developer Program License Agreement 갱신 미동의. Apple Developer 계정에서 재동의 후 해결
- **부수 이슈 2**: `eas.json` production 프로필에 `ios.image: "latest"`(Xcode 26 이미지) 지정 후 빌드하니, 기존 Expo SDK 53(React Native 0.79) 코드가 Xcode 26의 강화된 C++20 `consteval` 검사에서 컴파일 실패(`fmt` 라이브러리 관련) → SDK 자체를 올려야 하는 것으로 결론
- **SDK 업그레이드**: `expo@53` → `expo@57`(React Native 0.79.4 → 0.86.2, React 19.0.0 → 19.2.8)로 전체 의존성 정렬. 부수적으로 `react-native-reanimated`/`react-native-worklets`가 expo-router의 트랜지티브 의존성으로 인해 SDK 57과 비매칭인 최신 버전(4.6.0/0.12.x)을 물어오던 문제 발견 → SDK 공식 매칭 버전(4.5.1/0.10.1)으로 명시적 고정
- **코드 수정**: SDK 56부터 `expo-router`가 `@react-navigation/native`와 비호환이 되어, `app/index.tsx`의 `useFocusEffect` import를 `expo-router`로 변경(미사용된 `@react-navigation/native` 의존성 제거). `StyleSheet.absoluteFillObject` → `absoluteFill`(RN 0.86 타입 변경). `app.json`에서 더 이상 유효하지 않은 `newArchEnabled`/`android.edgeToEdgeEnabled` 필드 제거
- **결과**: buildNumber 19로 iOS production 빌드 성공, App Store Connect 업로드 및 처리 완료 확인. TestFlight 테스트 그룹 배정은 다음 작업
- **미확인**: Android는 이번에 재빌드하지 않음 — 다음 Android 빌드 시 동일 SDK 57 기준 적용 예정

---

## 2026-05-07

### [KEND-NATIVE] swipe back 시 로딩 오버레이 차단

- `onShouldStartLoadWithRequest` 핸들러 추가, `navigationType === "backforward"` 시 `isBackForwardRef`에 기록
- `handleLoadStart`에서 backforward 네비게이션이면 로딩 오버레이 setTimeout 자체 스킵
- 효과: swipe back 또는 헤더 백 버튼 시 주황색 로딩 오버레이가 더 이상 깜빡이지 않음 (단, "이전 화면 잠깐 보임" 현상 자체는 웹쪽 `clientLoader` 캐시로 해결됨)
- 참고: [changelog-kend.md 2026-05-07](./changelog-kend.md)

---

## 2026-04-20

### [KEND-NATIVE] 뒤로가기 UX 개선 — URL Blacklist 기반 스와이프/백버튼 차단

- **URL Blacklist 정의**: 로그인/가입(`/auth/*`), 결제 콜백(`/payments/*`), 자녀 정보 입력(`/children/submit`, `/children/{id}/edit`, `/children/{id}/growth`)에서 뒤로가기 차단 — 입력 중 데이터 유실, 결제 흐름 중단 등 UX 사고 방지 ([상세 스펙](./active/native-swipe-blacklist.md))
- **iOS 스와이프 동적 비활성화**: `onNavigationStateChange`로 현재 URL 추적 → blacklist 매칭 시 `allowsBackForwardNavigationGestures={false}` 전환
- **Android 뒤로가기 확인 Alert**: blacklist URL에서 하드웨어 back 버튼 누르면 "화면을 나가시겠습니까? 입력 중인 내용이 사라질 수 있어요." 확인 표시
- **모달/바텀시트는 Radix UI가 자체 처리**: Radix가 history entry를 push하는 구조라 뒤로가기 시 자동으로 닫힘 → 네이티브에서 별도 처리 불필요

### [KEND-NATIVE] 스와이프 뒤로가기 번쩍임 & 스크롤 bounce 개선

- **로딩 오버레이 debounce(300ms)**: 캐시된 back/forward 네비게이션에서 로딩 오버레이가 번쩍이는 현상 완화 — 300ms 이내 완료되는 네비게이션은 오버레이 미표시
- **WebView bounce 제거**: iOS `bounces={false}`, Android `overScrollMode="never"` 설정 — 스크롤 없는 화면에서 세로 over-scroll 방지
- **참고**: "이전 화면이 잠깐 보였다가 재로드되는" 현상의 근본 원인은 **2026-05-07 진단으로 정정** — bfcache가 아니라 React Router v7 single fetch가 popstate 시 loader를 재실행하는 것이 원인. 해결책은 웹앱 쪽 `clientLoader` 캐시. 자세한 내용은 [changelog-kend.md 2026-05-07](./changelog-kend.md) 참고

### [KEND-NATIVE] 빌드/배포 스크립트 추가

- `package.json`에 `build:ios`, `build:android`, `build:all`, `deploy:ios`, `deploy:android`, `deploy:all` 스크립트 추가

---

## 2026-04-15

### [KEND-NATIVE] iOS 심사 리젝 대응 — 카메라 크래시 수정

- **카메라 권한 추가**: `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`을 `app.json` infoPlist에 추가 — 프로필 사진 촬영 시 권한 없어 크래시 발생하던 문제 해결
- **Apple Vision Pro 지원 해제**: App Store Connect에서 Vision Pro 호환 체크 해제

---

## 2026-04-14

### [KEND-NATIVE] 소셜 로그인(네이버/카카오/구글) 앱 내 정상 동작

- **Google OAuth WebView 차단 우회**: WebView의 `userAgent`를 일반 모바일 Safari/Chrome으로 설정하여 Google의 `disallowed_useragent` 403 차단 회피 → OAuth 전체 흐름이 WebView 안에서 완결
- **쿠키 설정 추가**: `sharedCookiesEnabled={true}`(iOS), `thirdPartyCookiesEnabled={true}`(Android)로 Google OAuth redirect 체인에서 세션 쿠키 유실 방지
- **Google Cloud Console Client Secret 재발급**: 기존 secret이 Supabase에 저장된 값과 불일치(`invalid_client` 에러) → 새 secret 발급 후 Supabase Provider 설정 업데이트
- **불필요한 코드 제거**: 인앱 브라우저(`expo-web-browser`), 딥링크(`expo-linking`), 토큰 주입 로직 전부 제거. WebView + User-Agent 변경만으로 처리
- **네이버/카카오/구글 로그인 & 회원가입**: 앱, 웹 모두 테스트 완료

---

## 2026-04-10

### [KEND-NATIVE] Splash 이미지 전체 화면 적용

- **스플래시 이미지 교체**: 기본 템플릿 `splash-icon.png` → 커스텀 `kend-splash-1080x1920.png`로 변경
- **전체 화면 표시**: `resizeMode: "contain"` + `imageWidth: 200` → `resizeMode: "cover"`로 변경하여 전체 화면에 꽉 차게 표시

---

## 2026-04-09

### [KEND-NATIVE] Google OAuth 외부 브라우저 처리

- **WebView 내 Google 로그인 차단 대응**: Google의 `disallowed_useragent` 정책으로 인해 WebView 내부에서 Google OAuth가 403 에러 발생
- **외부 브라우저 리다이렉트**: `accounts.google.com` URL 감지 시 `expo-linking`으로 시스템 브라우저(Chrome/Safari)에서 열도록 처리
- **`onShouldStartLoadWithRequest` 활용**: WebView의 URL 요청을 가로채서 외부 브라우저 패턴 매칭 후 분기 처리

### [KEND-NATIVE] Splash 화면 및 로딩 UX 개선

- **Splash 유지 시간 연장**: 레이아웃 마운트 즉시 숨기던 방식에서 → WebView 첫 로드 완료 시까지 Splash 유지
- **로딩 오버레이 반투명 처리**: 흰 배경(`#ffffff`) → 반투명 배경(`rgba(255,255,255,0.5)`)으로 변경하여 뒷 화면이 비치도록 개선
- **첫 로드 시 로더 미표시**: Splash가 표시되는 동안에는 로딩 인디케이터를 숨기고, 이후 페이지 이동 시에만 반투명 로더 표시

### [KEND-NATIVE] iOS 빌드 및 App Store 제출

- **iOS 빌드 환경 구축**: Apple Distribution Certificate, Provisioning Profile 자동 생성 (EAS 관리)
- **App Store Connect 연동**: `eas.json`에 `ascAppId`, `appleTeamId` 설정, App Store Connect API Key 생성
- **iOS production 빌드 및 제출**: `eas build` → `eas submit`으로 App Store Connect에 빌드 업로드 완료

---

## 2026-03-13

### [KEND-NATIVE] 앱 초기 설정 및 Android/iOS 빌드 환경 구축

- **프로젝트 초기 구성**: Expo + WebView 기반 사용자 앱(kend) 래핑 구조 구축
- **WebView 구현**: 뒤로가기(Android 하드웨어 버튼 + iOS 스와이프), 로딩 인디케이터, 에러 화면(다시 시도) 구현
- **앱 설정 완료**: 패키지명(`com.kend.app`), 딥링크 스킴(`kend://`), 아이콘/스플래시 경로 설정
- **EAS Build 환경 구축**: preview(APK), production(AAB) 빌드 프로필 설정, Android Keystore 생성
- **빌드 완료**: Android preview APK 빌드 성공, production AAB 빌드 준비 완료
- **불필요한 의존성 제거**: Expo 템플릿 기본 패키지 중 미사용 패키지 정리
- **문서화**: `readme/core/kend-native.md` 작성 (기술 스택, 프로젝트 구조, 빌드 방법, 버전 관리 규칙)

---

## 2026-03-10

### [KEND-NATIVE] 안드로이드 배포 준비 - 프로젝트 기반 정비

- **불필요한 의존성 제거**: Expo 템플릿 기본 패키지 중 미사용 항목 정리 (`bottom-tabs`, `blur`, `haptics`, `image`, `symbols`, `web-browser`, `gesture-handler`, `reanimated`, `react-native-web`, `react-dom` 등)
- **app.json 배포 설정**: 앱 이름(`Kend`), 안드로이드 패키지명(`com.kend.app`), iOS 번들 ID, `versionCode`, URL 스킴(`kend://`) 설정
- **WebView 개선**: 안드로이드 하드웨어 뒤로가기 버튼 처리, iOS 스와이프 뒤로가기, 로딩 인디케이터, 네트워크 에러 화면(다시 시도 버튼), 상태바 설정
- **_layout.tsx 정리**: Stack 네비게이션 헤더 숨김, 스플래시 화면 제어(`expo-splash-screen`)
- **eas.json 생성**: EAS Build 프로필 설정 (`development`, `preview`, `production`), Google Play 제출 설정
- **kend-native.md 문서 작성**: 프로젝트 구조, 빌드/배포 방법, 버전 관리 규칙, 아이콘 교체 방법, 향후 네이티브 기능 확장 가이드
