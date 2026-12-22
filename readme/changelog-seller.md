# Changelog — KEND-SELLER

KEND-SELLER 판매자 관리자 웹의 주요 변경사항을 날짜별로 기록한다.

> - 이 파일은 모든 프로젝트에서 수동으로 동기화한다.
> - 최신 내용이 위로 오도록 역순(최신순)으로 작성한다.
> - 항목 제목 맨 앞에 `[KEND-SELLER]` prefix를 사용한다.

---

## 2026-12-22

### [KEND-SELLER] 스토어 배너 5:2 비율 대응 — 등록 안내·미리보기·흐림 경고

- **배경**: kend가 배너 표시 비율을 16:9 → 5:2로 변경(dev `e40cbfd`, 운영은 확인 후). 스토어 목록 카드·스토어 상세 상단 모두 5:2에 가운데 기준으로 잘라 채움(object-cover), 업로드 크기·비율 제한은 두지 않음. 등록 화면 안내를 seller에 요청
- **안내 문구**: 기존 "권장 비율 7:3 (1050x450px)" → "권장 크기 1500×600px (가로:세로 5:2). 화면에 맞게 위아래가 잘릴 수 있으니 글자·로고는 가운데에 배치해 주세요." + 미리보기가 실제 노출 모습이라는 안내
- **등록 미리보기**: 7:3 → 5:2 + object-cover로 실제 잘리는 모습 그대로 표시
- **흐림 경고**: 이미지를 고르면 원본 가로폭을 읽어 1000px 미만이면 "화면에서 흐리게 보일 수 있어요" 경고(경고색), 이상이면 가로폭만 표시. 업로드는 막지 않음. 기준값은 `BANNER_MIN_WIDTH`(seller `constrants.ts`), 쓰이지 않던 `BANNER_ASPECT_RATIO`도 5/2로 정정
- **등록된 배너 목록**: 썸네일 5:2(조금 키움) + "기존 16:9 등 다른 비율은 위아래가 잘려 보일 수 있으니 확인 후 다시 등록" 안내
- **비밀번호 변경(같은 요청 5번)은 반영 안 함**: 로그인 화면 "비밀번호 찾기"와 연관돼 kend와 논의 후 정하기로 함. 한 번 구현했다가 되돌림
- 테스트: 5:2 정확(1500×600)·16:9·정사각·세로형·가로 긴 이미지, 경고 경계값(999px/1000px)·작은 이미지 등록 허용, 기존 배너 목록 표시까지 사용자 테스트 통과. dev 배포

## 2026-12-21

### [KEND-SELLER] 상품·SKU 조회 인덱스 추가 (마이그레이션 0016)

- **배경**: kend가 주문·결제·배송·리뷰·문의 인덱스 15개를 0046으로 dev·운영에 적용(12-17)하면서, seller가 관리하는 테이블은 seller 마이그레이션으로 추가해 달라고 요청
- `products(seller_id)` — 판매자 상품 목록, `product_stock_keepings(product_id)` — 상품별 SKU 조회. 스키마(`products/schema.ts`)에 선언 → 0016 생성(인덱스 2줄만 들어간 것 확인)
- `products(main_category, sub_category)`는 추가 안 함 — kend·seller 코드 어디에서도 상품을 카테고리로 거르지 않음. 카테고리 필터가 생기면 그때 추가
- **dev**: `.env`의 직접 호스트는 로컬에서 연결 안 돼 pooler(`aws-1-ap-northeast-2`)로 적용. `enable_seqscan=off` EXPLAIN에서 두 인덱스 사용 확인
- **운영**: kend `.env.production`의 `PROD_DATABASE_URL`로 적용. drizzle 마이그레이션 기록을 kend와 같이 써서(78건) 0016 생성 시각이 kend 0046보다 늦은지 먼저 확인 → 0016만 적용(79건). EXPLAIN에서 두 인덱스 사용 확인
  - 참고: EXPLAIN 비교값으로 `gen_random_uuid()`를 쓰면 매번 바뀌는 함수라 인덱스를 안 탐 → 고정 값으로 확인해야 함

## 2026-12-17

### [KEND-SELLER] 운영 알림 (관리자) + 배송조회 오류 코드 버그 수정

- **배경**: kend가 사람이 처리해야 하는 실패(취소 환불 실패·반품 환불 실패·결제 자동취소 실패·배송조회 중단)를 `ops_alerts`에 모으도록 변경(마이그레이션 0045). 같은 (종류, 대상)의 미해결 알림은 1건으로 묶이고 재발 시 횟수만 늘어남. 직접 수정 권한은 없고 함수로만 기록·해결
- **관리자 화면 `/system/ops-alerts`** (administrator 전용, 사이드바 "플랫폼" 메뉴): 미해결(기본) / 해결됨 / 전체 탭(해결됨·전체는 최근 200건). 종류·주문번호·제목·내용·횟수·최초/최근 시각, 결제 자동취소 실패(돈만 빠진 상태)는 빨강 강조
  - 해결 처리: 처리 내용 입력 창 → `admin_resolve_ops_alert` RPC(메모 필수). 해결된 건은 메모·시각·처리자(자동 해결이면 "자동") 표시
  - 주문번호 → 주문 상세 링크는 넣지 않음 — 주문 상세가 판매자 전용이라 관리자로는 내용이 안 나옴(관리자 주문 상세가 생기면 연결)
