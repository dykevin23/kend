# Kend 출시 마일스톤 보드

> [kend-roadmap-to-launch.md](kend-roadmap-to-launch.md) 기반 실행 트래커.
> 로드맵 = 계획 문서 (안정적) / 본 문서 = 진행 트래킹 (live, 주간 업데이트)
>
> **상위 목표**: 2026년 안 출시
> **내부 타겟**: 2026-09-30 (버퍼를 앞에 두기 위한 tight 스케줄)
> 9월 미달성 시 10~12월로 자연스럽게 이연 가능. 외부 의존성(법인/Toss/NICE)만 지연 없도록 관리.

---

## 🔖 현재 상태

> near-term 현황 요약은 **[overview.md](overview.md)** (단일 대시보드)에서 본다. 본 문서는 **Phase별 전체 트래커** — 출시까지 남은 전 범위를 추적한다.
>
> **2026-08-04 핵심**: ✅ Phase 2 종료(재고차감/복원 포함) / 🆕 **Phase 2.5(주문 라이프사이클 완결) 신설** — 구매확정·반품환불교환·문의·SLA·배송예외·플랫폼배송비를 하나로 묶음, 구 P3-1과 P2-9(선택→필수)를 흡수 / 정산은 **Phase 3.5**로 이동(구 Phase 3) / Phase 2 선택 편의기능(구 P2-7·8·10)은 Phase 2.5·Phase 3(관리보완)로 재배치 / 🚨 iOS 심사 정체 지속
>
> **2026-09-07 갱신**: ✅ **Phase 3.5(정산) 종료**(2026-09-03, kend-seller 전부 완료) / ✅ Phase 3 중 **리뷰 작성/조회(kend)** + **찜 목록 스토어 탭** 완료·실사용 테스트 통과 — 리뷰관리(답변/통계/필터)는 kend-seller가 이어서 진행 중
>
> **2026-09-10 갱신**: Toss 계약심사 회신 대응 중(회신까지 1~2개월 지연 안내) / 결제 앱 WebView 흐름 보강(P1-4) + kend-native 짝 변경 EAS 빌드 대기 / readme 현행화 — stale 항목 정정, **Phase 4에 P4-4(UX 기술부채: 캐싱·앱스킴) 신설**, 주간 로그 폐지
>
> **2026-09-16 갱신**: ✅ Phase 3 블록 항목 **"현재 위치로 주소 찾기"** — kend 웹↔네이티브 브릿지+역지오코딩, kend-native 위치 브릿지 별도 연동까지 실사용 테스트 통과로 해소(단, Android 실기기 테스트는 미수행) / (2026-09-11) 결제 실패 시 재고 미복원 버그 수정+데이터 복구, 후속 안전망 2건은 P4-3으로 이연 기록됨
>
> **2026-09-17 갱신** (공유문서 sync 반영, 3차): kend-seller Phase 3 진척 대량 반영 — **B-1 상품수정·B-2 재고관리(Stocks Keeping)·B-3 Seller 대시보드+디자인시스템 리뉴얼·B-5 공지사항·B-7 리뷰관리 전부 완료·실사용 테스트 통과** 확인(트래커가 그동안 stale했던 것 정정, B-5는 테스트대기→완료로 두 번 정정 끝에 확정). **B-4(CS관리)는 구현 완료, 실사용 클릭 테스트만 대기**. 판매자 self-service 정산조회 화면도 구현됨(테스트 대기). 남은 kend-seller 항목은 B-6(교환, 정책대기) 뿐
>
> **2026-09-21 갱신**: ✅ Phase 3 **"최근 본 상품"(kend)** 구현·실사용 테스트 통과로 완료 — 조회 기록을 상품상세 loader에 뒀다가 `ProductCard`의 `prefetch="intent"`로 오탐지되는 버그를 발견해 컴포넌트 마운트 후 액션으로 분리(향후 "조회수/방문 기록" 류 기능은 loader가 아니라 이 패턴을 따를 것). **팔로워 수** 항목은 드롭 결정 + `follows` 테이블/`profiles.stats` 실제 DB drop 완료. 상품상세 타이틀 옆 별점/리뷰수 하드코딩(09-07에 놓쳤던 블록) 추가 발견·수정. 남은 Phase 3: CS관리(B-4)·정산조회 화면 테스트 대기, 상품 카테고리/태그필터·사이즈표 미착수, 교환(B-6) 정책 대기
> **2026-11-25 갱신**: ✅ **EXT-5 Toss 계약심사 완료**(10-15) → 라이브 키 운영 적용 / ✅ **P4-1 환경 분리** A~D 완료·운영 전환(11-11: prod Supabase·도메인 `kend.co.kr`·소셜 로그인 5종·Vercel Production/Preview) — 남은 RLS·라이브 결제 검증·메일은 P4-3 / ✅ **P5-1 디자인 리뉴얼** 적용(10-15~23) / ✅ **앱 푸시 알림(iOS)** 운영 적용 — Phase 3 "알림 설정 저장 안 됨" 해소, P0-1 placeholder 리젝 위험 1건 제거 / 🟡 EXT-1b 통신판매업 신고 접수(11-17), 신고증 대기 / 운영 앱 빌드 28 TestFlight

> **2026-12-10 갱신**: ✅ **P4-3 전체 테이블 RLS** 운영 적용(45개 테이블, kend·seller 앱 테스트 후) + 주문 금액 서버 재계산·주문/결제 서버 쓰기·내부 함수 권한 회수 / ✅ 탈퇴 시 거래기록 보관(12-07) / ✅ 반품 환불 트리거 즉시 처리(12-08, Vercel CPU 초과 → Pro) / ✅ **EXT-1b 통신판매업 신고번호 표시·중개자 고지** / ✅ 리젝 위험 Apple 토큰 철회·네이버 CSRF(11-30) / 🟡 PostHog 이벤트 테스트 대기 / 남은 데이터 보호: Storage 정책 → 약관 동의 기록

> **2026-12-15 갱신**: ✅ **P4-3 약관·처리방침 DB 버전 관리 + 동의 기록 + 마케팅 수신 동의** 운영 적용(로그인 시 동의 확인·개정 재동의, seller 약관 관리, v1 4종 — 대표 최종 확인은 운영 전환 전) / ✅ 탈퇴 정리(카카오·네이버 연결 끊기·사진 삭제) / ✅ 하자 반품 기한 3개월 / ✅ 결제 복귀 흐름(주문 완료 화면·논리적 뒤로가기, 12-14) → 데이터 보호 묶음 A~D 완료([archive](archive/launch-data-protection-plan.md))

