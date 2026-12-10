# PostHog — 행동 로그 + 웹 에러 추적

> **목표**: 어떤 화면·기능을 얼마나 쓰는지, 어디서 이탈하는지(구매 퍼널) 보고 앱을 개선한다. 웹 에러도 같은 도구로 수집한다.
> **상태**: 진행 중 — 2단계(화면 조회·식별·오류) Kend Dev 확인 완료(12-03), 3단계(이벤트) development 반영·테스트 대기(12-07)
> **범위**: kend(웹)만 — 앱은 WebView라 웹에 한 번 넣으면 앱 사용도 함께 수집된다. native·seller 변경 없음.
> 결정 배경(11-18): 자체 DB 로그 테이블 대신 PostHog. 예전 계획 [kend-error-handling-roadmap](kend-error-handling-roadmap.md) 3-1(에러 추적)을 이 문서가 흡수.

---

## 1. 원칙

| 항목 | 정한 것 | 이유 |
|------|---------|------|
| 식별 | **회원 ID(UUID)만** `identify` — 이름·이메일·전화·주소 보내지 않음. 로그아웃 시 `reset` | 개인정보 최소화. 처리방침 "이용 행태 분석" 고지로 충분한 범위 |
| 자동 수집(autocapture) | **끔** — 이벤트는 코드에서 명시적으로만 | 클릭한 요소의 글자(주소·이름 등)가 섞여 들어갈 수 있음 |
| 세션 녹화 | **출시 때 끔** | 화면 녹화는 입력값 마스킹 검증이 필요 — 출시 후 필요하면 재검토 |
| 수집 환경 | 운영 + 개발 서버, 이벤트마다 `environment`(prod/dev) 속성 | 무료 플랜은 프로젝트 1개 → 같은 프로젝트에서 필터로 구분. 로컬은 수집 안 함 |
| 앱/웹 구분 | 이벤트마다 `client`(app/web) 속성 — 기존 `kend_client` 판별 재사용 | 앱 사용과 브라우저 접속을 나눠 보기 위함 |
| 광고 추적 | 하지 않음 | iOS ATT(추적 동의 팝업) 대상 아님 |

## 2. 수집할 것

### 화면 조회 (자동)
- 화면 이동마다 `$pageview` + `route`(예: `/products/:productId` — 상품마다 따로 세지 않고 **화면 단위로 집계**)

### 이벤트 (1차, 핵심 퍼널 위주)
| 영역 | 이벤트 | 속성 |
|------|--------|------|
| 가입·로그인 | `signup_completed`, `login_completed` | `method`(email/kakao/naver/google/apple) |
| 탐색 | `store_viewed`, `product_viewed` | `store_id`, `product_id` |
| | `search_performed` | `result_count` (검색어 원문은 보내지 않음) |
| | `like_toggled` | `target`(product/store), `liked` |
| 구매 퍼널 | `add_to_cart` | `product_id`, `quantity` |
| | `checkout_started` | `item_count`, `amount` |
| | `payment_succeeded` / `payment_failed` | `amount` / `reason`(코드만) |
| 주문 이후 | `order_cancelled`, `return_requested`, `purchase_confirmed` | `order_group_id` |
| | `review_written`, `inquiry_created` | `rating` / `category` |
| 자녀 | `child_registered`, `growth_record_added` | (없음) |
| 알림 | `push_permission_result` | `status`, `source`(first_launch/order/inquiry/settings) |
| | `notification_opened` | `type` |

**보내는 위치 (12-07 구현 시 결정)**: 성공이 서버에서 확정되는 행동은 서버(`app/lib/analytics.server.ts`, posthog-node, 응답 뒤 전송 `waitUntil`)에서,
화면에서만 알 수 있는 것(`store_viewed`·`search_performed`·`push_permission_result`·`notification_opened`)은 화면에서 보낸다.
서버 이벤트도 회원 ID·environment·client를 똑같이 붙이고 `sent_from=server`로 구분.
- 소셜 로그인은 계정 생성 10분 이내면 `signup_completed`, 아니면 `login_completed`
- `add_to_cart`는 `sku_id`·`quantity`, `checkout_started`는 `item_count`·`items_amount`(배송비 제외)
- `payment_failed`는 Toss 오류 코드 + `user_cancelled`(결제창 닫음) / 서버 검증 실패는 `amount_mismatch`·`confirm_failed`
- `notification_opened`는 알림함 클릭(`via=inbox`)만 — **푸시 탭으로 열린 경우는 native 수정 필요 → 다음 Kend Dev 빌드 때**