- **배지**: 사이드바 "운영 알림"·관리자 대시보드 "처리 필요" 맨 앞에 "미해결 운영 알림" — 열어 봐야 알 수 있는 정보라 필수. 대시보드 처리 필요 타일 6개로 6열 배치
- **sync-tracking (Edge Function)**
  - **버그 수정(kend 체크리스트 #10)**: 스마트택배 오류 코드가 문자열("104")로 오는데 숫자 목록과 비교해, 키 오류·요청 한도 초과(101/102/103/105)가 실행 중단이 아닌 "그 건만 건너뛰기"로 처리되고 있었음 → 숫자로 바꿔 비교
  - 실행 중단·예외 시 `raise_ops_alert`(tracking_failed, 대상 = 배송 건, 코드·메시지·미조회 건수), 정상 조회 시 `resolve_ops_alert`로 자동 해결. 알림 기록 실패는 로그만 남기고 조회는 계속
  - 조회 순서를 발송일 순으로 고정 — 중단이 매번 같은 배송 건에서 나야 알림이 1건으로 묶임
  - 104/106(송장 미등록·번호 오류)은 알림 제외 — 발송 직후 흔해서 알림이 넘침(kend 동의, "N일 넘게 계속 104" 알림은 출시 후 필요 시)
- `database.types.ts` 재생성
- **배포**: dev 테스트 통과(기존 알림 2건 표시·해결 처리 확인) 후 master `a0ef916` 반영. sync-tracking은 Docker 없이 `--use-api`로 dev·운영 두 프로젝트에 배포(운영 버전 4, 키 없는 호출 401 확인). 운영 DB 0045·관리자 계정 지정은 kend 완료

## 2026-12-15

### [KEND-SELLER] 약관 관리 (관리자) — 약관·처리방침 버전 관리

- **배경**: kend가 약관·처리방침 버전 관리와 회원 동의 이력을 추가(마이그레이션 0041: `legal_documents`, `user_consents`). 공개된 버전은 RLS로 수정·삭제가 막힘(동의 증명용). 관리자 작성·공개 화면을 seller에 요청
- **목록 `/system/legal`** (administrator 전용, 사이드바 "플랫폼" 메뉴): 이용약관 / 개인정보처리방침 / 취소·환불 정책 / 마케팅 수신 동의 탭. 버전별로 상태(작성 중·시행 예정·시행 중·이전 버전), 시행일, 공개일, 개정 요약, 동의 수 표시. "시행 중" = 공개됐고 시행일이 지난 버전 중 가장 높은 버전
- **새 버전 작성**: 직전 버전의 제목·본문을 복사한 작성 중 버전을 만들고(시행일 기본값 오늘+7일) 편집 화면으로 이동. 이미 작성 중인 버전이 있으면 새로 만들지 않고 그 버전으로 이동(버전 번호 중복·누락 방지)
- **편집 `/system/legal/:id`**: 제목·시행일·개정 요약·본문 입력, 오른쪽에 회원 화면 기준 실시간 미리보기(kend `legal-document-view.tsx`와 같은 규칙: "# " 장, "## " 조, 빈 줄로 단락 구분). 작성 중 버전만 저장·공개·삭제 가능, 공개는 저장과 공개를 한 번에 처리
- **공지 기간 경고**: 시행일까지 7일 미만(또는 오늘·과거)이면 빨강, 30일 미만이면 노랑("불리한 변경이면 30일 전 공개"). 입력칸 아래와 공개 확인 팝업에 표시하며 공개 자체는 막지 않음. 이용약관·개인정보처리방침은 "시행 후 다음 로그인 때 재동의" 안내
- 개정 요약이 없으면 공개 불가로 정함(동의 증명 기록). 공개된 버전은 읽기 전용에 동의 수만 표시
- 마케팅 발송(`admin_send_marketing` RPC)은 선택 항목이고 실제로 수신 동의 회원 전원에게 알림이 나가는 기능이라 이번에 만들지 않음
- `database.types.ts` 재생성. 사용자 테스트 통과 후 dev·운영 배포(`662c414`) — 운영 DB 0041 적용은 kend 운영 배포 기준으로 판단, seller에서 직접 확인은 안 함

## 2026-12-11

### [KEND-SELLER] 리뷰 신고 관리 (관리자) + 판매자 리뷰관리 숨김 표시

- **배경**: kend가 리뷰 신고·숨김 기능을 추가(마이그레이션 0040: `review_reports`, `reviews.hidden_at`·`hidden_reason`, 서로 다른 회원 3명 신고 시 자동 숨김 트리거)하고 관리자 처리 화면을 seller에 요청
- **관리자 화면 `/system/review-reports`** (administrator 전용, 사이드바 "플랫폼" 메뉴)
  - "처리 대기" 탭: 대기(PENDING) 신고를 리뷰 단위로 묶어 표시 — 리뷰 내용·사진·별점·작성자·상품, 신고 건수·사유별 개수·최근 신고 시각·신고 상세 내용, 자동 숨김 여부
  - 처리는 `admin_set_review_hidden` RPC만 사용(`hidden_at` 직접 수정 권한 없음): 숨기기/숨김 유지(사유 선택 + 기타 직접 입력, 자동 숨김 문구를 운영자 사유로 덮어씀) · 문제없음(숨김 해제, 신고 기각)
  - "숨김 리뷰" 탭: 요청 범위 밖이지만 추가 — 대기 신고가 정리되면 숨긴 리뷰가 목록에서 빠져 잘못 숨겨도 되돌릴 곳이 없어서, 숨긴 리뷰 최근 100건과 "숨김 해제" 제공
- **배지**: 사이드바·관리자 대시보드 "처리 필요"에 "신고된 리뷰" — 신고 건수가 아니라 대기 신고가 걸린 **리뷰 수** 기준(처리 단위가 리뷰). 대시보드 처리 필요 타일이 5개가 되어 넓은 화면에서 5열 배치
- **판매자 리뷰관리**: 숨긴 리뷰에 "숨김 처리됨 — {사유} (구매자에게 노출되지 않습니다)" 표시, 조치 버튼 없음
- 별점 표시를 공용 컴포넌트(`reviews/components/star-row.tsx`)로 분리. `database.types.ts` 재생성
- 사용자 테스트 통과 후 dev·운영 배포 (운영 DB 0040 적용은 kend가 확인 — 해시 일치)

### [KEND-SELLER] 브라우저 기본 alert/confirm → 공통 팝업 교체

- 상품 수정 완료 메시지가 브라우저 기본 alert로 떠서 확인해 보니 상품 등록·수정, 상품/상세 이미지, 옵션 추가, 배너 등록·삭제, 로고 등 20곳이 공통 팝업(`useAlert`)을 쓰지 않고 있었음 → 전부 교체
- `useAlert`에 확인 버튼 하나짜리 `notice(메시지, { title, onClose })` 추가. 상품 등록은 완료 팝업의 "확인"을 눌러야 목록으로 이동(전에는 메시지와 동시에 이동)
- **테스트 중 발견**: 교체 직후 팝업이 아예 안 뜸 — `useAlert.tsx`(Context 생성 파일) 수정 후 개발 서버 화면 자동 갱신(HMR)으로 Context가 새로 만들어져 Provider와 연결이 끊긴 것, 새로고침으로 해결. 같은 상황에서 팝업이 조용히 안 뜨지 않도록 Context 기본값이 개발 모드에서 콘솔 경고를 남기게 변경

### [KEND-SELLER] 리뷰관리 "수정됨" 표시

- kend에 구매자 리뷰 수정·삭제 기능이 생김(`reviews.edited_at`, 마이그레이션 0039) → 리뷰 작성일 옆에 "· 수정됨 {날짜}" 표시
- 답변 등록 후 구매자가 리뷰를 고친 경우(`edited_at` > `seller_replied_at`) 답변 칸 위에 "답변 내용을 확인해주세요" 안내
- 구매자가 리뷰를 삭제하면 행이 사라져 목록·통계에서 자동으로 빠짐(별도 처리 없음)
- kend Storage 정책 변경(products·sellers 버킷을 판매사 소유 경로로 제한)은 seller 코드 변경 없음 — 다만 상품 이미지 경로가 `products/{storage_folder}/...`로 앞에 폴더가 하나 더 있는 점, 권한 없는 삭제가 오류 없이 0건으로 끝날 수 있는 점을 테스트 확인 사항으로 정리

### [KEND-SELLER] 판매자 주문 취소 사유 입력 + 주문 상세 취소·환불 정보

- **배경**: kend가 판매자 취소·발송기한 초과 자동취소 시 환불 처리를 운영까지 적용(`orders.cancelled_by`·`cancel_reason`·`refunded_at`·`refund_error` 추가, 취소 주체·환불은 DB 트리거 처리)
- **취소 사유 입력**: 주문 상세 단건 취소·주문 목록 일괄 취소 모두 사유 입력 창(공용 `orders/components/cancel-reason-dialog.tsx`)을 거치도록 변경. 선택지 품절 / 판매 불가(상품 문제) / 배송 불가 지역 / 구매자 요청 / 기타 직접 입력(최대 200자), 고른 문구 그대로 저장되어 구매자에게 노출. 사유 없는 취소는 서버에서 거절
- `updateOrderStatus`는 취소일 때만 `cancel_reason`을 같은 update에 저장(`cancelled_by`는 건드리지 않음). kend가 판매사 계정으로 status·cancel_reason 동시 수정이 칼럼 권한상 허용됨을 확인
- **주문 상세 "취소 정보" 카드**: 취소 주체(구매자/판매자/자동취소) · 사유 · 환불 상태(환불 완료 시각 / 환불 실패 사유 / 환불 처리 중)
- 주문 상세에서 상태 변경 실패 시 오류가 화면에 안 보이던 문제도 함께 수정. `database.types.ts` 재생성
- kend가 구매자 주문 상세에 "판매자 취소 / 자동 취소 + 취소 사유 + 환불 상태"를 반영(구매자 본인 취소는 사유 줄 생략)

### [KEND-SELLER] 버튼 동작에도 전역 로딩 표시

- **배경**: 화면 이동 시 로딩은 있었지만 승인·저장·삭제·상태 변경 등 대부분의 버튼 동작이 `useFetcher`로 처리돼 `useNavigation` 상태에 잡히지 않음 → 눌러도 아무 반응이 없는 것처럼 보임
- 로딩 판정에 fetcher 제출(GET 제외, 제출 후 재조회 포함)과 `useRevalidator` 재조회를 추가
- 표시 방식을 kend `GlobalLoadingBar`와 같은 단계식으로 변경: 0.2초 전 표시 없음(번쩍임 방지) → 0.2초 후 상단 진행 막대 + 투명 막으로 클릭 차단(중복 제출 방지) → 1초 후 "처리 중입니다..." 카드. 기존엔 어두운 오버레이가 즉시 떴음
- 재고관리 화면(fetcher key `sku-*`)은 행마다 저장 표시가 있고 연속 저장이 잦아 제외

## 2026-12-10

### [KEND-SELLER] RLS 대응 — 판매사 계좌·반려사유 조회 경로 변경, 탈퇴 회원 표시

- **배경**: kend가 DB 전체에 RLS를 적용하면서 `admin_sellers`의 계좌·반려사유 칼럼을 일반 조회에서 막고 `admin_sellers_private` 뷰(관리자는 전체, 판매사는 자기 행)를 신설
- 판매자 승인 목록을 `admin_sellers_private` 뷰로 조회. 정산 상세(관리자·판매자)는 조인에서 계좌 칼럼을 빼고 `getSellerPayoutAccount`로 뷰에서 별도 조회
- 탈퇴 시 거래 기록을 남기고 회원 연결만 끊는 kend 변경에 맞춰, 문의·리뷰 작성자 `user_id`가 NULL이면 "탈퇴한 회원" 표시(`writerDisplayName`)
- dev pooler에서 역할 전환 SQL(롤백)로 관리자/판매자 조회 범위 확인, 화면 흐름 테스트 통과 후 운영 반영. `database.types.ts` 재생성

## 2026-12-02

### [KEND-SELLER] 판매자 고객 문의 연락처·통신판매업 신고번호 입력 (전자상거래법 제20조)

- **배경**: KEND는 통신판매중개자라 구매 전 실제 판매자 정보(상호·대표자·주소·전화·이메일·사업자번호)를 보여줘야 함. kend가 상품 상세에 "판매자 정보"를 추가했는데(kend 6916458) `admin_sellers`에 전화·이메일·판매자 본인의 통신판매업 신고번호 칸이 없어 kend 세션이 요청
- **DB**(마이그레이션 0015): `admin_sellers`에 `cs_phone`·`cs_email`·`mail_order_sales_number`(nullable, 기존 판매자 데이터 때문) + `mail_order_sales_exempt`(boolean, 기본 false) 추가. 면제 컬럼은 "미입력"과 "신고 면제(간이과세자 등)"를 구분하려고 추가 — 면제면 신고번호는 null로 저장. `seller_information_view`는 `seller.*`가 생성 시점에 고정되므로 같은 마이그레이션에서 DROP/CREATE
- **적용**(2026-11-30): kend 0036 다음 순서로 dev·prod 모두 적용, 기록 해시 일치·뷰 컬럼·권한 확인. 로컬에서 dev 직접 호스트(IPv6)가 연결되지 않아 dev는 Session pooler(`aws-1-ap-northeast-2`), prod는 kend `.env.production`의 `PROD_DATABASE_URL`로 실행
- **입력 화면**: 입력칸·검증을 공용 컴포넌트(`seller-cs-info-fields.tsx`)로 묶어 등록·반려 후 재제출·승인 후 수정 세 곳에서 사용. 검증 = 전화번호(일반 번호·1588류 대표번호), 이메일, 신고번호 형식(`제2026-서울서초-0000호`, 제·호 생략 허용) 또는 "신고 면제" 체크
- **승인된 판매자 수정 경로 신설**: 기존엔 반려 시 재제출로만 정보를 고칠 수 있었음 → 관리 화면에 "고객 문의 정보" 카드를 별도 폼으로 두고 저장해도 승인 상태 유지
- **기존 판매자 안내**: 값이 비어 있으면 대시보드·판매자 정보 관리 화면 상단에 입력 안내 노출. 관리자 승인 목록에 연락처·신고번호 열 추가(비면 "미입력")
- **테스트 중 수정 2건**: ① 신고번호가 아무 문자열이나 저장되던 것 → 형식 검사 추가 ② 이메일만 `type="email"`이라 브라우저 말풍선으로 안내돼 다른 칸(빨간 문구)과 방식이 달랐던 것 → 서버 검증 문구로 통일
- 해시태그 저장 버튼을 페이지 하단에서 해시태그 카드 안으로 이동 — 카드가 둘이 되면서 하단 버튼이 전체 저장처럼 보였던 문제
- `database.types.ts` 재생성(kend가 그동안 추가한 테이블 포함). 사용자 화면 테스트 통과

## 2026-11-30

### [KEND-SELLER] B-6 교환처리 설계 문서 커밋 (별도 브랜치)

- untracked로 남아 있던 `readme/todo/exchange-flow-design-b6.md`를 `docs/exchange-flow-design-b6` 브랜치에 커밋 — `development`에는 아직 합치지 않음

## 2026-11-18

### [KEND-SELLER] 우편번호 검색 스크립트 CDN 전환 (daumcdn → kakaocdn)

- Daum 우편번호 서비스가 2026-11-30부로 `t1.daumcdn.net` 스크립트 제공을 종료할 예정이라, `daum-post-code-modal.tsx`가 로드하는 스크립트 URL을 `t1.kakaocdn.net`으로 전환

## 2026-11-11

### [KEND-SELLER] 시간대(KST) 표시 버그 3건 수정

- **근본원인**: DB(`TimeZone=UTC`)에 시간 컬럼이 timezone 없는 `timestamp`로 저장돼 있었는데, 앱(luxon `defaultZone=Asia/Seoul`)이 오프셋 없는 UTC 문자열을 한국시간으로 잘못 해석해 실제보다 9시간 이르게 표시되던 문제
- **DB 레벨 수정**: 시간 컬럼 전체를 `timestamptz`로 통일(`timestamp({ withTimezone: true })`), 마이그레이션은 `USING col AT TIME ZONE 'UTC'`로 기존 값을 보존하며 변환. kend와 drizzle 마이그레이션 기록 테이블을 공유하므로 kend 적용 후 seller 적용하는 순서로 진행. `seller_information_view`가 `admin_sellers` 시간 컬럼을 참조해 마이그레이션 앞뒤로 뷰 DROP/CREATE 필요
- **날짜 표시 버그**: UTC 문자열 앞 10자리만 잘라 날짜로 쓰던 곳들이 0~9시(KST) 데이터를 하루 전으로 표시 — `formatKstDate`(timeZone 지정) 추가해 목록·상세 24곳 교체
- **대시보드 매출 집계 버그**: 서버(UTC)에서 `Date`의 `getDate`/`setHours`/`toISOString`으로 날짜 경계를 잡다 보니 "오늘"이 KST 오전 9시에 시작돼 0~9시 주문이 전날·전달 매출로 집계됨 — `kst-date.ts`(`toKstDateKey`/`kstDayStartIso`/`addKstDays`)로 날짜 키·조회범위를 KST 기준으로 재계산
- 사소한 정리: `.gitignore`에 `.vercel` 추가(vercel link 시 생기는 로컬 설정 제외)

## 2026-11-05

### [KEND-SELLER] Supabase 새 API 키 체계 전환

- 환경변수 이름 변경: `*_ANON_KEY` → `*_PUBLISHABLE_KEY` (kend와 규칙 통일)
- `sync-tracking` 엣지함수가 `apikey` 헤더에 legacy anon 키까지 허용하던 걸 secret 키로만 실행되도록 좁히고, legacy `SUPABASE_SERVICE_ROLE_KEY` 대신 새로 검사한 secret 키 사용. `config.toml`에 `verify_jwt=false` 명시
- 크론 재등록 마이그레이션: `Bearer` legacy JWT → `apikey` 헤더, dev URL 하드코딩 제거하고 Vault의 `project_url` 참조로 전환(dev/prod가 각자 자기 함수를 호출하도록)
- `.gitignore`에 `.env.*`, `supabase/.temp/` 추가

## 2026-09-28

### [KEND-SELLER] 스마트택배 조회 API GET→POST 전환

- SweetTracker가 2026-10-30 14시부로 GET 방식 지원을 종료할 예정이라, `sync-tracking` 엣지함수의 `trackingInfo` 호출을 POST + form-urlencoded body로 변경

## 2026-09-21

### [KEND-SELLER] CS관리(B-4) 실사용 테스트 통과 — 문의/리뷰 관리 날짜 필터 즉시조회 버그 수정 포함

- **배경**: CS관리(B-4) 실사용 테스트 중 `/orders/inquiries`에서 발견 — 기간 필터의 종료일 input을 건드리지도 않았는데 시작일 달력에서 "이전달" 버튼만 눌러도 바로 API 조회가 실행됨
- **원인**: 두 date input이 각각 `onChange`에서 바로 검색을 실행하는 구조였는데, 네이티브 `<input type="date">`의 달력 팝업은 이전달/다음달 내비게이션만 클릭해도 `change` 이벤트를 쏨 — 날짜를 확정 선택하지 않아도 조회가 발생
- **1차 시도**(기각): 시작일은 로컬 상태로 대기시키고 종료일 변경 시에만 같이 조회 — 종료일 쪽 달력도 같은 내비게이션 문제가 그대로 재현되어 근본 해결 안 됨
- **최종 수정**: 시작일·종료일 모두 로컬 상태로만 잡아두고, "검색" 버튼을 눌러야 두 값이 한 번에 URL 쿼리·API 조회에 반영되도록 변경. 상태탭/카테고리/정렬 등 Select·Button류는 원래대로 클릭 즉시 반영(단일 액션이라 문제 없음)
- 같은 date input 패턴을 쓰는 `/products/reviews`(리뷰 관리)에도 동일 수정 적용
- typecheck 클린 + 사용자 실사용 테스트 통과 — 상태탭/카테고리 필터/정렬/통계카드/상세이동까지 포함해 CS관리(B-4) 전체 완료로 종료. Phase 3 잔여는 B-6(교환처리, 정책 미정) 한 건만 남음

## 2026-09-17

### [KEND-SELLER] 공지사항(notices) 스키마 + 관리자 CRUD + 판매자 조회화면 신설 (Phase 3, B-5)

- **배경**: kend `/myPage/notices`가 정적 스텁("등록된 공지사항이 없습니다"만 표시)이라, 소유권 원칙(실제 read/write하는 앱이 스키마 소유)에 따라 kend-seller가 스키마+admin 등록 화면을 먼저 만들어야 kend이 조회 화면을 붙일 수 있는 상황 — kend 세션이 구체 스펙을 전달해줌
- **`notices` 테이블 신설**: title/content/is_visible(boolean)/created_at/updated_at. `db:generate` → `db:migrate` → `db:typegen` 순서로 실제 DB 적용
- **대상 분리 추가**: 판매자에게만 보일 공지와 kend(구매자 앱)에 보일 공지를 나누고 싶다는 요청을 받아, 테이블을 둘로 쪼개는 대신 `target` enum 컬럼(`ALL`/`SELLER`/`BUYER`) 하나로 해결 — 관리 화면·쿼리·라우트를 두 벌 만들 필요 없이 필터 조건만 다르게. 마이그레이션 한 번 더 생성·적용
- **관리자 화면**(`/system/notices`, `/submit`): 목록에 대상 배지·노출토글(체크박스, 클릭 즉시 반영)·삭제, 등록 화면에 대상 선택 드롭다운 추가. 수정 기능은 스펙대로 v1 제외(삭제 후 재등록)
- **판매자 화면 신설**(`/seller/notices`): 노출중 + 대상이 SELLER/ALL인 공지만 아코디언으로 조회(제목 클릭 시 본문 펼침). 사이드바에 "공지사항" 단독 메뉴 추가, 대시보드 하단에 최신 공지 3건 카드도 추가
- **kend과의 계약**: 테이블/컬럼명(`notices`, `is_visible`, `target`, `title`, `content`, `created_at`) 그대로 유지 — kend은 `is_visible=true AND target IN (BUYER,ALL)`로 최신순 조회하면 됨. RLS는 기존 마이그레이션 전체에 선례가 없어 이번에도 추가 안 함
- 실사용 테스트 완료(사용자 확인) — 관리자 등록/노출토글/삭제, 판매자 조회화면·대시보드 카드까지 전부 확인. 이걸로 B-5 종료, Phase 3 잔여는 B-6(교환처리, 정책 미정) 한 건만 남음

### [KEND-SELLER] 문의 관리 화면 CS 운영기능 추가 (Phase 3, B-4, 구현됨·테스트 대기)

- `/orders/inquiries`에 접수일 기간(시작~종료) 필터 추가 — 리뷰 관리 화면과 동일한 date input 패턴 재사용
- 정렬 옵션 추가: 최신순(기본) / 답변대기 우선(`status` 내림차순 — 'pending'이 'answered'보다 사전순으로 뒤라 내림차순 시 대기 건이 먼저 오는 걸 이용, 주석으로 의도 명시)
- 상단에 전체 문의·미답변·응답률 통계 카드 3개 추가(기존 `getSellerInquiryStats` 재사용)
- **담당자 배정은 스코프 제외**: 담당자 개념 자체가 없어 스키마 추가가 필요하고, 단일 판매자 계정 구조라 실효성도 낮다고 판단 — 사용자도 저우선으로 표시한 항목
- typecheck 클린 + dev 서버 정상 기동 확인. 아직 실사용 화면 클릭 테스트 전 — 확인되면 B-4(CS관리 운영기능) 종료, Phase 3 잔여는 B-5(공지사항, kend 블로킹 중)·B-6(교환처리, 정책 미정) 두 건만 남음

### [KEND-SELLER] 판매자센터 디자인 시스템 리뉴얼 — 사이드바 전환 + 색 토큰 + Badge 통일

- 사용자가 화면을 보고 "너무 화이트톤에 아마추어같다"고 지적, 쿠팡윙/네이버 스마트스토어 참고 시안을 먼저 Artifact로 만들어 승인받은 뒤 적용
- **`app.css` 색 토큰 전면 교체**: 흰색/회색 위주 shadcn 기본 팔레트 → 연회색 배경(`#f6f6f8`) + 흰 카드 + 파란 액센트(`#3556d6`) + warning 토큰 추가. `--primary`가 바뀌면서 버튼/포커스링/링크가 앱 전체에서 자동으로 일괄 갱신됨(토큰 기반 설계 덕분에 페이지별 수정 없이 전파)
- **상단 네비게이션 → 좌측 사이드바로 전환**(`sidebar.tsx` 신설, `navigation.tsx` 삭제): role(판매자/관리자)별로 아예 다른 메뉴 구성. 판매자는 상품관리/주문배송관리/정산관리/판매자정보, 관리자는 판매자운영/카탈로그설정/플랫폼으로 재구성(기존엔 "시스템관리" 밑에 8개 항목이 flat하게 나열돼있었음)
- **관리자는 상품등록 등 판매자 전용 메뉴가 안 보이게 분리**: 기존엔 role 제한이 없어 관리자도 상품관리/주문배송관리가 노출되던 버그성 상태였음
- **공용 `Badge` 컴포넌트 신설**: 주문상태/반품 진행단계/문의 답변여부/정산 상태/판매자 승인 상태/상품 판매상태/재고부족 등 페이지마다 제각각 하드코딩돼있던 `amber-50`/`green-50`/`red-50` 조합을 전부 통일
- **테이블이 배경색 없이 페이지 배경 위에 떠 있던 화면 통일**: 도메인관리/카테고리관리에서 발견된 걸 계기로 전체 스캔 — 주문목록/상품목록/재고관리/정산목록/문의목록/판매자승인관리/배송지관리 등 11개 화면을 Card로 통일
- 하드코딩된 `bg-white`/`bg-gray-*` 등 16개 파일 토큰化, 로그인/회원가입 페이지를 브랜드 로고 마크가 있는 카드형 레이아웃으로 재구성
- 한글 오탈자 발견·수정: "우변번호"→"우편번호", 회원가입 비밀번호 불일치 메시지가 "패스워드"로 남아있던 것, 띄어쓰기 누락 3건, 사이드바-페이지 제목 불일치 1건
- 실사용 테스트 완료(사용자가 여러 라운드에 걸쳐 화면 확인 후 버그 리포트 → 수정 → 확인)

### [KEND-SELLER] Seller 대시보드 신설 — 판매자/관리자 분리 (Phase 3, B-3)

- **판매자 대시보드**(`/`, 로그인한 판매자 기준): 오늘/이번달 매출·주문 KPI, 정산예정 금액, 주문·배송/반품·취소/고객관리(문의+리뷰) 운영현황, 최근 14일 매출추이 차트(매출금액/주문건수 토글), 인기상품 TOP5. 신규주문 발생 시 배너 알림
- **관리자 대시보드**(같은 `/` 경로, 관리자 role 기준으로 분기): "내 매출"이 아니라 "지금 처리해야 할 일" 중심으로 별도 설계 — 승인대기 판매자/정산대기 금액/미답변 일반문의/이번달 신규판매자 KPI, 판매자 현황(활성/승인대기/반려)·정산 현황 운영카드, 전체 판매자 합산 거래액 추이, 카탈로그 현황(전체상품/판매중/품절/재고부족)
- 사이드바에 승인대기·정산대기·미답변문의 배지를 root loader에서 매 페이지 조회해 실시간 표시
- KPI·운영현황 카드에 상태를 물고 이동하는 링크 연결(0건인 항목은 링크 비활성화)
- 새 쿼리는 `orders`/`settlements`/`inquiries`/`products`/`seller` 각 `queries.ts`에 seller_id 필터 유무로 판매자용/관리자용을 구분해 추가
- **버그 수정 2건**: 사이드바 active 상태가 `/products`가 `/products/reviews` 등 형제 메뉴의 prefix이기도 해서 동시에 켜지던 문제(가장 길게 일치하는 메뉴 하나만 active로 판정하도록 수정) / 매출추이 차트 날짜 라벨이 막대 높이 계산에 밀려 잘리던 레이아웃 버그
- 실사용 테스트 완료(사용자가 판매자/관리자 양쪽 화면을 스크린샷으로 리뷰하며 버그 4건씩 리포트 → 수정 → 확인)

### [KEND-SELLER] 판매자 정산 조회 화면 신설 (구현됨, 테스트 대기)

- `/seller/settlements` 목록(정산예정 금액/최근 지급/누적 지급총액 카드 + 기간·상태 필터) + `/seller/settlements/:id` 상세(계좌정보, 주문별 명세) 신규
- 관리자용 정산 화면과 쿼리 로직은 유사하되 `seller_id` 소유권 검증을 포함해 다른 판매자 정산 id로는 접근 불가하도록 구현
- 대시보드 KPI/사이드바에서 연결, `orders/list` 화면에도 상단 매출 KPI 카드 + 최근 30일 매출추이 차트 추가
- **아직 실사용 화면 확인 전** — 다음 세션에서 화면 단위로 검증 필요

## 2026-09-16

### [KEND-SELLER] 재고관리 화면 추가 (Phase 3, B-2)

- **`/products/stocks-keeping` 신설**: 판매자 소유 전체 상품의 SKU를 한 화면에서 조회. 상품코드 → SKU 순으로 정렬(상품별로 묶여 보임), 검색(상품명/SKU코드) + 판매상태 필터, 재고 수량·판매상태(SALE/PREPARE/SOLD_OUT/STOP) 인라인 수정 후 행별 저장. 검색창 Enter 키로도 검색 가능(기존 주문목록과 동일 패턴)
- **상품수정 화면(B-1)에서 "재고관리 화면에서 처리 예정"으로 미뤄뒀던 부분**을 이어서 완성 — SKU_STATUS_OPTIONS·updateSKUStatus 등 미리 준비돼있던 기반을 그대로 활용
- **재고 0 → 판매중(SALE) 전환 차단**: 재고를 0으로 바꾸면 상태가 자동으로 품절(SOLD_OUT)로 전환되고, 재고 0인 동안은 "판매중" 선택지 자체가 비활성화됨. 화면뿐 아니라 `updateStockKeeping` 뮤테이션 레벨에서도 같은 규칙을 강제해 다른 호출 경로가 생겨도 깨지지 않게 함
- **정렬 관련 버그 2건을 순차 발견·수정**: (1) 처음엔 sku_code 텍스트 정렬이라 "sku-129"가 "sku-13"보다 앞에 오는 문제 → 상품코드 기준 정렬로 변경했으나, PostgREST/Supabase가 조인된 테이블 컬럼으로 상위 쿼리 행을 정렬하는 걸 지원하지 않아(`.order(col, {referencedTable})`는 중첩 컬렉션 내부에만 적용됨, 실측으로 확인) 여전히 안 먹힘 → 전량 조회 후 JS에서 정렬해 페이지 슬라이스하는 방식으로 전환. (2) 같은 상품 내에서도 sku_code가 zero-padding 없는 전역 증가값이라 "sku-10"이 "sku-2"보다 앞에 오는 문제 → 끝자리 숫자를 뽑아 숫자로 비교하도록 보정(코드 형식 자체는 안 바꿈)
- **키워드 검색**: SKU코드는 자체 컬럼이라 바로 검색되지만 상품명은 조인 테이블 컬럼이라 하나의 `.or()`에 못 섞는 PostgREST 제약이 있어(2026-07-22 주문목록 500에러와 동일 함정), 상품명으로 먼저 product_id 목록을 구해 우회
- **공용 `Input` 컴포넌트 변경(seller 전체 적용)**: `type="number"`의 브라우저 기본 위아래 화살표(스피너) UI를 없애고 text+숫자필터로 렌더링하도록 수정. 호출부 코드 변경 없이 재고관리·배송비·반품비·정산 수수료율 등 숫자 입력이 있는 화면 전체에 한번에 적용됨
- 실사용 테스트 완료(사용자 확인) — 목록조회/검색/필터/재고수정/상태전환/품절방지/Enter검색 전부 확인

### [KEND-SELLER] 상품명 한글 자모분해(NFD) 저장 버그 수정

- 재고관리 검색 테스트 중 "하"로 검색해도 결과가 안 나오는 문제 발견 → 원인은 쿼리가 아니라 데이터: 일부 상품명이 완성형(NFC)이 아닌 분해형(NFD, 한글 자모 단위)으로 저장돼 있어 화면 표시는 정상이지만(브라우저가 자동 조합) `ILIKE` 매칭이 안 됐던 것. 직접 DB 조회로 실측 확인(전체 상품 18개 중 한 판매자의 5개가 NFD, macOS 환경에서 복사/붙여넣기 시 흔한 증상)
- product_details.brand/maker, product_options.option, product_stock_keepings.options는 이미 전부 정상(NFC)이었음을 확인 — products.name만 백필 필요
- **백필 마이그레이션**(`0012_normalize_product_name_nfc.sql`) 실제 DB에 적용 완료, 적용 후 재검증까지 0건 확인
- **재발 방지**: `createProduct`/`updateProduct`/`createProductDetail`/`updateProductDetail`/`createProductOptions`/`createProductStockKeepings`에서 상품명·브랜드·제조사·옵션값·SKU옵션을 저장 시점에 항상 NFC로 정규화하도록 수정

## 2026-09-14

### [KEND-SELLER] 상품 수정 화면 추가 (Phase 3, B-1)

- **`/products/:id` 상품 수정 신설**: 기본정보/상세정보/이미지/배송지/반품지 수정 가능
- **옵션/SKU는 기존 값 수정·삭제는 잠금, 새 옵션값 추가만 허용**(축 추가는 불가) — 이미 팔린 SKU를 건드리면 기존 주문 데이터와 정합성이 깨지는 문제를 피하기 위해 순수 INSERT만 허용하는 방식으로 설계
- **버그 수정 — 등록 시 `products.status` 레벨 불일치**: 상품등록 액션이 `products.status`를 안 넘겨 DB 기본값 `REGISTERED`로 생성되고 있었음(SKU는 이미 `PREPARE`로 명시). kend가 목록 쿼리에서 `status='REGISTERED'` 상품을 전부 제외하다 보니 신규 셀러 등록 상품이 kend에 안 보이는 원인이었음(coucou/SL0004 셀러 사례로 확인됨) — 등록 완료 시 `PREPARE`를 명시하도록 수정
- **상품 상태 일괄변경에서 SKU 상태 cascade 제거**: 상품 상태와 SKU 상태를 별개 개념으로 분리(기존엔 상품을 SALE로 바꾸면 개별 STOP/SOLD_OUT SKU까지 강제로 SALE 처리되던 문제)
- `PRODUCT_STATUS_OPTIONS`(REGISTERED 제외)/`SKU_STATUS_OPTIONS`(4개)로 상태값 노출 범위 제한
- **상품/SKU 상태 모델 스펙 문서화** (`readme/todo/product-sku-status-model.md`): 상품 상태="팔 의도가 있는가", SKU 상태="지금 주문 가능한가"로 레벨 분리 정의. 탐색 화면은 `status===SALE && 구매가능 SKU 1개 이상`만 필터링, 구매내역/리뷰/찜 등 참조 화면은 상태 무관 항상 노출(구매 액션만 차단)이 원칙 — kend 쪽 노출 규칙 반영은 아직 미착수
- kend가 정리한 Phase 3 잔여 항목 인계문서(`readme/todo/phase3-kend-seller-handoff.md`) 수신 — B-1(상품수정)은 이번 작업으로 완료, 나머지 B-2(재고관리)~B-7(리뷰관리) 항목 현황 정리
- 실사용 클릭 테스트 완료

## 2026-09-08

### [KEND-SELLER] SKU 등록 시 options 필드가 저장 안 되던 버그 + 상세화면 크래시 방어

- **버그 발견 경위**: 사용자 리포트 — 상품등록 후 상세보기 진입 시 "Objects are not valid as a React child" 크래시
- **근본 원인**: 상품등록 액션이 SKU별 옵션값을 정규화 테이블(`product_options`)에만 넣고, 상세화면이 실제로 읽는 `product_stock_keepings.options`(jsonb)에는 넣지 않고 있었음 — 옵션을 몇 개 구성하든 저장된 SKU는 항상 `options=null`. `createProductStockKeepings` 호출부에 options 필드 추가, 뮤테이션 타입 시그니처도 갱신
- **크래시 메커니즘**: `product-option-card.tsx`가 `options`가 비어있으면 옵션 그룹 컬럼의 sub-columns를 빈 배열로 생성 → tanstack-table이 이를 leaf 컬럼으로 취급해 DataGrid 기본 셀 렌더러가 options 객체를 그대로 자식으로 렌더링하려다 크래시
- **방어 코드 추가**: 옵션 키가 하나도 없으면 "옵션" 그룹 컬럼 자체를 생략 — 기존에 이미 `options=null`로 잘못 저장된 레거시 데이터(PR00000021 등)도 더 이상 안 죽고 옵션 컬럼만 빠진 채로 정상 표시됨
- 재현·수정 확인 완료

### [KEND-SELLER] 상품등록 상세 카테고리 선택 안 되던 버그 수정

- "상세 카테고리" Select가 값으로 제어되는 컨트롤드 컴포넌트인데 `onChange` 핸들러 자체가 빠져있어 클릭해도 상태가 전혀 안 바뀌었음(대분류 Select엔 `handleMainCategory`가 있었는데 상세 카테고리엔 대응 핸들러가 없었음) — `handleSubCategory` 추가해 연결
- 재현·수정 확인 완료

## 2026-09-07

### [KEND-SELLER] Phase 3.5 정산 시스템 — 최종 완료 확인

- 정산 상세 화면(지급 계좌 노출 + 계좌 미등록 시 경고배너/지급버튼 비활성화)까지 실사용 테스트 통과 — SL0001의 8월 정산 건을 `pending`으로 되돌려 미등록 상태(경고배너+버튼 비활성화) 확인 후, 임의 계좌값(신한은행)을 채워 정상 표시까지 양쪽 케이스 모두 검증
- 이로써 **Phase 3.5(정산 시스템) 전체 완료** — P3.5-1(계좌등록)·P3.5-2(계산배치)·P3.5-3(조회화면, 계좌노출 포함) 전부 구현+테스트 통과. 남은 건 스코프 밖으로 뺀 엑셀 다운로드(백로그)와 Toss 지급대행(EXT-7 대기)뿐
- **다음: Phase 3(판매자 관리보완) 착수**

### [KEND-SELLER] 리뷰 관리 화면 실사용 테스트 통과 (Phase 3)

- 답변 등록/수정/삭제, 미답변·별점·기간 필터, 상단 통계 카드(평균 별점/분포/미답변수/저평점수) 전부 클릭 테스트 통과
- 기간검색 기본값을 "오늘~한달전"으로 설정(쿼리스트링 있으면 그 값 우선)
- Phase 3 항목 중 첫 번째로 완료 — 나머지(상품 일괄관리/재고조정 화면/상품수정/Seller대시보드/CS관리 운영기능)는 아직 미착수

## 2026-09-03

### [KEND-SELLER] 정산 계좌 등록 실사용 테스트 통과 (Phase 3.5-1)

- 신규 판매자 가입 플로우로 계좌 등록 폼(은행/계좌번호/예금주명) 입력·저장 확인 완료 — Phase 3.5-1 완료 확정
- 이로써 Phase 3.5(정산 시스템) P3.5-1/2/3 전부 구현+테스트 완료. 남은 건 엑셀 다운로드(백로그)와 Toss 지급대행 실연동(EXT-7 대기)뿐

## 2026-09-02

### [KEND-SELLER] 정산 계좌 — 승인 후 수정 기능 제거 + 정산 상세 화면에 계좌 노출

- 계좌 등록 직후 "승인된 판매자도 계좌를 수정할 수 있어야 테스트하기 편하다"는 이유로 관리화면에 계좌 수정 폼을 잠깐 추가했다가, 곧바로 되돌림 — 계좌 변경에 대한 감사 기록/관리자 가시성이 전혀 없는 상태로 자유 수정을 열어두면 판매자 계정 탈취 시 조용히 정산금 수취 계좌가 바뀔 수 있는 위험이 있다고 판단. **최종적으로 계좌는 최초 등록/재제출 시에만 입력 가능**하고 승인 후에는 다시 읽기전용
- **정산 상세 화면에 지급 계좌 정보 노출**: 기존엔 관리자가 실제 송금할 계좌를 정산 화면에서 확인할 방법이 없어 판매자 정보 화면을 따로 찾아봐야 했음. 계좌 미등록 시 빨간 경고 배너 표시 + "지급 완료 처리" 버튼 비활성화(계좌 없이 지급완료로 잘못 표시하는 사고 방지)
- (참고) Toss 지급대행이 붙어도 우리 DB 변경을 자동으로 안 가져간다 — API로 명시적으로 알려줘야 하고 계좌 변경 시 재인증(KYC)을 요구하는 게 업계 관행. EXT-7 착수 시 이 부분 설계 필요

### [KEND-SELLER] 정산 조회 화면 실사용 테스트 통과 (Phase 3.5-2/3)

- 9/1 새벽 실제 pg_cron 배치가 정상 실행되어 8월 구매확정분(19,000원×2건)을 정확히 집계한 실데이터(`settlement_items` 1건, 매출 38,000원/수수료 3,800원/정산액 34,200원)로 화면 테스트 진행
- 목록(`/system/settlements`) 조회, 상세 화면 주문별 명세, "지급 완료 처리" 버튼까지 클릭 테스트 통과 — 계산 배치(SQL)에 이어 화면까지 검증 완료로 Phase 3.5-2/3 완료 확정

### [KEND-SELLER] 정산 계좌 등록 (Phase 3.5-1, 구현됨·테스트 대기)

- **1원 인증(계좌 실명확인) 벤더 선택을 의도적으로 스킵**: 원래 로드맵에 "1원 인증"만 적혀있고 구체 벤더가 미정이었음. NICE 본인확인(EXT-6, 휴대폰 인증과 묶여 보류)과는 무관한 별개 사안임을 확인(용도가 다름 — 신원확인 vs 계좌 실명확인). 어차피 나중에 Toss 지급대행(EXT-7) 붙으면 그 셀러 KYC 온보딩에서 계좌 검증을 함께 처리하게 되므로, 지금 별도 벤더로 구현하면 이중 작업이 된다고 판단해 검증 없이 입력값만 저장하기로 결정
- `admin_sellers`에 `bank_name`/`account_number`/`account_holder_name` 컬럼 추가(nullable — 기존 판매자는 데이터 없음). 은행명은 자유입력 대신 드롭다운(`BANK_LIST`)으로 오탈자 방지(실제 송금에 쓰이는 값이라)
- 판매자 최초 등록(Step 1)·반려 후 재제출 폼에 필수 입력 추가, 승인 후 관리화면·승인대기 화면에도 읽기전용 노출
- **버그 발견 — `seller_information_view` 컬럼 추가 함정**: `CREATE OR REPLACE VIEW`가 `seller.*` 뒤에 `domain_name`을 고정 배치해둔 상태라 컬럼 추가 시 "cannot change name of view column" 에러 발생 — `DROP VIEW` 후 `CREATE VIEW`로 재생성해야 함을 확인, 소스 파일에 주석으로 남겨둠(다음에 admin_sellers 컬럼 추가할 때 또 겪을 함정)
- typecheck 통과. **실사용 등록 클릭 테스트는 아직 안 함**(신규 판매자 가입 플로우라 테스트 계정 필요) — 다음 확인 필요

## 2026-08-31

### [KEND-SELLER] 정산 시스템 — 계산 배치 + 조회 화면 (Phase 3.5, 구현됨·UI 테스트 대기)

- kend가 전달한 설계 스펙(2026-08-31) 그대로 구현. Toss 지급대행(EXT-7)이 아직 신청도 못 한 단계라 이번 라운드는 계산+조회까지만, 지급은 수동 송금 유지
- **`settlement_items` 테이블 신설**: `(seller_id, period_start)` unique로 재실행 안전. 주문별 명세는 별도 테이블 없이 `delivery_items`를 같은 기간·판매자 조건으로 재조회해서 구성(정규화)
- **`platform_settings.commission_rate` 컬럼 추가**: 임시 10%, `free_shipping_threshold`와 동일한 admin 설정 패턴. 계산 시점 값을 `settlement_items.commission_rate`에 스냅샷으로 남겨 이후 요율 변경이 과거 정산에 영향 안 주도록 함
- **`calculate_monthly_settlements()` SQL 함수 + pg_cron**(매월 1일 새벽 1시): `delivery_items.status='normal' AND purchase_confirmed_at`가 지난달 범위인 건을 `order_items → orders`로 크로스 스키마 조회해 판매자별 집계. `shipping_fee_bearer='PLATFORM'` 건은 `base_shipping_fee`만큼 배송비 보전 가산. **실제 DB에 배포 완료 + 검증 완료** — 8월 실데이터(2건, 19,000원×2)로 집계 로직 드라이런해 정확함 확인, 함수 자체도 직접 호출해 정상 동작(7월분 없어 0건 처리) 확인함
- **조회 화면** (`/system/settlements`, admin 전용): 기간·상태 필터 목록, 상세에 주문별 명세 + pending→paid 지급완료 처리 액션. 전환 로직을 `markSettlementPaid` 함수로 분리해둬서 나중에 Toss 지급대행 붙으면 이 함수만 API 콜백에서 호출하도록 교체 가능하게 설계(호출부는 안 바뀜)
- **이번 라운드 스코프 밖**: Toss 지급대행 API 연동, 세금/원천징수, 최소 정산액 임계치, 엑셀 다운로드(새 의존성 필요해 백로그 이관), "계좌 미등록 판매자" 표시(`admin_sellers`에 계좌 관련 컬럼 자체가 없어 이번엔 미구현 — 계산 대상 제외는 안 함)
- typecheck 통과 확인. **화면(목록/상세/지급완료 액션) 실사용 클릭 테스트는 아직 안 함** — 다음 세션 우선 확인 필요

## 2026-08-25

### [KEND-SELLER] 문의하기 처리 화면 (Phase 2.5-4)

- kend가 만든 `inquiries` 테이블(카테고리별 단일질문+단일답변 Q&A) + 구매자 접수 UI 위에, 답변 처리 화면 2종 구현
- **판매자용** (`/orders/inquiries`, `/orders/inquiries/:id`): `order_item_id → order_items.order_id → orders.seller_id` 체인으로 본인 상품에 달린 문의만 필터링(inner join이라 `order_item_id`가 null인 일반 문의는 자연히 목록에서 제외됨). 카테고리·상태(답변대기/답변완료) 필터, 답변 등록 시 `status='answered'`+`answer`+`answered_at` 갱신
- **admin용** (`/system/inquiries`, `admin-layout` 가드): `order_item_id`가 null인 일반 문의 전용 — 판매자 화면과 상호 배타적으로 나뉨. milestones에 명시된 "seller/admin 권한 둘 다" 요구사항 충족
- **버그 발견 — 공용 `Card` 컴포넌트 테두리 미표시**: `border-1`/`border-1-muted`가 실재하지 않는 Tailwind 클래스라 Card가 테두리 없이 렌더링되고 있었음. 텍스트만 있는 카드(문의 상세 상단 정보 카드 등)에서 경계가 아예 안 보이는 것으로 발견 → `border`/`border-muted`로 수정, 앱 전체 Card 사용처에 영향
- **UX 수정 사항 3건** (테스트 중 발견): 답변 등록 후 확인 안내 없이 페이지에 머무르던 것 → 성공 시 확인 알림 후 목록 이동(fetcher submitting→idle 전환 감지로 구현, 초기엔 `fetcher.data` 참조 변경만 감지해 안 뜨는 버그 있었음). 목록 테이블에 `Card` 래핑 — 기존 반품목록(`return-list-page`) 패턴을 그대로 따라갔다가, 실제로는 주문목록 등 다수 화면이 bare `<Table>`을 쓰는 게 우세 패턴임을 확인해 제거. 상세페이지 정보행 줄간격이 붙어있던 것 `py-2.5` 추가로 개선
- 실사용 테스트 완료(사용자 확인) — 판매자 답변 등록 → kend 구매자 화면에서 답변 노출까지 확인
- **kend-seller 쪽 Phase 2.5 담당 항목 전부 완료** — kend도 문의하기 접수 UI + 구매확정 개별화 완료로, Phase 2.5는 사실상 양쪽 다 종료

## 2026-08-24

### [KEND-SELLER] RTS·장기미수령 기간기반 플래깅 (Phase 2.5-6)

- **SweetTracker API 조사 결과 반송(RTS) 전용 상태 코드 없음 확인**: 공식 API 문서(v1.6)를 직접 확인한 결과 `level`은 1~6 순방향 진행단계(배송준비→집화→배송중→지점도착→배송출발→완료)만 표현하고, 반송/수취인부재/미배달 같은 예외 상태는 정의돼 있지 않음 — `trackingDetails[].kind` 자유 텍스트에 담길 수는 있으나 정확한 문자열이 공식 문서에 없어 텍스트 매칭은 오탐 위험(8/21 송장번호 검증 때의 SweetTracker 에러코드 104/106 케이스와 동일한 이유로 기각)
- **순수 기간기반 플래깅으로 결정**: `deliveries.status`를 자동으로 `returning`으로 전환하지 않고, `in_transit` 상태가 `shipped_at` 기준 7일을 넘기면 판매자에게 수동확인만 유도. 오탐 시 되돌리기 어려운 상태 전환 리스크를 피함
- **주문 상세 화면**: 기존 송장번호 사후알림 배너(24시간 미조회)와 동일한 패턴으로 "장기미수령·수취거절 반송 가능성" 경고 배너 추가
- **주문 목록 화면**: 상세를 열어보지 않아도 발견 가능하도록 상태 옆에 "정체" 배지 추가 — `getSellerOrders` 쿼리에 `deliveries(status, shipped_at)` 조인 추가 필요했음 (기존엔 목록에서 delivery 정보를 아예 안 봤음)
- **`sync-tracking` Edge Function**: 정체 건을 결과 로그에 `in_transit:stalled_7d+`로 표시(운영 가시성용, DB 상태는 안 건드림), `--use-api` 플래그로 Docker 없이 배포 완료
- 임계값(7일)·처리방식(상태유지+알림만)은 사용자 확인 거쳐 결정
- 실사용 테스트: 더미 주문의 `deliveries.status`/`shipped_at`을 DB에서 직접 조작해 상세 배너·목록 배지 노출 확인 완료(사용자 확인), 테스트 데이터는 원복함. sync-tracking 로그 마킹 자체는 실사용 조회로 검증하지 않음(로그 표시용 부가 기능이라 낮은 우선순위로 판단)
- 이 작업으로 kend-seller 쪽 Phase 2.5 담당 항목 완료 (kend 쪽은 구매확정 상품단위 개별화 완료, 문의하기(P2.5-4)는 kend 접수 UI 착수 전이라 대기)

### [KEND-SELLER] database.types.ts 갱신 — delivery_items.purchase_confirmed_at 반영

- kend가 구매확정 컬럼을 `orders.purchase_confirmed_at`(주문 단위)에서 `delivery_items.purchase_confirmed_at`(상품 단위)로 이전한 스키마 변경을 `db:typegen`으로 반영. kend-seller 앱 코드는 이 컬럼을 참조하는 곳이 없어 영향 없음(grep 확인)

---

## 2026-08-21

### [KEND-SELLER] 반품 처리 화면 UX 개선 + 송장번호 검증 (P2.5-3 후속)

- 사용자 리뷰로 발견된 반품 관리 화면(`/orders/returns`) 이슈 점검 — "1차승인" 명칭과 상세화면 부재는 보류/불필요로 결론, 아래 2건만 수정
- **액션 버튼 UI 분리**: 승인/회수확인/최종승인 등 주 액션 버튼과 "거절" 버튼이 나란히 있어 혼동 위험 — 거절 버튼을 `ghost` variant(톤 낮춘 텍스트 버튼)로 바꾸고 구분선으로 분리해 주 액션과 경쟁하지 않게 함
- **완료 내역 조회 탭 신설**: 최종승인(`status='returned'`) 건은 기존 목록(`status='return_requested'`만 조회)에서 조회 즉시 사라져 판매자가 다시 볼 방법이 없던 문제 — "승인 대기"/"완료 내역" 탭 추가, 완료 탭에서는 `refunded_at`(kend 전용 컬럼, 읽기만 함)을 기준으로 환불 완료/처리중 상태 노출
- **송장번호 검증**: 배송 처리 시 형식체크(숫자 8~20자리) 없이 바로 저장되던 문제 발견 — 클라이언트/서버 양쪽에 형식체크 추가. 실시간 스마트택배 API 검증은 기각(SweetTracker 에러코드 104/106이 "미스캔"과 "오입력"을 구분 안 해 정상 케이스까지 오탐 위험) 대신, 발송 24시간 후에도 `tracking_synced_at`이 안 채워지면 경고 배너를 띄우는 사후 알림 방식 채택 — 스키마 변경 없이 기존 `sync-tracking` 크론 데이터만으로 구현
- typecheck 통과, dev 서버에서 라우팅 SSR 정상 확인(크래시 없음)까지만 확인 — 실제 로그인 클릭 테스트는 사용자가 별도 확인함

### [KEND-SELLER] P2.5-3 반품 4단계 플로우 — kend E2E 테스트 통과로 완료 처리

- kend가 2026-08-21 반품신청→1차승인→회수확인→최종승인→환불크론까지 정상 플로우 14단계 + 예외 케이스 8종(기한초과, 거절→재진행, 회수확인 없이 최종승인 시도 차단 등) 전부 E2E 통과 확인(`changelog-kend.md` 2026-08-21 항목)
- 테스트 중 발견된 버그 6건은 전부 kend 단독 수정 사항(화면/쿼리, 스키마 변경 없음) — kend-seller 쪽 추가 액션 없었음
- 이로써 2026-08-14 "구현 완료, 실사용 테스트 대기"였던 항목이 테스트까지 통과해 완료 처리됨

---

## 2026-08-14

### [KEND-SELLER] 반품 신청 처리 화면 (P2.5-3) — 구현 완료, 실사용 테스트 대기

- kend가 반품 신청/환불 로직(구매자 반품 신청, 사유별 신청기한 검증, Toss 부분환불+재고복원 크론)을 완료해 인계, kend-seller는 그 위에서 판매자가 신청을 처리하는 화면만 구현
- **설계 재협의**: 처음엔 "승인/거절 2액션" 단순 모델로 시작했으나, 검토 중 "거절 후 재승인하면 이전 거절 사유가 사라진다"는 문제를 발견해 홀딩 후 kend와 재협의. 그 결과 kend가 `entity_status_history` 트리거 기반 이력 테이블과 `delivery_items.return_approved_at`/`return_received_at`/`reject_reason` 3개 컬럼을 추가해, 상태를 잃지 않고 승인/거절을 오갈 수 있는 4단계 플로우로 확정
- **4단계 승인 플로우** (`delivery_items.status`는 `return_requested` 그대로 유지, enum 변경 없음):
  1. 1차 승인 — `return_approved_at` 기록
  2. 거절 — `reject_reason`만 채움(status 안 건드림, 단계 무관하게 재사용 가능한 단일 액션)
  3. 회수 확인 — `return_received_at` 기록
  4. 최종 승인 — 이 순간에만 `status`를 `'returned'`로 변경, kend의 환불 크론(`status='returned' AND refunded_at IS NULL` 감지)이 여기서 트리거됨
  - 재승인(액션 1·4 재실행)은 그 시점에 `reject_reason`을 함께 NULL로 비워 "거절 취소하고 재진행"을 겸함
  - 회수확인→최종승인 순서는 DB 레벨 제약이 없어(CHECK 없음) 앱 코드(`finalizeReturnApproval`)에서 `return_received_at` 존재 여부를 직접 가드
- **구현**: `getSellerReturnRequests`(목록 조회, `order_items!inner(orders!inner(...))` dot-path 필터로 판매자 소유 반품 신청만 필터), `approveReturnStage1`/`rejectReturn`/`confirmReturnReceived`/`finalizeReturnApproval`(액션별 mutation, 공통 소유권 가드 재사용), `/orders/returns` 화면(컬럼 조합으로 진행 단계 배지 계산, 거절은 기존 판매자승인 반려화면의 `RejectDialog`(Dialog+Textarea) 패턴 재사용)
- kend 소유 영역(Toss 호출, 환불 계산, 재고복원, `refunded_at`)은 손대지 않음. 반품기간 재검증도 kend가 신청 시점에 이미 처리해 불필요
- `database.types.ts`를 최신 스키마로 재생성해 함께 반영(로컬이 8/7 시점에 정체돼 있던 걸 이번에 발견)
- **실사용 테스트는 아직 진행 안 함** — typecheck 통과, dev 서버에서 라우팅 정상 동작(인증 리다이렉트 확인)까지만 확인. 실제 판매자 계정으로 4단계 전체 플로우(1차승인→회수확인→최종승인, 거절→재진행 포함) 클릭 테스트가 **다음 작업 최우선 순위**

---

## 2026-08-07

### [KEND-SELLER] 플랫폼 조건부 무료배송 admin 설정 화면 (Phase 2.5-5)

- **`platform_settings` 테이블 추가** (싱글턴): `free_shipping_threshold`(기본값 0=off) — 장바구니 총액이 이 값 이상이면 판매자 배송비 정책과 무관하게 플랫폼이 배송비 부담
- **admin 설정 화면** (`/system/settings`, `administrator` 전용): 임계값 조회/수정 폼, 네비게이션 "System" 메뉴에 "Platform Settings" 추가
- kend이 이어서 `createOrder`에 실제 판정 로직 연동 완료: 상품금액 합계가 임계값 이상이면 판매자 자체조건 충족 여부와 무관하게 배송비 면제하되, **판매자 자체조건은 미달인데 플랫폼이 대신 면제한 경우만** `order_items.shipping_fee_bearer = 'PLATFORM'`으로 기록(Phase 3.5 정산 계산 입력값). 판매자 자체조건으로 원래 무료였던 건은 `SELLER` 유지. kend 측 DB 시뮬레이션 3케이스로 검증 완료
- 실사용 흐름 종단 테스트(admin이 실제 값 설정 → 실주문 생성 → PLATFORM 기록 확인)는 아직 진행 안 함 — 현재 `platform_settings`에 row가 없어 사실상 off 상태

---

## 2026-08-06

### [KEND-SELLER] Phase 2.5 착수 준비 — confirmed_at 기록 + return_window_days 스킵

- **`orders.confirmed_at` 기록** (`updateOrderStatus`): 접수확인(`confirmed`) 전이 시에만 기록, 이후 상태전이에서는 건드리지 않음. kend의 발송 SLA cron(확인 후 3일 내 미발송 시 자동취소)이 이 값을 기산점으로 사용
- **kend Phase 2.5 스키마 확장 반영** (`db:typegen`): `delivery_items.reason`(반품/교환 사유), `order_items.shipping_fee_bearer`(배송비 부담주체), `deliveries.status`에 `returning`(반송중) 추가 — 전부 kend 소유 스키마, seller는 타입만 반영
- **`product_returns.return_window_days` 필드 추가 요청 철회**: 상품별/판매자별 반품기간 차등 니즈가 아직 없어 kend이 법정기간(단순변심 7일/하자·오배송 30일)을 상수로 하드코딩하는 것으로 정리. 착수 전 확인 과정에서 불필요한 스키마 변경을 미리 걸러냄
- 다음: 플랫폼 조건부 배송비 admin 화면, RTS/장기미수령 기간기반 플래깅(`sync-tracking` 수정) — kend-seller 단독 진행 가능한 Phase 2.5 병렬 작업

---

## 2026-08-04

### [KEND-SELLER] 재고 배지(품절/재고부족) 추가 + 취소 주문 노출 버그 수정 (P2-4 착수)

- **품절/재고부족 배지** (`product-list-page.tsx`): 재고수량 컬럼에 `total_stock === 0`이면 품절, `0 < total_stock ≤ LOW_STOCK_THRESHOLD(10)`이면 재고부족 배지 표시. `status` 필드가 아닌 `total_stock` 값을 직접 계산해 판단 — 재고 0 도달 시 자동으로 상태를 갱신해주는 주체가 아직 없어, 별도 동기화 없이 항상 정확한 값을 보여주기 위함
- **버그 수정 — 취소된 주문이 판매자 목록/상세에서 사라짐**: kend에 새로 배포된 주문취소 트리거(`handle_order_cancelled`)가 `orders.status` 취소 시 `order_groups.status`도 함께 `cancelled`로 바꾸면서, "결제완료(paid/partially_refunded)만 노출"하던 화이트리스트 필터(`orders/queries.ts`)에 걸려 조회 자체가 안 되던 문제. "결제 미완료(payment_in_progress/payment_pending/failed)만 제외"하는 블랙리스트 방식으로 전환해 해결
  - kend 트리거 정의를 교차 확인한 결과, 다중 판매자 order_group(그룹 내 판매자 2인 이상 섞인 케이스, 실데이터 기준 11개 중 2개 존재)에서도 "그룹 내 모든 orders가 cancelled일 때만" 그룹 상태를 바꾸도록 이미 안전하게 처리돼 있음을 확인 — 별도 수정 불필요
- **dev 서버 포트 5174로 고정**: kend와 동일한 Vite 기본 포트(5173) 사용으로 동시 실행 시 충돌하던 문제 해결
- **재고관리 화면 스코프 확정**: `navigation.tsx`에 "Stocks Keeping"(`/products/stocks-keeping`) 메뉴가 기획 초기부터 있었으나 라우트·페이지 구현이 없던 죽은 링크였음을 확인. SKU별 재고 조회+수정 화면으로 정식 착수 예정(다음 작업). 차감/복구 트랜잭션(주문생성·취소 시)은 kend이 DB 트랜잭션으로 담당하기로 R&R 합의, kend-seller는 배지·조회/수정 화면만 담당
- (참고) 조사 중 상품 등록 후 **수정 기능 자체가 없음**(재고뿐 아니라 이름·가격 등 전체)을 확인 — 별도 이슈로 기록만 해둠

---

## 2026-07-24

### [KEND-SELLER] 배송 처리(스마트택배 연동) 추가 (P2-3)

- **배송 처리 UI** (`order-detail-page.tsx`): `배송준비중` 상태에서 배송사 선택 + 송장번호 입력 폼 노출. 제출 시 `markOrderShipped`(`orders/mutations.ts`)가 `deliveries`(courier/tracking_number/shipped_at)와 `orders.status`를 `shipped`로 갱신. 이 시점엔 스마트택배 API를 호출하지 않고 DB만 기록 — 이후 스케줄러가 처리
- **아키텍처 결정 — 실시간 조회 대신 스케줄러 폴링**: 스마트택배는 조회 건수가 아니라 **동일 운송장번호 최초 조회 기준**으로 과금(재조회는 하루 10~20건까지 무료)되는 구조라, 사용자가 화면에 들어올 때마다 온디맨드로 부르는 대신 백그라운드 스케줄러가 주기적으로 갱신하고 kend/kend-seller는 캐시된 DB 값만 읽는 방식으로 설계
- **스케줄러는 Vercel Cron이 아닌 Supabase(pg_cron)로 구현**: Vercel Hobby 플랜은 크론 실행이 하루 1회로 제한돼 있어, 플랜에 무관하게 원하는 주기로 스케줄링 가능한 Supabase `pg_cron`+`pg_net` 조합을 택함
- **`supabase/functions/sync-tracking`**: `deliveries.status`가 `shipped`/`in_transit`인 건을 스마트택배 API(`trackingInfo`)로 조회 → `complete: true`면 `delivered`로, 아니면 `in_transit`으로 갱신하고 `tracking_synced_at` 기록. 배송완료된 건은 다음 폴링 대상에서 자연히 제외되어 별도 중단 로직 불필요
- **`courier_company` enum ↔ 스마트택배 `t_code` 매핑 확정** (`orders/constrants.ts`): 공식 `companylist` API 응답으로 10개사 코드 실측 확인 후 반영 (추측 코드 사용 시 오조회 위험이 있어 실제 응답으로 검증)
- **`deliveries.tracking_synced_at` 컬럼**: 스키마 소유가 kend 레포라 kend 쪽에서 마이그레이션 진행, 이 레포는 `db:typegen`으로 반영만
- **pg_cron 스케줄은 하루 1회**: 배포 초기엔 실사용 트래픽이 없어 촘촘한 폴링이 불필요 — 개발 중 확인은 크론 주기를 바꾸는 대신 Edge Function을 수동 invoke하는 방식으로 진행
- **EXT-4(스마트택배 API)는 무료 등급으로 신청**: 무료 키는 1개월 유효, 만료 전 재신청하면 계속 무료 사용 가능(재신청마다 키 값 갱신) — 실제 운영 배포 시점에 유료로 전환 예정
- 실제 CJ대한통운 배송건 2건으로 화면 입력 → DB 저장(`shipped`) → 스케줄러 수동 실행 → 스마트택배 응답 반영(`delivered`, 동기화 시각 기록)까지 종단 테스트 완료

---

## 2026-07-22

### [KEND-SELLER] 판매자 주문 관리 화면 추가 (P2-2)

- **`orders/queries.ts`**: `getSellerOrders`(목록), `getSellerOrderDetail`(상세), `getNewOrderCount`(신규 배지). `orders.status`만 보면 결제 승인 전에 이미 `pending`으로 insert된 뒤 결제 실패해도 정리 안 되는 "유령 주문"이 섞여 보이는 문제가 있어, `order_groups.status`(`paid`/`partially_refunded`)를 반드시 조인 필터하도록 설계
- **`orders/mutations.ts`**: `updateOrderStatus` — 화이트리스트(`pending→confirmed/cancelled`, `confirmed→preparing/cancelled`, `preparing→cancelled`) 기반 상태 전이 검증. `shipped`/`delivered` 전환은 송장입력과 함께 배송 처리(P2-3)에서 다룰 예정이라 이번 스코프 제외. 취소는 `orders.status`만 변경, 실제 환불은 스코프 밖(관리자/CS 처리)
- **주문 목록 화면** (`/orders/list`): 상태필터 + 주문번호/수령인 검색, 신규주문 배지, 체크박스 다중선택 + 일괄 상태변경(혼합 상태 선택 시 경고), 페이지네이션
- **주문 상세 화면** (`/orders/:orderNumber`): 수령인/배송지/상품목록/결제정보 표시 + 화이트리스트 기준 다음 상태 버튼
- **버그 수정 — 키워드 검색 500 에러**: PostgREST가 부모 테이블(`orders`)과 조인 테이블(`order_groups`) 컬럼을 하나의 `.or()`에 섞는 걸 지원하지 않아 발생. 수령인명은 먼저 `order_groups`에서 `order_group_id` 목록을 조회한 뒤, `orders` 테이블 컬럼끼리만 `.or()`로 재구성하도록 수정
- 검색창에서 Enter 키 입력 시 검색 버튼과 동일하게 동작하도록 추가
- 실제 계정으로 목록/필터/검색/상세조회/상태전이/전이차단/취소/신규배지 시나리오 테스트 완료 (대량 일괄처리는 테스트 데이터 부족으로 보류)

---

## 2026-07-13

### [KEND-SELLER] 판매자 업체 등록 승인(approval) flow 추가 (P2-1)

- **`admin_sellers`에 상태 컬럼 추가**: `status`(PENDING/APPROVED/REJECTED, 기본값 PENDING) + `rejection_reason`. 기존엔 등록 즉시 정식 판매자로 취급되던 구조였음 (마이그레이션 0008, `seller_information_view` 재생성 포함)
- **승인 게이트**: `root.tsx` 루트 로더에서 seller role인데 미승인 상태(`status !== APPROVED`)면 `/seller/information/submit` 외 모든 경로를 서버에서 강제 리다이렉트. 기존의 "안내만 하고 막지 않던" alert 방식 제거
- **판매자 정보 화면 상태별 분기**: 미등록→등록폼 / 대기중→승인 대기 안내(제출 정보 읽기전용) / 반려→반려 사유 노출 + 재제출폼(재제출 시 상태 PENDING으로 리셋) / 승인완료→기존 관리 화면(로고/해시태그 등)
- **관리자 승인 화면 신규** (`/system/sellers`, 기존 `admin-layout` 재사용): 판매자 목록 + 승인/반려 액션. 승인은 앱 기존 `useAlert` 확인 팝업 재사용, 반려는 `Dialog`+`Textarea`로 사유 입력받아 처리
- **전역 로그아웃 버튼 추가**: `/auth/logout` 리소스 라우트(GET/POST 모두 처리) + `Navigation` 우측 상단 배치 — 기존엔 앱 전체에 로그아웃 수단이 없었음
- **부수 버그 수정**: `Seller` 타입의 `id`/`domain_id`가 실제로는 UUID인데 `number`로 잘못 선언돼있던 것 수정, `Alert` 컴포넌트의 `AlertDialogCancel`에 `onClick` 미연결로 취소 버튼이 동작 안 하던 버그 수정
- 로컬에서 가입→대기→승인, 가입→대기→반려→재제출→대기→승인 전체 플로우 실제 동작 확인 완료
- 후속 UX 항목(로그인 상태 영역, 대기화면 문의처, 반려 시나리오 보완)은 후순위로 [todo/seller-approval-ux-followups.md](todo/seller-approval-ux-followups.md)에 별도 기록

---

## 2026-03-03

### [KEND-SELLER] 판매자 스토어 배너 관리 기능 추가

- **`seller_banners` 테이블 추가**: 배너 제목(`title`, 관리자 식별용), 이미지 URL, 표시 순서(`display_order`), 활성 여부(`is_active`) 컬럼 구성
- **배너 이미지 Storage 연동**: 기존 `sellers` 버킷 재사용, `{seller_code}/banners/banner_{timestamp}.{ext}` 경로로 업로드
- **배너 등록 폼**: 이미지 선택 시 로컬 미리보기(7:3 비율) 표시 → 관리용 제목 입력 → 등록 버튼으로 저장 (최대 5개)
- **배너 목록 관리**: ↑↓ 버튼으로 인접 배너 순서 swap, 활성/비활성 토글, 삭제 기능
- **라우트 추가**: `/seller/banners` (목록/등록 페이지), `/seller/banners/post` (CRUD action)
- **네비게이션 메뉴 추가**: Seller Information 하위에 "Store Banners" 항목 추가

---

## 2026-02-04

### [KEND-SELLER] 판매자 대표이미지(로고) & 해시태그 기능 추가

- **해시태그 마스터 테이블 (`hashtags`)**: 플랫폼 공통 해시태그 테이블 추가. 상품/판매자 등 여러 도메인에서 공유하여 통합 검색에 활용.
- **판매자-해시태그 연결 테이블 (`seller_hashtags`)**: 판매자별 해시태그 연결. 복합 unique 제약조건 적용.
- **판매자 로고 업로드**: Supabase Storage `sellers` 버킷에 `{seller_code}/logo` 경로로 직접 업로드. DB에 URL을 저장하지 않고, 경로 규칙으로 URL을 도출.
- **판매자 정보 관리 화면 확장**: 기존 판매자 정보 입력 페이지를 확장하여, 판매자 등록 후에는 로고 업로드 + 해시태그 관리 화면으로 전환.