> **2026-12-22 갱신**: ✅ **P4-3 결제 승인 무결성(void·결제 시도 기록) · 운영 알림(seller 관리자 게시판) · 주문 조회 인덱스(P1-3 잔여) · 결제 실패 안전망** 운영 적용(12-16~17) — 09-14 이연 안전망 2건 해소 / ✅ 판매자 주문 단위 구매자 취소 / ✅ native Sentry(#19)·외부 링크(#3) → 운영 빌드만 남음 / 운영 관리자 지정, 남은 핵심: 1호 판매자 온보딩 → 라이브 결제 → 제출

> **2026-12-11 갱신**: ✅ **P4-3 Storage 정책**(데이터 보호 D) · **판매자 취소·SLA 자동취소 Toss 환불 누락 수정** 운영 적용 / ✅ **리뷰 신고·사용자 차단(Apple 1.2 UGC)** 운영 적용 — P0-1 리젝 위험 1건 제거(seller 신고 관리 화면 운영 배포 대기) / ✅ 리뷰 수정·삭제·사진 확대, 자녀 사진 저장 오류(413)·사진 자동 압축, 주문 상세 취소 사유 / 출시 체크리스트를 웹 페이지로 추적(overview 링크)
>
> ⚠️ **스케줄**: 아래 "주요 마일스톤" 표의 Phase 종료일(5~9월)은 전부 지난 계획치. **상위 목표 = 연내 출시**는 유효, 내부 타겟(9월 말)은 Toss 심사 지연으로 10~12월 이연 가능. Phase별 Due 재산정은 대표님과 협의 필요 (미완료 액션).

---

## 사용법

### Story / Sub-task 구조
- **Story**: 큰 단위 작업 (3~8일 분량). 사전 정의.
- **Sub-task**: 각 Story 착수 시점에 체크리스트로 추가. 현재 컨텍스트 기준으로 그때그때 쪼갬.

### 상태 표기
- 🟡 **Todo** — 착수 전
- 🟢 **In Progress** — 진행 중
- ⏸ **Holding** — 외부 의존성 대기 / 의사결정 대기
- ✅ **Done** — 완료
- ❌ **Dropped** — 출시 후로 이연 결정

### 운영 규칙
- 매주 금요일 진행 점검 → 지연 발생 시 다음 주 월요일 계획 조정
- Story 착수 직전: Sub-task 체크리스트 추가
- Phase 진입 게이트마다 선택 항목 포함/드롭 결정

---

## 주요 마일스톤

| Phase | 종료 목표일 | 주요 내용 |
|-------|-----------|----------|
| Phase 0 | **2026-05-01 (금)** | iOS 심사 통과, 잔여 마무리 |
| Phase 1 | **2026-05-29 (금)** | 휴대폰 인증, 결제+주문 도메인 |
| Phase 2 (필수) | **2026-07-01 (수)** | 주문/배송/재고/유저 화면/배송비 |
| Phase 3 | **2026-07-17 (금)** | 정산 시스템 |
| Phase 2 (선택) | **2026-08-07 (금)** | Seller 편의 기능 — Phase 4 진입 시 재평가 |
| Phase 4 | **2026-08-07 (금)** | 환경 분리, 통합 QA, 실운영 전환 |
| Phase 5 (개발) | **2026-09-04 (금)** | 디자인 수정 반영 + 회귀 테스트 |
| 스토어 제출 | **2026-09-07 (월)** | 심사 2~3주 버퍼 |
| 🚀 **출시** | **2026-09-28 ~ 09-30** | 내부 타겟. 지연 시 연내 출시 범위에서 조정 |

> ⚠️ **디자인 시안 수령 협의 필요**: 로드맵은 9월 초중순 수령 가정이지만, 9월 말 출시 타겟이면 **8월 초**까지 당겨져야 함. 대표와 일정 조율 필요.

---

## 외부 의존성 트랙 (병렬 진행)

> 내부 개발과 별개로 시간이 드는 항목. 조기에 걸어두지 않으면 막힘.

| ID | 항목 | 상태 | Due | 비고 |
|----|------|------|-----|------|
| EXT-1 | 법인 설립 | ✅ **Done** (2026-07 초) | — | 완료 → 실키·정산계좌·NICE 언블록 |
| EXT-1b | 통신판매업 신고 | ✅ **신고번호 제2026-서울서초-3908호 (2026-11-17)** | 완료 | 2026-11-30 kend 사업자 정보·상품 상세·결제 화면에 신고번호 표시 + 통신판매중개자 고지 적용. 이하 이전 메모: | 신고엔 "구매안전서비스 이용확인증"이 필요한데, 이건 Toss PG계약 체결 시 발급됨 → 순서: 사업자등록(완료) → Toss PG계약(EXT-5, 진행중) → 이용확인증 발급 → 구청에 통신판매업신고 → 신고번호 발급. Toss 확인 결과 신고번호 없이도 PG계약·카드사 심사는 진행 가능(비블로킹). 실 서비스 운영 전까지는 신고 완료 필요 |
| EXT-2 | SMS 벤더 선택 | ⏸ Holding (출시 후) | — | 휴대폰 인증 이연에 따라 보류 |
| EXT-3 | TossPayments 테스트 키 | 🟢 **대체 검증 완료** | — | docs 테스트 키로 E2E 검증 완료. 본인 테스트 키는 법인 상점 가입 시 발급 |
| EXT-4 | 스마트택배 API 신청 | 🟡 Todo (미신청) | Phase 2 전 | 영업일 단위 발급 → 배송(P2-3) 전 걸어둬야 함 |
| EXT-5 | TossPayments 실키 전환 | ✅ **Done** — 계약심사 완료(2026-10-15), 라이브 위젯 키 운영(Vercel Production) 적용(2026-11-11) | — | 실결제·취소 1사이클 검증은 P4-3(운영 판매자·상품 등록 후) |
| EXT-6 | NICE 본인확인 | ⏸ **Holding (필요성 낮음)** | — | 본인확인 불필요 방향(휴대폰 인증도 이연). 먼 미래 재검토, 안 할 수도 있음 |
| EXT-7 | TossPayments 지급대행(정산 송금) 신청 | 🟡 **신청 가능** (EXT-5 완료, 신청 여부 확인 필요) | EXT-5 이후 | 결제 실키 승인이 선행돼야 지급대행 신청 가능. 승인되면 P3.5-1이 "Toss 셀러 등록/KYC API 연동"으로 구체화됨. 거절 시 수동 송금으로 유지 |

> 📌 Toss 심사 대비 체크리스트: [tosspayments-review-checklist.md](tosspayments-review-checklist.md)

---

## 보드

### Phase 0 — 잔여 마무리 (2026-04-27 ~ 2026-05-01)

#### 🚨 P0-1. iOS 심사 — **Guideline 5.6 재제출 정지 → appeal 승인, 재제출은 개발 완성도 확보 후로 의도적 보류**
- **Due**: 2026-05-01 → **미해결 (전략적 보류)**
- **우선순위**: 🔴 블로커 (단, 지금 당장 급한 액션은 없음 — 아래 참고)
- **전체 타임라인**:
  - 2026-04-14: 최초 리젝 4건 (4.8 로그인 / 2.1(a) 카메라 크래시 / 4 iPad UI / 2.1(a) 결제·버튼 미완성)
  - 2026-04-15: 카메라 크래시 수정(`NSCameraUsageDescription` 등), Vision Pro 해제 → 재제출
  - (이후) 결제 "서비스 준비 중" placeholder UI로 교체 → 재제출
  - **2026-06-23**: Apple이 **Guideline 5.6 Developer Code of Conduct — Review Suspended**로 거절. "품질 기준 미달", "이 앱은 재제출 자격 없음, 답변/재제출 검토 안 하고 자동 거절 처리". placeholder content/unfinished 요소를 콕 집어 지적 → 반복 위반 시 Developer Program 제명 경고까지 포함된 심각한 등급
  - 2026-07-22: 부당하다고 판단해 App Review Board에 appeal 제출
  - **2026-07-29**: Apple 답변(Appeal Ticket APL512440) — "Guideline 5.6.4 이슈는 해소된 것으로 판단, 검토를 진행하려면 **새 binary를 재제출**하라." (새 App ID/앱 레코드가 아니라 **같은 앱에 새 빌드**를 의미)
  - 증빙(로컬 전용, gitignore): [ios-review-evidence/](active/ios-review-evidence/) — 06-23 suspension, 07-22 appeal 접수, 07-29 appeal 승인 스크린샷
- **현재 판단 (2026-08-25)**: 07-29 이후 아직 재제출 안 함 — **의도적 보류**. 06-23 거절 사유가 "placeholder content/unfinished"였던 만큼, `PAYMENT_COMING_SOON`으로 막힌 현재 상태에서 무리하게 재제출하면 같은 사유로 다시 걸릴 위험이 높다고 판단. Phase 2.5 개발 완성도를 더 끌어올린 뒤 재제출하는 쪽으로 전략 확정
- **현재 (2026-12-15)**: 운영 앱 분리(`com.kend.app` → `kend.co.kr`) 후 빌드 27·28 TestFlight 동작 확인. placeholder 리스크였던 **알림 설정은 실제 앱 푸시로 구현**(빌드 28). RLS·Storage·Apple 토큰 철회·네이버 CSRF·**리뷰 신고·차단(1.2)** 완료(12-11), 약관 동의·탈퇴 소셜 연결 끊기·결제 복귀 흐름 완료(12-15). 남은 출시 준비(앱 외부 링크·라이브 결제 검증·SMTP·데모 계정 등) 후 제출 — 순서는 [overview.md 다음 작업](overview.md)
- **TestFlight ≠ 심사 제출**: Internal Testing은 App Review를 거치지 않으므로, TestFlight 테스트 빌드는 재제출 자격과 무관하게 자유롭게 만들어도 됨. "Submit for Review" 버튼을 누르는 순간만 실제 심사 제출(suspension 관련)이 발동
- **재제출 전 필수 체크리스트** (Apple 06-23 Next Steps 기준):
  - [ ] placeholder/미완성 UI 전부 제거 (결제 "준비 중" 화면 재검토 — 가능하면 Toss 실키 적용 후 실제 동작 상태로)
  - [ ] 04-14 지적 4건 iPhone 실기기 재검증 (Apple Sign In, 카메라, iPad only 제외, 마이페이지 버튼)
  - [ ] 전 화면 안정성/일관성 재점검 후 새 build number로 제출
- **참고**: [ios-review-rejection-apr14.md](archive/ios-review-rejection-apr14.md) (4/14 스냅샷, 이후 경과는 위 타임라인)
- **note**: 심사 정체는 **출시(release)만 막고 개발은 막지 않음** → 개발 병렬 진행

#### 🟢 P0-2. 1차 내부 테스트 잔여 처리 (대부분 완료, swipe rollout 잔여)
- **Due**: 2026-05-01 (일부 잔여 진행 중)
- **참고**: [internal-test-1st.md](archive/internal-test-1st.md) (15/18 완료, 잔여 2건은 휴대폰 인증 이연분)
- **포함**: 스와이프 뒤로가기 UX 개선, 네이티브 스와이프 차단 URL blacklist 적용
- **제외**: 휴대폰 인증 연계 2건 (→ Phase 1에서 통합)
- **Sub-task**:
  - [x] Cache-Control 정책 조정 — [app/entry.server.tsx](../app/entry.server.tsx) (`/auth`, `/payments`, `/children` 민감 경로 `no-store` / 그 외 `private, max-age=60`)
  - [x] iOS 실기기 swipe back 진단 (가설: bfcache 미작동 → 결과: **bfcache가 아닌 React Router single fetch의 loader 재실행**이 원인)
  - [x] `clientLoader` 캐시 헬퍼 도입 + `/stores`, `/stores/:storeId` 2개 라우트 적용
  - [ ] **캐싱 전략 재정립** — 2026-09-09: `clientLoader` 영구캐시가 "스토어 목록 stale" 버그를 유발함 확인. `makeCachedClientLoader` 삭제 + 전 라우트 항상 신선 방향으로 재확정 → [data-freshness-caching-policy.md](todo/data-freshness-caching-policy.md) (구 `client-loader-cache-rollout.md`는 archive)
  - [x] 네이티브 스와이프 차단 URL blacklist 적용 (2026-09-10, 결제 리다이렉트 구간 포함해 재정비 — [native-swipe-blacklist.md](active/native-swipe-blacklist.md))

#### 🟢 P0-3. 에러 핸들링 — 대부분 완료, QA성 잔여만
- **Due**: 2026-05-01 → 잔여는 Phase 4 QA로 흡수
- **참고**: [kend-error-handling-roadmap.md](todo/kend-error-handling-roadmap.md) (v2.0, 완료 항목 다수 — 착수 시 status pass 필요)
- **✅ 구현됨**: 공통 에러 핸들러 `app/lib/error-handler.ts` · Auth 만료 `useAuthListener.ts` · Toast · 이미지 검증 `validate-image.ts` · 오프라인 감지 `useNetworkStatus`+`offline-banner` · console.log 정리 · 결제 플로우 에러처리(위젯 초기화 실패 UI+재시도, 취소/실패 분기, 2026-09-10)
- **잔여 Sub-task**:
  - [ ] PostHog — 연동·화면 조회·오류 기록 ✅(12-03), 이벤트 운영 반영·테스트 대기(12-07) ([posthog-analytics-plan](active/posthog-analytics-plan.md))
  - [ ] Edge Function 응답 표준화 `_shared/response.ts`
  - [ ] WebView 에러 브리지 (N-2, kend-native 연동 필요)
  - [ ] 폼 validation 표준화 → [form-validation-standard.md](todo/form-validation-standard.md) (출시 후로도 가능)

---

### Phase 1 — 핵심 기반 (2026-05-04 ~ 2026-05-29)

#### ❌ P1-1. 휴대폰 인증 SMS OTP 연동 — **출시 후로 이연 (2026-06-17 결정)**
- **결정 배경**: SMS OTP는 본인인증(NICE)이 아니라 번호 점유 확인일 뿐 → MVP 블로커 아님. 계정 복구는 이메일 재설정으로 대체
- **코드 보존**: 전체 구현(게이트/OTP Edge Function/추가정보/아이디·비번 찾기/번호 중복방지/트리거)을 `feature/phone-auth` 브랜치(commit d6ec2b0)에 보존. kend-newbuild 미반영
- **재개 시**: 브랜치 병합 → 마이그레이션(0016/0017) + Edge Function 배포 + SMS 벤더 확정 + RLS
- **참고**: [phone-auth-plan.md](todo/phone-auth-plan.md) (상단 보류 배너)

#### ✅ P1-2. 계정 복구 flow — **이메일 재설정으로 대체 완료 (2026-06-17)**
- **완료**: 이메일 기반 비밀번호 재설정(`/auth/find-password` → `/auth/reset-password`, token_hash 방식 포함), 계정 열거 방지, 로그인/재설정 UX 수정
- **제거**: 아이디 찾기 (본인 인증 수단 없이 이메일 반환 불가 → 기능 제외, 404 링크 정리)
- **이연**: 소셜 추가정보 입력 flow, 기존 회원 휴대폰 번호 보강 → 휴대폰 인증(P1-1)과 함께 출시 후로
- **잔여 todo**: 폼 validation 표준화 [form-validation-standard.md](todo/form-validation-standard.md)

> 📌 **P1-3~P1-5는 코드 확인 결과 대부분 구현됨 (2026-06-18 정정).** 4/24 보드의 "미착수"는 오류. 남은 핵심은 **결제 플래그 해제 + Toss 키(EXT-3) + 실테스트**, 그리고 환불/취소 실행 로직.

#### ✅ P1-3. 주문 도메인 DB 설계 — **테이블·배치·RLS·인덱스 ✅**
- **✅ 완료**: [orders/schema.ts](../app/features/orders/schema.ts)에 order_groups · payments · orders · order_items · deliveries · delivery_items + 상태 enum 전체, 마이그레이션 적용. 상태 머신 정의 포함
- **✅ 배치**: `expire_pending_orders`(`payment_in_progress` → `failed` 미응답 정리) 구현 완료 + pg_cron 등록. 임계치 15분/주기 5분으로 튜닝됨 (2026-08, changelog 참고). *(구 "미구현" 기록은 stale였음, 2026-09-10 정정)*
- **✅ RLS — 2026-12-10 전체 테이블 운영 적용 (P4-3)**. 이전 기록: 범위는 주문 도메인이 아니라 **DB 전체 ~33개 테이블**(kend/seller 공유). 실데이터 없어 긴급도 낮음. 정책 작성·테스트는 개발단계 선행(막판 금지)
- **✅ 인덱스 — 2026-12-17 운영 적용**: 0046 주문·결제·배송·리뷰·문의 15개(조회 13종 EXPLAIN 확인) + seller 0016 `products(seller_id)`·`product_stock_keepings(product_id)`(12-21)

#### ✅ P1-4. TossPayments 결제창 + 주문-결제 트랜잭션 — **E2E 검증 완료, 앱 결제흐름 보강까지**
- **Due**: 2026-05-22 → 검증 2026-07-09
- **✅ 완료**: 주문 생성 · Confirm API · success/fail · 결제 위젯. docs 테스트 키로 전 흐름 E2E 검증. `PAYMENT_COMING_SOON=false`로 활성화(2026-09-01)
- **✅ 앱 WebView 결제흐름 보강 (2026-09-10)**: `shouldRevalidate`로 주문생성 후 ErrorBoundary 깜빡임 제거, `returnTo`로 시작지점 복귀, 취소/실패 배너 분기, 위젯 에러+재시도 UI. kend-native 짝 변경(뒤로가기 가드·흰화면 오버레이)은 [native-payment-webview-handoff.md](todo/native-payment-webview-handoff.md), EAS 빌드 대기
- **❌ 남은 일**:
  - [ ] **실키 전환** — EXT-5 승인 후 `.env` 라이브 키 교체 (Vercel 환경변수는 테스트 키로 이미 등록됨)
  - [ ] 웹훅(webhook) 처리 확인 — 구현 여부 미검증. → Phase 4 QA
  - [ ] 앱스킴 처리 (`intent://` 등 → `Linking.openURL`) — 현재 iOS 카드사 인증은 뜨나 Android 앱카드에서 필요할 수 있음. → Phase 4 또는 kend-native 트랙

#### ✅ P1-5. 결제 환불/취소 + 조회 UI — **주문취소/전액환불 완료, 이후는 Phase 2.5에서**
- **✅ 완료**: 주문 내역 조회 UI, 차단 플래그, `cancelOrderGroup`(Toss 전액취소 연동, P1-5 커밋). 구매확정·부분환불(반품)은 Phase 2.5 P2.5-2/P2.5-3에서 완료
- **잔여**: kend-seller 판매자취소의 Toss 환불 미연동(버그 #3) → [order-cancel-refund-exchange-flow §5](todo/order-cancel-refund-exchange-flow.md) 추적 중

---

### Phase 2 — 주문/배송/재고 ✅ 종료 (2026-06-01 ~ 2026-08-04)

> **2026-08-04 종료 처리**. 필수 항목 대부분 완료 확인, 잔여 2건(배송추적 상세·구매확정)은
> **Phase 2.5로 이관**. "선택" 편의기능(구 P2-7~10)은 주제별로 Phase 2.5/Phase 3로 재배치했다
> (아래 각 항목 "→ 이관" 참고). 상세 배경: [order-lifecycle-master-plan.md](todo/order-lifecycle-master-plan.md)

#### ✅ P2-1. Kend-Seller 판매자 기반 — 완료
- **포함**: 판매자 로그인/인증, 업체 등록+승인 flow, 프로필/사업자 정보 관리

#### ✅ P2-2. Kend-Seller 주문 관리 화면 — 완료
- **포함**: 주문 목록/상세, 상태 변경 액션

#### ✅ P2-3. 배송 처리 — 완료
- **포함**: 스마트택배 연동, 배송사+송장번호 UI, 배송 추적 폴링(pg_cron)

#### ✅ P2-4. 재고 차감 연동 — 완료 (2026-07-27)
- **완료**: 자동 차감(`decrement_stock`), 취소 시 복구(`handle_order_cancelled` 트리거), 결제이탈 정리(`expire_pending_orders`), 품절/재고부족 배지(kend-seller)
- **→ 관리보완으로 이관**: 판매자 수동 재고 조정 화면("Stocks Keeping", 죽은 링크였음 확인) — **Phase 3(관리보완)**

#### 🟡 P2-5. Kend 유저 앱 주문 관련 화면 — 부분완료
- **완료**: 주문 내역 목록, 주문 취소(+환불)
- **→ Phase 2.5로 이관**: 주문상세(배송추적), 구매확정 버튼

#### ✅ P2-6. 배송비 설정 — 완료
- **포함**: 무료/유료/조건부 무료 설정 (kend-seller 상품등록 화면)

#### 구 "Phase 2 선택" 항목 재배치 (P2-7~10, 드롭 게이트 대신 주제별로 흡수)
- **P2-7 (상품관리보완)**: 옵션관리·이미지다중업로드는 이미 구현 확인됨. 카테고리/태그 필터(kend 검색화면), 일괄관리 → **Phase 3(관리보완)**
- **P2-8 (대시보드+알림센터)**: 알림센터는 SLA 알림에 실제로 필요해 → **Phase 2.5**. 대시보드(통계)는 → **Phase 3(관리보완)**
- **P2-9 (반품/환불 처리 UI)**: 선택→**필수 승격**, → **Phase 2.5** (전자상거래법 대응 필수 기능으로 재평가)
- **P2-10 (CS관리+리뷰관리)**: CS관리는 "문의하기" 시스템의 운영 레이어로 → **Phase 2.5(코어) + Phase 3(운영기능)**. 리뷰관리 → **Phase 3(관리보완)**

---

### Phase 2.5 — 주문 라이프사이클 완결 ✅ 종료 (신설 2026-08-04 ~ 종료 2026-08-25)

> **왜 필요한가**: P2-4 작업 중 "판매자 취소가 결제취소로 안 이어짐" 등 버그 3건을 발견하면서,
> 취소 이후의 흐름(반품/교환/AS/구매확정)이 통째로 미정의 상태였음이 드러났다. 업계표준
> 대비 갭 분석 결과 이 영역을 필수로 승격. 상세 정책/근거: [order-cancel-refund-exchange-flow.md](todo/order-cancel-refund-exchange-flow.md),
> 작업순서: [order-lifecycle-master-plan.md](todo/order-lifecycle-master-plan.md)

#### ✅ P2.5-1. 판매자확인/발송 SLA + 자동취소 — 완료 (2026-08-06)
- **완료**: 판매자확인 3일 초과(`expire_unconfirmed_orders`), 발송 3일 초과(`expire_unshipped_orders`, `orders.confirmed_at` 기준) 자동취소 cron. 기존 재고복원 트리거가 그대로 연쇄 처리
- **미포함(보류)**: SLA 임박 알림(구 P2-8 알림센터 흡수분) — 알림센터 자체가 미착수라 대기

#### ✅ P2.5-2. 구매확정 로직 (구 P3-1 흡수) — 완료 (2026-08-07)
- **완료**: 주문상세 타임라인 화면(죽어있던 `getOrderGroupDetail` 활용), 수동 구매확정 버튼, 배송완료 후 7일 자동 확정(`auto_confirm_purchase`)
- **잠금 로직은 P2.5-3에서 실제 적용**: 반품/교환 신청 UI가 `purchase_confirmed_at` 유무로 노출 여부를 판단하는 형태로 구현 예정

#### ✅ P2.5-3. 반품(구 P2-9 흡수, 필수 승격) — kend+kend-seller E2E 검증 완료 (2026-08-21)
- **완료**: 반품은 **주문 상태 액션**(`delivery_items.status`의 `return_requested`→`returned` 재사용, 신규 테이블 불필요) — 주문목록에서 신청, 판매자 4단계 승인(1차승인/거절→회수확인→검수 후 최종승인/거절), Toss 부분환불·재고복원 크론. 사유 enum(단순변심/하자/오배송/파손/분실), 법정기간 코드 상수(7일/30일 → 2026-12-15 하자 등 3개월로 수정). 2026-08-21 정상플로우 14단계+예외케이스 8종 전부 E2E 통과, 발견된 UI/로직 버그 6건 수정, 주문/배송 탭 상품단위 재정의까지 완료
- **미포함(별도 이연)**: 교환(exchange, 정책 미정 다수 — **Phase 3으로 이관**, 아래 참고), 구매확정 상품단위 개별화(완료, P2.5-2 참고), 반품 정책 법률 검토(전자상거래법 대조 — [상세](todo/order-cancel-refund-exchange-flow.md#5-알려진-미해결-이슈))
- **담당**: kend(스키마+Toss연동+탭), kend-seller(승인/검수 화면+UX개선+송장검증) — 양쪽 완료

#### ✅ P2.5-4. 문의하기 (Q&A) 코어 시스템 (신규) — 완료 (2026-08-25)
- **완료(kend)**: `inquiries` 테이블 신규, 카테고리별(배송/상품/결제/기타) 문의 작성/목록/상세. 반품/교환처럼 상태전이 액션이 아니라 단일질문+단일답변 순수 Q&A(스레드 아님) — **CS관리 운영기능(Phase 3)의 기반**. 연결 대상은 `order_group_id`가 아니라 **`order_item_id`**(판매자를 항상 유일하게 특정하기 위함, `order_items.order_id → orders.seller_id`)
- **완료(kend-seller, seller 권한)**: 담당 상품에 달린 문의 목록/답변 화면(`/orders/inquiries`) — `order_item_id → orders.seller_id` 체인으로 본인 상품 문의만 필터링(inner join이라 일반 문의는 자연히 제외)
- **완료(kend-seller, admin 권한)**: `order_item_id`가 null인 일반 문의 전용 화면(`/system/inquiries`, admin-layout 가드) — 애초 스펙("seller/admin 권한 둘 다")대로 양쪽 다 구현 완료
- 실사용 E2E 확인 완료: 구매자 작성 → 판매자/admin 답변 등록 → kend 상세화면에 답변 노출까지
- **담당**: kend(접수 UI) ✅ + kend-seller(seller 처리화면 ✅ + admin 처리화면 ✅)

#### ✅ P2.5-5. 플랫폼 조건부 무료배송 (신규) — 완료 (2026-08-07)
- **완료**: kend-seller `platform_settings` 테이블 + admin 설정화면, kend `createOrder`에서 임계값 비교 후 `order_items.shipping_fee_bearer`(SELLER/PLATFORM) 반영 — Phase 3.5 정산 계산 입력값으로 사용 예정
- **담당**: kend-seller(admin 화면) + kend(주문 생성 로직) 양쪽 완료

#### 🟡 P2.5-6. 배송 예외 처리 (신규) — **kend 쪽 준비 완료, kend-seller `sync-tracking` 잔여**
- **✅ kend**: 오배송/파손/분실은 반품 사유코드(`DEFECT`/`WRONG_ITEM`/`DAMAGED`/`LOST`)로 흡수 완료(P2.5-3). `deliveries.status`에 `returning`(반송중) 추가, kend 취소/환불 탭이 이 값을 이미 인식하도록 반영
- **🟡 kend-seller 잔여**: `sync-tracking` Edge Function에 기간기반 플래깅(`in_transit` N일 정체 시 수동확인 알림) + `returning` 세팅 로직 — 미착수. 이것만 되면 kend 쪽 추가 작업 없이 노출됨
- ⚠️ Phase 2.5는 "종료"지만 이 서브항목은 kend-seller 잔여로 남음 (kend-seller changelog에서 추적)

---

### Phase 3 — 판매자 관리보완 (신설, 정산과 무관한 잔여 편의기능)

> 구 P2-7/8/10 중 주문 라이프사이클과 무관한 항목 + kend-seller에서 새로 발견된 항목.
> 정산(Phase 3.5)과 무관, 우선순위 낮음(교환 제외) — 드롭 가능.
> 완료 항목 상세 이력은 [changelog-kend.md](./changelog-kend.md) 참고, 여기는 현재 상태만 유지.

**미착수 / 대기**
- **상품 카테고리/태그 필터 (kend 검색화면)**, 상품 일괄관리 (구 P2-7 잔여)
- **상품 사이즈표 가짜 데이터 (kend)** — `product-size-description.tsx`가 상품과 무관하게 고정 사이즈표(12M/24M/36M) 표시. 상품/SKU별 사이즈 데이터 자체가 스키마에 없음

> 데이터 신선도/캐싱, 결제 앱스킴 등 **크로스커팅 기술부채는 Phase 3이 아니라 [Phase 4 P4-4](#p4-4-ux-기술부채-신설)** 참고.

**진행 중**
- 🔄 **CS관리 운영기능 (B-4)** — 문의 목록에 기간(날짜) 필터·정렬(최신순/답변대기 우선)·통계 카드 3개 추가로 잔여 범위 전부 구현. **구현됨, 실사용 클릭 테스트 대기**(2026-09-17, kend-seller 자체 changelog에 테스트 전이라고 명시). 담당자배정은 단일 판매자 계정 구조상 실효성 낮다고 판단해 스코프 제외
- 🔄 **판매자 정산 조회 화면**(`/seller/settlements`, self-service — B-3 대시보드 작업 중 새로 나온 범위, admin용 정산화면과 별개) — **구현됨, 테스트 대기**(2026-09-17). 목록(정산예정/최근지급/누적지급 카드+필터)·상세(계좌정보, 주문별 명세) 구현, 다음 세션에서 화면 검증 필요

**블록/보류**
- ⚠️ **교환(exchange, 구 P2.5-3 하위 항목, B-6)** — **이 목록의 다른 항목과 달리 드롭 불가, 구매자 대상 핵심 거래 기능**(반품과 한 가족). 개발이 밀린 게 아니라 정책(옵션재고 없을때 처리, 배송비 부담주체, 횟수제한 등)이 안 정해져서 착수 불가 — 정책 결정되는 대로 최우선 착수, Phase 3 다른 항목과 우선순위 동일시 금지

**완료** (상세 이력은 changelog 참고)
- ✅ **알림 설정 → 실제 앱 푸시 (kend+native+DB)** — 주문·배송·반품·문의 답변 7종 DB 트리거 알림, `send-push`(Expo), 알림함·설정 저장, 빌드 28 TestFlight 수신 확인 (2026-11-25). Android(FCM)는 Android 출시 때 — [push-notification-plan](active/push-notification-plan.md)
- ✅ **최근 본 상품 (kend)** — `product_views` 테이블(찜 테이블과 동일한 user_id+product_id 복합키 패턴, 조회 로그 아님) 신설, `recent-products-page.tsx` 실제 목록으로 구현. 조회 기록을 상품상세 loader가 아니라 컴포넌트 마운트 후 별도 액션으로 분리 — `ProductCard`의 `prefetch="intent"`만으로 기록되던 버그를 실사용 테스트로 발견·수정. 실사용 재검증 통과 (2026-09-21)
- ❌ **팔로워 수 — 드롭 + DB 정리** — `follows` 테이블(예전 사람-to-사람 팔로우 기능 잔재, 실사용 코드 0건)·`profiles.stats` 컬럼 DB drop 완료. 스토어 카드의 하트+숫자 UI는 원래 팔로우가 아니라 찜하기/조회수 의도였던 것으로 확인돼 UI는 유지, `likeCount`로 명명만 정리(집계 구현은 미착수, `store_likes` 기반으로 추후) (2026-09-21)
- ✅ **공지사항 화면 (B-5)** — kend-seller `notices` 스키마+admin CRUD(등록/노출토글/삭제) + `target`(ALL/SELLER/BUYER) 대상구분 + 스펙에 없던 판매자 본인용 조회 화면(`/seller/notices`)까지 추가 구현. kend `/myPage/notices`는 target 필터 연결(SELLER 전용 제외), 제목 "공지사항"으로 정정. **kend-seller 실사용 테스트 완료(사용자 확인)** — 09-17 한 차례 테스트대기로 정정했다가 seller 쪽 changelog 갱신으로 재확인 (2026-09-17)
- ✅ **Seller 대시보드 — 판매자/관리자 분리 (B-3)** + **판매자센터 디자인 시스템 리뉴얼**(사이드바 전환, 색 토큰, Badge 통일, 11개 화면 Card 통일) — kend-seller, 실사용 테스트 통과 (2026-09-17)
- ✅ **판매자 수동 재고 조정 화면 ("Stocks Keeping", B-2)** — SKU별 재고조회+인라인수정, 재고0→판매중 전환 차단, 실사용 테스트 통과 (2026-09-16)
- ✅ **상품 수정 기능 (B-1)** — 이름/가격/상세/이미지/배송지/반품지 수정 가능(옵션·SKU는 추가만 허용, 축 변경 불가), 실사용 테스트 통과 (2026-09-14)
- ✅ **리뷰 관리 (구 P2-10 잔여, B-7, kend-seller)** — 답변 등록/수정/삭제, 미답변·별점·기간 필터, 통계 카드 전부 실사용 테스트 통과. kend 쪽(작성/조회/이미지/판매자답변 스키마)도 전부 완료 (2026-09-07)
- ✅ "현재 위치로 주소 찾기" — kend 웹↔네이티브 브릿지 + Kakao 역지오코딩. **kend-native는 iOS 실기기 테스트 통과, Android 실기기 테스트는 아직 미수행**(EAS 빌드는 완료, Play Console 업로드 전) — kend/iOS 기준 실사용 테스트 통과 (2026-09-15~16)
- ✅ 리뷰 작성/조회 기능(kend) — 정책(구매확정 건당 1개), 이미지 5장, 판매자 답변 스키마, 전체화면 팝업 UX로 재설계, 실사용 테스트 통과 (2026-09-02~07)
- ✅ 찜 목록 "스토어" 탭 — 실사용 테스트 완료 (2026-09-02)
- ✅ 마이페이지 죽은 링크 정리 — 쿠폰/포인트/마일리지 제거, 리뷰 퀵메뉴 재노출 (2026-09-02)
- ✅ 상품 평점/만족도 가짜 데이터 — 평점·리뷰수 실데이터로 교체, 색감/사이즈/두께감 만족도는 데이터 없어 제거(백로그로 별도 관리 안 함, 필요 시 재검토) (2026-09-02). **추가 발견분**: 상품상세 타이틀 옆에 별도로 하드코딩돼 있던 "4.6·리뷰(4,321)" 블록을 이때 놓쳤던 것 확인, 실데이터로 교체 + 타이틀과 한 줄 우측정렬로 레이아웃 조정 — 구현됨, 실사용 확인 대기 (2026-09-21)
- ✅ 경미 항목 — 구매모달 발송예정일 문구, 장바구니 배송비 계산 (2026-09-02)

---

### Phase 3.5 — 정산 시스템 ✅ 종료 (2026-09-03, kend-seller changelog 확인 완료)

> ⚠️ **2026-08-31 소유 저장소 정정**: 스키마·계산 배치를 처음엔 kend에서 착수(schema+migration+SQL함수 라이브 적용까지)했으나, 이 테이블에 실제 read/write하는 코드는 kend-seller 관리자 화면뿐이고 kend는 전혀 관여하지 않는다는 점을 재확인 — 이 프로젝트의 기존 원칙("실제로 그 테이블에 쓰는 앱이 스키마를 소유")에 따라 **kend-seller 소유로 정정**. kend 쪽 라이브 DB 객체(테이블 비어있음 확인 후 삭제)·파일 전부 되돌림. **P3.5-1/2/3 전부 kend-seller 작업**으로 재배치.
>
> kend 쪽 추가 작업 없음 — 계산에 필요한 원본 데이터(`order_items.shipping_fee_bearer`/`base_shipping_fee`, `delivery_items.purchase_confirmed_at`)는 Phase 2.5에서 이미 kend 스키마에 구현 완료. kend-seller가 이 값들을 크로스 스키마로 조회(같은 DB, 기존 `free_shipping_threshold` 조회 패턴의 역방향).

#### ✅ P3.5-1. 정산 계좌 등록 (구 P3-2) — **완료, 실사용 테스트 통과** (2026-09-03 확인)
- **완료**: 신규 판매자 가입 플로우에 계좌 등록 폼(은행/계좌번호/예금주명) 입력·저장, 승인 후 수정 제한, 정산 상세 화면에 계좌 노출까지 실사용 테스트 통과
- **남은 것(별도 트랙)**: 실제 Toss 셀러 등록/KYC API 연동은 EXT-7(지급대행 신청/승인) 이후. 그 전까지는 수동 송금으로 운영

#### ✅ P3.5-2. 정산 계산 배치 (구 P3-3) — **완료, 실사용 테스트 통과** (2026-09-03 확인)
- **선행**: P2.5-2(구매확정), P2.5-3(반품/환불 반영), P2.5-5(`shipping_fee_bearer`) — 이 셋의 데이터가 정산 계산의 입력값(전부 kend 완료)
- **완료(kend-seller changelog 확인)**: `settlement_items` 테이블, `platform_settings.commission_rate` 컬럼, `calculate_monthly_settlements()` SQL함수+pg_cron(매월 1일) — 8월 실데이터로 드라이런 검증까지 완료
- **확정된 정책**: 지급은 수동 송금(Toss 지급대행 연동 전까지), 계좌 미등록 판매자도 계산은 포함, `shipping_fee_bearer='PLATFORM'` 건은 `base_shipping_fee`만큼 보전(Option B), 수수료율은 계산 시점 스냅샷 저장
- ⚠️ **2026-08-21 변경**: 구매확정 시각이 `orders.purchase_confirmed_at`(주문 단위)에서 **`delivery_items.purchase_confirmed_at`(상품 단위)**로 이전됨 — 한 주문 안에서도 상품별로 반품 여부가 갈릴 수 있어서다. 정산 대상 판정 시 이 컬럼을 조회해야 함(상품 단위 계산과도 자연스럽게 맞음)

#### ✅ P3.5-3. 정산 내역 조회 (구 P3-4) — **완료, 실사용 테스트 통과** (2026-09-03 확인)
- **완료**: `/system/settlements`(admin 전용) 기간·상태 필터 목록, 주문별 명세(delivery_items 재조회로 구성), "지급 완료 처리" 버튼 클릭 테스트까지 통과. 전환 로직을 `markSettlementPaid` 함수로 분리해 나중에 Toss 지급대행 API 콜백으로 교체 가능하게 설계
- **스코프 밖(백로그)**: 엑셀 다운로드(새 의존성 필요, 구체적 필요 확인 전까지 보류), 세금/원천징수, 최소 정산액 임계치, 계좌 미등록 판매자 표시

---

### Phase 4 — 환경 분리 + 통합 QA (2026-07-20 ~ 2026-08-07)

#### 🟡 P4-0. 선택 항목 포함/드롭 결정 게이트
- **Due**: 재산정 필요
- **액션**: Phase 3(관리보완) 진행 상태 판단, 미완은 출시 후 이연 결정 (2026-08-04 Phase 2.5 신설로 구 P2-7~10은 Phase 2.5/Phase 3로 재배치됨 — 위 Phase 3 섹션 참고)

#### ✅ P4-1. Supabase dev/prod 환경 분리 — 운영 전환 완료 (2026-11-11)
- **참고**: [environment-separation-plan.md](active/environment-separation-plan.md) (A~D 완료, 남은 E RLS·F 라이브 결제·G 메일은 P4-3 범위)
- **완료**: prod Supabase(`kend-prod`, Seoul) 구축·복제, 새 API 키 전환 + 네이버 로그인 함수 보안 수정, 도메인 `kend.co.kr`·`seller.kend.co.kr`, Vercel Production(master·prod·Toss 라이브)/Preview(development·dev·테스트 키), 소셜 로그인 5종 운영 확인, 시간 컬럼 timestamptz, native 운영/개발 앱 분리

#### 🟡 P4-2. 통합 QA
- **Due**: 2026-08-05
- **포함**: B2C 전체 루프, 엣지 케이스, iOS/Android 디바이스 QA, Seller 플로우
- **Sub-task**: (착수 시 추가)

#### 🟡 P4-3. 실운영 전환 체크리스트
- **Due**: 2026-08-07
- **선행**: EXT-5(실키) 완료  *(EXT-6 NICE는 Holding — 본인확인 불필요 방향)*
- **진행 (2026-12-22)**: 결제 승인 무결성·결제 시도 기록·void ✅(12-16) · 운영 알림(ops_alerts) ✅(12-17) · 주문 조회 인덱스·결제 실패 안전망 ✅(12-17) · 운영 관리자 계정 ✅(12-21) · 실키 전환 ✅(운영 키 적용, 실결제 검증 전) · Supabase prod ✅ · 도메인/SSL ✅ · **RLS 전체 45개 테이블 운영 적용 ✅** · 탈퇴 시 거래기록 보관 ✅ · 주문 금액 서버 재계산 ✅ · **Storage 정책 ✅**(12-11) · **판매자 취소·SLA 자동취소 환불 ✅**(12-11) · **약관 DB 버전 관리·동의 기록·마케팅 수신 동의 ✅**(12-15) · 탈퇴 소셜 연결 끊기·사진 삭제 ✅(12-15) / 남은 것: 1호 판매자 온보딩(운영 판매자·상품 등록), 라이브 결제 검증, 운영 SMTP(시점 미정), 약관 v1 대표 최종 확인
- **포함**: 실키 전환, ~~NICE 실서비스~~(Holding), Supabase prod 확인, 도메인/SSL, PostHog 프로덕션, 1호 판매자 온보딩, 차단 플래그 테스트, 무결성 쿼리, 약관 최신화, 결제 웹훅 처리 확인
  - ✅ **전체 테이블 RLS 적용·검증** — 2026-12-10 운영 적용 ([launch-data-protection-plan](archive/launch-data-protection-plan.md) 부록 A·B). 이전 메모: (~33개, kend/seller 공유 DB라 seller 조율 필요). 전수점검 쿼리는 [error-handling-roadmap](todo/kend-error-handling-roadmap.md) 1-5. **정책 작성은 이 단계 전 개발기간에 선행**(켜면 createOrder 등 깨지므로 테스트 버퍼 필수)
  - ✅ **인덱스** (P1-3 잔여) — 2026-12-17 0046 운영 적용
  - ✅ **결제-주문 무결성 안전망** (2026-09-14 이연 → 2026-12-16·17 완료: 1은 `expire_pending_orders` 5분 크론에 정리 단계 + WARNING 로그, 2는 `payment_attempts`(0044) + 승인 후 처리 실패 시 void·실패 시 운영 알림):
    1. `order_groups.status='failed'`인데 하위 `orders`가 `cancelled`로 안 넘어간 케이스를 15분 주기로 쓸어주는 보강 크론 — 지금은 알려진 3개 호출부(`failOrderGroup` 적용)만 막혀있고, 새 코드 경로가 같은 실수를 반복하면 3일 SLA 크론까지 재고가 묶임. `expire_pending_orders`와 같은 패턴, RPC 트랜잭션화까지 하면 더 견고(현재 `failOrderGroup`은 순차 update라 원자성 없음 — `applyCancellationToDb`와 동일한 기존 한계)
    2. 결제 실패/취소 시 `payments`가 아닌 별도 로그 테이블(예: `payment_attempt_logs`, `payment_key` nullable)에 시도 기록 적재 — CS 대응·실패율 분석용. confirm 실패로 Toss 승인은 됐는데 confirm 안 된 케이스는 로그만으론 부족, **Toss 취소(void) API 호출까지 필요** (`toss-payments.md` "라이브 전환 시 처리해야 할 사항"과 동일 계열, 실키 전환 시점에 같이)
- **참고**: [tosspayments-review-checklist.md](tosspayments-review-checklist.md)
- **Sub-task**: (착수 시 추가)

#### 🟡 P4-4. UX 기술부채 (신설)
> Phase 3(판매자 관리보완)과 별개. kend/native 공통 UX 부채. 출시 블로커 아니지만 출시 전 처리 권장.

- **데이터 신선도 / 캐싱 정책** — `makeCachedClientLoader` 영구캐시가 "스토어 목록 stale" 버그 유발 확인. 헬퍼 삭제 + 전 라우트 항상 신선 + 뒤로가기 잔상은 렌더링 레이어 + 앱 포그라운드(30초/30분) revalidation. **5-Phase 로드맵 확정, 미착수** → [data-freshness-caching-policy.md](todo/data-freshness-caching-policy.md). (2026-12-22) 임시 보완: 당겨서 새로고침이 현재 화면 캐시를 비우고 재조회 — 스토어 목록은 새로고침으로 최신화, 근본 정책(헬퍼 삭제·포그라운드 재검증)은 여전히 미착수
- **결제 앱스킴 처리** (kend-native) — Toss/카드사가 `intent://`·`supertoss://` 등으로 리다이렉트할 때 `Linking.openURL` 처리. 현재 iOS 카드사 인증은 뜨나 Android 앱카드에서 필요할 수 있음. 미착수
- (장기) React Query 전환 — [client-rendering-plan.md](todo/client-rendering-plan.md). 위 캐싱 로드맵 Phase 6 = 이 전환. 출시 후

---

### Phase 5 — 디자인 대응 + 출시 (2026-08-10 ~ 2026-09-30)

#### ✅ P5-1. 디자인 시안 검토 및 수정 반영 — 적용 완료 (2026-10-15~23)
- **완료**: 토큰(네이비/오렌지·Pretendard)·공통 컴포넌트·주요 화면(스토어·상품·옵션시트·장바구니·검색·좋아요·마이페이지·성장기록·결제모달·인증 화면). 데이터 없는 시안 요소는 제외. 운영 빌드 27·28에서 사용 중
- **상태(이전)**: Holding (디자인 시안 수령 대기)
- **⚠️ 전제**: 시안 수령이 **8월 초**까지여야 9월 말 출시 가능. 대표와 일정 조율 필수.
- **Sub-task**: (시안 수령 후 추가)

#### 🟡 P5-2. 회귀 테스트
- **Due**: 2026-09-04
- **선행**: P5-1

#### 🟡 P5-3. 스토어 제출 및 심사 대응
- **Due**: 2026-09-07 (제출), ~09-21 (승인 예상)
- **선행**: P5-2

#### 🟡 P5-4. 🚀 출시
- **Due**: 2026-09-28 ~ 2026-09-30
- **선행**: 심사 승인
- **지연 시**: 10월로 이연, 연내 출시 범위에서 조정

---

## 주간 체크포인트 로그 (2026-07-09에 중단)

> ⚠️ 이 로그는 **2026-07-09 이후 관리되지 않음** — 이후 진행상황은 위 "🔖 현재 상태" 노트와 각 Phase 섹션에서 추적한다.
> 주간 로그 방식은 폐지. 아래는 초기 3개 체크포인트 히스토리로만 보존.

### 2026-04-24 (금) — 계획 수립
- 로드맵 확정, 마일스톤 보드 생성
- Toss 심사 대비 체크리스트 별도 작성
- 다음 주(4/27)부터 Phase 0 본격 착수
- **P0-2 착수**: `app/entry.server.tsx` Cache-Control 정책 조정 완료 → 프리뷰 배포 + iOS 실기기 검증 남음

### 2026-06-18 (목) — 보드 현실화 + 코드 실측 정정
- **계정/인증 트랙 정리 반영**: 휴대폰 인증(P1-1) 출시 후 이연 결정(6/17), 이메일 비밀번호 재설정으로 P1-2 대체 완료, 아이디 찾기 제거. EXT-2(SMS 벤더)도 함께 보류
- **🔧 코드 실측으로 보드 대폭 정정**:
  - **P1-3 주문 DB 설계 → 🟡 테이블만 완료**: 스키마/마이그레이션은 있으나 **RLS 정책(🔴 보안 블로커)·인덱스·결제 미응답 배치 누락** 발견. RLS는 대시보드 적용 여부 우선 확인 필요
  - **P1-4 결제 → 🟢 거의 완료** (주문생성+Toss Confirm API+success/fail+위젯). 남은 건 플래그 해제·**EXT-3 Toss 키**·E2E 테스트
  - **P1-5 → 🟡 부분** (조회 UI 있음, 환불/취소 실행·구매확정 미구현)
  - **P0-3 → 🟢 Week 1 완료** (error-handler·useAuthListener·Toast·이미지검증). 잔여: 오프라인 감지·PostHog·WebView 브리지·console.log 정리
  - Phase 2 배송/재고 **DB 레이어 이미 존재** (deliveries/delivery_items 등)
- **🚨 P0-1 iOS 심사 2달+ 정체 확인** (사용자 제보): 1달 전 문의에도 "곧 처리"만. 확인→escalate→재제출 트랙으로 대응, 개발은 병렬 진행
- **오늘 작업 결정**: 외부 의존성 없는 **P0-3 오프라인 감지**부터 착수 (결제는 Toss 키 대기라 오늘 단독 완결 불가)
- **EXT-3 Toss 테스트 키**: 결제 완성의 실질 블로커로 부상 → 발급 우선순위 ↑

### 2026-07-09 (목) — 법인 완료 + 결제 E2E 검증
- **🎉 법인 설립·법인 계좌 완료** → EXT-1 완료. 결제 실키·정산 계좌·NICE 언블록
- **✅ 결제 루프 E2E 검증 완료**: docs 테스트 키로 주문→결제→confirm→`paid` 전 흐름 동작 확인. `payment-success` 타입 오류 수정, 로컬 소셜로그인 리다이렉트 수정(Supabase `/*`→`/**`). 코드는 `PAYMENT_COMING_SOON=true`로 재차단(실키+출시 때 켬)
- **✅ P0-3 진행**: 오프라인 감지(실기기 확인) + console.log 정리 완료
- **외부 신청**: TossPayments 실키(EXT-5) 신청 완료(심사 대기). **NICE(EXT-6)는 Holding** — 본인확인 불필요 방향으로 결정(휴대폰 인증도 이연), 먼 미래 재검토
- **문서 체계 정비**: overview 대시보드 운영 + `/changelog` 명령어 + CLAUDE.md(3개 프로젝트 자동 로드) + changelog sync 스크립트
- **다음**: P1-5 환불/취소·구매확정 (테스트 키로 환불까지 검증 가능)
- **⚠️ 스케줄**: Phase 1 마무리 단계인데 계획상 이미 Phase 3 시기 → 일정 재산정 필요

---

*최종 갱신: 2026-12-22 (결제 승인 무결성·운영 알림·주문 인덱스·결제 실패 안전망·판매자 단위 구매자 취소, 배너 5:2·새로고침 캐시 보완)*
