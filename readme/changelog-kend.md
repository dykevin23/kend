# Changelog (KEND)

KEND 웹앱(React Router SSR + WebView)의 주요 변경사항을 날짜별로 기록한다.

> - 최신 내용이 위로 오도록 역순(최신순)으로 작성한다.
> - 다른 시스템 변경 이력: [changelog-seller.md](./changelog-seller.md), [changelog-native.md](./changelog-native.md)

---

## 2026-12-22

### [KEND] 당겨서 새로고침이 캐시 화면에서 새 데이터를 못 가져오던 문제 — 운영 적용

- 스토어 목록은 iOS 스와이프 뒤로가기 깜빡임 방지용 `makeCachedClientLoader` 캐시를 써서, 당겨서 새로고침(`revalidate()`)이 캐시를 그대로 돌려받음(11-24 새로고침 도입 때부터) → 판매자가 바꾼 배너·상품이 앱을 다시 켜야 보였음
- 캐시 장부를 전역으로 모으고 `invalidateClientCacheFor(주소)` 추가, 당겨서 새로고침이 현재 주소 캐시를 비운 뒤 재조회 — 앞으로 캐시 화면에 새로고침을 붙여도 같은 문제 없음
- 스토어 상세는 새로고침 없음(앱 재실행 시 반영) — 필요 시 추가
- 검증: seller dev에서 배너 변경 → Kend Dev 스토어 목록 당겨서 새로고침으로 반영 ✅ → master `9a4e865`

## 2026-12-21

### [KEND] 배너 비율 16:9 → 5:2 — 운영 적용

- 스토어 목록 카드·스토어 상세 상단 배너가 화면을 너무 차지해 5:2로 축소(약 188→134px, 211→150px). `object-cover` 가운데 기준 잘라 채움 — 업로드 크기·비율 제한은 두지 않음
- 스토어 상세 떠 있는 헤더의 배경 전환 기준(`heroRatio`)도 2/5로
- seller: 등록 화면 권장 1500×600·5:2 잘림 미리보기·가로 1000px 미만 경고(seller `ee2697e`)
- 검증: seller 배너 등록 → Kend Dev 스토어 목록·상세 표시 ✅ → master `9a4e865`

### [KEND] 운영 관리자 계정 지정 · 상품·SKU 인덱스(seller) 확인

- 운영 관리자 1명 지정(`profiles.role = administrator`), 관리자 판정·운영 알림 조회 권한 확인, seller 운영 로그인·운영 알림 메뉴 확인 ✅
- seller 마이그레이션 0016(`products(seller_id)`·`product_stock_keepings(product_id)`) dev·운영 적용 확인 — 운영 마이그레이션 기록 79건

## 2026-12-17

### [KEND] 주문 조회 인덱스 15개 + 결제 실패 정리 안전망 (#12) — 운영 적용

- 마이그레이션 0046: 주문·결제·배송 테이블 연결 칼럼에 인덱스가 하나도 없어 목록·상세·판매자 주문·RLS 검사가 매번 전체를 읽던 것 보강 — `order_groups(user_id, created_at)`, `orders(order_group_id)`·`(seller_id, created_at)`, `order_items(order_id / product_id / sku_id)`, `deliveries(order_id)`, `delivery_items(delivery_id / order_item_id)`, `payments`·`payment_attempts(order_group_id)`, `reviews(product_id, created_at / user_id)`, `inquiries(user_id / order_item_id)`. products·SKU는 seller 관리 테이블이라 seller에 전달
- `expire_pending_orders`(5분 크론)에 안전망: 묶음은 failed인데 하위 주문이 살아 있으면 취소 → 재고 복원 트리거. `failOrderGroup`이 묶음·주문을 따로 update해 사이에서 실패하면 재고가 묶이던 위험(2026-09 재고 버그와 같은 상태) 대비. 정리 시 WARNING 로그(Supabase Postgres 로그)
- 검증: dev 조회 13종 인덱스 사용(EXPLAIN) · 모의 상황(실패 묶음의 주문 되살림 → 함수 실행 → 취소·재고 5→6, 롤백) ✅ → 운영 0046·함수, 인덱스 15개·크론 확인 ✅ → master `fd34fa7`

### [KEND] 구매자 취소를 판매자 주문 단위로 (#33) — 운영 적용

- 판매자가 먼저 일부 취소해 `부분 환불`이 된 주문은 구매자 취소 버튼이 안 보이던 문제 → 남은 발송 전 주문도 취소 가능. 주문 상세에 판매자별 **[이 판매자 주문 취소]**(남은 주문이 하나면 [주문 취소])
- `cancelOrdersByBuyer`: 소유·묶음 상태·대상 주문 상태 확인 → **환불 먼저**(남은 잔액 전부면 전액 취소, 일부면 주문별 부분 취소, Toss 멱등키) → 환불된 주문만 취소 기록(BUYER·사유·환불 시각) → 결제 잔액·배송 아이템·묶음 상태 정리. 판매자·자동 취소와 잔액 계산·마무리 함수 공유
- 확인창에 배송비 내역(예: 22,000원(상품 19,000원 + 배송비 3,000원)) — 발송 전 판매자 주문 전체 취소라 그 판매자 배송비까지 환불
- 검증: 2판매자 주문 — 판매자 A 취소 후 구매자가 B 취소(묶음 `취소`, Toss 79,000·59,000 환불, 잔액 0) / 구매자가 A만 취소(묶음 `부분 환불`, 22,000 환불, 잔액 59,000, B 진행 유지) ✅ → master `3775c3d`

### [KEND] 화면 하단 여백 정리

- `Content`: 하단 고정 버튼이 없는 화면에 홈 바 + 1.5rem 기본 여백(주문 상세·주문/배송 등 마지막 카드가 홈 바에 붙던 문제), 고정 버튼 화면의 불필요한 88px(버튼 영역은 콘텐츠를 가리지 않음) → 24px
- 하단 탭 화면은 탭 높이(`pb-16`)만, 판매자 상세 자체 96px 제거·배경 회색 통일, 최근 본 상품의 탭용 여백 제거
- 검증: Kend Dev 주문 완료·주문 상세·판매자 상세·마이페이지·탭 화면 ✅

### [KEND] 운영 알림 — 사람이 처리해야 하는 실패를 DB에 모아 관리자 게시판으로 (#9) — 운영 적용

