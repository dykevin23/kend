# 출시 전 데이터 보호 묶음 — RLS · 약관 동의 · 탈퇴 시 거래기록 보관

> **목표**: 실사용자를 받기 전에 (1) 남의 데이터를 읽고 쓸 수 없게 막고, (2) 가입 시 약관 동의를 받아 기록하고, (3) 탈퇴해도 법정 보관 기록은 남긴다.
> **상태**: ✅ 완료 (2026-12-15) — A RLS(12-10) · B 약관 동의·버전 관리(12-15) · C 탈퇴 보관(12-07) · D Storage(12-11) 운영 적용. 탈퇴 정리(소셜 연결 끊기·사진 삭제)도 12-15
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

---

## 부록 A. RLS 2단계 설계 (2026-12-09 초안 — 사용자 검토 대기)

> 근거: dev DB 테이블 45개·FK 전수 + kend·seller `app/` 전체 `.from()`/`.rpc()` 쿼리 목록(테이블별 읽기/쓰기, secret 키 여부).
> 표기: **auth** = 로그인 사용자, **본인** = `auth.uid()`가 소유, **판매사** = `my_seller_ids()`에 속함, **관리자** = `is_admin()`, **서버** = secret 키(RLS 무시).

### A-0. 설계 원칙 (조사에서 나온 위험 → 원칙)

| # | 발견 | 위험 | 원칙 |
|---|------|------|------|
| 1 | 주문 생성(`createOrder`)·결제 성공/실패(`payment-success/fail`)·취소·구매확정·반품요청을 **로그인 사용자 권한**으로 씀 | "본인 주문 수정 허용" 정책이면 공개 키로 직접: 결제 없이 `paid`, 금액 낮춘 주문 생성 후 그 금액만 결제(금액 검증 통과), `delivery_items.status='returned'`로 판매자 승인 없이 환불 트리거 | **돈·상태가 걸린 쓰기는 전부 서버(secret 키)로**. 구매자는 주문 계열 테이블 **읽기만**. kend 서버 코드에서 본인 확인(이미 있음) 후 adminClient로 쓰기 |
| 2 | SECURITY DEFINER 함수가 **anon까지 실행 가능**: `increment_stock`·`decrement_stock`·`expire_*`·`auto_confirm_purchase`·(`calculate_monthly_settlements`) — **운영도 동일** | 공개 키만으로 재고 조작, 크론 작업 임의 실행 | 크론·서버 전용 함수는 `REVOKE EXECUTE FROM PUBLIC, anon, authenticated` |
| 3 | `get_growth_percentile_history`에 본인 확인 없음 | 아이 id만 알면 남의 성장 기록 조회 | 함수 안에서 `children.user_id = auth.uid()` 확인 |
| 4 | `profiles`를 본인이 update — `role` 칼럼 포함 | 본인 row 수정 허용 시 `role='administrator'`로 승격 가능 | 칼럼 권한: UPDATE는 nickname·username·avatar·introduction·comment·phone만 |
| 5 | `admin_sellers`에 계좌(`bank_name`·`account_number`·`account_holder_name`)·`rejection_reason` — kend가 판매자 정보를 embed로 읽음 | 카탈로그처럼 공개하면 모든 회원이 판매사 계좌 조회 | 칼럼 권한으로 민감 칼럼 제외. 판매사 본인은 기존 `seller_information_view`, 관리자 정산 화면은 관리자용 뷰/함수 (**seller 코드 수정**) |
| 6 | seller 가입이 `admin_sellers` insert 후 `admin_seller_members`에 본인 insert | "본인 user_id면 insert 허용"이면 아무 판매사에 자기를 멤버로 추가 | 판매사 등록을 RPC `register_seller()` 하나로 (**seller 코드 수정**) |
| 7 | 누구나 판매자로 가입 가능(가입 트리거가 role=seller 허용) | 미승인 판매사가 상품 등록·노출 | 판매사 쓰기 정책에 `admin_sellers.status = 승인` 조건, 카탈로그 읽기도 승인 판매사 상품만 |
| 8 | 뷰 `seller_information_view`는 소유자 권한 실행(RLS 우회) | 지금은 `auth.uid()` 필터가 있어 안전 | 유지. 새 뷰도 같은 방식 또는 `security_invoker` |

