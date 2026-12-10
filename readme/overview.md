# KEND 프로젝트 현재 상황 (Overview)

> 최종 업데이트: 2026-12-10
> 프로젝트 현재 상태를 한눈에 보는 **단일 대시보드**. 개발 진행마다 갱신한다.
> 완료 상세 → [changelog-kend.md](./changelog-kend.md) / 큰 계획 → [kend-roadmap-to-launch.md](./kend-roadmap-to-launch.md) / Phase 트래킹 → [kend-milestones.md](./kend-milestones.md)

---

## 🎯 프로젝트 한 줄 요약

**KEND** — 자녀 성장정보 기반 유아용품 추천/거래 플랫폼. React Native WebView(앱) + React Router 웹앱(kend) + 판매자 관리자 웹(kend-seller), 단일 Supabase DB 구조. 현재 **MVP 출시 준비** 단계.

---

## 🚦 지금 상황 (2026-12-10)

- 🟢 **iOS 출시 준비 — 데이터 보호 묶음 진행 중**. RLS 전체(45개 테이블)를 dev 시험·앱 테스트 후 **운영 적용 완료**(12-10). 남은 데이터 보호: Storage 정책 → 약관 동의 기록
- ✅ **보안 보강** — 주문 금액 서버 재계산(조작 차단), 주문·결제 쓰기 서버 전용, 재고·크론 함수 공개 키 실행 차단 (12-09, 운영)
- ✅ **리젝 위험 웹 항목** — 탈퇴 시 Apple 토큰 철회·네이버 state CSRF(11-30), 통신판매업 신고번호·중개자 고지 표시
- ✅ **탈퇴 시 거래기록 보관**(12-07) · **반품 환불 즉시 처리 + 하루 1회 크론**(12-08, Vercel CPU 초과로 팀 정지 → Pro 전환)
- 🟡 **PostHog** — 화면 조회·식별 확인, 이벤트는 운영 반영·퍼널 테스트 대기
- 🚨 iOS 심사: 07-29 appeal 승인(새 빌드 재제출 가능), **출시 준비 마친 뒤 제출**

---

## ✅ 최근 완료

- 2026-12-10: **RLS 전체 적용** — 45개 테이블·판별 함수·칼럼 권한·판매사 승인 보호, kend·seller 앱 테스트 후 운영 적용, 비로그인 조회 차단 확인 ✅
- 2026-12-09: **주문 금액 서버 재계산 + 주문·결제 서버 쓰기 + 내부 함수 권한 회수** ✅
- 2026-12-08: **반품 환불 승인 즉시 트리거 + 하루 1회 보조 크론** — 운영 호출 확인 ✅
- 2026-12-07: **탈퇴 시 거래기록 보관·진행 중 주문 탈퇴 차단** — dev·운영, 탈퇴 테스트 ✅
- 2026-11-30: **Apple 토큰 철회 · 네이버 state CSRF** ✅ / 통신판매업 신고번호·중개자 고지·상품 상세 판매자 정보(운영 반영)
- 2026-11-25: **앱 푸시 알림 운영 적용** — 빌드 28 수신·탭 이동 ✅

> 상세: [changelog-kend.md](./changelog-kend.md)

---

## 🔄 진행 중 / 대기 (active)

| 항목 | 상태 |
|------|------|
| [launch-data-protection-plan](./active/launch-data-protection-plan.md) | A RLS·C 탈퇴 보관 운영 완료. 남은 것: **D Storage 정책** → **B 약관 동의·버전 관리**(seller 관리 화면 포함) |
| [posthog-analytics-plan](./active/posthog-analytics-plan.md) | 이벤트 운영 반영, 구매 퍼널 한 바퀴 테스트 대기 |
| [environment-separation-plan](./active/environment-separation-plan.md) | E RLS 완료. 남은 것: F 라이브 결제 검증(void 포함) · G 운영 메일 SMTP |
| [push-notification-plan](./active/push-notification-plan.md) | iOS 운영 완료. 권한 방식 변경 운영 반영(확인 기록 없음), Android(FCM)는 Android 출시 때 |
| [web-access-policy](./active/web-access-policy.md) | 2단계 PC·모바일 브라우저 차단(운영만) 미착수 |
| 교환(exchange) | 정책 미정 — `feature/exchange-policy`·seller `docs/exchange-flow-design-b6` 보존 |

---

## 📋 다음 작업 (iOS 출시 순서)

