# KEND 프로젝트 현재 상황 (Overview)

> 최종 업데이트: 2026-12-22
> 프로젝트 현재 상태를 한눈에 보는 **단일 대시보드**. 개발 진행마다 갱신한다.
> 완료 상세 → [changelog-kend.md](./changelog-kend.md) / 큰 계획 → [kend-roadmap-to-launch.md](./kend-roadmap-to-launch.md) / Phase 트래킹 → [kend-milestones.md](./kend-milestones.md)

---

## 🎯 프로젝트 한 줄 요약

**KEND** — 자녀 성장정보 기반 유아용품 추천/거래 플랫폼. React Native WebView(앱) + React Router 웹앱(kend) + 판매자 관리자 웹(kend-seller), 단일 Supabase DB 구조. 현재 **MVP 출시 준비** 단계.

---

## 🚦 지금 상황 (2026-12-22)

- 🟢 **iOS 출시 준비 — P0 전부 완료, P1 개발 항목도 거의 완료.** 남은 일은 대부분 테스트·콘솔 작업. 출시 체크리스트: https://claude.ai/artifact/3UP9QGzyheD4uqKnyrNmQi
- ✅ **12-16~12-22 운영 적용**: 결제 승인 무결성(#11) · 운영 알림(#9, seller 게시판) · 판매자 주문 단위 구매자 취소(#33) · 주문 조회 인덱스·결제 실패 안전망(#12) · 하단 여백 · 배너 5:2 · 당겨서 새로고침 캐시 수정. 운영 관리자 계정 지정
- 🟢 **native**: 외부 링크 인앱 브라우저(#3)·Sentry(#19)까지 완료 → **운영 빌드(#28)만 남음**
- 🟡 **출시 핵심 경로**: 운영 판매자·상품 등록 → 데모 계정·라이브 결제 검증 → 운영 빌드 → 제출. 운영에 판매자·상품이 아직 없음(기준 데이터는 dev와 동일)
- 🟡 **판매자 오픈 준비(#41)**: seller 이미지 업로드 확인, 제공 환경(운영 + 상품 "준비" 상태 추천), 입점 계약 방식, 관리자 상품 관리·비밀번호 변경 여부
- 🚨 iOS 심사: 07-29 appeal 승인(새 빌드 재제출 가능), **출시 준비 마친 뒤 제출**

---

## ✅ 최근 완료

- 2026-12-22: **당겨서 새로고침 캐시 수정** — 스토어 목록 새로고침이 캐시만 돌려주던 버그 ✅
- 2026-12-21: **배너 5:2** (seller 등록 안내 포함) · 운영 관리자 지정 · seller 상품·SKU 인덱스 ✅
- 2026-12-17: **판매자 주문 단위 구매자 취소(#33)** · **운영 알림(#9)** · **주문 조회 인덱스 15개 + 결제 실패 안전망(#12)** · 하단 여백 정리 ✅
- 2026-12-16: **결제 승인 무결성 + 결제 시도 기록(#11)** ✅
- 2026-12-15: 약관 버전 관리·동의 기록·마케팅 동의 · 탈퇴 정리 · 하자 반품 3개월 ✅

> 상세: [changelog-kend.md](./changelog-kend.md)

---

## 🔄 진행 중 / 대기 (active)

| 항목 | 상태 |
|------|------|
| [posthog-analytics-plan](./active/posthog-analytics-plan.md) | 이벤트 운영 반영, 구매 퍼널 한 바퀴 테스트 대기 |
| [environment-separation-plan](./active/environment-separation-plan.md) | E RLS 완료. 남은 것: F 라이브 결제 검증 · G 운영 메일 SMTP(시점 미정) |
| [push-notification-plan](./active/push-notification-plan.md) | iOS 운영 완료·권한 방식 변경 확인 ✅. Android(FCM)는 Android 출시 때 — 정리 후 archive 후보 |
| [web-access-policy](./active/web-access-policy.md) | 2단계 PC·모바일 브라우저 차단(운영만) 미착수 |
| [ops-post-confirm-defect-return](./core/ops-post-confirm-defect-return.md) | 구매확정 후 하자 반품 수동 처리 절차 — 자동화는 출시 후 |
| 교환(exchange) | 정책 미정 — `feature/exchange-policy`·seller `docs/exchange-flow-design-b6` 보존 |
| #10 배송조회 오류 코드(seller) | 운영 배포, 실제 실패 발생 시 확인 |

---

## 📋 다음 작업 (iOS 출시 순서 — 상세는 체크리스트 페이지)

| 항목 | 우선순위 | 비고 |
|------|---------|------|
| 판매자 오픈 준비(#41) → 운영 판매자·상품 등록 | 핵심 경로 | 출시 전엔 상품 상태 "준비"로 등록 |
| 운영 설정 | P2 | 운영 DB 비밀번호 교체, `SWEETTRACKER_API_KEY`, Supabase Pro(백업), Toss 사이트 URL, (SMTP 시점 결정) |
| 라이브 결제 검증 · 리젝 항목 재검증 · QA | P3 | 운영 상품 필요 |
| 데모 계정 · 심사 노트 · App Store Connect · 약관 v1 대표 확인 → 운영 빌드 → 심사 제출 | P4 | 지원 URL `kend.co.kr/support`, 첫 출시는 수동 출시 |

> 결정 대기: 교환 기능 출시 전/후, 입점 계약(서면/앱 동의), 관리자 상품 관리, 메일 발송 시점, `dev.kend.co.kr`, 웹 접근 제한, 가상계좌
> 출시 후: Expo SDK 58(UIScene, ~2027-03 전), 앱 강제 업데이트, 가입 CAPTCHA, Android 출시(FCM 포함), 휴대폰 인증(`feature/phone-auth`), 구매확정 후 하자 반품 자동화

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