### A-1. 테이블별 정책 초안

| 분류 | 테이블 | 읽기 | 쓰기 | 비고 |
|------|--------|------|------|------|
| 카탈로그 | products, product_images·options·stock_keepings·details·descriptions·deliveries·returns | auth (승인 판매사 상품) + 판매사(자기 것 전부) + 관리자 | 판매사(자기 products 경유) · 관리자 | 재고 증감은 함수(서버)로만 |
| 카탈로그 | main/sub_categories, domains, hashtags, system_options, common_code_group, common_codes, notices | auth | 관리자 | seller 시스템관리 화면 = 관리자 |
| 판매사 | admin_sellers | auth: 공개 칼럼만 / 민감 칼럼: 뷰 경유 | insert: `register_seller()` / update: 판매사(자기)·관리자(승인·반려) | 원칙 5·6 |
| 판매사 | admin_seller_address, seller_banners, seller_hashtags | auth (배너·해시태그·주소 중 공개 필요분) / 판매사·관리자 | 판매사(자기)·관리자 | |
| 판매사 | admin_seller_members | 본인 row · 관리자 | `register_seller()`만 | |
| 회원 | profiles | 본인 + (리뷰 작성자 닉네임 등 공개 칼럼은 auth) | 본인(허용 칼럼만) | 원칙 4 |
| 회원 | carts, children, user_addresses, product_likes, store_likes, product_views | 본인 | 본인 | growth_records는 children 경유 |
| 회원 | notifications·notification_settings·push_tokens | (현행 유지) | (현행 유지) | 이미 RLS 적용 |
| 회원 | apple_auth_tokens | 없음 | 없음 | 서버 전용 (현행) |
| 리뷰 | reviews, review_images | auth | insert: 본인 + 본인 구매확정 건 / update·delete: 본인 / 답글: 판매사(자기 상품) | |
| 문의 | inquiries | 본인 + 판매사(자기 주문 상품) + 관리자 | insert: 본인 / 답변 update: 판매사 | |
| 주문 | order_groups, orders, order_items, deliveries, delivery_items | 구매자 본인 + 판매사(자기 orders 이하) + 관리자 | **구매자: 없음(서버)** / 판매사: orders·deliveries·delivery_items update(자기 것) | 원칙 1 |
| 주문 | entity_status_history | 판매사·관리자 | 트리거 | |
| 결제·정산 | payments | 구매자 본인 + 관리자 | 서버만 | |
| 결제·정산 | settlement_items | 판매사(자기)·관리자 | 관리자 | |
| 설정 | platform_settings | auth (무료배송 기준 표시) | 관리자 | |

### A-2. 코드 변경 범위

- **kend**: `createOrder`·`failOrderGroup`·`cancelOrderGroup`·결제 성공 처리·`confirmPurchase`·`requestReturn` 쓰기를 adminClient로 (본인 확인 쿼리는 그대로 사용자 권한). `decrement_stock` 호출도 adminClient.
- **seller (seller 세션)**: `register_seller()` 사용, 정산 화면 계좌 읽기를 관리자 뷰로, 탈퇴 회원 "탈퇴한 회원" 표시 + typegen, 전 흐름 테스트.
- **DB**: `is_admin()`·`my_seller_ids()`·`register_seller()` + 정책 마이그레이션(drizzle `pgPolicy`) + 함수 REVOKE + 칼럼 권한.

### A-3. 먼저 할 수 있는 것 (RLS와 독립, 운영 즉시 적용 가능)

- 크론·서버 전용 함수 실행 권한 회수: `increment_stock`, `expire_pending_orders`, `expire_unconfirmed_orders`, `expire_unshipped_orders`, `auto_confirm_purchase`, `calculate_monthly_settlements` → 현재 코드가 사용자 권한으로 부르지 않음 확인됨
- `decrement_stock`·`get_growth_percentile_history`는 anon만 회수 (로그인 사용자 호출은 A-2 이후 정리)

---

## 부록 B. 진행 기록 · seller 전달 사항 (2026-12-10)

