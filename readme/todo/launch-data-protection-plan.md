# 출시 전 데이터 보호 묶음 — RLS · 약관 동의 · 탈퇴 시 거래기록 보관

> **목표**: 실사용자를 받기 전에 (1) 남의 데이터를 읽고 쓸 수 없게 막고, (2) 가입 시 약관 동의를 받아 기록하고, (3) 탈퇴해도 법정 보관 기록은 남긴다.
> **상태**: 계획 (2026-12-07), 결정 확정 — 1단계(탈퇴 보관) 착수
> **범위**: kend + kend-seller (같은 DB). 이 문서는 kend에서 관리, seller 작업은 seller 세션에 전달.
> 관련: [environment-separation-plan §E](../active/environment-separation-plan.md) (RLS·Storage 항목을 이 문서가 흡수), 메모리 "약관·처리방침 DB 버전관리(11-19 결정)"

---

## 1. 지금 상태 (dev DB 2026-12-07 확인)

| 항목 | 상태 | 위험 |
|------|------|------|
| RLS | 45개 테이블 중 **41개 꺼짐** (켜진 것: 알림 3개 + apple_auth_tokens) | 브라우저에 공개된 키(publishable key)만으로 **전체 테이블 읽기·쓰기 가능** — 주문·주소·결제 포함 |
| DB 접근 방식 | kend: 로그인 사용자 권한(대부분) + 서버 secret 키 4곳 / **seller: secret 키 없이 판매자·관리자 로그인 권한만** | RLS를 켜면 seller 화면이 판매자·관리자 정책에 전부 의존 |
| 역할 | `profiles.role` = customer · seller · administrator | 판매자 ↔ 판매사 연결은 `admin_seller_members` |
| 약관 동의 | **가입 화면에 동의 절차 없음** (이메일·소셜 모두) | 개인정보 수집·이용 동의 없이 수집 중 |
| 약관 본문 | 코드에 고정 (`terms-content.tsx` 등 3개) | 버전·시행일 관리 불가, 동의 기록과 연결 불가 |
| 탈퇴 | 계정 삭제 → profiles → **order_groups → orders·order_items·payments·deliveries 연쇄 삭제** | 전자상거래법 거래기록 5년 보관 위반, 판매자 주문·정산 내역에서도 사라짐 |
| Storage | `sellers`·`products` 버킷 UPDATE/DELETE 제한 없음, `reviews` 정책 role `public` | 남의 이미지 덮어쓰기·삭제 가능 |

## 2. 작업 묶음

### A. RLS 전체 적용 (핵심)

**역할 판별 함수** (SECURITY DEFINER, 정책에서 재사용)
- `is_admin()` — 내 role이 administrator
- `my_seller_ids()` — 내가 속한 판매사 id 목록 (admin_seller_members)

**테이블 분류별 정책**

| 분류 | 테이블 | 읽기 | 쓰기 |
|------|--------|------|------|
| 카탈로그 | products, product_* (이미지·옵션·SKU·상세·설명·배송), main/sub_categories, hashtags, seller_hashtags, seller_banners, notices, common_code*, domains | 로그인 사용자 (결정 1) | 소유 판매사 · 관리자 |
| 판매사 | admin_sellers, admin_seller_address, admin_seller_members | 공개 필요한 칼럼은 뷰/정책으로, 나머지는 소속 판매자·관리자 | 소속 판매자(자기 판매사) · 관리자 |
| 회원 소유 | profiles(본인), carts, children, growth_records(자녀 경유), user_addresses, product_likes, store_likes, product_views | 본인 | 본인 |
| 리뷰 | reviews, review_images | 로그인 사용자 | 작성: 본인(구매 확정 건) / 답글: 해당 판매사 |
| 문의 | inquiries | 본인 + 해당 판매사 + 관리자 | 작성: 본인 / 답변: 해당 판매사 |
| 주문 | order_groups, orders, order_items, deliveries, delivery_items, product_returns, entity_status_history | 구매자 본인 + 해당 판매사(자기 orders 이하) + 관리자 | 상태 변경은 현재 쓰는 경로별로 정리(서버 함수·트리거 우선) |
| 결제·정산 | payments, settlement_items | 구매자 본인(결제) / 판매사(정산) / 관리자 | 서버(secret 키)·크론만 |
| 설정 | platform_settings, system_options | 누구나 or 관리자 (용도 확인 후) | 관리자 |

- 크론·트리거·SECURITY DEFINER 함수는 RLS 영향 없음 (postgres 권한) — 기존 동작 유지
- **방법**: kend·seller 코드의 모든 쿼리를 테이블별로 목록화 → 정책 작성 → dev 적용 → 두 앱 전 흐름 테스트 → prod 적용
- 정책은 drizzle 스키마(`pgPolicy`)에 넣어 마이그레이션으로 관리 (알림 테이블과 같은 방식)

### B. 약관 동의 + 약관 DB 버전 관리

**DB**
- `legal_documents` — 종류(terms · privacy · refund 등), 버전, 본문, 시행일, 필수 여부, 게시 여부
- `user_consents` — 회원, 문서(종류+버전), 동의 시각, (선택 항목은 철회 시각)

**seller (관리자 화면)**: 약관 등록·수정·새 버전 게시 (administrator만)

**kend**
- 약관 화면(`/terms` · `/privacy` · `/refund-policy` · 마이페이지)이 DB의 현재 시행 버전을 표시
- **이메일 가입**: 가입 화면에 동의 체크 (전체 동의 / 이용약관(필수) / 개인정보 수집·이용(필수) / 만 14세 이상(필수))
- **소셜 가입**: 첫 로그인 직후 동의 화면 — 동의 전엔 서비스 이용 불가
- **기존 회원·약관 개정**: 필수 문서의 새 버전에 동의 기록이 없으면 다음 접속 때 동의 화면 (결정 3)

