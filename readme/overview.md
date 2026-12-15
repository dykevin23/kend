# KEND 프로젝트 현재 상황 (Overview)

> 최종 업데이트: 2026-12-15
> 프로젝트 현재 상태를 한눈에 보는 **단일 대시보드**. 개발 진행마다 갱신한다.
> 완료 상세 → [changelog-kend.md](./changelog-kend.md) / 큰 계획 → [kend-roadmap-to-launch.md](./kend-roadmap-to-launch.md) / Phase 트래킹 → [kend-milestones.md](./kend-milestones.md)

---

## 🎯 프로젝트 한 줄 요약

**KEND** — 자녀 성장정보 기반 유아용품 추천/거래 플랫폼. React Native WebView(앱) + React Router 웹앱(kend) + 판매자 관리자 웹(kend-seller), 단일 Supabase DB 구조. 현재 **MVP 출시 준비** 단계.

---

## 🚦 지금 상황 (2026-12-15)

- 🟢 **iOS 출시 준비 — P0 kend 작업 완료**, 남은 P0는 앱 외부 링크 갇힘(native). 출시 체크리스트 웹 페이지로 추적: https://claude.ai/artifact/3UP9QGzyheD4uqKnyrNmQi
- ✅ **12-15 운영 적용**: 약관·처리방침 DB 버전 관리 + 동의 기록 + 마케팅 수신 동의, 탈퇴 정리(카카오·네이버 연결 끊기·사진 삭제), 하자 반품 기한 3개월
- ✅ **데이터 보호 묶음 A~D 모두 운영 완료** (RLS · 약관 동의 · 탈퇴 보관 · Storage)
- 🟡 **약관 v1 대표 최종 확인** — 운영 전환 직전에(체크리스트 #39)
- 🟡 **PostHog** — 이벤트 운영 반영, 구매 퍼널 테스트 대기
- 🚨 iOS 심사: 07-29 appeal 승인(새 빌드 재제출 가능), **출시 준비 마친 뒤 제출**

---

## ✅ 최근 완료

- 2026-12-15: **약관·처리방침 버전 관리 + 동의 기록 + 마케팅 수신 동의** — 로그인 시 동의 확인, 개정 시 바뀐 문서만 재동의, seller 약관 관리. dev 테스트 후 운영 ✅
- 2026-12-15: **탈퇴 정리** — 카카오·네이버 연결 끊기, 프로필·자녀 사진 삭제, 안내 문구 ✅
- 2026-12-15: **하자·오배송 반품 기한 3개월** + 구매확정 후 하자 수동 처리 절차 ✅
- 2026-12-14: **결제 복귀 흐름** — 주문 완료 화면, 논리적 뒤로가기, native 스와이프(NAV_STATE) ✅
- 2026-12-11: **리뷰 신고·사용자 차단 (Apple 1.2)** · Storage 정책 · 리뷰 수정·삭제 · 판매자 취소·자동취소 환불 ✅
- 2026-12-10: **RLS 전체 적용** — 45개 테이블 ✅

> 상세: [changelog-kend.md](./changelog-kend.md)

---

## 🔄 진행 중 / 대기 (active)

| 항목 | 상태 |
|------|------|
| [posthog-analytics-plan](./active/posthog-analytics-plan.md) | 이벤트 운영 반영, 구매 퍼널 한 바퀴 테스트 대기 |
| [environment-separation-plan](./active/environment-separation-plan.md) | E RLS 완료. 남은 것: F 라이브 결제 검증(void 포함) · G 운영 메일 SMTP |
| [push-notification-plan](./active/push-notification-plan.md) | iOS 운영 완료·권한 방식 변경 확인 ✅. Android(FCM)는 Android 출시 때 — 정리 후 archive 후보 |
| [web-access-policy](./active/web-access-policy.md) | 2단계 PC·모바일 브라우저 차단(운영만) 미착수 |
| [ops-post-confirm-defect-return](./core/ops-post-confirm-defect-return.md) | 구매확정 후 하자 반품 수동 처리 절차 — 자동화(앱 안 신청·정산 조정)는 출시 후 |
| 교환(exchange) | 정책 미정 — `feature/exchange-policy`·seller `docs/exchange-flow-design-b6` 보존 |

---

## 📋 다음 작업 (iOS 출시 순서 — 상세는 체크리스트 페이지)

| 항목 | 우선순위 | 비고 |
|------|---------|------|
| 앱 외부 링크 갇힘 (native) | P0 | 결제·로그인 도메인만 앱 안에서, 나머지는 외부 브라우저 |
| 반품·배송조회 실패 알림 · 남은 상품 구매자 취소(#33) · void + 결제 시도 기록 | P1 | seller: 배송조회 오류 코드 버그 |
| 운영 설정 | P2 | 운영 DB 비밀번호 교체, `SWEETTRACKER_API_KEY`, Supabase Pro(백업), SMTP, Toss 사이트 URL |
| 라이브 결제 검증 → 약관 v1 최종 확인 · 데모 계정·App Store Connect → 심사 제출 | P3·P4 | 지원 URL `kend.co.kr/support`, 첫 출시는 수동 출시 |

> 출시 후: Expo SDK 58(UIScene, ~2027-03 전), 앱 강제 업데이트, 크론 실패 알림, 가입 CAPTCHA, Android 출시(FCM 포함), 휴대폰 인증(`feature/phone-auth`), 구매확정 후 하자 반품 자동화

---

## 🏗️ 시스템 아키텍처 스냅샷

- **kend** (웹): React Router SSR, Remix-style loader/action, Tailwind + shadcn/ui
- **kend-native** (앱): React Native + WebView (iOS/Android)
- **kend-seller** (판매자 관리자): 웹 전용
- **Supabase dev/prod 분리** (2026-11): dev = 로컬·개발 서버(development 브랜치), prod = `kend.co.kr`(master). PostgreSQL + Drizzle ORM (RLS 전체 적용 2026-12-10 — `app/sql/policies/rls_policies.sql`, Storage 정책 `storage_policies.sql`(12-11), 주문·결제·리뷰 수정 쓰기는 서버 전용)
- **결제**: TossPayments — 운영 라이브 키, 개발 테스트 키 (실결제 검증 전)
- **분석**: PostHog (화면·이벤트, 개인정보 제외)
- **앱 푸시**: DB 트리거 → pg_net → Edge Function `send-push` → Expo Push (iOS)
- **소셜 로그인**: Google, Kakao, Naver, Apple (탈퇴 시 Apple·카카오·네이버 연결 해제 — `social-tokens.server.ts`)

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

> 전체 목록·우선순위·담당은 체크리스트 페이지(위 링크)가 기준. 여기는 요약.

- [ ] iOS 심사 통과
- [x] Toss 계약심사·라이브 키 → [ ] 라이브 실결제·취소 검증 (+ confirm 실패 void)
- [x] 통신판매업 신고·신고번호 표시·중개자 고지
- [x] 주문 라이프사이클 · 판매자 취소·자동취소 환불 · 하자 반품 기한 3개월 → [ ] 교환(정책 미정)
- [x] 환경 분리 · 도메인 · 소셜 로그인 5종 · 앱 푸시(iOS)
- [x] RLS · Storage 정책 · 탈퇴 시 거래기록 보관 · 약관 동의 기록·버전 관리 · 탈퇴 소셜 연결 끊기·사진 삭제 → [ ] 약관 v1 대표 최종 확인
- [x] 리뷰 신고·차단(Apple 1.2) · 이용약관 신고·차단 조항 · seller 신고 관리 운영 배포
- [x] 리젝 위험: Apple 토큰 철회, 네이버 CSRF → [ ] 앱 외부 링크 갇힘(native)
- [ ] PostHog 이벤트 테스트 · native 충돌 모니터링
- [ ] 운영 메일 SMTP · DB 백업(prod Supabase Pro) · 데모 계정·App Store Connect 입력

---

## 🔮 장기 로드맵 (출시 후)

- **휴대폰 인증(SMS OTP) 도입** — `feature/phone-auth` 브랜치(원격 백업 12-10), 출시 후 재개
- React Query 기반 CSR 전환 (SSR 병목 완화) — [client-rendering-plan](./todo/client-rendering-plan.md)
- C2C 2차 시장 (MVP Phase 2) — [application-architecture §MVP Roadmap](./core/application-architecture.md)
- NICE 본인확인 서비스 업그레이드 (결제/본인확인)
- 성장 데이터 더미 → 실데이터 점진 전환 — [growth-data-transition-plan](./todo/growth-data-transition-plan.md)