- 마이그레이션 0045 `ops_alerts`: 판매자·자동 취소 환불 실패, 반품 환불 실패, 결제 승인 후 자동 취소(void) 실패, 배송조회 중단(seller sync-tracking). 같은 대상의 미해결 알림은 1건으로 묶고 횟수·마지막 시각만 갱신(매일 재시도해도 쌓이지 않음)
- 함수: `raise_ops_alert`·`resolve_ops_alert`(서버만 — 재시도 성공 시 자동 해결), `admin_resolve_ops_alert`(관리자, 처리 메모 필수). 조회는 관리자만(RLS)
- kend 연결: 반품 환불·취소 환불 처리에서 실패 시 알림, 성공 시 해결 / 결제 void 실패 시 알림. 메일 알림은 #18(메일 발송) 때 INSERT 트리거로
- seller: 관리자 운영 알림 게시판·배지, sync-tracking 오류 코드 수정(#10)·중단 알림 — seller 작업
- 검증: dev 함수(1건 묶기·해결 후 재발 시 새 알림·회원 거절·메모 필수) · 실제 dev 반품 환불 실패 2건(C072) 포착 · seller 게시판 처리 메모 해결 ✅ → 운영 0045·함수·정책, 서버 권한 등록·회원 거절 확인 ✅ → master `3775c3d`, seller 운영 `a0ef916` ✅

## 2026-12-16

### [KEND] 결제 승인 무결성 — 돈만 빠지는 경우 차단 + 결제 시도 기록 (#11) — 운영 적용

- 마이그레이션 0044 `payment_attempts`(승인·상태 재조회·자동 취소·실패 콜백 단계별 결과·오류 코드), 관리자만 조회
- 결제 성공 처리: 만료로 이미 정리된 주문은 승인하지 않고 "결제 시간이 지나 주문이 취소되었어요(청구 안 됨)" 안내 / 승인 요청에 멱등키 / 5xx·네트워크 오류는 Toss 결제 재조회로 판단 / 결제 완료 기록 실패·0건이면 즉시 자동 취소(void) / 결제 완료된 묶음은 실패로 못 바꿈(실패 주소 재진입·중복 대비)
- 검증: 정상 결제 · 성공 주소 재진입(중복 승인 없음) · 결제 완료 주문에 실패 주소(그대로 결제 완료) · 결제창 닫기(failed + 시도 기록) · 만료 후 복귀(승인 안 함, Toss 미청구) ✅ → 운영 0044 → master `ab59b47`

### [KEND] 문서 — sync 대상에 정산 차감 절차 추가

- `scripts/sync-docs.sh`에 `core/ops-post-confirm-defect-return.md`(구매확정 후 하자 반품 수동 처리·다음 정산 차감) 추가, native·seller changelog 복사본 sync

## 2026-12-15

### [KEND] 약관·처리방침 DB 버전 관리 + 동의 기록 + 마케팅 수신 동의 (데이터 보호 묶음 B) — 운영 적용

- **DB(마이그레이션 0041)**: `legal_documents`(종류 이용약관·처리방침·환불정책·마케팅, 버전·시행일·공개일·개정 요약, 종류+버전 유일), `user_consents`(쌓기만 — 본인 이름 등록만, 수정·삭제 없음, 출처 signup/reconsent/settings), 알림 종류 `marketing`, `notification_settings.marketing_updated_at`
- **RLS**: 공개된 문서는 비로그인도 조회(비로그인 정책은 `is_admin()` 없이 분리), 작성·수정은 관리자, 공개 후 수정·삭제 불가
- **동의 확인 관문**: root loader가 `get_missing_consents()`로 지금 시행 중인 이용약관·처리방침(+만 14세) 미동의를 찾아 `/auth/consent?next=`로 보냄(공개 화면·결제·API 제외). 처음엔 필수 3 + 마케팅(선택), **약관 개정 후 로그인 시 바뀐 문서만 재동의**(개정 요약 표시), 동의 안 하면 로그아웃(끝까지 거부 시 탈퇴 — 이용약관 제4조)
- **마케팅 수신(정보통신망법 50조)**: 알림 설정에 혜택·이벤트 토글(변경 시 결과·날짜 안내, 최근 변경일), 동의 기록과 `notification_settings.marketing` 함께 저장. 발송은 `admin_send_marketing()`(관리자만) → `enqueue_notification`이 미동의자 제외·21~08시 금지·"(광고)" 접두·수신 거부 방법 덧붙임
- **약관 화면 DB 전환**: `/terms`·`/privacy`·`/refund-policy`·`/marketing`(+마이페이지) 한 화면으로, 버전 기록·이전 버전 보기(`?version=`). 고정 본문 컴포넌트·화면 6개 삭제
- **v1 문서 4종**(`app/sql/seed/legal-v1/`): 지금까지 개발한 기능을 법에 맞게 반영 — 회사명, 개정 시 로그인 재동의, 만 14세, 리뷰 수정·신고·차단(제13조의2), 마케팅 규칙, 결제(토스·15분 만료·서버 금액 확인), 자동취소 3일·환불, 자동 구매확정 7일·구매확정 후 하자, 처리방침(실제 수집 항목·판매자 제공·위탁(Supabase 서울·Vercel·Toss·Expo·PostHog·카카오·스윗트래커)·국외 이전·보관 기간·자녀 정보), 환불정책(하자 3개월/안 날 30일)
- seller: 약관 관리 화면(작성 중 버전 복사·수정·공개, 시행일 기본 +7일·법정 공지 경고) — seller 세션 작업
- 검증: dev 마케팅 발송 시뮬레이션(동의자만·판매자 거절) → Kend Dev 첫 동의 → seller에서 이용약관 v2 공개 → 이용약관만 재동의 기록 → 마케팅 끄기·켜기 기록 → 버전 기록 화면 ✅ → 운영 0041·RLS·함수·v1 4종(dev와 md5 동일) → 운영 권한 확인(비로그인 문서 4 / 회원 미동의 TERMS·PRIVACY·AGE_14) → master `da317f4` ✅
- 남은 것: 대표 v1 최종 확인(운영 전환 전 — 동의자 없으면 v1 직접 수정 가능)

### [KEND] 탈퇴 정리 — 카카오·네이버 연결 끊기, 프로필·자녀 사진 파일 삭제, 안내 문구 — 운영 적용

- 마이그레이션 0042·0043: `apple_auth_tokens` → **`social_auth_tokens(user_id, provider apple/naver)`** 일반화(기존 Apple 토큰 이전 후 삭제, 운영 0건). RLS 켜고 정책 없음 — 서버만 접근(회원 조회·등록 거절 확인)
- `social-tokens.server.ts`(apple-token.server 대체): Apple 철회 / **네이버** — 로그인 때 refresh token 저장(complete → callback 10분 httpOnly 쿠키로 넘겨 회원 id로 저장), 탈퇴 때 새 access token 받아 토큰 삭제 / **카카오** — Admin 키(`KAKAO_ADMIN_KEY`, Vercel Production·Preview(development) Sensitive)로 회원번호 연결 끊기. 실패해도 탈퇴는 진행, 결과 로그
- 탈퇴 시 `profiles` 버킷의 프로필(`{회원}`)·자녀(`{회원}/…`) 사진 삭제 — 리뷰 사진은 리뷰와 함께 남김(처리방침 제7조 ②)
- 탈퇴 확인 문구: 삭제 항목에 사진, 재가입해도 이전 주문·자녀 정보 복구 안 됨, 소셜 계정 연결 해제 안내. 처리방침 v1 연결 해제용 토큰 수집 항목에 네이버 추가
- 검증: Kend Dev 카카오 가입·탈퇴(`kakao: unlinked`, 카카오 해제 목록 확인) / 네이버 로그인(토큰 저장) → 프로필·자녀 사진 업로드 → 탈퇴(`naver: unlinked`, 네이버 연결된 서비스에서 사라짐, 사진 2개·토큰·계정 삭제) ✅ → 운영 0042·0043, 운영 Storage 남은 탈퇴 회원 사진 없음 ✅

### [KEND] 하자·오배송·파손·분실 반품 기한 30일 → 3개월 — 운영 적용

- 전자상거래법 제17조 ③ — `RETURN_WINDOW`(단순변심 7일 / 하자 등 3개월, 배송완료일 기준), 상품 상세 반품 안내 문구(3개월, 구매확정 후 하자·오배송은 문의하기)
- 자동 구매확정(7일) 때문에 앱 안 반품 신청은 사실상 구매확정 전까지 — 구매확정 후 하자는 문의 접수 → 수동 처리(판매자 확인·회수 → 관리자 Toss 부분취소 → 다음 정산 차감) 절차 문서 [ops-post-confirm-defect-return](./core/ops-post-confirm-defect-return.md). 앱 안 신청·자동 환불·정산 조정은 출시 후
- 검증: 기한 계산 5건(단순변심 6일 가능/8일 불가, 하자 40·89일 가능/95일 불가) + Kend Dev 상품 상세 문구 확인 ✅

---

## 2026-12-14

### [KEND] 결제 복귀 흐름 — 주문 완료 화면 + 논리적 뒤로가기 (native 스와이프 연동) — 운영 적용

- 배경: 결제(외부 페이지)에서 돌아온 뒤 iOS 스와이프 뒤로가기를 하면 화면이 바뀌는 듯하다 제자리에 머무는 문제 — 앱 안 기록이 없는데 WebView 뒤로가기가 켜져 있었음
- 논리적 뒤로가기(`app/lib/go-back.ts`, `useGoBack`): 앱 안 기록(`history.state.idx > 0`)이 있으면 뒤로, 없으면 상위 화면으로 replace(`parentPathOf`, 탭 루트 기준). 헤더·검색·프로필 수정 등 뒤로 버튼 공용화, native용 `window.kendGoBack(): boolean`
- 화면 이동마다 native에 `NAV_STATE {inAppHistory, isTabRoot, path}` — native가 iOS 스와이프를 앱 안 기록이 있을 때만 켬(native 작업, Android 외부 페이지·탭 루트 종료 2건은 합의된 예외)
- 결제 성공 → **주문 완료 화면** `/orders/complete/:orderNumber`([홈으로]·[주문 상세 보기], replace라 기록에 안 남음, 결제 완료 주문만 — 취소·환불 건은 주문 상세로), 주문/배송의 결제 배너 제거
- 검증: Kend Dev 결제 복귀 스와이프·알림 진입 후 뒤로·주문 완료 버튼 ✅ → master 운영 배포 (native는 다음 운영 빌드)

---

## 2026-12-11

### [KEND] 리뷰 신고·사용자 차단 (Apple 1.2 사용자 콘텐츠) — 운영 적용

- **DB(마이그레이션 0040)**: `review_reports`(사유 6종 — 스팸·욕설·음란·개인정보·무관·기타, 처리 상태 대기/숨김 조치/반려, 회원당 같은 리뷰 1회), `user_blocks`, `reviews.hidden_at·hidden_reason`, 알림 종류 `review_hidden`. 새 테이블은 생성 시 RLS 켬
- **RLS**: 숨긴 리뷰는 작성자·해당 판매사·관리자만 조회. 신고는 본인 이름으로 남의 보이는 리뷰만, 본인 대기 신고만 취소 가능(처리된 신고는 기록으로 남김), 처리는 관리자. 차단은 본인 행만(자기 자신 불가), 차단한 회원 닉네임은 보이게
- **처리(`review_moderation.sql`)**: 서로 다른 회원 3명이 대기 신고하면 자동 숨김(트리거) + 작성자 알림. 관리자 숨김·해제는 `admin_set_review_hidden()` RPC로만 — `hidden_at` 칼럼 권한을 열면 판매자도 자기 상품 리뷰를 숨길 수 있게 되므로(판매자 답변 정책과 겹침)
- **kend 화면**: 남의 리뷰 "⋯" 메뉴(신고하기 / 이미 신고했으면 신고 취소 / 이 사용자 차단하기), 차단 즉시 목록에서 숨김(실패 시 되돌림), 마이페이지 > 차단한 사용자(해제), 숨긴 내 리뷰 안내, 알림함 아이콘
- **평점은 차단과 분리**: 차단은 개인 설정이라 평균·리뷰 수는 모두에게 같게(운영자 숨김만 제외), 목록 아래 "차단한 사용자의 리뷰 N개는 표시되지 않아요 · 차단 관리". 차단한 리뷰 내용은 화면 데이터에 담지 않음
- 버그 수정(테스트 중 발견): 차단 조건 `NOT IN`이 탈퇴 회원 리뷰(user_id NULL)까지 빼던 문제
- 검증: dev 역할 시뮬레이션(신고 24건 + 신고 취소 3건) → Kend Dev·웹 앱 테스트(신고·취소·차단·해제·자동 숨김·작성자 알림) + seller 관리자 화면 숨김 유지·해제 ✅ → 운영 DB 0040·RLS(정책 91개, dev와 동일)·처리 함수 → master `99b98c4`, 운영 비로그인 접근 거절 확인 ✅
- 남은 것: seller 신고 관리 화면 운영 배포, 이용약관 금지 콘텐츠·제재 조항(약관 작업)

### [KEND] Storage 정책 — 상품 이미지·로고는 해당 판매사만, 회원·자녀 사진은 본인만 (데이터 보호 묶음 D) — 운영 적용

- 이전: 로그인한 누구나 상품 이미지 삭제·판매사 로고 바꿔치기 가능, 4개 버킷 모두 비로그인 목록 조회 가능(파일 이름에 회원 ID·자녀 ID)
- `app/sql/policies/storage_policies.sql`: 상품 이미지는 `can_write_product_folder()`(그 폴더 상품이 내 판매사 것 / 아직 상품이 없는 새 폴더는 판매사 소속만 / 관리자), 로고·배너는 `is_my_seller_code()`, 리뷰·프로필 사진은 본인 폴더. 목록·다운로드는 쓰기 범위와 같게 — 화면 이미지(공개 주소)는 그대로
- 코드 변경 없음. 운영 버킷에 파일이 없어 옮길 파일 없음
- 검증: 역할 시뮬레이션 36건(삭제는 Supabase가 SQL 직접 삭제를 막아 삭제 정책 조건식을 역할별로 계산) + 앱 테스트(seller 상품 이미지·로고·배너, Kend Dev 프로필·자녀·리뷰 사진) ✅ → 운영 적용, 비로그인 목록 빈 결과·업로드 403 ✅

### [KEND] 리뷰 수정·삭제 + 사진 확대 보기 + 내가 쓴 리뷰 클릭 영역 — 운영 적용

- 내가 쓴 리뷰에 [수정]·[삭제]: 별점·내용·사진(최대 5장) 수정, 삭제 시 리뷰·사진 행·Storage 파일까지 정리, 같은 구매 건에 다시 작성 가능
- 마이그레이션 0039 `reviews.edited_at` → 내가 쓴 리뷰·상품 상세에 "수정됨"(판매자 답변 뒤에도 수정 가능)
- 수정·삭제는 서버가 본인 확인 후 처리 — 칼럼 권한을 열면 판매자도 별점을 바꿀 수 있어 DB 권한은 그대로. 새 사진은 본인 폴더 주소만
- 공용 `ImageViewer`: 리뷰 사진을 누르면 전체 화면 확대, 좌우 넘기기·순서 표시(앱이 확대 불가 설정이라 손가락 확대는 없음)
- 내가 쓴 리뷰: 카드 전체가 링크라 별점·사진을 눌러도 상품 상세로 가던 문제 → 상품 정보 줄만 링크
- 검증: 서버 거절 시험(남의 리뷰 수정·삭제, 남의 사진 주소, 별점 범위, 사진 수) + Kend Dev 사용자 테스트 ✅ → 운영 0039 → master `665ce76`

### [KEND] 자녀 사진 저장 시 오류 화면(413)·미리보기 안 보임 수정 + 사진 자동 압축 — 운영 적용

- 원인: 사진을 폼에 담아 Vercel 서버로 보내 **4.5MB 넘는 iPhone 사진이 413**(dev에 1MB·5MB 직접 보내 확인), 수정 화면은 사진이 없을 때 숨긴 이미지 칸이 사진을 골라도 다시 안 보임 — Storage 정책과 무관한 기존 버그
- `ChildPhotoPicker`(등록·수정 공용): 고르면 바로 줄여서(`compressImage`, 긴 변 1600px JPEG) `profiles/{회원}/child-{무작위}.jpg`에 올리고 주소만 폼으로. 업로드 중 저장 버튼 잠금, 못 불러오면 기본 아이콘
- 서버: 본인 폴더 주소만 저장, 사진 교체·자녀 삭제 시 예전 파일 삭제(개인정보)
- `compressImage`를 프로필·리뷰 사진에도 적용(5MB 초과·HEIC 원본도 올라가게)
- 검증: Kend Dev 자녀 수정·추가(729KB·476KB JPEG로 저장) ✅ — 프로필·리뷰 사진 압축은 운영에서 확인 예정

### [KEND] 주문 상세에 취소 주체·사유·환불 상태 표시 — 운영 적용

- 주문취소 줄: 판매자 취소 / 자동 취소 / 취소 완료(구매자), 판매자·자동 취소는 "취소 사유"(seller 취소 사유 입력 반영), "환불 완료 {시각} / 환불 처리 중"
- seller 문의 답변: 판매자가 `status`·`cancel_reason`을 한 번에 수정해도 칼럼 권한상 문제없음(판매사 계정 시뮬레이션), 보호 칼럼은 거절

---

## 2026-12-10

### [KEND] 판매자 취소·SLA 자동취소 Toss 환불 누락 수정 — 취소 즉시 트리거로 kend가 환불 (운영 적용 12-11)

- 배경: 구매자 취소만 Toss 환불을 했고, 판매자 취소(seller)와 자동취소(미확인·미발송 3일)는 `orders.status`만 바꿔 **재고만 돌아오고 돈은 돌아가지 않았음**(약관 제27조 충돌). Toss 시크릿 키는 kend에만 있음
- 마이그레이션 0038: `orders.cancelled_by`(BUYER/SELLER/SYSTEM)·`cancel_reason`·`refunded_at`·`refund_error`, 기존 취소 건은 `refunded_at`을 채워 과거 건 일괄 환불 방지
- `on_order_cancelled_refund.sql`: 판매자 취소 시 `cancelled_by=SELLER` 기록(BEFORE) + 미환불 취소 건이 있으면 kend 호출(AFTER, 문장 단위). 결제 전 정리(failed 묶음)·구매자 취소는 호출 안 함
- `processCancelledOrderRefunds`: 그 주문의 `total_amount` 환불 — 남은 결제 잔액 전부면 전액 취소 API, 아니면 부분 취소(카카오페이 부분취소 실패 C072 대비). Toss 멱등키 + `refunded_at` 조건부 기록으로 이중 환불 방지, 배송 아이템 취소·묶음 상태(cancelled/partially_refunded) 정리, 실패 사유 `refund_error`
- `/api/cron/process-refunds`로 반품·취소 환불을 한 주소에서(옛 `/process-returns` 유지), 보조 크론 `process-refunds` 하루 1회로 통합. 자동취소 함수는 `SYSTEM`·사유 기록, 판매자 `cancel_reason` 수정 권한
- 검증: dev 4종(판매자 1명 전액 / 2명 주문 부분→나머지 전액 / 구매자 취소 1회만 / 미확인·미발송 자동취소 + 중복 호출) ✅ → 운영 0038·SQL → master `86b5528`, 운영 DB→kend 호출 200 ✅. 운영 실주문 환불은 라이브 결제 검증 때 확인
- 알려진 제한: 판매자 한 명이 먼저 취소한 주문(부분 환불)은 구매자가 남은 상품을 직접 취소할 수 없음 → 체크리스트 #33

### [KEND] RLS 전체 적용 — dev 시험·앱 흐름 테스트 후 운영 적용 (출시 전 데이터 보호 묶음 A)

- `app/sql/policies/rls_policies.sql` 한 파일에 kend·seller 공유 DB **45개 테이블** 정책(운영 정책 85개)·판별 함수(SECURITY DEFINER, 정책 재귀 방지)를 모음
  - 회원 데이터(장바구니·배송지·자녀·성장기록·찜·최근 본 상품)는 본인 행만
  - 주문·결제·배송은 구매자 본인/해당 판매사/관리자만 읽기. **구매자는 주문 테이블에 쓰기 없음**(12-09 서버 전환으로)
  - 판매자 수정 칼럼 제한(금액·환불·구매확정 칼럼은 수정 불가), `profiles.phone`·판매사 계좌 칼럼 숨김, 회원이 role 변경 불가
  - 판매사 승인·반려는 관리자만(트리거 `guard_admin_sellers_status`), 판매사 멤버 등록은 빈 판매사에 본인만
  - **비로그인(공개 키)은 모든 테이블 접근 불가** — 카탈로그 포함
- 판매사 계좌는 뷰 `admin_sellers_private`(관리자 전체·판매사 자기 행)로 — seller 승인 목록·정산 상세가 숨긴 칼럼을 직접 조회해 깨지던 것 해결(seller `1596d12` 짝 변경)
- kend 코드: 전화번호는 `get_my_phone()`, 상품 찜 수는 `get_product_like_count()`(찜은 본인 행만 보여서). `get_growth_percentile_history`는 본인 자녀만
- 검증: 역할별 DB 시험(구매자·다른 구매자·판매사·관리자·비로그인) + kend·seller 앱 흐름 사용자 테스트 ✅ → 운영 순서 seller master → 운영 DB 정책 → kend master, 운영 공개 키 비로그인 조회 차단 확인 ✅
- 남은 확인: 구매확정·반품 신청 흐름(첫 배송완료 건), 운영 관리자 계정 role은 DB에서 지정

### [KEND] 사용자 확인 — 알림 권한 방식 변경(11-25)·사업자정보 표시(11-30·12-02·12-03)

- 알림 권한 첫 실행 1회 팝업·상황별 안내 카드, 하단·상품 상세·결제 화면의 사업자 정보·통신판매업 신고번호·통신판매중개자 고지·판매자 정보 표시 — 운영에서 동작 확인 ✅
- 계획·진행 기록: [launch-data-protection-plan.md](./active/launch-data-protection-plan.md) 부록 A·B

---

## 2026-12-09

### [KEND] 주문 금액 서버 재계산 + 주문·결제 쓰기 서버 권한 전환 + 내부 함수 실행 권한 회수

- **주문 금액 조작 방지**: 주문 생성 시 화면에서 받은 값은 SKU·수량만 쓰고 가격·배송비는 DB에서 다시 계산(`loadOrderItemsFromDb`), 화면 금액과 다르면 "상품 가격이나 배송비가 변경되었어요" 거절 — 1원 주문 같은 조작 차단
- 주문 생성·취소·구매확정·반품 신청·결제 확정/실패의 DB 쓰기를 서버 전용 클라이언트(`makeAdminClient`, secret 키)로 — RLS에서 구매자에게 주문 테이블 쓰기를 열지 않기 위함. 로그인 확인은 기존 사용자 세션 그대로
- 재고·크론 함수(`increment_stock`, `expire_*`, `auto_confirm_purchase`, `calculate_monthly_settlements`) 공개 키 실행 권한 회수 — 공개 키만으로 재고 조작·크론 임의 실행이 가능했음. **dev·운영 적용, 공개 키 호출 거절 확인 ✅**
- 가격·배송비·수량 조작 거절 dev 시험 통과 ✅

---

## 2026-12-08

### [KEND] 반품 환불 10분 폴링 → 승인 즉시 DB 트리거 + 하루 1회 보조 크론 (Vercel CPU 초과 해소)

- 배경: 운영 pg_cron이 10분마다(하루 144회) `/api/cron/process-returns`를 불러 매번 Vercel 콜드 스타트 → Hobby Active CPU 4시간 초과로 **팀 전체 배포 정지**(12-08) → Pro 전환 후 재개
- `on_delivery_item_returned.sql`: 판매자가 반품을 최종 승인해 `delivery_items`가 `returned`로 바뀌면 그 즉시 pg_net으로 환불 처리 호출. 호출 실패가 판매자 승인을 막지 않도록 경고만
- 보조 크론은 매일 10시(한국) 1회로
- 환불 함수: `refunded_at`이 비어 있을 때만 기록하고 그 실행만 재고 복원 — 트리거·크론이 동시에 돌아도 재고 이중 복원 없음(Toss는 idempotencyKey로 1회 환불)
- dev 테스트 → 운영 배포 → 운영 DB 트리거·크론 적용, 운영 호출 200 확인 ✅ (Vercel 하루 CPU 감소는 Usage에서 확인 필요)

---

## 2026-12-07

### [KEND] 탈퇴 시 거래기록 보관 + 진행 중 주문 있으면 탈퇴 불가

- 마이그레이션 0037: `order_groups`·`inquiries`·`reviews.user_id`를 `ON DELETE SET NULL`로 — 탈퇴해도 주문·결제·배송·문의·리뷰는 남기고 회원 연결만 끊음(전자상거래법 거래기록 5년·분쟁 3년). 이전엔 탈퇴 시 주문 이하가 연쇄 삭제됐음
- 알림 적재 함수는 회원이 없으면 건너뜀
- 탈퇴: 배송 미완료·반품/교환 진행 중 주문이 있으면 막고 안내, 확인 문구에 보관·리뷰 안내
- dev·운영 적용, Kend Dev 사용자 탈퇴 테스트(진행 중 주문 있으면 차단 포함) ✅

### [KEND] PostHog 이벤트 — 가입·로그인·조회·장바구니·찜·결제 퍼널·주문 이후·리뷰·문의·자녀·알림

- 서버 이벤트(`app/lib/analytics.server.ts`, posthog-node + `waitUntil`로 응답 뒤 전송): 가입·로그인(방식별), 상품 조회, 장바구니, 찜, 결제 시작·성공·실패, 주문 취소, 구매확정, 반품 신청, 리뷰, 문의, 자녀 등록, 성장 기록
- 화면 이벤트: 스토어 조회, 검색(결과 수만), 알림 권한 결과, 알림 열기
- 속성에 개인정보 없음(ID·수량·금액·코드만), 키가 없으면 동작 안 함
- 구현됨(운영 반영, **테스트 대기**) — 구매 퍼널 한 바퀴로 퍼널 차트·속성 점검 필요 ([posthog-analytics-plan](./active/posthog-analytics-plan.md) 3단계)

---

## 2026-12-03

### [KEND] PostHog 연동 1차 — 초기화·화면 조회·회원 ID 식별·화면 오류 기록

- `posthog-js` 고정 버전, `VITE_POSTHOG_KEY` 없으면 동작 안 함(로컬)
- autocapture·세션 녹화 끔, 식별은 회원 UUID만, URL 쿼리스트링은 보내기 전에 제거
- 공통 속성 `environment`(prod/dev)·`client`(app/web)
- Kend Dev 확인 ✅

### [KEND] 판매자 정보 전화번호 하이픈·통신판매업 신고번호 제/호 표시 정리

- 판매자가 숫자만 넣은 전화번호는 010-1234-5678 형식으로, 신고번호에 제·호가 빠졌으면 붙여서 표시(저장값은 그대로)

---

## 2026-12-02

### [KEND] 상품 상세 판매자 정보에 고객센터 전화·이메일·통신판매업 신고번호(면제) 추가

- seller 0015(`admin_sellers` cs_phone·cs_email·mail_order_sales_number·mail_order_sales_exempt) 반영. 기존 판매자는 값이 비어 있을 수 있어 빈 항목은 숨김

---

## 2026-11-30

### [KEND] 네이버 로그인 state 검증(CSRF) + 탈퇴 시 Apple 토큰 철회 (App Store 5.1.1)

- 네이버: 시작할 때 state를 httpOnly 쿠키(10분)에 저장하고 복귀 시 비교 — 다르면 로그인 거부. 예전엔 state를 만들기만 하고 검증하지 않아 다른 사람의 인증 결과를 밀어 넣는 공격을 막지 못했음
- Apple: 로그인 완료 시 Apple refresh token을 `apple_auth_tokens`(서버만 접근)에 저장, 회원 탈퇴 시 Apple revoke API 호출 후 계정 삭제. 철회가 실패해도 탈퇴는 진행(로그)
- 마이그레이션 0036, 운영 `APPLE_CLIENT_ID`·`APPLE_CLIENT_SECRET` 등록. 운영 반영 + dev 탈퇴 시 철회 로그 확인 ✅

### [KEND] 통신판매업 신고번호·사업자정보 표시 + 통신판매중개자 고지 + 상품 상세 판매자 정보

- 신고번호 제2026-서울서초-3908호(2026-11-17 서초구청), 공정위 사업자정보 확인 링크, 전자우편, 호스팅 제공자(Vercel·Supabase) — 전자상거래법 사이버몰 표시 항목
- 통신판매중개자 고지(제20조): 하단 사업자 정보, 상품 상세, 결제 화면
- 상품 상세 "판매자 정보": 상호·대표자·사업자번호·소재지 (전화·이메일·판매자 신고번호는 12-02 추가)
- 사용자 확인 ✅ (12-10)
- 개인정보처리방침 보호책임자 전화번호 오타 수정(공정위 등록 정보 기준)
- 빌드 결과물 `.vercel/react-router-build-result.json` 추적 해제(로컬 빌드마다 변경으로 잡히던 문제)

---

## 2026-11-25

### [KEND] 앱 푸시 알림 운영 적용 — TestFlight 빌드 28 수신 확인

- 운영 DB에 알림 테이블(마이그레이션 0035)·트리거 SQL(`notifications.sql`)·재시도 크론 적용, Edge Function `send-push` 운영 배포 → master 머지(`3911145`까지)로 운영 웹 반영. 적용 순서는 DB → 웹(웹이 먼저 올라가면 없는 테이블을 읽어 오류)
- 운영 검증: 운영 Vault 키로 DB → `send-push` 실제 호출 200, 운영 사용자로 알림 적재 → 발송 호출 예약 확인 후 롤백. 운영에 주문·문의 데이터가 아직 없어 주문 상태 트리거는 **dev와 함수 코드 md5 비교로 동일성 확인**(실주문 시 재확인 필요)
- kend-native 운영 빌드 28(TestFlight)에서 테스트 푸시 2건 수신 — 앱 켜짐(배너)·완전 종료 상태 모두 수신, 탭하면 알림함으로 이동 확인 ✅. 테스트 알림은 운영 DB에서 삭제

### [KEND] 알림 권한 요청 방식 변경 — 첫 실행 1회 팝업 + 꺼져 있으면 상황별 안내 카드

- 첫 실행(로그인 상태) 1회 iOS 권한 팝업(로그인·결제 진행 중 제외). 이후엔 알림이 꺼져 있으면 **상황별 카드**: 결제 직후 주문 목록("배송 소식을 알림으로 받아보세요"), 답변 대기 중 문의 상세("답변이 등록되면 알려드릴게요") — 미결정이면 팝업, 거부면 설정 앱. 닫기는 이번만 숨김
- 버그 수정: 설정 앱에서 알림을 켜고 돌아오면 화면만 "켜짐"이고 **기기 토큰은 등록되지 않던 문제** — 토큰 등록이 앱 실행당 1회뿐이었음. 앱이 다시 보일 때마다 권한 재확인 후 등록
- 구현됨(development, 테스트 대기) — 운영 머지 전

### [KEND] 주문 상세·목록 UI 다듬기

- 작은 테두리 버튼(Button outline + xs/sm): 남색 1.5px → 연회색 1px·진회색 글자 — 목록 안 버튼이 여러 개 모이면 무거워 보이던 문제. 버튼 공통 규칙이라 전 화면 일관 적용, 큰 outline은 그대로
- 주문 상세 "문의하기": 상품마다 넣었던 버튼(11-24)을 판매자 이름 줄 오른쪽 "문의하기 >" 링크로 이동(상품 1개면 상품까지, 여러 개면 주문만 선택된 채로 문의 화면). 상품 아래 버튼 줄은 원래대로
- 문의 상세 하단 "목록으로" 제거 — 알림에서 들어와도 항상 문의 목록으로 가던 문제. 헤더 뒤로가기가 온 곳으로 돌아감
- 주문 상세 타임라인이 판매자 확인 전 취소 건에서 **빈 회색 상자**로 보이던 문제 — 시각이 있는 단계만 그려서 생긴 것. 취소면 "주문취소 · 취소 완료", 확인 전이면 "판매자확인 · 확인 대기 중" 표시(취소 시각은 DB 컬럼이 없어 상태로만)
- 개발 서버·Kend Dev 사용자 확인 ✅

---

## 2026-11-24

### [KEND] 당겨서 새로고침·화면 이동 중 조작 차단·주문 상세 문의하기·알림 기기 설정 버튼

- **당겨서 새로고침**: native `pullToRefreshEnabled`는 우리 화면이 페이지가 아니라 안쪽 영역이 스크롤되는 구조라 동작하지 않고 페이지 전체 리로드라 느려 **웹에서 구현**(`Content pullToRefresh`, 현재 화면 loader만 revalidate). 다른 사람이 내용을 바꾸는 단순 목록 5곳만 — 알림함·주문/배송·문의 내역·공지사항·스토어. 편집 화면(장바구니·배송지)·내가 바꾸는 목록(좋아요·최근 본 상품·내 리뷰)은 제외
- **화면 이동 중 조작 차단**: 이동 중 이전 화면이 그대로 눌리던 문제 — 0.2초 넘으면 투명 막(터치 차단)+흐리게, 1초 넘으면 로딩 점. 빠른 이동에선 표시 없음(번쩍임 방지)
- 주문 상세 상품별 "문의하기" → 문의 작성 화면에 주문·상품이 선택된 채로 열림(`?orderGroupId=&orderItemId=`, 내 주문 목록에 있는 값만 반영)
- 알림 설정: 허용 상태에서도 "기기 설정" 버튼으로 설정 앱 이동(끄는 방법이 없던 문제)
- Kend Dev 사용자 확인 ✅

---

## 2026-11-20

### [KEND] 앱 푸시 알림 1·2단계 — 알림 테이블·트리거·발송 함수 + 알림함·알림 설정 (dev)

- 배경: 마이페이지 "알림 설정"이 스위치만 있고 발송 기능이 없는 placeholder(Apple 2.1/5.6 리젝 위험) → 실제 앱 푸시로 구현. 알림톡은 비즈채널·템플릿 심사·전화번호 수집이 필요해 이후로
- **DB(마이그레이션 0035)**: `push_tokens`·`notification_settings`·`notifications`(발송 대기열 겸 알림함) — 처음부터 **RLS 본인 행만**(알림 본문에 주문 정보가 있어서)
- **트리거**(`app/sql/triggers/notifications.sql`): 주문 완료·취소·환불(전체/일부)·발송·배송 완료·반품 승인·문의 답변 7종. `entity_status_history`와 같은 DB 트리거 패턴이라 kend·seller·크론 어디서 상태가 바뀌어도 잡힘(seller 코드 변경 없음). 결제 포기(`failed`)는 알림 없음. **알림 오류가 주문·취소를 실패시키지 않도록 모든 트리거 예외 처리**
- **발송**: insert → pg_net → Edge Function `send-push` → Expo Push API. `claim_pending_notifications`(SKIP LOCKED)로 중복 발송 방지, `DeviceNotRegistered` 토큰 자동 삭제, 5분 재시도 크론(3회, 24시간 지나면 failed). 처리 중 멈춤 판단은 생성 시각이 아니라 `claimed_at` 기준(재시도 중 중복 발송 방지)
- 기기 토큰 등록/해제 RPC(SECURITY DEFINER) — 같은 기기에서 계정을 바꾸면 소유자 이동
- **웹**: 알림함 `/notifications`(90일, 읽음·모두 읽음), 탭 헤더 종 아이콘(안 읽음 점), 알림 설정 DB 저장("활동 알림" 삭제, 혜택/이벤트는 광고성 동의 기록과 함께 2차), 결제 직후 "알림 받기" 카드, 로그아웃 직전 이 기기 토큰 해제
- 네이티브 브릿지 범용화 + `GET_PUSH_STATUS`·`REQUEST_PUSH_PERMISSION`·`OPEN_APP_SETTINGS` (kend-native 짝 변경은 changelog-native)
- dev 테스트: 트리거 7종 롤백 테스트, 설정 끔 → skipped, 가짜 토큰 → 토큰 삭제, 인증 없는 호출 401, RLS(남의 알림·설정 차단, 계정 전환 시 토큰 이동) ✅ / Kend Dev 실기기 수신·탭 이동은 11-24 확인 ✅
- 계획: [push-notification-plan.md](./active/push-notification-plan.md)

---

## 2026-11-19

### [KEND] 공개 홈페이지(`/`)·공개 고객지원(`/support`) + 앱 접속 판별

- `kend.co.kr`(`/`)을 공개 홈페이지로 — 브라우저는 서비스 소개·App Store(출시 예정)·개인정보처리방침·약관·환불정책·고객지원 링크·사업자 정보, 앱·로그인 사용자는 `/stores`. Google OAuth 브랜딩 인증의 홈페이지 요건(로그인 없이 열림·앱 이름·처리방침 링크) 충족 목적
- `/intro` → `/` 영구 이동("준비 중"·예전 테스트 APK 링크 제거), `/support`는 App Store 지원 URL용 공개 페이지(마이페이지 고객지원과 본문 공유)
- **앱 판별**: native가 Google 로그인 차단 회피용으로 일반 Safari User-Agent를 써서 서버가 앱을 구분 못 함 → root `<head>` 스크립트가 `window.ReactNativeWebView`를 보고 `kend_client=app` 쿠키를 남김. **native 수정 없이 기존 빌드에서도 동작**(Kend Dev·빌드 27 확인). PC·모바일 브라우저 차단은 2단계(운영에서만, 미착수)
- 버그 수정: 만료된 세션 쿠키가 남은 브라우저가 공개 페이지를 열자마자 로그인으로 튕기던 문제 — `useAuthListener`가 `/auth` 외 전 경로에서 이동시켰음. 공개 경로 목록(`isPublicPath`)을 root loader와 공유
- 고객지원·개인정보처리방침 연락 이메일 → `aidenotionsupport@gmail.com`(처리방침 전체 정리는 출시 전 약관 DB 버전 관리 때)
- 운영 배포·확인 ✅ / Google 브랜딩 제출은 보류 — 승인된 도메인에 `*.supabase.co`가 있어 소유권 확인 불가 → prod Pro 전환 + 커스텀 도메인 때 함께
- 계획: [web-access-policy.md](./active/web-access-policy.md)

---

## 2026-11-18

### [KEND] 우편번호 검색 스크립트 주소 변경

- `t1.daumcdn.net`이 2026-11-30 종료 예정이라 `t1.kakaocdn.net`으로 교체

---

## 2026-11-13

### [KEND] 프로필 수정 화면에 이름·로그인 계정(이메일) 읽기 전용 표시

- 네이버 로그인 검수에서 제공정보(이름·이메일) 활용처가 필요해 추가. 네이버 검수 승인됨

---

## 2026-11-12

### [KEND] 홈 OAuth `?code=` 임시 처리 제거, 반품환불 크론 Vault 전환

- Supabase 프로젝트가 하나라 OAuth가 Site URL(`/?code=`)로 떨어지던 시절의 우회책 제거 — 이제 서버별 `redirectTo` + 허용 목록으로 각자 복귀(로컬·개발 서버·운영 소셜 로그인 5종 확인)
- `schedule_process_returns.sql`: 평문 플레이스홀더 대신 Vault `kend_app_url`·`cron_secret` 사용(seller sync-tracking 크론과 같은 방식). 운영 등록·호출 200 확인

---

## 2026-11-11

### [KEND] 시간 컬럼 timestamptz 통일 — 화면에서 9시간 어긋나던 문제

- DB(UTC)에 `now()`로 저장되지만 `timestamp without time zone`이라 오프셋 없이 내려가, 앱(luxon Asia/Seoul)이 한국 시간으로 해석해 9시간 이르게 표시됐음. 데이터에 +9시간을 더하는 방식은 원인을 남기므로 배제
- 스키마 `timestamp({ withTimezone: true })` + 마이그레이션 0034(`USING col AT TIME ZONE 'UTC'`로 값 보존). **적용 순서 kend → seller**(drizzle 기록 테이블 공유). seller는 KST 날짜 키·집계 경계 별도 수정(changelog-seller)
- dev·prod 적용, 화면 시간 사용자 확인 ✅

### [KEND] 환경 분리 — 도메인·Vercel 환경변수·운영 전환

- 도메인 `kend.co.kr`·`seller.kend.co.kr`(가비아, SSL), Vercel Preview(=development 브랜치 개발 서버, dev DB·Toss 테스트 키) / Production(=master, prod DB·**Toss 라이브 키**) 분리, master 머지로 운영 전환
- 소셜 로그인 5종 운영 콜백 설정·확인(카카오 KOE006은 콘솔 Redirect URI 누락 → 추가). Apple client secret 재발급(만료 2027-05-09)
- 계획: [environment-separation-plan.md](./active/environment-separation-plan.md)

---

## 2026-11-10

### [KEND] 네이버 로그인 복귀 주소를 호출한 서버 기준으로

- 함수 시크릿 `SITE_URL` 하나로 복귀 주소가 고정돼 로컬/앱 중 한쪽 로그인이 다른 주소로 튕기던 문제 — kend 서버가 자기 `REDIRECT_LOGIN_URL` 기준 주소를 넘기고 함수는 형식 검사 후 사용. 최종 허용은 Supabase Auth Redirect URLs

---

## 2026-11-05

### [KEND] Supabase dev/prod 분리 착수 — 새 API 키 전환 + 네이버 로그인 함수 보안 수정

- prod Supabase(`kend-prod`, Seoul) 생성 + 스키마·drizzle 기록·Storage 버킷/정책 복제·대조(11-04), Edge Function·크론·Vault prod 구성(11-09)
- **보안 수정**: `create-naver-user`가 body의 email을 그대로 믿어 공개키만으로 남의 계정 magic link를 받을 수 있었음 → secret 키(`apikey`)만 호출 허용, 네이버 토큰으로 프로필을 직접 조회해 그 id·이메일만 사용. 이메일 미제공 계정 링크 발급 실패도 수정
- 새 API 키(`sb_publishable_`/`sb_secret_`) 전환, 환경변수 이름 `*_ANON_KEY` → `*_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` → `SUPABASE_SECRET_KEY`. supabase-js 2.118 / ssr 0.12(강화된 update 타입 대응)
- 진행 중 비밀값(prod 레거시 키, dev secret 키, DB 비밀번호) 출력 사고 → 레거시 키 비활성화·키 교체·DB 비밀번호 교체로 조치

---

## 2026-11-03

### [KEND] 마이페이지 사업자 정보가 하단 탭바에 가려지던 문제

- 탭바 회피 여백이 푸터 위에 있어 푸터가 탭바 밑에 깔렸음 → 여백을 푸터 아래로 + `safe-area-inset-bottom` 반영

---

## 2026-10-23

### [KEND] 디자인 리뉴얼 마무리 — 인증 화면·결제모달·이미지 대체

- 로그인·회원가입·비밀번호 찾기/재설정: 공통 `AuthLayout`(크림 배경 + 로고 + 약관 링크), 분리된 둥근 입력칸, 원형 소셜 버튼. 흰 카드는 크림 배경과 겉돌아 제거
- 결제모달: 토스 위젯 자체 제목과 겹치던 "결제 수단" 제목 제거
- 성장기록 자녀 프로필 이미지가 파일이 없으면 깨져 보이던 문제 → 이름 첫 글자로 대체(`useImageError`로 SSR 단계 실패까지)

---

## 2026-10-22

### [KEND] 디자인 리뉴얼 4단계 — 성장기록·결제모달 + 실측 검증 수정

- 성장기록: 자녀 칩, 요약 카드(상위 N% 배지·백분위 바), 그래프 4개 세로 나열 → 카드 하나 + 탭 전환
- 결제모달: 회색 바탕 카드(배송지/주문 상품/결제 수단/금액 요약). 기존 "최종 결제 금액"이 배송비 제외 금액을 보이던 표시 불일치 해소(결제 로직 변경 없음)
- 실측 검증에서 찾은 3건: 스토어 상세 반투명 헤더가 sticky 탭을 가리던 문제, SSR된 로고가 hydration 전에 404로 실패하면 깨진 이미지가 남던 문제(`useImageError`), 찜 수가 항상 0이라 0보다 클 때만 노출

---

## 2026-10-15

### [KEND] 디자인 리뉴얼 1~4단계 — 토큰·공통 컴포넌트·주요 화면 (Toss 심사 완료로 재개)

- 1단계 토큰: primary=네이비 / secondary=연한 네이비 / accent=오렌지, gray를 시안 Ink/Line 값으로, radius·그림자 토큰, 폰트 Inter → Pretendard
- 2단계: Button(pill·44px·CTA 그림자·outline 네이비 테두리·accent variant), Badge, Card(테두리 → 그림자)
- 3단계 공통: Header(탭 화면 큰 타이틀/서브 화면 52px), 하단 탭(lucide 아이콘), Tabs, BottomSheet, ProductCard
- 4단계 화면: 스토어 목록·상세(히어로·떠 있는 버튼·고정 카테고리 탭), 상품상세, 옵션 시트(칩 선택), 장바구니(체크박스 색 버그 수정 포함), 검색, 좋아요, 마이페이지
- 데이터가 없는 시안 요소(통계 행, 인증 배지, 최근 검색어, 수량 스테퍼 등)는 가짜로 채우지 않고 제외

---

## 2026-09-21

### [KEND] "최근 본 상품" 기능 구현 (Phase 3) — 실사용 테스트 통과

- `product_views` 테이블 신규(user_id+product_id 복합키 + `viewed_at`) — `product_likes`/`store_likes`와 동일 패턴으로, 매 조회를 남기는 로그가 아니라 상품당 마지막 조회 시점만 upsert. `entity_status_history`(주문 상태 감사이력) 같은 append 로그 구조는 이 기능엔 맞지 않다고 판단해 배제
- **prefetch 버그 발견·수정**: 조회 기록을 처음엔 상품상세 loader에 넣었는데, 실사용 테스트 중 "상품 1개만 열었는데 2개가 최근본상품에 잡힌다"는 제보로 `ProductCard`의 `prefetch="intent"`(카드에 호버/터치만 해도 loader가 미리 실행됨) 때문에 스크롤 중 스친 카드까지 "본 것"으로 기록되는 버그를 발견 — 기록 로직을 loader에서 빼서 컴포넌트가 실제로 마운트된 뒤에만 실행되는 별도 액션(`intent: "recordView"`)으로 분리해 해결
- `getRecentlyViewedProducts` 신설(최근 20개, `viewed_at desc`) — 참조 화면 원칙(09-14 정의: "참조에서는 절대 사라지지 않는다") 그대로 적용해 품절/판매중지 상품도 숨기지 않고 가격은 폴백 표시(`getLikedProducts`와 동일 패턴)
- `recent-products-page.tsx`의 "최근 본 상품이 없습니다" 고정 스텁을 실제 목록으로 교체 — 찜 목록의 `LikeProductCard` 재사용(item prop 타입을 `Pick<LikedProduct, "product"|"seller">`로 완화)

### [KEND] 사람 팔로우 기능 잔재(`follows` 테이블) 정리, 스토어 찜 카운트 명명 정리

- `follows` 테이블(2025-07 "user follow trigger" 커밋으로 만들어진 예전 중고거래 사람-to-사람 팔로우 기능의 잔재) + `profiles.stats` 컬럼을 실제 DB에서 drop. 관련 UI(`user-follow-page.tsx`)·트리거(`user_follow_trigger.sql`)는 KEND 피벗 시점(`destroy` 커밋)에 이미 삭제된 상태였고, 스키마에만 고아로 남아있던 것 — 리포 전체에 읽고 쓰는 코드 0건 확인 후 진행 (kend-seller도 미사용 확인)
- 스토어 카드의 하트+숫자 UI(`followerCount`, 항상 `0` 하드코딩)는 이름 때문에 위 팔로우 기능의 잔재로 오인했으나, 실제 의도는 찜하기/조회수 집계였음을 확인 — UI는 유지하고 이름만 `likeCount`로 정리. 실제 집계(`store_likes` 기반)는 추후 구현 예정으로 TODO 명시

### [KEND] 상품상세 타이틀 옆 별점/리뷰수 하드코딩 제거

- 상품명 바로 아래에 "4.6 · 리뷰 (4,321)"이 모든 상품에 고정 표시되던 별도 하드코딩 블록 발견 — 09-07에 상품평점 섹션(하단, `ProductRatingSection`)과 샘플 리뷰는 실데이터로 교체했었지만, 타이틀 옆의 이 블록은 그때 놓쳤던 것으로 확인(그래서 리뷰 탭엔 "리뷰(0)"인데 타이틀 옆엔 "리뷰 (4,321)"로 모순되게 노출 중이었음)
- 이미 로더에서 가져오던 `ratingSummary`로 교체. 리뷰 0개여도 숨기지 않고 `0`/`리뷰 (0)`으로 표기, 타이틀과 같은 줄 우측정렬로 레이아웃 조정

---

## 2026-09-17

### [KEND] 공지사항 화면 구현 (Phase 3, B-5)

- 그동안 `notices` 테이블 자체가 없어 `/myPage/notices`가 "등록된 공지사항이 없습니다" 고정 스텁이었던 것을 실제 조회 화면으로 구현 — kend-seller가 스키마+admin CRUD(`/system/notices`, 등록/노출토글/삭제)를 먼저 완료한 뒤 kend이 조회만 연결(문의하기 P2.5-4와 동일한 소유권 구조)
- **선반영(테이블 생성 전 코드 작성)**: kend-seller 작업이 끝나기 전에 계약(테이블명 `notices`, 컬럼 `title`/`content`/`is_visible`/`created_at`)만 먼저 합의하고 kend 쪽 쿼리를 `(client as any)` 임시 캐스트로 먼저 작성 — kend-seller가 실제로 마이그레이션을 라이브 DB에 적용한 뒤 `npm run db:typegen` 재실행으로 캐스트 제거, 타입 정상화 확인
- **중간에 스키마 변경 발생**: kend-seller가 `target` enum(`ALL`/`SELLER`/`BUYER`, 공지 대상 구분) 컬럼을 추가로 넣음 — kend 쪽 쿼리에 `target IN ('ALL','BUYER')` 필터를 추가해 판매자 전용 공지가 구매자 앱에 노출되지 않도록 반영
- `getVisibleNotices` 쿼리(`is_visible=true` + `target` 필터, 최신순) 신설, 목록은 아코디언(`ui/accordion`)으로 표시. 페이지 제목이 "공지사항 및 FAQ"였는데 FAQ 기능은 없어 "공지사항"으로 정정
- 아직 seller가 실 데이터를 넣지 않은 상태(의도적으로 빈 상태 확인용)라, 완료 처리는 사용자 확인 기준으로 함

---

## 2026-09-16

### [KEND] 현재 위치로 찾은 주소에 배지 표시

- 지도가 없어 GPS로 채워진 주소인지 가시성이 떨어진다는 피드백 반영 — 주소 입력 폼에 "현재 위치로 찾은 주소예요" 배지 표시. 우편번호를 직접 재검색하면 배지는 해제(수동 검색으로 전환됐다는 뜻이므로)

---

## 2026-09-15

### [KEND] "현재 위치로 주소 찾기" 기능 — kend 웹↔네이티브 브릿지 + 역지오코딩, 실사용 테스트 통과

- 그동안 미동작 버튼이었던 것(Phase 3 블록 항목)을 구현. `app/lib/native-bridge.ts`: `postMessage` 기반 네이티브 위치요청 클라이언트 — 타임아웃/권한거부/네이티브 아님을 에러로 구분해 각각 다른 안내(설정에서 권한 허용 / 앱에서만 이용 가능) 노출
- `geocoding.server.ts` 신설: Kakao Local API 좌표→주소 변환(`.server.ts`로 `KAKAO_REST_API_KEY` 서버 전용 보호), `/users/addresses/reverse-geocode` 리소스 라우트로 노출
- `address-manage-modal.tsx`의 빈 TODO였던 `handleFindByLocation` 구현, `address-add-modal.tsx`에 `initialAddress` prop 추가해 GPS 결과로 폼 prefill(신규추가 모드는 유지)
- kend-native 쪽 위치 브릿지(expo-location, 네이티브→웹 메시지 전달)는 별도로 구현·연동 — 웹·네이티브 합쳐 전체 플로우 실사용 테스트 통과 확인
- 후속으로 09-16 "현재 위치로 찾은 주소" 배지 UI 보강

---

## 2026-09-11

### [KEND] 결제 실패 시 order_group만 failed로 바뀌고 orders는 방치되던 버그 수정 + 데이터 복구

- `order_groups.status`를 `failed`로 바꾸는 것과 `orders.status`를 `cancelled`로 바꾸는 것은 별개 동작인데, 재고 복원 트리거(`handle_order_cancelled`)는 `orders.status`가 `cancelled`로 전이될 때만 발동 — 결제 실패 콜백 3곳(결제실패 페이지 1곳, 결제성공 페이지의 금액불일치·confirm실패 2곳) 전부 `order_groups`만 갱신해 하위 `orders`가 `pending`에 영구 방치되고 재고도 계속 깎인 채로 남는 버그였음(3일 뒤 SLA 크론이 결국 정리하긴 하나 그동안 유령 재고 손실)
- kend-seller 쪽 재고 불일치 리포트(2026-09-11)로 발견. `expire_pending_orders` 크론이 이미 쓰던 "order_groups.failed + orders.cancelled 동시 처리" 패턴을 `failOrderGroup()` 공유 헬퍼로 추출해 3개 호출부 전부 교체
- **데이터 복구**: 이 버그로 묶여있던 실제 주문 7건의 `orders.status`를 `cancelled`로 전이시켜 재고 복원 확인(sku-197 0→1, sku-212 8→10, sku-217 7→10, sku-220 9→10). `order_groups`는 `failed`로 유지(정상)
- 후속 안전망 2건(신규 코드 경로 재발 대비 보강 크론, 결제 실패 로그+Toss void 처리)은 당장 급하지 않아 Phase 4(P4-3)로 이연 — [kend-milestones.md P4-3](./kend-milestones.md) 참고

### [KEND] 사업장 소재지 정정, 인트로 페이지 APK 링크 갱신

- 사업장 소재지를 사업자등록증 기재대로 정정(B동 5층 누락분 추가)
- `/intro` APK 다운로드 링크를 BC카드 ISP 인증창 팝업 미지원·커스텀 URL 스킴 핸드오프 수정이 반영된 kend-native preview 빌드(versionCode 20)로 갱신 — Toss 결제경로 PPT 제출용

---

## 2026-09-14

### [KEND] 상품/SKU 상태 모델 재정의 반영 — 실사용 테스트 통과

- kend-seller에서 `products.status`/`product_stock_keepings.status`(공유 DB enum `sales_status`) 의미가 처음으로 정의됨(`readme/archive/product-sku-status-model.md`) — 신규 셀러 상품이 목록에 안 보이던 버그(coucou/SL0004, 09-08 발생)가 계기. 핵심 원칙: "탐색에서만 상태로 거르고, 참조에서는 절대 사라지지 않는다"
- 공용 판정 헬퍼 신설(`app/features/products/status.ts`) — `isSkuPurchasable`/`isProductDiscoverable`/`isSkuOrderable`/`getPurchaseBlockReason`/`getSkuUnavailableLabel` 등, queries·컴포넌트 8곳 이상에 흩어질 조건을 한 곳에 모음
- **탐색 쿼리 4곳**(추천/스토어목록/스토어상세/검색): 기존 "`REGISTERED`만 제외" 필터 → `product.status==='SALE' && 구매가능 SKU≥1`로 교체 — PREPARE/STOP/END 상품, 전 SKU 품절 상품이 목록·검색·추천에서 제외되도록 수정
- **상품 상세**: 상태별 구매버튼 비활성+문구("판매 준비 중"/"판매 중지된 상품입니다"/"판매 종료된 상품입니다"/"일시 품절"), 옵션 선택 UI에서 품절/중단 옵션을 숨기지 않고 회색+`(품절)`/`(판매중지)` 라벨로 표시(다중옵션 조합 변경 시 동적 재계산)
- **장바구니**: SKU 상태 기준으로 체크박스·수량조절 비활성 + 라벨 표시, 항목은 삭제 전까지 유지(참조 그룹 원칙), 결제금액 계산·전체선택에서 구매불가 항목 제외
- **서버측 주문 검증 신규**: `createOrder`가 주문 생성 직전 모든 SKU의 상태·재고를 재조회해 검증 — 상세/장바구니를 열어둔 채 셀러가 상태를 바꾸거나 재고가 소진돼도 결제가 통과되지 않음을 레이스 컨디션 재현 테스트로 실제 확인
- **참조 화면 가격 폴백**: 찜 목록·상품 상세에서 구매가능 SKU가 하나도 없어도(전부 품절) 0원이 아니라 전체 SKU 기준 최저가로 표시 — 처음엔 찜 목록만 고쳤다가 테스트 중 상품 상세 쪽 동일 버그를 추가로 발견해 수정
- **테스트 중 발견해 같이 고친 버그 2건**: ① 검색어를 바꿀 때마다 히스토리가 쌓여 뒤로가기가 검색 진입 전 화면이 아니라 이전 검색어로 돌아가던 문제 → 검색 `Form`/급상승검색어 `Link`에 `replace` 적용 ② 옵션 비활성 시 사유 라벨(품절/판매중지)이 스펙엔 명시돼 있었는데 초기 구현에서 누락 — 회색 처리만 하고 이유를 안 보여주고 있었음
- **테스트 방법**: 자동화 테스트가 없는 프로젝트라 프로덕션 DB(모이몰른 셀러의 주문·찜·리뷰 이력 있는 기존 상품)를 임시로 상태만 바꿔가며 수동 QA 진행 — 탐색/상세/장바구니/서버검증/참조화면 전 시나리오(`readme/archive/product-sku-status-test-scenarios.md`) 통과 확인
- 부수 발견(이번 범위 아님, 보류): 스토어 카드 대표이미지 정렬 기준이 명시적으로 정의돼 있지 않음(현재는 DB 반환 순서 그대로 앞 6개) — 최신순/인기순 등 기준은 추후 결정

---

## 2026-09-07

### [KEND] 리뷰 작성/조회 기능 신규 구현 — 실사용 테스트 통과

- **스키마**: `reviews`(user_id, product_id, delivery_item_id, rating, content) + `review_images`(최대 5장) 테이블 신설. 정책은 처음 "상품당 1개(평생)"로 설계했다가, "재구매 시점마다 경험이 다를 수 있고 쿠팡/무신사 등 일반적인 이커머스 관행과도 맞다"는 이유로 **"구매확정 건(delivery_item)당 1개"**로 변경 — unique 제약을 `(user_id, product_id)`에서 `delivery_item_id` 단일로 재설계
- **이미지 첨부**: `reviews` 스토리지 버킷 신규(공개읽기, 5MB, jpeg/png/webp/gif), 경로 첫 세그먼트=`auth.uid()` 소유권 검증 RLS(`profiles` 버킷과 동일 패턴). 클라이언트에서 직접 업로드 후 URL을 폼에 담아 제출. 같은 파일 중복 선택은 파일명+용량 기준으로 감지해 안내
- **판매자 답변 스키마**: `reviews.seller_reply`/`seller_replied_at` 컬럼 추가 — kend-seller가 리뷰관리 화면(이미지/답변/통계/날짜검색/미답변필터)을 만들 수 있도록 선행 준비. kend 쪽 조회 화면(상품페이지, 내가 쓴 리뷰)에도 답변 노출 반영
- **작성 UX — 페이지 이동 → 전체화면 팝업 전환**: 처음엔 `/myPage/reviews/new` 전용 라우트로 만들었다가, 취소 시 뒤로가기가 히스토리 push/replace 조정만으로는 항상 애매한 트레이드오프가 남는 근본적 한계에 부딪힘(자세한 경과는 아래 버그 수정 항목). 최종적으로 장바구니 결제·배송지 추가와 동일한 패턴(`Modal` 공통 컴포넌트 + `fetcher.Form`, 페이지 이동 없음)으로 재설계 — 취소=팝업 닫기(뒤로가기 개입 자체가 없음), 등록 성공=팝업 닫고 `useRevalidator()`로 현재 화면 데이터만 갱신. 전용 라우트/로더(`review-new-page.tsx`)는 삭제하고 작성 액션만 `/myPage/reviews/action`(주문 액션과 동일한 intent 기반 리소스 라우트)으로 분리
- **구매확정 버튼 통일**: 기존엔 주문상세 화면에만 있던 구매확정(개별+전체)을 주문목록(탭별 `order-status-card.tsx`, 전체탭 `order-group-card.tsx`)에도 동일하게 노출 — `getConfirmPurchaseGroup` 공유 유틸(상품이 전부 정상 상태면 전체확정 버튼 1개, 하나라도 반품 등으로 갈리면 개별 버튼)로 3개 화면 로직 통일. 위치도 "배송·주문 관리"/"배송 조회" 액션 버튼 행 아래, 너비 100%로 조정. 개별/전체 확정 모두 클릭 시 확인창 추가
- **네비게이션 버그 3라운드**: ①제출 성공 리다이렉트를 `fetcher.Form`+`navigate(-1)`로 처리했다가, fetcher 제출 후 자동 재검증되는 loader의 "이미 작성함" 가드가 먼저 리다이렉트를 가로채 항상 주문상세로 튕기는 버그 발견 — 일반 `Form`+서버 리다이렉트로 교체 ②`redirect()`가 기본적으로 history **push**라는 걸 React Router 소스(`node_modules/react-router`)에서 직접 확인 — replace가 필요한 곳엔 별도 export된 `replace()`(redirect + `X-Remix-Replace` 헤더)로 교체해야 진짜 뒤로가기가 정상 동작함을 확인 ③다건 주문에서 리뷰 대상이 여러 개인데 버튼 하나가 그중 1개만 연결하던 버그 — "대상 1개면 바로 연결, 2개 이상이면 주문상세로 보내 상품별로 처리" 규칙으로 통일. 이 모든 push/replace 조정이 근본적으로 "취소 시 뒤로가기" 트레이드오프를 완전히 없애진 못해, 위 전체화면 팝업 전환으로 최종 해결
- **작성 폼 개선**: 상품명/이미지만 있던 헤더에 옵션·판매가 추가(이미 부모 화면에 로드된 주문 아이템 데이터를 그대로 사용해 별도 조회 불필요), 리뷰 상세(내가 쓴 리뷰) 화면에도 동일하게 옵션·가격 노출
- **상품페이지 가짜 데이터 제거**: 평점 4.5·리뷰수 4,321·샘플 리뷰 4건이 모든 상품에 동일하게 하드코딩돼 있던 것을 전부 실데이터로 교체. 색감/사이즈/두께감 만족도는 데이터 자체가 없어 제거(백로그)
- **마이페이지**: 리뷰 퀵메뉴 재노출(`/myPage/reviews`, 실제 작성 개수 반영), 연결 라우트가 없던 쿠폰/포인트/마일리지 죽은 링크 제거

### [KEND] 찜 목록 "스토어" 탭 추가 — 실사용 테스트 완료

- `store_likes` 테이블 신설(`product_likes`와 동일 패턴, user_id+seller_id 복합키). 스토어 페이지에 찜하기 버튼 신규(기존엔 찜할 방법 자체가 없었음), 찜 목록에 제외(X) 버튼, `LikeStoreCard` 신규
- `makeCachedClientLoader`(iOS 스와이프백 대응 클라이언트 캐시)에 찜 토글 후 무효화 로직이 없어 상태가 stale하게 남던 버그 — `invalidate()` 메서드 추가
- 찜 카드 행 패딩 비대칭(콘텐츠가 위로 쏠려 보임), 비정사각형 로고가 배경 없이 작아 보이던 문제, `Tabs` 공통 컴포넌트의 비활성 탭 하단 구분선 누락(전체 반영) 수정

### [KEND] 장바구니 배송비 계산, 발송예정 안내 문구 수정

- 장바구니 결제예정금액이 배송비 0원 고정(TODO)이었던 것을 결제 모달과 동일한 판매자별 그룹핑 기준으로 실제 계산하도록 수정

## 2026-09-01

### [KEND] TossPayments 카드사 심사 대비 — 환불정책, 사업자정보 footer, 서비스 소개 페이지

- TossPayments 실키 계약심사 메일 수신, 실제 요구사항(URL 제출/결제 최고가/실 상품 노출/결제경로 PPT) 확인 후 Toss에 문의 메일 발송(오픈마켓 구조 특성, pre-launch 실 판매자 부재, 테스트 키로 결제경로 준비 가능 여부 등) — 답변 대기 중
- **교환·반품·환불 정책**을 이용약관 조항(제29조의2 신설) + 독립 페이지(`/refund-policy`) + 상품상세 요약 섹션 3곳에 반영 — 플랫폼 공통 정책으로 확정(판매자별 아님). 반품 사유별 기한(단순변심 7일/그 외 30일)·배송비 부담 주체는 `RETURN_WINDOW_DAYS` 코드 상수 기준, 환불 처리 속도는 실제 크론(`processApprovedReturns`, 10분 주기) 동작까지 대조 확인해 이용약관 "3영업일 이내"가 법정 상한선으로서 모순 없음을 검증
- **사업자정보 공통 상수**(`company-info.ts`) + `CompanyFooter` 컴포넌트 신규, 마이페이지 하단에 노출. 통신판매업신고번호는 미신고 상태라 조건부로 숨김 처리 — Toss PG계약 체결 시 발급되는 "구매안전서비스 이용확인증"이 있어야 구청 신고가 가능한 순서임을 확인(기존 `kend-milestones.md` EXT-1의 "신고 완료" 기록이 오류였음, EXT-1b로 분리해 정정)
- **서비스 소개 페이지**(`/intro`) 신규 — 핵심 기능 소개(성장정보 추천/커머스/반품정책/문의하기), kend-native EAS preview APK 재빌드(기존 빌드가 6개월 전 것으로 stale해 새로 트리거) 다운로드 링크, iOS/Android 둘 다 정식 출시 전이라는 공통 안내(Android만 앞서있는 것처럼 보이지 않게 문구 조정)
- `root.tsx`의 비로그인 접근 허용 경로(`publicPaths`)에 위 신규 공개 페이지들을 추가 — 안 넣으면 Toss가 URL로 직접 접속 시 로그인 화면으로 리다이렉트되는 문제를 발견해 수정
- **다음 작업**: Toss 문의 메일 답변 오면 이어서 진행 — 실 상품 노출 방식(임시 상품 등록 가능 여부), URL 제출 형식, 결제 최고가 기준 확정 예정

### [KEND] 결제 기능 활성화 + Phase 3.5 정산 시스템 소유권 정정

- `PAYMENT_COMING_SOON` 플래그를 `false`로 전환(결제 기능 활성화) — 결제위젯(`@tosspayments/tosspayments-sdk` V2) 연동 정상 확인, 클라이언트/시크릿 키 분리도 올바르게 구성돼 있음을 재확인. 현재 iOS 심사가 진행 중이 아니라 당장 숨길 필요 없다고 판단(재심사 신청 시 다시 켤 수 있음)
- Phase 3.5 정산(`settlement_items` 테이블 + `generate_settlements` 계산 배치)을 처음엔 kend에 스키마·마이그레이션·SQL함수까지 구현해 라이브 DB에 적용했으나, **이 테이블에 실제 read/write하는 앱이 kend-seller뿐**이라는 이 프로젝트의 스키마 소유 원칙("실제로 쓰는 앱이 소유")에 어긋남을 재확인 — kend 쪽 라이브 DB 객체(테이블 비어있음 확인 후 안전하게 drop)와 파일 전부 되돌리고, kend-seller가 스키마·계산 배치·조회 화면(admin 전용, 엑셀 다운로드는 백로그)을 전부 맡도록 계획서를 작성해 전달
- Toss **지급대행**(정산 송금 대행) 서비스의 존재를 확인 — 결제 실키 승인 후에나 신청 가능한 구조라 마일스톤에 EXT-7로 신규 추가. 정산 계산 로직(`settlement_items`) 자체는 지급 방식이 수동이든 Toss API든 무관하게 필요한 부분이라, 이번에 만든(이후 kend-seller로 이관한) 설계가 유효함을 확인

## 2026-08-25

### [KEND] Phase 2.5 공식 종료 + 교환(exchange) Phase 3로 이관

- Phase 2.5(P2.5-1~6) 전체 완료 처리 — kend-seller 자체 changelog를 직접 읽어 P2.5-4 admin 문의 처리화면(`/system/inquiries`, admin-layout 가드)까지 실제로 완료·E2E 검증된 것을 확인한 뒤 종료 처리(요청만 보고 신뢰하지 않고 직접 확인)
- 교환(exchange, 원래 P2.5-3 하위 항목)은 정책 미정(옵션재고 없을 때 처리, 배송비 부담주체, 횟수제한 등)이 많아 별도 이연 — Phase 3로 이관하되, Phase 3의 다른 드롭 가능한 편의기능과 달리 **정책만 정해지면 바로 착수해야 하는 핵심 거래기능**임을 명시해 우선순위를 구분
- iOS 심사(P0-1) 현황 갱신

### [KEND] 문의하기 화면 UX 정리 — 하단 고정 버튼

- 문의상세: 하단 고정 "목록으로" 버튼 추가 — 헤더의 브라우저 히스토리 back과 별개로, 진입 경로와 무관하게 항상 `/myPage/inquiries`로 정확히 돌아가도록
- 문의내역 목록: 상단에 있던 "문의하기" 버튼을 하단 고정으로 이동(구매확정/문의등록 폼과 같은 `Content` `footer` 슬롯 패턴)
- 문의상세의 답변 표시(seller가 `status='answered'`+`answer` 채우면 상세화면에 노출)는 이미 8/21에 구현돼 있었음을 재확인 — kend 쪽 추가 작업 없음

## 2026-08-21

### [KEND] 반품(P2.5-3) 실사용 E2E 테스트 완료 + 주문/배송 화면 UI·탭 재정의

- **E2E 검증**: 8/14 구현한 반품 신청→승인→환불 전 흐름을 실제 데이터로 검증 — 주문생성→배송완료→반품신청→1차승인→회수확인→최종승인→환불크론까지 정상 플로우 14단계, 예외 케이스(기한초과, 1차거절→재진행, 회수확인 없이 최종승인 시도 차단, 구매확정 후 반품 차단, 타인 주문 반품 차단, 크론 인증 가드, 발송전 취소, 한 주문 상품 2개 중 1개만 반품) 8종 전부 통과
- **테스트 중 발견한 UI/로직 버그 6건 수정**:
  - 반품신청 화면 — `Dialog`(`fixed inset-0`)라 모바일에서 항상 풀스크린으로 뜨던 것을 `BottomSheet`로 전환(상품 옵션선택 시트와 동일 패턴)
  - 반품/교환 진행중(`return_requested`/`exchange_requested`)인 상품이 있으면 주문상세의 구매확정 버튼을 숨기도록 수정 — 기존엔 `order.status`만 보고 `delivery_item` 상태를 안 봐서 반품 진행 중에도 구매확정이 가능했음
  - 회수확인(`return_received_at`) 이후에도 "반송 택배를 보내주세요"(1차승인 단계 문구)가 계속 뜨던 버그 — `getOrderGroupDetail` 쿼리가 이 컬럼 자체를 select 안 하고 있었음
  - 주문내역 상품 클릭 시 상품페이지로 안 가던 버그 — `order_items.product_id`(UUID)로 링크를 만들어 404 나던 것을, 앱 전체 컨벤션대로 `product_code` 기반으로 수정
  - 반품/교환 상태 라벨을 주문 상태 배지와 같은 스타일로 통일(`getItemStatusLabel` 신설, `app/features/orders/utils.ts`) — 상품(delivery_item) 단위로 판단해서 한 주문 안에서도 상품별로 다른 배지가 뜨도록 개선
  - 반품 진행중인 상품이 취소/환불 탭에 안 보이던 문제 — 아래 탭 재정의로 해결
- **주문/배송 탭 재정의**: 상품(delivery_item) 단위로 탭을 다시 나눔 — **전체 / 주문접수 / 배송중 / 배송완료 / 취소·환불**. 기존 "결제대기" 탭은 없애고 "주문접수"에 흡수(결제완료~발송 전 구간 전체를 포괄, 결제대기 주문도 `orders.status`가 이미 `pending`이라 별도 처리 없이 자연스럽게 포함됨). "배송중"은 실제 발송(`shipped`/`in_transit`) 이후로 좁힘. 발송전 취소는 부분취소가 불가능해 탭으로 뺄 실익이 없다고 판단해 전체 탭에서만 노출. `deliveries.status='returning'`(RTS·장기미수령, kend-seller 미도입)도 취소/환불 탭에 미리 반영해둠 — 나중에 kend-seller가 구현하면 kend 쪽 추가 작업 없이 바로 노출됨
- **`getUserOrderGroups` 쿼리 재작성**: 필터별로 다른 shape 반환(전체/결제대기=`order_group` 중첩, 나머지=상품 단위 카드로 평탄화) — 같은 판매자 주문 안에서도 상품마다 배송/반품 상태가 다를 수 있어, `order_group`·`orders` 단위로 탭을 나누면 다른 상품 상태가 섞여 보이는 문제였음. 주문취소 트리거(`handle_order_cancelled`)가 `deliveries`/`delivery_items` 상태를 안 건드리는 걸 재확인해, 취소된 주문이 배송중 탭에 남는 회귀를 막는 가드를 추가
- **후속 발견(정책/법률)**: 반품 사유가 구매자 자가신고이고 증빙 요구가 없음(판매자 검수 단계가 유일한 사후 검증, "전체승인/전체거절"만 가능) + §7.2에서 결정한 "사유별 반품배송비 부담주체" 정책이 코드에 전혀 구현 안 됨(상품가만 환불) + 판매자귀책 사유 반품기간(30일 고정)이 전자상거래법 법정기준(안 날로부터 30일 또는 수령일로부터 3개월 중 나중, 으로 알려짐)보다 짧을 가능성 — `order-cancel-refund-exchange-flow.md` §5-4에 기록, **Toss 실키 전환 전 법률 검토 권장**
- **다음 작업**: 구매확정을 `orders` 단위가 아니라 `delivery_item` 단위로 개별화하는 작업이 남음 — 지금은 한 주문에 정상 상품과 반품 상품이 섞이면 정상 상품까지 구매확정이 막히는 걸 이번 테스트로 확인함(스키마 변경 필요, 별도 라운드로 진행 예정)

### [KEND] 구매확정을 상품(delivery_item) 단위로 개별화 (P2.5-3 후속) — 완료

- 위에서 발견한 문제 해결: `orders.purchase_confirmed_at`(주문 단위) 컬럼을 없애고 `delivery_items.purchase_confirmed_at`(상품 단위)로 완전히 이전 — pre-launch라 하위호환 없이 교체. 마이그레이션 적용 + `database.types.ts` 갱신까지 실제 공유 Supabase DB에 반영 완료
- `confirmPurchase` 뮤테이션을 `orderId` → `deliveryItemId` 기준으로 재작성(본인주문/배송완료/`status==='normal'`/미확정 가드), `requestReturn`의 구매확정 체크도 상위 조인 대신 delivery_item 자기 컬럼으로 단순화
- `auto_confirm_purchase` cron(배송완료 7일 후 자동확정)도 `delivery_items` 기준으로 재작성하고 **실제 DB에 함수 재등록까지 완료** — 스키마 변경만 하고 이 함수를 안 고쳤으면 존재하지 않는 컬럼을 참조해서 크론이 깨질 뻔했음
- `order-detail-page.tsx`: 구매확정 버튼/완료문구를 상품 단위로 이동해 반품신청 버튼과 나란히 노출, `OrderTimeline`에서 주문단위였던 "구매확정" 행 제거
- kend-seller는 이 컬럼을 참조하는 코드가 없어 기능 영향 없음(검증 완료) — 다만 seller의 `database.types.ts`가 옛 스키마(orders 쪽)를 보고 있어 stale함, `db:typegen` 갱신 필요하다고 `kend-milestones.md` P3.5-2에 기록
- 반품중 상품 + 정상 상품이 섞인 주문에서 정상 상품만 구매확정되고 반품중 상품엔 버튼이 안 뜨는지 실사용 테스트로 확인 완료

### [KEND] 문의하기(P2.5-4) 코어 — 구매자 접수 UI 완료

- `inquiries` 테이블 신규 — 반품/교환과 달리 상태전이 액션이 아니라 카테고리별(배송/상품/결제/기타) 단일 질문+단일 답변 구조의 순수 Q&A(스레드형 대화 아님). 마이그레이션 적용 + `database.types.ts` 갱신 완료
- **연결 대상을 `order_group_id`가 아니라 `order_item_id`로 설계**: 처음엔 order_group으로 만들었다가, 한 결제(order_group)가 여러 판매자 주문을 포함할 수 있어 "이 문의가 어느 판매자 몫인지" 특정이 안 된다는 문제를 실사용 테스트 중 발견 — order_item은 `orders.seller_id`로 항상 유일한 판매자가 정해져서 이걸로 교체. 이미 적용된 테이블이라 컬럼 추가 → 이전 컬럼 삭제 2단계로 나눠 안전하게 마이그레이션(drizzle-kit의 rename-감지 인터랙티브 프롬프트가 자동화 스크립트로 응답이 안 먹혀서 이렇게 우회)
- **작성 폼 계층 선택**: 카테고리 선택 → "관련 주문" 선택(선택 안 함 가능) → 그 주문에 속한 상품만 나열하는 "상품 선택"(썸네일+판매자명+가격) — 주문을 고르면 상품 선택이 필수가 되도록 처리
- **목록/상세 화면**: 카테고리·상태(답변대기/답변완료) 배지, 상세 화면엔 연결 상품을 주문상세 화면과 비슷한 정보 밀도(판매자/썸네일/옵션/가격)로 미리보기 — 전체 영역이 주문상세로 링크되고 상품 이미지 자체엔 별도 링크를 안 걸어서(`OrderItemCard` 재사용 대신 직접 마크업) 상품상세로는 안 새게 함
- 문의 등록 완료 후 뒤로가기 시 작성 폼이 아니라 목록으로 가도록, action을 서버 redirect 대신 `fetcher` 제출 + `navigate(..., { replace: true })`로 처리
- 마이페이지 "고객센터" 메뉴에 "문의 내역" 진입점 추가
- **kend-seller 처리화면(답변 작성)은 이번 스코프 밖** — 이번에 만든 문의는 전부 `status='pending'`으로 남아있음. seller 쪽엔 `order_item_id → order_items.order_id → orders.seller_id` 체인으로 담당 판매자를 특정할 수 있다고 전달
- 테스트 중 소유권 체크(`getInquiryDetail`이 `user_id` 불일치 시 조회 실패) 자체는 정상 작동함을 확인했으나, 에러 화면이 일반 크래시 페이지(스택트레이스 노출)로 뜨는 게 kend 전역 기존 패턴(`getOrderGroupDetail`도 동일)임을 재확인 — `kend-error-handling-roadmap.md` §1-4에 구체 사례로 기록

## 2026-08-14

### [KEND] 반품 신청 + 환불 처리 도입 (P2.5-3, kend 부분) — 구현됨, 테스트 대기

- **반품 신청**: 배송완료~구매확정 전, `delivery_item` 단위로 반품 신청 가능(`requestReturn`). 사유별 신청기한(단순변심 7일/그 외 30일) 검증, 신청 시 `delivery_items.status: normal → return_requested` + `reason` 세팅. 주문상세 화면에 반품 신청 다이얼로그(`return-request-dialog.tsx`) 추가
- **반품 승인 플로우 재설계**: 최초엔 "승인=즉시 최종확정"으로 단순화했으나, 실제로는 1차승인(반송 택배 진행 동의) → 회수확인 → 검수 후 최종승인/거절의 다단계 프로세스가 필요함을 kend-seller 작업 중 확인. `delivery_items.status` enum은 그대로 두고 `return_approved_at`/`return_received_at`/`reject_reason` 컬럼을 추가해 중간 단계를 표현 — `status`가 `'returned'`로 바뀌는 시점(검수 후 최종승인)에만 환불이 트리거되도록 설계. 거절은 상태를 되돌리지 않고 `reject_reason`만 채워 판매자가 재고려 가능하게 함
- **환불 처리 크론**: `processApprovedReturns`(`orders/mutations.server.ts`) — `status='returned' AND refunded_at IS NULL`인 건을 찾아 Toss 부분환불 + 재고복원(`increment_stock` RPC 신설) + `order_groups` 상태 집계(`partially_refunded`/`refunded`)까지 처리. `/api/cron/process-returns` 라우트로 노출(`CRON_SECRET` 헤더 인증). kend-seller는 TOSS_SECRET_KEY가 없어 상태 컬럼만 갱신하고, 실제 환불은 이 크론이 폴링 방식으로 처리 — 판매자 취소가 결제취소를 안 부르던 기존 버그(2026-07-27 항목 참고)와 같은 유형의 실수를 피하기 위한 설계
- **pg_cron 등록 SQL은 준비만 해둠**: `schedule_process_returns.sql`은 프로덕션 도메인이 아직 없어 플레이스홀더 상태로 미적용 — 도메인 확정 후 실행 필요
- **상태 이력 테이블 신설**: `entity_status_history`(entity_type 기반 범용 구조 — orders/order_groups/deliveries/payments로도 같은 틀로 확장 가능하게 설계, 이번엔 delivery_items에만 연결) + `delivery_items` 대상 DB 트리거(`on_delivery_item_status_changed.sql`) — status/reason/승인/거절/환불 관련 컬럼이 바뀔 때마다 자동으로 스냅샷 기록. 앱 코드가 로깅을 기억할 필요 없이 트리거가 캡처
- **kend-seller에 반품 승인 스펙 전달**: 1차승인/1차거절/회수확인/최종승인·거절 4단계가 어떤 컬럼을 어떻게 바꾸는지, `status='returned'`가 정확히 언제 되는지 문서화해 전달
- **테스트용 주문 데이터 정리**: `order_groups`(+cascade) 11건, `carts` 2건 삭제 (전부 테스트 데이터, 재고 수치는 손대지 않음 — 어차피 더미)
- **P2.5-4(문의하기) 착수했다가 홀딩**: `inquiries` 스키마 초안까지 갔다가, 반품 승인 설계 이슈 확인 우선순위로 밀려 롤백. 재개 예정
- ⚠️ **테스트 대기**: 코드/트리거/스키마는 적용됐으나 실제 반품 신청→승인→환불 E2E는 아직 미검증 (kend-seller 승인화면이 별도 저장소에서 진행 중이라 여기서 단독 테스트 불가)

---

## 2026-08-07

### [KEND] Phase 2.5 진행 — 구매확정 + 주문상세 타임라인 + 플랫폼 조건부 무료배송

- **주문상세 타임라인 화면 신설** (`order-detail-page.tsx`, `/orders/:orderGroupId`): 죽어있던 `getOrderGroupDetail` 쿼리(쓰는 곳이 없던 코드)를 살려서 제작. 주문일시/결제일시/판매자확인일시/발송일시/배송완료일시 + 배송사·송장번호 표시. 주문목록의 "배송·주문 관리"/"배송 조회" 버튼(기존엔 동작 없는 껍데기)을 이 화면으로 연결
- **`orders.purchase_confirmed_at` 컬럼 추가** + **`confirmPurchase` 뮤테이션**: 배송완료(`delivered`)된 주문만 구매확정 가능, 이미 확정된 건 재확정 차단
- **`auto_confirm_purchase` cron**: 배송완료 후 **7일** 경과 시 자동 구매확정(매일 새벽 3시). 수동 확정 안 해도 자동으로 정리됨
- **플랫폼 조건부 무료배송 연동** (`createOrder`): kend-seller가 만든 `platform_settings.free_shipping_threshold`를 장바구니 총액과 비교해, 판매자 자체 조건 미달이어도 플랫폼 조건 충족 시 배송비 면제. 이때 `order_items.shipping_fee_bearer`를 `PLATFORM`으로 기록(판매자 자체 조건으로 이미 무료인 경우는 `SELLER` 유지) — Phase 3.5 정산 계산의 입력값이 됨. 설정 row가 없으면 임계값 0(off)으로 안전하게 처리
- **로드맵 반영**: P2.5-1(SLA)·P2.5-2(구매확정)·P2.5-5(플랫폼 배송비) 완료 처리
- 배송조회 상세 이력(택배사 단계별 이력 표시)은 스마트택배 API가 데이터 자체는 제공하나, kend-seller `sync-tracking`이 지금 이 필드를 안 읽고 있어 별도 작업으로 백로그 등록(Phase 미배정)

---

## 2026-08-06

### [KEND] Phase 2.5 착수 — SLA 자동취소 cron + 스키마 확장

- **스키마 확장**(`app/features/orders/schema.ts`): `delivery_items.reason`(반품/교환 사유: 단순변심/하자/오배송/파손/분실), `order_items.shipping_fee_bearer`(배송비 부담주체 SELLER/PLATFORM, Phase 3.5 정산 입력값), `deliveries.status`에 `returning`(반송중) 추가, `orders.confirmed_at`(판매자 주문확인 시각) 추가 — 전부 추가(additive) 변경
- **`expire_unconfirmed_orders`**: 판매자가 3일 안에 주문확인(`pending`→`confirmed`)을 안 한 주문을 자동취소하는 cron(매시)
- **`expire_unshipped_orders`**: 주문확인 후 3일 안에 발송(`shipped`)까지 못 간 주문을 자동취소하는 cron(매시). `confirmed_at`을 기산점으로 사용 — kend-seller의 `updateOrderStatus`가 `confirmed` 전이 시 이 값을 세팅
  - 둘 다 기존 `handle_order_cancelled` 트리거를 그대로 타서 재고 복원/그룹 승격이 자동으로 이어짐
- **설계 결정 2건** (상세 근거는 [order-lifecycle-master-plan.md](todo/order-lifecycle-master-plan.md) §5): `confirmed_at` 자동 세팅은 DB 트리거 대신 kend-seller 앱 코드에서 직접 처리(상태 전이 경로가 한 곳뿐이라 트리거는 과함), 반품기간(`return_window_days`)은 상품별 설정 필드 대신 코드 상수(단순변심 7일/그 외 사유 30일)로 하드코딩(실제 니즈 없이 미리 만드는 과설계 방지)
- **로드맵 재구성**: Phase 2 종료, Phase 2.5(주문 라이프사이클 완결)·Phase 3(판매자 관리보완)·Phase 3.5(정산, 구 Phase 3) 신설. 구 P2-9(반품/환불, 선택→필수 승격)·P3-1(구매확정)을 Phase 2.5로 흡수, 구 P2-7/8/10은 주제별로 Phase 2.5/3에 재배치. 상세: [order-lifecycle-master-plan.md](todo/order-lifecycle-master-plan.md), [order-cancel-refund-exchange-flow.md](todo/order-cancel-refund-exchange-flow.md)

---

## 2026-08-04

### [KEND] 재고 hold 유지시간 30분 → 15분 단축

- `expire_pending_orders()`(`app/sql/functions/expire_pending_orders.sql`)의 `payment_in_progress` 정리 임계치를 30분에서 15분으로 단축, cron 주기도 10분 → 5분으로 맞춤
- 업계 표준(주문 생성 시 재고 hold 후 10~15분 내 결제 미완료 시 자동 정리) 참고해 결정

---

## 2026-07-27

### [KEND] 재고 차감/복원 연동 (P2-4)

- **`decrement_stock`**(`app/sql/functions/decrement_stock.sql`): 주문 생성 시(`orders/mutations.ts` `createOrder`) SKU 재고를 원자적으로 차감. 재고 부족 시 예외를 던져 주문 생성을 막음 (B안: 결제 시도 전 재고 hold)
- **`handle_order_cancelled` 트리거**(`app/sql/triggers/on_order_cancelled.sql`): `orders.status`가 `cancelled`로 전이되면 해당 주문의 SKU 재고를 복원하고, 같은 `order_group` 내 전 주문이 취소됐으면 `order_groups.status`도 `cancelled`로 승격
  - 최초엔 `order_groups.status` 기준으로 만들었으나, kend-seller의 판매자 취소(`updateOrderStatus`)가 `orders.status`만 바꾸고 `order_groups.status`는 안 건드려 트리거가 걸리지 않는 버그를 실사용 중 발견 → `orders.status` 기준으로 재설계. 다중 판매자 주문에서 한쪽만 취소해도 나머지가 안전한지까지 실사례로 검증
- **`expire_pending_orders`**(`app/sql/functions/expire_pending_orders.sql`) 함수 + pg_cron: `payment_in_progress` 상태로 일정시간 경과한 주문을 `failed` 처리, 하위 `orders.status`도 `cancelled`로 맞춰 위 트리거가 연쇄로 재고를 복원하도록 연결
- **`order-group-card.tsx`**: "주문취소" 버튼이 이미 취소된 주문에도 계속 노출되던 버그 수정 (`canCancel` 판정에 `cancelled` 상태 추가)
- 실사용 테스트 중 발견한 버그 3건(재고 미복원, 취소버튼 잔존, "취소/환불" 탭 미표시)은 전부 "판매자 취소가 `orders`만 건드리고 `order_groups`는 안 건드린다"는 하나의 근본원인에서 파생된 것으로 확인, 트리거 재설계로 일괄 해결

### [KEND] deliveries 테이블에 tracking_synced_at 컬럼 추가

- kend-seller의 스마트택배 연동(P2-3) 배송상태 폴링이 갱신 시각을 기록할 수 있도록 컬럼 추가. 스키마 소유가 kend 레포라 마이그레이션은 kend에서 진행, kend-seller는 `db:typegen`으로 반영

---

## 2026-07-22

### [KEND] 판매자 계정 kend 로그인 차단 + 주문취소 팝업 개선

- **`root.tsx`**: 전역 loader에서 로그인 후 `profiles.role`을 조회, `seller`면 즉시 `signOut()` + `/auth/login`으로 리다이렉트. 일반 로그인 실패와 동일한 문구·에러코드(`invalid_credentials`)를 사용해 판매자 계정 존재 여부가 드러나지 않게 처리
  - 계기: 결제 테스트 데이터 점검 중 판매자(NBA KIDS) 계정이 kend에 로그인해 실제로 구매까지 할 수 있었던 것을 발견 — `profiles.role`이 스키마에만 정의돼 있고 어디서도 체크되지 않던 상태였음
- **`login-page.tsx`**: 위 리다이렉트의 에러 메시지 표시 로직 추가. 기존에 죽어있던 `naver_*` 에러 쿼리 파라미터 처리도 함께 살림
- **`order-group-card.tsx`**: 주문취소 확인 팝업에 확인 버튼만 있고 되돌릴 방법이 없던 문제 수정 — `secondaryButton`(취소) 추가 (다른 화면의 기존 confirm 패턴과 동일)
- (참고) 점검 과정에서 발견된 테스트용 주문/결제 데이터(order_groups 5건 등, 전부 테스트 키)는 DB에서 삭제 완료

### [KEND] 스토어 목록에서 상품 없는 판매자 제외

- `getStoresWithProducts`(`stores/queries.ts`)가 `admin_sellers`를 조건 없이 조회해, 판매 가능한 상품이 하나도 없는 판매자도 No-Image 카드로 노출되던 문제 수정
- 대표 이미지(`productImages`)가 빈 판매자는 매핑 후 `.filter()`로 결과에서 제외
- 타입체크만 통과 확인, **브라우저 동작 확인은 아직**(테스트 대기)

---

## 2026-07-10

### [KEND] 공유 문서 운영 체계 확장 (milestones·roadmap·core sync)

- `scripts/sync-docs.sh` 신설(`sync-changelogs.sh` 대체): sync 대상을 changelog 3종에서 **milestones·roadmap·core 공통문서 8종까지 확장**. milestones/roadmap/core는 kend가 canonical, changelog는 각 프로젝트가 canonical
- CLAUDE.md에 "공유 문서는 kend에서만 수정, 다른 repo에서 고치면 sync 시 덮어써짐" 규칙 명시
- 배경: kend-milestones가 kend에만 있고 roadmap이 native/seller에서 stale해서, 다른 프로젝트 세션에서 전체 진행상황을 파악할 수 없던 문제 해결

### [KEND] 마일스톤 보드 Phase 2 상태 미검증 경고 추가

- P2-1~P2-6 상태·Due가 2026-04 계획 시점 그대로 갱신 안 된 상태임을 명시, 착수 전 kend-seller 코드 실측 후 정정하도록 경고 추가
- Phase 1에서도 "미착수" 표기가 실제로는 대부분 구현돼 있었던 전례 기록

### [KEND] /prep 명령어 개편

- `overview.md`·`kend-milestones.md`·`kend-roadmap-to-launch.md` 등 진행상황 파악에 필수인 문서가 누락돼 있던 문제 수정
- "읽고 요약만, 작업은 시작하지 않음" 명시(작업 지시는 별도로 받음). 문서 상태가 실제 코드와 다를 수 있으니 착수 전 실측하라는 경고 추가

### [KEND] 주문 취소 + 전액 환불 (P1-5)

- **`cancelPayment()`** (`payments/mutations.server.ts`): TossPayments 결제 취소 API 연동. `Idempotency-Key` 헤더로 재시도 시 **이중 환불 방지**
- **`cancelOrderGroup()`** (`orders/mutations.server.ts` 신규): ①본인 주문·`paid`·배송 전 검증 → ②Toss 전액 취소 → ③DB 상태 전환. ③은 `applyCancellationToDb()`로 분리해 **추후 Postgres RPC(트랜잭션)로 교체 가능**하게 설계
- **상태 전환**: `order_groups`/`orders`/`delivery_items` → `cancelled`, `payments` → `CANCELED`. 배송 전 구매자 취소는 **`cancelled`** 를 쓰고 반품 환불용 `refunded`는 예약(정산·통계 구분 목적)
- `/orders/action` 에 `intent=cancel` 분기 추가. 주문내역 카드에 **"주문 취소" 버튼**(취소 가능할 때만) + 확인 팝업 + 실패 사유 알림
- **취소 단위 = order_group(결제 단위) 전체.** 부분 취소(상품·판매자 단위)와 구매확정은 배송(Phase 2) 도입 이후
- 로컬 테스트 키로 취소 → 환불 → 상태 전환 **동작 확인 완료**
- ⚠️ 한계: Toss 취소 성공 후 DB 반영 중 실패 시 불일치 가능(트랜잭션 없음) → 결제-주문 무결성 체크(P4-3) 전제

---

## 2026-07-09

### [KEND] 문서 운영 체계 3개 프로젝트 정렬

- **CLAUDE.md 신규**(kend/native/seller, 자동 로드): overview=단일 대시보드, changelog=각 패키지 history, **`/changelog`로만 갱신·선제 작성 금지**, 완료는 테스트 후 기록, 타 패키지는 changelog로 참조
- `readme-structure-guide.md` **§8 유지규칙 정정** — "작업 시작/완료마다 갱신" → `/changelog` 호출 시 · 작업 단위 완료 시점
- **`scripts/sync-changelogs.sh` 추가** — changelog 3종을 3개 repo에 원커맨드 동기화 (canonical: 각 이름의 프로젝트가 원본)

### [KEND] 계획 문서 갱신

- **마일스톤 보드 현실화**: 법인 완료·결제 E2E 검증·실키 신청 반영, 현재상태 블록은 overview 포인터로 축소(중복 제거), 스케줄 슬립 경고 추가
- **NICE 본인확인(EXT-6) → Holding**: 본인확인 불필요 방향(휴대폰 인증도 이연). 카드 결제 본인인증은 Toss/카드사가 처리하고, 유아용품이라 성인인증 대상도 아님

### [KEND] 결제 루프 E2E 검증 완료 (테스트 키)

- 주문 생성 → TossPayments 결제(docs 테스트 키) → confirm → `order_groups.status=paid` + payments 저장 + 장바구니 정리 + 주문내역 노출까지 **전 흐름 로컬 동작 검증**
- 실패/중단 결제는 `payment_in_progress`로 남고 주문내역 UI에서 비노출됨(설계대로) 확인. (미완료 → `failed` 정리 cron은 여전히 미구현)
- `payment-success-page`의 `raw_response`를 `Json`으로 캐스팅해 tsc 오류 해소
- (참고) 법인 설립·법인 계좌 완료로 결제/정산 외부 의존성 해소. TossPayments 실키(기본 결제 패키지)·NICE 본인확인 신청 → 심사 2~4주 대기

### [KEND] 로컬 소셜 로그인 리다이렉트 수정

- 로컬 dev에서 소셜 로그인 시 Vercel로 튕기던 문제 해결. 원인: Supabase Auth Redirect URLs의 localhost 항목이 `http://localhost:5173/*`(단일 `*`)라 다단계 콜백 경로(`/auth/social/kakao/complete`)를 매칭 못 해 Site URL(Vercel)로 폴백 → `/*`를 `/**`로 수정

---

## 2026-06-24

### [KEND] 디버그 console.log 정리 (P0-3 에러 핸들링)

- 결제/주문 플로우 디버그 로그(`product-purchase-modal` 3건, `order-action` 3건) + `select-accordion`·`address-manage-modal` 디버그 로그 제거 (총 8건)
- `console.error`(에러 로깅 17건)와 `create-naver-user` Edge Function 서버 로그는 유지 — PostHog 전환은 별도 작업
- 동작 영향 없는 로그 삭제 (타입체크 통과로 검증)

### [KEND] 오프라인 감지 추가 (P0-3 에러 핸들링)

- **`useNetworkStatus` 훅** (`app/hooks/useNetworkStatus.ts`): `useSyncExternalStore` 기반 online/offline 감지. SSR 안전을 위해 `getServerSnapshot`(서버에선 항상 online 가정) 포함 → hydration mismatch 방지
- **`OfflineBanner`** (`app/common/components/offline-banner.tsx`): 오프라인 시 화면 상단 고정 배너("인터넷 연결을 확인해주세요"), iOS safe-area(`--safe-area-inset-top`) 반영. `root.tsx` Layout에 연동
- 실기기 비행기모드 테스트로 WebView 동작 확인 완료 → 네이티브 netinfo 브리지(에러 핸들링 로드맵 N-3) 보강 불필요

### [KEND] 문서 체계 정비 (overview/changelog 운영 방식)

- **overview.md를 단일 대시보드로 복구**(stale 4월본 → 현재 상태) + 작성 표준을 `core/readme-structure-guide.md §8`(방식 vs 내용 구분)로 명문화 — 3개 프로젝트 공통
- **`/changelog` 명령어 개편**: changelog(git 기준 누락분 append) + overview(현황 CRUD)를 함께 갱신하도록. kend/native/seller 동일 적용

---

## 2026-06-23

### [KEND] 계획 문서 현실화 (milestones / roadmap)

- 코드 실측으로 보드 정정: **주문/결제 도메인 거의 구현됨**(주문 스키마 전체·주문 생성·TossPayments Confirm API·결제 success/fail 페이지·결제 위젯). 남은 건 `PAYMENT_COMING_SOON` 해제 + Toss 테스트 키(EXT-3) + E2E 테스트
- **휴대폰 인증(SMS OTP) 출시 후로 이연** 반영(이메일 비밀번호 재설정으로 대체, 아이디 찾기 제거). **RLS 전무(DB 전체 ~33개 테이블) → 출시 전 하드닝(P4-3)으로 일정화**
- iOS 심사 2달+ 정체 대응 트랙(ASC 상태/Resolution Center 확인 → escalate → 빌드 리셋 재제출) 명시

---

## 2026-06-17

### [KEND] 로그인/비밀번호 재설정 UX 수정

- **문구 통일**: 로그인 화면의 "비밀번호 찾기" → "비밀번호 재설정" (find-password 페이지 제목도 동일하게 변경)
- **로그인 실패 메시지 수정**: 비밀번호 오류 시 "알 수 없는 오류"로 표시되던 문제 해결. `error-handler` 가 Supabase `AuthError`(Error 인스턴스이면서 `code` 보유)를 `instanceof Error` 로 먼저 처리해 `code`(invalid_credentials) 매핑을 건너뛰던 순서 버그 → code 우선 확인하도록 수정 + 메시지 fallback 추가 → "이메일 또는 비밀번호가 올바르지 않아요" 정상 표시
- **token_hash 재설정 검증**: 메일 링크의 화면 미입력 검증은 브라우저 네이티브(`required`) 사용 중 — 폼 validation 표준화는 별도 todo 로 분리 ([form-validation-standard.md](./todo/form-validation-standard.md))

### [KEND] 이메일 기반 비밀번호 재설정 추가 + 아이디 찾기 제거

- **비밀번호 찾기** (`/auth/find-password`): 이메일 입력 → Supabase `resetPasswordForEmail` 로 재설정 링크 발송(redirectTo = `REDIRECT_LOGIN_URL/auth/reset-password`). 이메일 존재 여부/계정 유형은 노출하지 않고 항상 동일 응답(열거 방지)
- **비밀번호 재설정** (`/auth/reset-password`): 메일 링크 도착지. loader 가 `code` 를 세션으로 교환(소셜 콜백과 동일 패턴) 후 깨끗한 URL 로 redirect, 새 비밀번호 입력 → `updateUser` → 로그아웃 후 로그인 이동. 무효/만료 링크 안내 포함
- **아이디 찾기 제거**: 본인 인증 수단(휴대폰 등) 없이는 이메일을 안전하게 되돌려줄 방법이 없어 기능 제외. 로그인 페이지에서 "아이디 찾기" 링크 삭제(404 나던 링크 정리)
- 소셜 가입자가 자기 소셜 이메일로 재설정하면 비밀번호가 추가되어 이메일 로그인도 가능해짐(허용)
- 참고: 로그인 시도제한/캡차 등 하드닝은 별도 항목으로 보류

### [KEND] 휴대폰 인증(SMS OTP) 출시 후로 보류 결정

- **결정**: 휴대폰 SMS 인증을 MVP에서 제외하고 출시 후로 이연. SMS OTP는 본인인증(NICE)이 아니라 번호 점유 확인일 뿐이고, 비밀번호 찾기는 Supabase 이메일 재설정으로 대체 가능하며 출시 블로커가 아님
- **코드 보존**: 휴대폰 인증 전체 구현(가입 게이트/OTP Edge Function/추가정보/아이디·비번 찾기/번호 중복방지/트리거 정비)은 **`feature/phone-auth` 브랜치(commit d6ec2b0)** 에 커밋해 보존. kend-newbuild 에는 미반영(원복)
- **대체**: 출시 전 계정 복구는 이메일 기반 비밀번호 재설정으로 처리
- 상세: [readme/todo/phone-auth-plan.md](./todo/phone-auth-plan.md) 상단 보류 배너 참조

---

## 2026-05-07

### [KEND] iOS swipe back UX 개선 — clientLoader 캐시 도입 (부분 적용)

- **증상**: iOS WebView에서 화면 B에서 swipe back 시, A 미리보기가 잠시 보였다가 B로 다시 돌아와 GlobalLoadingBar가 뜬 뒤 A로 이동. 모든 화면에서 재현
- **원인 진단**: 임시 진단 오버레이로 데이터 수집한 결과, swipe back은 풀 리로드가 아닌 **순수 SPA popstate 네비게이션**임을 확인. React Router v7의 single fetch가 매 navigation마다 loader를 재실행 → loader 도는 동안 from-route(B)가 계속 표시되며 GlobalLoadingBar가 노출. `shouldRevalidate`로는 single fetch를 막지 못함
- **해결**: `clientLoader`로 URL 단위 클라이언트 캐시. 헬퍼 `app/lib/with-client-cache.ts`의 `makeCachedClientLoader<T>()` 신규 작성. 동일 URL 재진입 시 서버 fetch 생략 → loader 단계 없이 즉시 idle 상태로 복귀
- **적용 라우트 (이번 작업)**: `/stores`(stores-page), `/stores/:storeId`(store-page) 두 개. 두 라우트가 도착지인 swipe back 흐름은 부드럽게 작동 확인
- **미적용**: 그 외 모든 라우트는 그대로. 작업 항목은 [readme/todo/client-loader-cache-rollout.md](./todo/client-loader-cache-rollout.md) 참고
- **참고 변경**:
  - `entry.server.tsx`의 NO_STORE 경로/캐시 헤더는 이번 분석 결과 swipe back UX와 무관함이 밝혀졌으나, 보안/캐시 정책상 그대로 유지
  - `kend-native`측 `onShouldStartLoadWithRequest`로 backforward 시 로딩 오버레이 차단 변경은 별도 진행 (changelog-native 참고)

---

## 2026-04-17

### [KEND] 1차 내부 테스트 피드백 반영 (회원가입/약관/헤더/캐시)

- **이메일 가입 페이지 하단 짤림 수정**: `join-page.tsx`에서 `min-h-screen` → `h-screen`으로 변경하고 `overflow-y-auto` 추가. 부모 레이아웃(`h-screen overflow-hidden`)에서 스크롤 불가하던 문제 해결. 약관 영역 `mt-auto` 제거
- **이용약관/개인정보 404 해결**: 비로그인 상태에서 로그인 페이지의 `/terms`, `/privacy` 링크 클릭 시 404 발생하던 문제. `common/pages/terms-page.tsx`, `privacy-page.tsx`를 신규 생성해 최상위 라우트 등록, `root.tsx`의 `publicPaths`에 추가
- **약관/개인정보 콘텐츠 공통 컴포넌트화**: `common/components/terms-content.tsx`, `privacy-content.tsx`로 데이터+렌더링 분리. `features/users/pages/terms-page.tsx`, `privacy-page.tsx`와 `common/pages/`의 두 공개 페이지가 동일 컴포넌트를 렌더링하도록 통합 (마이페이지 진입 경로와 비로그인 공개 경로 모두 지원)
- **로그인/가입 링크 텍스트 간격**: 로그인 페이지의 "아직 회원이 아니신가요? 가입하기"와 가입 페이지의 "이미 회원이신가요? 로그인하기"에 `gap-2` 적용
- **헤더 홈버튼 UX 재설계**: 하위 페이지 헤더의 우측 검색 돋보기를 홈 아이콘으로 대체. 1depth(bottom nav 노출 페이지)는 검색+장바구니, 하위 페이지는 홈+장바구니 구조로 통일
- **SSR Cache-Control 헤더 설정 (bfcache 대응)**: `app/entry.server.tsx` 신규 생성. iOS WKWebView 스와이프 뒤로가기 시 이전 화면이 잠깐 보였다가 재로드되는 현상(bfcache 미작동)을 개선하기 위해 `/auth/*`는 `no-store`, 그 외 경로는 `private, max-age=0, must-revalidate`로 Cache-Control 자동 설정

---

## 2026-04-16

### [KEND] 1차 내부 테스트 기반 UI/UX 개선 (10건)

- **입력필드 줌 방지**: `root.tsx` viewport meta에 `maximum-scale=1, user-scalable=no` 추가. iOS에서 input focus 시 화면 확대 후 복귀되지 않던 문제 해결
- **가로 스크롤바 숨김**: `app.css`에 `overflow-x-auto/scroll` 요소의 scrollbar 숨김 CSS 추가 (스토어 상품 목록, 추천 상품 등)
- **상품 이미지 dot indicator**: `product-page.tsx`에 Embla Carousel API 연동으로 이미지 하단에 현재 슬라이드 dot 표시
- **검색 UI 개선 4건**: 검색어 clear(X) 버튼 추가, 검색필드 내부 input 라인 제거 및 크기 조정, 급상승 검색어 클릭 시 검색 연결(`Link`), 검색결과 하단 추천상품 width 중첩(`px-4`) 제거
- **성장기록 차트 개선**: 마지막 차트(머리둘레) 하단 `border-b` 및 과도한 `pb-8` 제거 (`isLast` prop 추가)
- **자녀 삭제 확인 팝업**: `edit-child-page.tsx`에서 인라인 확인란 → `useAlert`의 `confirm()` 팝업으로 교체
- **상품상세 floating top 버튼**: 스크롤 300px 초과 시 우하단에 맨 위로 이동 버튼 표시
- **하위 페이지 홈버튼**: `header.tsx`의 뒤로가기 버튼 옆에 홈(스토어) 아이콘 추가
- **테스트 결과 문서화**: `readme/internal-test-1st.md` 작성 (18건 항목, 수정 대상/상태 표)

### [KEND] 1차 내부 테스트 피드백 반영

- **머리둘레 차트 하단 여백 추가 조정**: `isLast`일 때 `pb-2`로 변경하여 카드 간 간격과 동일한 수준으로 축소
- **floating top 버튼 미노출 수정**: `content.tsx`에 `data-slot="content-main"` 추가, `product-page.tsx`에서 해당 selector로 스크롤 컨테이너 정확히 타겟팅. 기존에는 `root.tsx`의 `<main>`이 먼저 잡혀 scrollTop이 항상 0이라 버튼이 표시되지 않던 문제 해결

---

## 2026-04-15

### [KEND] Apple 가입자 profiles row 자동 생성 트리거 추가

- **`user_to_profile_trigger.sql`**: `handle_new_user` 트리거에 `apple` provider 분기 추가. Apple은 메타데이터가 빈약해 `username`은 `name` → email 앞부분 → `'Anonymous'` 순으로, `nickname`은 `name` → `mr.XXXXXXXX` 랜덤 생성 순으로 fallback 처리
- **원인**: 기존 트리거가 `email`/`kakao`/`google`만 처리하고 `apple`은 무시해서, Apple 가입 시 `auth.users`에는 row가 생성되지만 `public.profiles`에는 row가 만들어지지 않음. 이로 인해 프로필 수정 페이지 loader(`getUserProfile`)가 throw → UI에 "로그인이 필요합니다" 오메시지 노출
- **적용 방법**: Drizzle schema가 아닌 raw SQL 파일이라 Supabase SQL Editor에서 수동 적용 필요

### [KEND] 이용약관 전문 교체

- **`terms-page.tsx` 약관 내용 전면 교체**: 기존 9개 간이 조항 → KEND 서비스 이용약관 전문(제1장 총칙 / 제2장 KEND 플랫폼 서비스 / 제3장 기타 사항, 제1~36조 + 부칙)으로 교체
- **장(章) 구조 렌더링**: `TermsEntry` 타입을 `chapter | article` 판별 유니언으로 도입해 장 헤더와 조문을 구분 표시

### [KEND] 결제 기능 "서비스 준비 중" 처리 (iOS 심사 대응)

- **`product-purchase-modal.tsx`**: `PAYMENT_COMING_SOON` 플래그 추가. true인 동안 TossPayments 위젯 초기화(`useEffect`)를 스킵하고, 결제 수단 영역에 "서비스 준비 중입니다" 안내 박스 표시, 결제 버튼은 비활성화 + "서비스 준비 중" 라벨 노출
- **배경**: 4/14 iOS 심사 반려(`readme/ios-review-rejection-apr14.md`) 대응 — 결제 미구현 상태로 노출되는 것을 회피

### [KEND] Apple 소셜 로그인 연결

- **`social-buttons.tsx`**: Apple 버튼을 기존 "준비중" 알림 → `/auth/social/apple/start` 링크로 전환. `useAlert` 의존 제거
- **`social-start-page.tsx` / `social-complete-page.tsx`**: provider zod enum 및 분기 조건에 `"apple"` 추가 (Supabase `signInWithOAuth` + `exchangeCodeForSession` 경로 그대로 재사용)
- **`scripts/generate-apple-secret.cjs` 추가**: Apple Sign In client secret JWT 생성 스크립트(`jsonwebtoken` 사용)
- **`package.json`**: `jsonwebtoken ^9.0.3` devDependency 추가
- **`.gitignore`**: Apple `*.p8` / `AuthKey_*.p8` 키 파일 커밋 방지 규칙 추가

### [KEND] 마이페이지 하위 페이지 신설 및 라우팅 정리

- **신규 페이지 6종 추가** (`app/features/users/pages/`):
  - `recent-products-page.tsx` — 최근 본 상품 (placeholder)
  - `notifications-page.tsx` — 알림 설정
  - `notices-page.tsx` — 공지사항 및 FAQ
  - `support-page.tsx` — 고객지원
  - `terms-page.tsx` — 이용약관
  - `privacy-page.tsx` — 개인정보 처리방침
- **`routes.ts`**: `myPage` prefix 하위에 위 6개 라우트 등록
- **`my-page.tsx`**: 메뉴 링크를 전부 `/myPage/*` 경로로 이전 (`/recent-products`, `/settings/notifications`, `/notices`, `/support`, `/terms`, `/privacy` → `/myPage/...`)

### [KEND] iOS 심사 반려 문서화

- **`readme/ios-review-rejection-apr14.md` 작성**: 4/14 Apple iOS 심사 반려 사유 및 대응 기록

---

## 2026-04-14

### [KEND] 상품 검색 기능 추가 + 추천 상품 안정화 + Apple 로그인 준비중 처리

- **상품명 LIKE 검색 추가**: `features/search/queries.ts`에 `searchProductsByName()` 추가(`.ilike("name", "%q%")`, 최대 50건, 판매 가능 상품만). `search-page.tsx` loader가 `?q=` 쿼리를 읽어 결과 반환, Form GET으로 제출. 검색 결과는 2열 그리드로 표시하고 결과 없음/빈 상태 처리
- **추천 상품 라우팅 시 재섞임 방지**: `recommend-products.tsx`를 모듈 스코프 캐시 기반 클라이언트 페치로 재작성(`browserClient` + `getRandomProducts(20)` 1회 로드). 페이지 이동/리페치 시 추천 목록이 먼저 업데이트되어 흔들리던 문제 해결
- **추천 상품 현재 화면 상품 제외**: `RecommendProducts`에 `excludeIds` prop 추가. 상품 상세(`product-page`)는 현재 상품 ID, 장바구니(`shopping-cart-page`)는 담긴 상품 ID, 검색(`search-page`)은 검색 결과 상품 ID를 전달해 중복 노출 제거. 각 페이지 loader에서 `getRandomProducts` 호출 제거
- **Apple 소셜 로그인 준비중 팝업**: `social-buttons.tsx`의 Apple 버튼을 `useAlert`로 "준비중입니다" 안내 팝업 표시하도록 변경(나머지 소셜 provider는 그대로 유지)

### [KEND] 좋아요 페이지 실데이터 연결 + 추천 상품 랜덤 표시

- **좋아요 페이지 실데이터 연결**: `likes-page.tsx`에 loader 추가, `getLikedProducts` 쿼리로 실제 좋아요 상품 표시. `like-product-card.tsx`를 `LikedProduct` 타입 기반으로 재작성 (상품명, 이미지, 가격, 할인율, 판매자)
- **추천 상품 랜덤 표시**: `products/queries.ts`에 `getRandomProducts()` 쿼리 추가, `recommend-products.tsx`를 props 기반으로 재작성. 검색(`search-page`), 장바구니(`shopping-cart-page`), 상품 상세(`product-page`) 3곳 적용
- **검색 페이지 레이아웃 개선**: 검색 입력 고정 폭(`w-56`) → `flex-1`, 급상승 검색어 고정 폭(`w-40`) → `grid grid-cols-2`로 화면 너비에 맞춤 처리

### [KEND] 소셜 로그인(Google/Kakao) OAuth 콜백 임시 처리

- **`home-page.tsx` 수정**: Supabase PKCE flow가 Site URL(`/`)로 `?code=xxx`를 보내는 문제 대응 — `/?code=`가 있으면 `exchangeCodeForSession`으로 세션 교환 후 `/stores`로 redirect
- **원인**: Supabase는 프로젝트당 Site URL이 하나라서, 프로덕션(`vercel.app`)으로 설정하면 `redirectTo` 파라미터가 무시되고 Site URL 기준으로 콜백이 옴
- **Supabase 프로젝트 dev/prod 분리 시 제거 예정**

### [KEND] 환경 분리 계획 문서 작성

- **`readme/environment-separation-plan.md` 작성**: Supabase dev/prod 프로젝트 분리 계획, 현재 임시 처리 내용, 운영 규칙 정리

### [KEND] 소셜 로그인 디버그 로그 정리

- `social-start-page.tsx`, `social-complete-page.tsx`, `naver-callback-page.tsx`에서 디버그용 `console.log` 제거

---

## 2026-04-13

### [KEND] BottomNavigation `/children` 인덱스 페이지 미표시 수정

- **`root.tsx` BottomNavigation 표시 조건 재작성**: 기존 `naviMenus.includes()` + 복잡한 children 분기 → 명시적 경로 매칭(`/stores`, `/children`, `/children/숫자`, `/likes`, `/myPage`)으로 단순화
- **원인**: `/children` 인덱스 경로가 조건에서 빠져있어 성장기록 첫 페이지에서 하단 네비게이션 미노출

### [KEND] Google OAuth 302 redirect → JS redirect 변경

- **`social-complete-page.tsx` 수정**: 서버 302 redirect(`redirect("kend://...")`) → 클라이언트 페이지 렌더 후 `window.location.href`로 딥링크 전달 방식 변경
- **배경**: Vercel/외부 브라우저에서 `kend://` 커스텀 스킴에 대한 302 redirect가 차단되어 앱으로 돌아오지 못하는 문제 해결

---

## 2026-04-10

### [KEND] Google OAuth 딥링크 토큰 전달 방식 구현

- **`social-complete-page.tsx` 수정**: Google OAuth 콜백에서 세션 교환 후 `kend://auth/callback?access_token=...&refresh_token=...`으로 딥링크 redirect
- **배경**: 외부 브라우저(WebBrowser.openAuthSessionAsync) ↔ WebView 간 쿠키 미공유 → 토큰을 딥링크로 전달, RN에서 `setSession()`으로 세션 설정
- **카카오**: WebView 내부에서 동작하므로 기존 방식(`/` redirect) 유지

### [KEND] 네이버 로그인 Edge Function redirect URL 환경변수화

- **`create-naver-user.ts` 수정**: `redirectTo` 하드코딩(`http://localhost:5173`) → `Deno.env.get("SITE_URL")` 환경변수로 변경
- **Supabase Edge Function Secrets에 `SITE_URL` 추가**: `https://kend-seven.vercel.app` 설정 후 재배포
- **Vercel CLI 연동**: `vercel link`로 프로젝트 연결, 환경변수 확인 체계 구축

### [KEND] 회원탈퇴 기능 추가

- **`my-page.tsx`에 action 추가**: `service_role` 키로 `auth.admin.deleteUser()` 호출, CASCADE로 하위 데이터(profiles, children, addresses, carts, likes, orders 등) 자동 삭제
- **`.env`에 `SUPABASE_SERVICE_ROLE_KEY` 추가**: 서버 사이드 Admin API 호출용
- **UI**: 로그아웃 버튼 하단에 "회원탈퇴" 텍스트 링크, `useAlert(confirm)`으로 2단계 확인 후 처리
- **탈퇴 완료 후**: 클라이언트 signOut + 로그인 페이지로 redirect

### [KEND] Link Prefetch 적용 및 클라이언트 렌더링 전환 계획 수립

- **주요 네비게이션에 `prefetch="intent"` 적용**: 사용자가 터치하는 순간 loader를 미리 호출하여 페이지 전환 체감 속도 개선
  - BottomNavigation (스토어, 성장기록, 좋아요, 마이페이지)
  - CartIcon (장바구니)
  - StoreCard (스토어 상세), ProductCard (상품 상세), LikeProductCard (좋아요 상품), ChildCard (자녀 편집)
- **`readme/client-rendering-plan.md` 작성**: SSR loader → React Query + clientLoader 전환 장기 계획 정리 (Phase 0: Prefetch, Phase 1: React Query 도입)

---

## 2026-04-09

### [KEND] 글로벌 페이지 전환 로딩 인디케이터 추가

- **`root.tsx`에 `GlobalLoadingBar` 컴포넌트 추가**: `useNavigation()` 상태 감지, 페이지 이동 시 상단에 secondary 색상 프로그레스 바 표시
- **`app.css`에 `animate-progress` 애니메이션 추가**: 0%→95% ease-out 2초, 로딩 완료 시 자동 해제
- **배경**: React Router SSR 특성상 loader 실행 중 시각적 피드백이 없어 "눌렸는지 모르겠다" UX 문제 해결

---

## 2026-04-03

### [KEND] 이미지 업로드 사전 검증 추가

- **`app/lib/validate-image.ts` 신규 생성**: `validateImageFile()` — 5MB 이하, JPG/PNG/WebP만 허용
- **프로필 수정(`edit-profile-page.tsx`)**: 클라이언트 이미지 선택 시점에 검증, 실패 시 alert 표시
- **자녀 등록/수정(`submit-child-page.tsx`, `edit-child-page.tsx`)**: 서버 action에서 업로드 전 검증, 실패 시 에러 반환

### [KEND] 폼 Validation Zod 스키마 확대 적용

- **자녀 등록/수정**: `childSchema` — 닉네임(필수, 20자), 생년월일(필수), 이름(20자), 성별. `submit-child-page.tsx`, `edit-child-page.tsx`에 적용
- **프로필 수정**: `profileSchema` — 닉네임(필수, 20자), 한줄소개(100자), 기타메세지(500자). `edit-profile-page.tsx`에 적용
- **로그인**: `loginSchema` — 이메일(형식검증), 비밀번호(필수). `login-page.tsx`에 적용 + `actionErrorResponse` 연동
- **회원가입**: `signupSchema` — 이메일(형식), 비밀번호(6자+), 비밀번호확인(일치 refine), 닉네임(20자). `join-page.tsx`에 적용 + `actionErrorResponse` 연동
- **방침**: 별도 validation 파일 분리 없이 각 action 파일 내에 스키마 정의

### [KEND] ErrorBoundary Fallback UI 개선

- **`root.tsx` ErrorBoundary 재작성**: 영문 기본 메시지 → 한국어 안내 ("문제가 발생했어요", "페이지를 찾을 수 없어요")
- **복구 버튼 추가**: "홈으로" (a 태그) + "다시 시도" (window.location.reload) 버튼 제공
- **프로덕션 스택트레이스 비노출**: DEV 환경에서만 에러 스택 표시

### [KEND] Toast(sonner) 연동

- **`root.tsx`에 `<Toaster />` 마운트**: `position="top-center"`, `richColors`, `duration={3000}` 설정
- **`address-add-modal.tsx` 적용**: 기존 TODO 주석(`console.error`) → `toast.error()`로 교체
- **사용 기준 정립**: 가벼운 에러 피드백은 toast, 사용자 확인/선택이 필요한 경우는 기존 `useAlert` 유지

### [KEND] Auth 토큰 만료 자동 감지 및 로그인 리다이렉트

- **`app/hooks/useAuthListener.ts` 신규 생성**: Supabase `onAuthStateChange`로 `SIGNED_OUT` 이벤트 구독, 세션 만료 시 자동으로 `/auth/login`으로 이동
- **`app/root.tsx` 적용**: `App` 컴포넌트에서 `useAuthListener()` 호출하여 앱 전역에서 인증 상태 감지
- **인증 에러 판별 유틸 추가**: `error-handler.ts`에 `isAuthError()`, `isSessionExpiredError()` 함수 추가

---

## 2026-04-01

### [KEND] 공통 에러 핸들러 구현 및 전체 action 적용

- **`app/lib/error-handler.ts` 신규 생성**: `AppError` 타입, `parseSupabaseError()`, `actionErrorResponse()` 구현
- **PostgreSQL 에러코드 자동 매핑**: `23505`(중복), `23503`(참조), `23502`(NOT NULL), `23514`(CHECK), `42501`(RLS 위반), `PGRST116`(not found) 등을 한국어 사용자 메시지로 변환
- **Auth/Storage/네트워크 에러 파싱**: JWT 만료, 인증 실패, 파일 크기 초과, 네트워크 오류 등 에러 유형별 메시지 자동 분기
- **기존 action 8개 파일에 적용**: address-action, order-action, edit-profile-page, submit-child-page, edit-child-page, children-page, growth-detail-page에서 하드코딩 에러 메시지를 `actionErrorResponse()`로 교체
- **미보호 action에 try-catch 추가**: shopping-cart-page, product-page의 action에 에러 핸들링 래핑 추가 (기존에는 mutation throw 시 ErrorBoundary에 의존)

### [KEND] 출시 전 완성도 강화 로드맵 작성

- **`readme/kend-error-handling-roadmap.md` 작성**: 코드베이스 분석 기반 에러 처리 로드맵 v2.0
- **Part 1 (웹앱)**: 3주 계획 — 1주차(에러 구조화, Auth, Toast, ErrorBoundary, RLS), 2주차(오프라인 감지, Validation, 이미지 검증, 결제, Edge Function), 3주차(PostHog, console.log 정리, QA)
- **Part 2 (RN 네이티브)**: WebView 에러 처리, 네이티브 브리지, 네트워크 감지, 크래시 리포팅, 권한 처리

---

## 2026-03-24

### [KEND] 네이버 소셜 로그인 버그 수정

- **원인**: `create-naver-user` Edge Function에서 `listUsers()`로 기존 유저를 검색할 때, 다른 provider로 가입한 동일 이메일 유저를 찾지 못해 `createUser` 중복 에러 발생 → `link`가 `undefined`로 반환되어 `/auth/naver/complete/undefined`로 리다이렉트
- **수정**: `listUsers()` 기반 검색 제거, `createUser`를 먼저 시도하고 이미 존재하는 유저면 에러를 무시한 뒤 `generateLink`로 magic link만 발급하는 방식으로 변경
- **에러 핸들링 추가**: `naver-complete-page.tsx`에서 토큰 교환 실패, 프로필 조회 실패, Edge Function 응답 실패 시 `/auth/login`으로 에러 파라미터와 함께 리다이렉트
- **Edge Function 로컬 관리**: `app/sql/functions/create-naver-user.ts`에 Edge Function 코드 추가

---

## 2026-03-05

### [KEND] 성장 그래프 DB 기반 백분위 비교 기능 개선

- **Supabase RPC 추가**: `get_growth_percentile_history` 함수로 동일 성별·월령의 Kend 전체 사용자 데이터와 비교하여 백분위 이력 반환
- **백분위 계산 방식 변경**: 기존 LMS(질병관리청 기준) → 실제 DB 사용자 데이터 기반 상대 백분위 (`내 아이보다 낮은 값의 수 / 전체 수 × 100`)
- **더미 데이터 추가**: `is_dummy` 컬럼을 `children` 테이블에 추가, 백분위 비교 표본용 더미 아이 100명 + 성장 기록 3,674건 삽입
- **차트 개선**: 백분위 추이(0~100%) 차트로 변경, Y축 25/50/75% 기준선 표시, 최신 포인트 마커 표시
- **X축 동적 간격**: 데이터 수에 따라 tick 간격 자동 조절 (≤6개: 전부, 7~12개: 2개마다, 13~24개: 3개마다, 25개+: 6개마다)
- **UI 미세 조정**: 라인 점(dot) 제거, 최신 포인트 마커 크기 축소 (`r=6` → `r=4`)
- **타입 갱신**: `db:typegen` 실행 후 RPC 타입 적용, `as any` 제거

---

## 2026-03-03

### [KEND] 판매자 배너 노출 기능 추가

- **스토어 목록 배너**: 전체 판매자의 활성 배너 중 무작위 최대 5개를 스토어 목록 상단에 노출 (`getRandomBanners`)
- **스토어 상세 배너**: 해당 판매자가 등록한 활성 배너를 `display_order` 순으로 최대 5개 노출 (`getSellerBanners`)
- **Banner 컴포넌트 개선**: 기존 빈 플레이스홀더에서 embla-carousel 기반 이미지 슬라이더로 교체, dot indicator 추가 (현재 슬라이드 강조 + 클릭 이동), `loop: true` 옵션 적용
- **배너 없을 시**: 기존 빈 플레이스홀더 UI 유지

---

## 2026-02-10

### [KEND] TossPayments Widget SDK 결제 연동

- **TossPayments Widget SDK v2 연동**: `@tosspayments/tosspayments-sdk` 패키지 도입, 결제 모달에 위젯 렌더링
- **결제 플로우 구현**: 주문 생성(payment_in_progress) → TossPayments 결제창 → Confirm API 호출 → 결제 완료(paid)
- **payments 테이블 추가**: TossPayments Confirm API 응답 데이터(카드 정보, 간편결제 정보, 영수증 URL, 원본 응답 JSONB) 저장
- **결제 성공/실패 처리**: 서버 사이드 redirect 방식으로 구현하여 브라우저 히스토리 오염 방지
- **장바구니 자동 정리**: 결제 성공 시 서버에서 주문된 SKU 기준으로 장바구니 아이템 삭제
- **결제 결과 배너**: 주문내역 페이지(성공), 장바구니 페이지(실패)에 5초 자동 숨김 배너 표시
- **결제수단 매핑**: TossPayments 결제수단 문자열을 DB enum(`payment_method_type`)으로 변환

### [KEND] 장바구니 아이콘 배지 기능 추가

- **CartIcon 컴포넌트**: 장바구니 아이콘에 현재 담긴 상품 개수를 배지로 표시 (`app/common/components/cart-icon.tsx`)
- **root loader 확장**: 로그인 사용자의 장바구니 개수를 조회하여 전역으로 제공
- **useRouteLoaderData 활용**: Context/Provider 없이 root loader 데이터에 접근하여 개수 표시
- **자동 갱신**: 장바구니 추가/삭제 시 React Router의 자동 revalidation으로 개수 업데이트

### [KEND] 결제 모달 배송 메시지 기능 추가

- **배송 메시지 선택**: DeliveryAddress 컴포넌트에 배송 메시지 Select 통합
- **옵션 제공**: 선택 안함, 문 앞에 놔주세요, 부재 시 연락주세요, 배송 전 미리 연락해 주세요, 직접 입력하기
- **DB 스키마**: `order_groups` 테이블에 `delivery_message` 컬럼 추가
- **주문 저장**: 주문 생성 시 선택한 배송 메시지를 DB에 저장

### [KEND] UI 스타일 개선

- **Select 컴포넌트**: 선택 항목 강조색 opacity 조정 (`focus:bg-accent` → `focus:bg-accent/30`)
- **안내 문구**: 결제 모달 안내 문구 스타일 피그마 디자인에 맞게 수정 (중앙 정렬, 별표 추가)

---

## 2026-02-06

### [KEND] 성장기록 기능 구현

- **성장도표 데이터 변환**: 질병관리청 성장도표 CSV를 TypeScript로 변환하는 스크립트 작성 (`scripts/convert-growth-csv.cjs`)
- **백분위수 계산**: LMS 방식(L=Box-Cox power, M=median, S=coefficient of variation)으로 Z-score 및 백분위수 계산 함수 구현 (`app/lib/growth-data/calculations.ts`)
- **성장 그래프 개선**: 기준 데이터(25~75% 백분위 영역)를 파란 그라데이션으로, 사용자 자녀 데이터를 꺾은선 그래프로 표시
- **그래프 X축 수정**: 0개월(0세)부터 시작하도록 변경
- **테마 색상 적용**: 그래프 및 슬라이더 색상을 앱 secondary 색상(#163756 계열)으로 통일
- **등수 표기**: 백분위수 기반 등수를 정수로 표시 (100명 중 N등)

### [KEND] 장바구니 담기 UX 개선

- **확인 다이얼로그**: 장바구니 담기 후 AlertDialog로 "장바구니로 이동" / "계속 쇼핑하기" 선택 제공
- **버그 수정**: 기존 잘못된 `alert()` 호출(문자열 전달) → 올바른 객체 형태로 수정

### [KEND] 상품 상세 가격 표시 수정

- **할인 표기 조건부 렌더링**: `discountRate > 0` 이고 `regularPrice !== salePrice`일 때만 할인율/정상가 표시
- **쿠폰할인가 섹션 제거**: 미구현 기능이므로 하드코딩된 쿠폰할인가 UI 삭제