| 항목 | 우선순위 | 비고 |
|------|---------|------|
| Storage 정책 보정 | 바로 | `sellers`·`products` 버킷을 아무 회원이나 수정·삭제 가능 → 해당 판매사만 |
| 약관·처리방침 DB 버전 관리 + 동의 기록 | 출시 전 필수 | seller 관리자 입력, 출시 문서를 v1로, 처리방침 전체 정리(위탁 업체·이용 행태 분석) |
| 결제 후 "주문 완료" 화면 · 탈퇴 안내 문구 + 카카오·네이버 연결 끊기 | 출시 전 | 결제 복귀 후 주문/배송 화면에서 뒤로가기 막힘 해결 |
| 판매자 취소·SLA 자동취소 Toss 환불 누락 · 배송조회 오류 코드 버그(seller) | 출시 전 | 운영 `SWEETTRACKER_API_KEY` 갱신도 |
| confirm 실패 void → prod 판매자·상품 등록 → 라이브 소액 결제·취소 | 출시 전 | 운영 주문 푸시·부분취소(C072) 함께 확인 |
| 운영 메일 SMTP · native 충돌 모니터링 · 운영 DB 비밀번호 교체 | 출시 전 | |
| 커스텀 도메인 + Google 브랜딩 | App Store 제출 2~3주 전 권장 | 늦어져도 무방 |
| 데모 계정·App Store Connect 입력 → 심사 제출 | 마지막 | 지원 URL `kend.co.kr/support` |

> 출시 후: Expo SDK 58(UIScene, ~2027-03 전), 앱 강제 업데이트, 크론 실패 알림, 가입 CAPTCHA, Android 출시(FCM 포함), 휴대폰 인증(`feature/phone-auth`)

---

## 🏗️ 시스템 아키텍처 스냅샷

- **kend** (웹): React Router SSR, Remix-style loader/action, Tailwind + shadcn/ui
- **kend-native** (앱): React Native + WebView (iOS/Android)
- **kend-seller** (판매자 관리자): 웹 전용
- **Supabase dev/prod 분리** (2026-11): dev = 로컬·개발 서버(development 브랜치), prod = `kend.co.kr`(master). PostgreSQL + Drizzle ORM (RLS 전체 적용 2026-12-10 — `app/sql/policies/rls_policies.sql`, 주문·결제 쓰기는 서버 전용)
- **결제**: TossPayments — 운영 라이브 키, 개발 테스트 키 (실결제 검증 전)
- **분석**: PostHog (화면·이벤트, 개인정보 제외)
- **앱 푸시**: DB 트리거 → pg_net → Edge Function `send-push` → Expo Push (iOS)
- **소셜 로그인**: Google, Kakao, Naver, Apple

> 상세: [core/application-architecture.md](./core/application-architecture.md)

---

## 📂 문서 구조

| 폴더 | 역할 |
|------|------|
| `core/` | 프로젝트 기반 reference (아키텍처, DB, 인증, UI, 결제 등) |
| `active/` | 현재 진행 중인 plan/todo |
| `todo/` | 아직 시작 전 plan |
| `archive/` | 완료/보류 |
| `changelog-{kend,seller,native}.md` | 시스템별 변경 이력 (3개 프로젝트 수동 sync) |

> 규칙: [core/readme-structure-guide.md](./core/readme-structure-guide.md)

---

## 🚧 출시 전 반드시 필요한 작업 (체크리스트)

- [ ] iOS 심사 통과
- [x] 결제 E2E 검증(테스트 키) / [x] Toss 계약심사·라이브 키 → [ ] 라이브 실결제·취소 검증 (+ confirm 실패 void)
- [x] 통신판매업 신고·신고번호 표시·중개자 고지
- [x] 주문 라이프사이클 → [ ] 판매자 취소·SLA 자동취소 환불 누락 수정 · [ ] 교환(정책 미정)
- [x] Supabase dev/prod 환경 분리 · 도메인 · 소셜 로그인 5종 운영 전환
- [x] 앱 푸시 알림(iOS)
- [x] 전체 테이블 RLS · 탈퇴 시 거래기록 보관 → [ ] Storage 정책 · [ ] 약관 동의 기록
- [ ] PostHog 이벤트 테스트 + native 충돌 모니터링
- [x] 리젝 위험 항목: Apple 토큰 철회, 네이버 state CSRF
- [ ] 운영 메일 SMTP · [ ] DB 백업(prod Supabase Pro) · [ ] 데모 계정·App Store Connect 입력

---

## 🔮 장기 로드맵 (출시 후)

- **휴대폰 인증(SMS OTP) 도입** — `feature/phone-auth` 브랜치(원격 백업 12-10), 출시 후 재개
- React Query 기반 CSR 전환 (SSR 병목 완화) — [client-rendering-plan](./todo/client-rendering-plan.md)
- C2C 2차 시장 (MVP Phase 2) — [application-architecture §MVP Roadmap](./core/application-architecture.md)
- NICE 본인확인 서비스 업그레이드 (결제/본인확인)
- 성장 데이터 더미 → 실데이터 점진 전환 — [growth-data-transition-plan](./todo/growth-data-transition-plan.md)