**출시 문서 = v1**: 처리방침 전체 정리 후 v1로 게시
- 회사명(주식회사 에이드노션)·보호책임자·담당부서 정리
- 수집 항목에 서비스 이용기록·오류 기록(PostHog), 위탁·국외이전: Supabase, Vercel, Toss, PostHog(미국), Expo(푸시), Apple·Google·Kakao·Naver(로그인)
- 보유 기간: 아래 C의 법정 보관 기간 명시

### C. 탈퇴 시 거래기록 보관

| 기록 | 법정 보관 (전자상거래법 시행령 6조) |
|------|------|
| 계약·청약철회 | 5년 |
| 대금결제·재화 공급 | 5년 |
| 소비자 불만·분쟁 처리 | 3년 |

- `order_groups.user_id` 탈퇴 시 **삭제 → 연결만 끊기**(`ON DELETE SET NULL`) — 주문·결제·배송은 남고 회원과의 연결만 사라짐 (받는 사람 정보는 주문 당시 값으로 이미 저장돼 있음)
- `inquiries`(분쟁 처리 기록, 3년)·`reviews`(공개 게시물)도 연결만 끊기 (결정 4) — 화면에 "탈퇴한 회원" 표시
- 보관 기간이 끝난 기록 파기 크론은 출시 후(첫 파기 시점이 5년 뒤)
- 탈퇴 화면 안내 문구에 "거래 기록은 관련 법에 따라 5년간 보관" 추가

### D. Storage 정책 보정
- `sellers`·`products` 버킷 UPDATE/DELETE를 소유 판매사로 제한, `reviews` 정책 `public` → `authenticated`

## 3. 진행 순서

| 단계 | 내용 | 누가 | 확인 |
|------|------|------|------|
| 1 | **C 탈퇴 보관** (마이그레이션 1개, 작고 독립적) | kend | dev에서 테스트 회원 탈퇴 → 주문·결제 남고 user_id만 비는지 |
| 2 | **A RLS 설계**: 두 앱 쿼리 전수 목록 → 테이블별 정책 초안 (이 문서 부록) | kend (seller 코드는 읽기만) | 사용자 검토 |
| 3 | A RLS dev 적용 + kend 흐름 테스트 | kend | 구매자 전 흐름 + 다른 회원 데이터 접근 차단 테스트(공개 키로 직접 조회) |
| 4 | seller 흐름 테스트·수정 (판매자·관리자) | **seller 세션** | 판매자 A가 판매자 B 주문·상품 못 보는지 |
| 5 | B 약관 테이블·관리자 화면 | kend(테이블) → **seller**(관리 화면) | 관리자가 v1 게시 |
| 6 | B kend 동의 화면·약관 화면 DB 전환 | kend | 이메일·소셜 신규 가입, 기존 회원 동의 화면 |
| 7 | D Storage | kend | 다른 판매사 이미지 수정 차단 |
| 8 | **prod 적용** (1·3·5·7 마이그레이션) + 같은 흐름 재확인 | kend + 사용자 | — |

예상: 1단계 0.5일, 2~4단계 3~4일(seller 포함), 5~6단계 2~3일, 7~8단계 1일 → **약 1.5~2주**

## 4. 결정 (2026-12-07)

1. **카탈로그 읽기: 로그인 사용자만** (`authenticated`). 공개가 필요해지면 SELECT 정책에 `anon` 추가하는 마이그레이션 1개로 변경 가능 — 데이터·화면 영향 없음
2. **마케팅 수신 동의: 출시 후 마케팅(할인·이벤트·추천) 알림을 시작할 때 추가** — 지금은 넣지 않음
   - 광고성 정보를 보내지 않으면 동의 항목 불필요 (정보통신망법 50조는 *전송 시* 사전 동의 의무). 주문·배송·문의 답변 알림은 광고 아님
   - 추가할 때 함께: 동의 결과 안내(전송자·일자·내용), 2년마다 재확인, 알림 설정에 철회 토글, 야간(21~08시) 별도 동의, 기존 회원은 앱 안에서 별도 수신 동의 요청
   - B 구조에 선택 문서 1개 추가로 대응
3. **기존 회원·약관 개정: 동의 화면 띄움** — 필수 문서의 현재 시행 버전(관리번호)에 동의 기록이 없으면 다음 접속 때
4. **탈퇴 시 리뷰·문의는 삭제하지 않고 회원 연결만 끊음** (`user_id` → NULL, 화면 표시 "탈퇴한 회원")
   - 리뷰: 다른 사용자가 보는 상품 정보라 평점·사진 유지. 약관·탈퇴 화면에 "탈퇴 후에도 리뷰는 삭제되지 않으니 원하면 탈퇴 전 직접 삭제" 안내
   - 문의: 1:1(회원↔판매자)이라 타인 비공개. 분쟁 처리 기록으로 3년 보관
   - 동의 기록(`user_consents`)은 개인정보라 탈퇴 시 함께 삭제
5. **약관 관리 화면**: seller 시스템관리(admin 전용) 메뉴, 공지 관리 옆
   - 문서 1건 = 관리번호 1개(`legal_documents.id`). 같은 약관을 고치면 새 버전 = 새 관리번호
   - kend 동의 시 `user_consents`에 (회원, 관리번호, 동의 시각) 기록