→ 이걸로 볼 수 있는 것: 메뉴(화면)별 사용 빈도, **상품 조회 → 장바구니 → 결제 시작 → 결제 성공** 전환율과 이탈 지점, 로그인 방식 비율, 알림 허용률

### 에러
- 화면 오류(ErrorBoundary)와 처리되지 않은 예외 → `$exception` (PostHog 에러 추적)
- 공통 에러 핸들러(`app/lib/error-handler.ts`)의 주요 실패도 캡처
- 서버(loader/action) 에러는 2차 — 우선 Vercel 로그로

## 3. 구현

| 파일 | 내용 |
|------|------|
| `app/lib/analytics.ts` (신규) | `posthog-js` 초기화(키 없으면 아무것도 안 함), `track(event, props)`, `identify`/`reset`, 공통 속성(environment·client) |
| `app/root.tsx` | 초기화, 화면 이동마다 `$pageview`, 로그인 사용자 `identify`, ErrorBoundary에서 예외 캡처 |
| 로그아웃·탈퇴 | `reset` |
| 각 기능 | 위 이벤트 표대로 `track` 호출 (성공 시점에만) |
| 환경변수 | `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST` — Production·Preview에만 (로컬은 없음 → 수집 안 함) |

- 기존 `kend-error-handling-roadmap` 3-1의 `captureError` 헬퍼는 `analytics.ts`로 통합

## 4. 법·심사 반영

- **개인정보처리방침**: 수집 항목에 "서비스 이용기록(화면 조회·기능 사용), 오류 기록", 위탁·**국외이전**에 PostHog(미국 또는 EU — 리전 선택에 따름) 추가 → 출시 전 처리방침 전체 정리 때 반영 (약관·처리방침을 DB로 버전 관리하고 출시 문서를 v1으로 하는 작업 — 2026-11-19 결정)
- **App Store 개인정보 라벨**: Usage Data(제품 상호작용), Diagnostics(충돌·성능) — "사용자에게 연결됨"(회원 ID로 식별), "추적" 아님

## 5. 결정 (2026-12-03 확정)

1. **PostHog 리전**: **US** (`https://us.i.posthog.com`) — 처리방침 국외이전에 미국으로 기재
2. **세션 녹화**: **출시 때 끔** (코드 `disable_session_recording` + 프로젝트 설정도 끔)
3. **개발 서버도 수집**: **예** — 같은 프로젝트, `environment=dev` (운영 도메인 `kend.co.kr`이면 prod, 그 외 dev)

- 환경변수는 `VITE_POSTHOG_KEY` 하나만 필수 (`VITE_POSTHOG_HOST`는 생략 시 US 기본값)
- 프로젝트 설정에서 **클라이언트 IP 저장 안 함(Discard client IP data)** 켬 — 개인정보 최소화
- 주소의 쿼리스트링(검색어·결제 키 등)은 전송 전 제거 (`before_send`)

## 6. 진행 순서 · 테스트

| 단계 | 내용 | 누가 | 확인 |
|------|------|------|------|
| 1 | PostHog 가입 → 프로젝트 생성(리전 선택) → 프로젝트 API 키·호스트 전달(Vercel env로) | 사용자 | — |
| 2 | 초기화·화면 조회·identify·에러 캡처 (development) | Claude | 개발 서버·Kend Dev 사용 → PostHog Live events에 `environment=dev`로 들어오는지 |
| 3 | 이벤트 표 구현 | Claude | 구매 퍼널 한 바퀴(테스트 결제) → 퍼널 차트 확인, 이벤트 속성에 개인정보 없는지 점검 |
| 4 | 운영 머지 | Claude | 운영 앱에서 `environment=prod` 수신 |
| 5 | 대시보드(메뉴별 사용, 구매 퍼널, 로그인 방식, 알림 허용률) | 함께 | — |

예상: 2~4단계 1~1.5일. native 빌드 필요 없음. 비용: 무료 플랜(월 100만 이벤트)으로 출시 초기 충분.