### 진행
- ✅ A-3 내부 함수 실행 권한 회수 — dev·운영 적용, 공개 키 호출 401 확인 (`revoke_internal_function_access.sql`)
- ✅ 주문 금액 서버 재계산 + 주문·결제 쓰기 서버 권한 전환 (kend `9a5ab70`) — 가격·배송비·수량 조작 거절 dev 시험 통과
- ✅ RLS 정책 dev 적용 (`app/sql/policies/rls_policies.sql`, kend `d9dff19`·`f61def4`) — 역할별 DB 시험 + kend·seller 앱 흐름 테스트 통과 (12-10, 사용자)
- ✅ 운영 적용 (12-10): seller master `1596d12` → 운영 DB rls_policies.sql(45/45 테이블, 정책 85) + get_growth_percentile_history.sql → kend master. 공개 키 비로그인 조회 차단 확인
- 남은 확인: 구매확정·반품 신청 흐름(첫 배송완료 건), 운영 관리자 계정은 DB에서 role 지정 필요(회원이 직접 변경 불가)
- ✅ **D Storage 정책** (12-11): `app/sql/policies/storage_policies.sql` — 상품 이미지는 `can_write_product_folder()`(내 판매사 상품 폴더 / 아직 상품 없는 새 폴더는 판매사 소속만), 로고·배너는 `is_my_seller_code()`, 리뷰·프로필 사진은 본인 폴더, 목록·다운로드는 쓰기 범위와 같게. 역할 시뮬레이션 36건 + 앱 테스트 → 운영 적용(비로그인 목록 빈 결과·업로드 403). 코드 변경 없음
- ✅ 관련 (12-11): 리뷰 신고·차단(Apple 1.2, `review_reports`·`user_blocks`·숨긴 리뷰 RLS) 운영 적용 — 이용약관 금지 콘텐츠·제재 조항은 **B 약관 작업**에서
- **다음 = B 약관 동의·버전 관리**
- 다음: D Storage 정책 → B 약관 동의

### seller 전달 (dev에서 지금 깨지는 곳 — 숨긴 칼럼 직접 조회)
`admin_sellers`의 `bank_name`·`account_number`·`account_holder_name`·`rejection_reason`은 일반 조회 불가(칼럼 권한).
전체 칼럼은 새 뷰 **`admin_sellers_private`** (관리자 = 모든 판매사, 판매자 = 자기 판매사)로 읽는다.

| 파일 | 지금 | 바꿀 것 |
|------|------|---------|
| `features/seller/queries.ts` 판매자 승인 목록(관리자) | `from("admin_sellers").select("*")` | `from("admin_sellers_private").select("*")` |
| `features/settlements/queries.ts:89` 정산 상세(관리자) | embed `admin_sellers(seller_code, name, bank_name, account_number, account_holder_name)` | embed는 `seller_code, name`만, 계좌는 `admin_sellers_private`에서 `seller_id`로 별도 조회 |
| `features/settlements/queries.ts:303` 정산 상세(판매자) | embed `admin_sellers(bank_name, …)` | 같은 방식 (판매자는 자기 행만 나옴) |

함께:
- `npm run db:typegen` (kend가 dev DB 기준으로 재생성함 — 새 뷰·함수, `order_groups`/`inquiries`/`reviews.user_id` nullable)
- 탈퇴 회원(`user_id` NULL) 문의·리뷰 작성자 표시: "-" → **"탈퇴한 회원"**
- 판매사 등록은 지금 코드 그대로 동작 (정책: 판매자 역할 + 아직 소속 없음 + 멤버 없는 판매사에 본인만)
- 판매자는 주문·배송·배송상품의 상태/송장/반품 처리 칼럼만 수정 가능 — 금액·`refunded_at`·`purchase_confirmed_at` 수정 시 권한 오류(정상)
- 테스트: 판매자 A가 판매자 B 주문·상품·정산 안 보이는지, 승인 목록·정산 상세(관리자/판매자), 주문 확인→발송→반품 승인, 리뷰 답글, 문의 답변, 상품 등록·수정, 신규 판매자 가입·재신청
