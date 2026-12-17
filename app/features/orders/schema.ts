import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "../users/schema";

// ============================================================
// 외부 테이블 참조 (KEND-SELLER에서 관리하는 테이블)
// ============================================================

const products = pgTable("products", {
  id: uuid().primaryKey(),
});

const productStockKeepings = pgTable("product_stock_keepings", {
  id: uuid().primaryKey(),
});

const adminSellers = pgTable("admin_sellers", {
  id: uuid().primaryKey(),
});

// ============================================================
// Enum 정의
// ============================================================

/**
 * 주문 그룹 상태 (결제 단위)
 * - payment_in_progress: 결제 진행중 (PG사 연동 중, 비노출)
 * - payment_pending: 결제 대기 (무통장입금, 노출)
 * - paid: 결제 완료 (노출)
 * - partially_refunded: 부분 환불 (노출)
 * - refunded: 전액 환불 (노출)
 * - cancelled: 취소 (노출)
 * - failed: 결제 실패 (비노출, 배치 처리용)
 */
export const orderGroupStatus = pgEnum("order_group_status", [
  "payment_in_progress",
  "payment_pending",
  "paid",
  "partially_refunded",
  "refunded",
  "cancelled",
  "failed",
]);

/**
 * 결제 방식
 * - bank_transfer: 무통장입금 (계좌이체)
 * - credit_card: 신용카드
 * - mobile_payment: 휴대폰 결제
 * - easy_pay: 간편결제 (카카오페이, 네이버페이, 토스 등)
 * - virtual_account: 가상계좌
 */
export const paymentMethodType = pgEnum("payment_method_type", [
  "bank_transfer",
  "credit_card",
  "mobile_payment",
  "easy_pay",
  "virtual_account",
]);

/**
 * 주문 상태 (판매자별)
 * - pending: 주문 접수
 * - confirmed: 주문 확인 (판매자)
 * - preparing: 상품 준비중
 * - shipped: 발송 완료
 * - delivered: 배송 완료
 * - cancelled: 취소
 */
export const orderStatus = pgEnum("order_status", [
  "pending",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
]);

/**
 * 배송 상태
 * - pending: 배송 대기
 * - preparing: 상품 준비중
 * - shipped: 발송됨
 * - in_transit: 배송중
 * - delivered: 배송 완료
 * - returning: 반송중/반송확인됨 (장기미수령·수취거절 등, Phase 2.5 배송예외 처리용)
 */
export const deliveryStatus = pgEnum("delivery_status", [
  "pending",
  "preparing",
  "shipped",
  "in_transit",
  "delivered",
  "returning",
]);

/**
 * 배송 아이템 상태
 * - normal: 정상
 * - cancelled: 취소됨
 * - return_requested: 반품 요청
 * - returned: 반품 완료
 * - exchange_requested: 교환 요청
 * - exchanged: 교환 완료
 */
export const deliveryItemStatus = pgEnum("delivery_item_status", [
  "normal",
  "cancelled",
  "return_requested",
  "returned",
  "exchange_requested",
  "exchanged",
]);

/**
 * 주문 취소 주체 (2026-12 — 판매자 취소·SLA 자동취소 환불 누락 수정)
 * - BUYER: 구매자 취소 (kend, 환불 후 상태 전환)
 * - SELLER: 판매자 취소 (kend-seller, 상태만 바꾸고 환불은 kend가 트리거로 처리)
 * - SYSTEM: SLA 자동취소 (expire_unconfirmed_orders / expire_unshipped_orders)
 */
export const orderCancelledBy = pgEnum("order_cancelled_by", [
  "BUYER",
  "SELLER",
  "SYSTEM",
]);

/**
 * 반품/교환 사유 (Phase 2.5)
 * - CHANGE_OF_MIND: 단순변심 (반품배송비 구매자 부담)
 * - DEFECT: 상품하자 (반품배송비 판매자 부담)
 * - WRONG_ITEM: 오배송 (판매자 부담)
 * - DAMAGED: 배송중 파손 (판매자 부담)
 * - LOST: 배송중 분실 (판매자 부담)
 */
export const returnReasonType = pgEnum("return_reason_type", [
  "CHANGE_OF_MIND",
  "DEFECT",
  "WRONG_ITEM",
  "DAMAGED",
  "LOST",
]);

/**
 * 배송비 타입
 * - FREE: 무료배송
 * - PAID: 유료 (선결제)
 * - COD: 착불
 * - CONDITIONAL: 조건부 무료
 */
export const shippingFeeType = pgEnum("shipping_fee_type", [
  "FREE",
  "PAID",
  "COD",
  "CONDITIONAL",
]);

/**
 * 배송비 부담 주체 (Phase 2.5, 플랫폼 조건부 무료배송)
 * - SELLER: 판매자 자신의 조건부무료 정책으로 무료가 된 경우
 * - PLATFORM: 판매자 조건은 미충족이나 플랫폼 프로모션으로 무료가 된 경우 (정산 시 플랫폼이 흡수)
 */
export const shippingFeeBearer = pgEnum("shipping_fee_bearer", [
  "SELLER",
  "PLATFORM",
]);

// ============================================================
// 테이블 정의
// ============================================================

/**
 * 주문 그룹(order_groups) 테이블 - 결제/체크아웃 단위
 *
 * 사용자 기준 "한 번의 결제" 단위
 * 여러 판매자의 주문(orders)을 포함할 수 있음
 *
 * id                      주문 그룹 ID (PK)
 * user_id                 사용자 ID (FK → profiles)
 * order_number            주문번호 (고객용, 예: ORD-20250128-A1B2C)
 * status                  상태
 * total_product_amount    상품 금액 합계
 * total_shipping_fee      배송비 합계
 * total_discount_amount   할인 금액 (쿠폰 등, TBD)
 * total_amount            최종 결제 금액
 * recipient_name          수령인 이름 (스냅샷)
 * recipient_phone         수령인 휴대폰 (스냅샷)
 * zone_code               우편번호 (스냅샷)
 * address                 기본 주소 (스냅샷)
 * address_detail          상세 주소 (스냅샷)
 * payment_method          결제 수단 (TBD)
 * paid_at                 결제 완료 시각 (TBD)
 * created_at              생성일시
 * updated_at              수정일시
 */
export const orderGroups = pgTable("order_groups", {
  id: uuid().primaryKey().defaultRandom(),
  // 탈퇴 시 주문·결제·배송 기록은 남기고 회원 연결만 끊는다 (전자상거래법 거래기록 5년 보관)
  // 받는 사람 정보는 주문 당시 값(recipient_*)으로 따로 저장돼 있음
  user_id: uuid().references(() => profiles.profile_id, { onDelete: "set null" }),
  order_number: text().notNull().unique(),
  status: orderGroupStatus().notNull().default("payment_in_progress"),

  // 금액
  total_product_amount: integer().notNull(),
  total_shipping_fee: integer().notNull(),
  total_discount_amount: integer().notNull().default(0),
  total_amount: integer().notNull(),

  // 배송지 스냅샷
  recipient_name: text().notNull(),
  recipient_phone: text().notNull(),
  zone_code: text().notNull(),
  address: text().notNull(),
  address_detail: text(),

  // 배송 메시지
  delivery_message: text(),

  // 결제 정보
  payment_method: paymentMethodType(),
  payment_key: text(), // TossPayments paymentKey (환불/취소 등 후속 작업용)
  paid_at: timestamp({ withTimezone: true }),

  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("order_groups_user_id_created_at_idx").on(table.user_id, table.created_at.desc()),
  ]
);

/**
 * 결제(payments) 테이블 - TossPayments 결제 상세 정보
 *
 * TossPayments Confirm API 응답 데이터를 저장
 * 환불/취소/정산/고객 문의 시 원본 결제 데이터 참조용
 *
 * id                            결제 ID (PK)
 * order_group_id                주문 그룹 ID (FK → order_groups)
 * payment_key                   TossPayments paymentKey (unique)
 * order_id                      TossPayments orderId (= order_number)
 * method                        결제 수단 (카드, 간편결제, 계좌이체 등)
 * status                        결제 상태 (DONE, CANCELED 등)
 * total_amount                  결제 금액
 * requested_at                  결제 요청 시각
 * approved_at                   결제 승인 시각
 * card_*                        카드 결제 상세 정보
 * easy_pay_*                    간편결제 상세 정보
 * receipt_url                   영수증 URL
 * raw_response                  TossPayments 원본 응답 (JSONB)
 * created_at                    생성일시
 */
export const payments = pgTable("payments", {
  id: uuid().primaryKey().defaultRandom(),
  order_group_id: uuid()
    .notNull()
    .references(() => orderGroups.id, { onDelete: "cascade" }),

  // TossPayments 핵심 필드
  payment_key: text().notNull().unique(),
  order_id: text().notNull(),
  method: text(),
  status: text().notNull(),
  total_amount: integer().notNull(),
  requested_at: timestamp({ withTimezone: true }),
  approved_at: timestamp({ withTimezone: true }),

  // 카드 결제 정보
  card_issuer_code: text(),
  card_acquirer_code: text(),
  card_number: text(),
  card_installment_plan_months: integer(),
  card_approve_no: text(),
  card_type: text(),
  card_owner_type: text(),

  // 간편결제 정보
  easy_pay_provider: text(),
  easy_pay_amount: integer(),
  easy_pay_discount_amount: integer(),

  // 영수증
  receipt_url: text(),

  // 원본 응답 전체 (추후 필요한 데이터 추출용)
  raw_response: jsonb().$type<Record<string, unknown>>(),

  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("payments_order_group_id_idx").on(table.order_group_id),
  ]
);

/**
 * 결제 시도 기록 (2026-12 #11) — 성공·실패·취소(void)를 모두 쌓는다. CS 대응·실패율 분석·수동 처리 대상 찾기용
 * - payments는 승인 성공 건의 상세, 이 테이블은 그 과정의 모든 시도
 * - stage: confirm 승인 요청 / status_check 애매한 실패 뒤 Toss 상태 재조회 / void 승인 후 주문 처리 실패로 전액 취소 / fail_callback 결제창 실패·이탈
 * - result=failed + stage=void 는 돈이 빠졌는데 취소도 못 한 건 → 관리자가 Toss 콘솔에서 직접 취소해야 함 (#9 알림 연결 예정)
 * - 서버(secret 키)만 쓴다. RLS: 관리자만 조회
 */
export const paymentAttemptStage = pgEnum("payment_attempt_stage", [
  "confirm",
  "status_check",
  "void",
  "fail_callback",
]);
export const paymentAttemptResult = pgEnum("payment_attempt_result", ["success", "failed"]);

export const paymentAttempts = pgTable("payment_attempts", {
  id: uuid().primaryKey().defaultRandom(),
  order_group_id: uuid().references(() => orderGroups.id, { onDelete: "set null" }),
  order_number: text().notNull(),
  payment_key: text(),
  amount: integer(),
  stage: paymentAttemptStage().notNull(),
  result: paymentAttemptResult().notNull(),
  error_code: text(),
  error_message: text(),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("payment_attempts_order_group_id_idx").on(table.order_group_id),
  ]
).enableRLS();

/**
 * 주문(orders) 테이블 - 판매자별 주문 단위
 *
 * 판매자 기준 주문 단위, order_group 하위
 *
 * id                주문 ID (PK)
 * order_group_id    주문 그룹 ID (FK → order_groups)
 * seller_id         판매자 ID (FK → profiles)
 * order_number      주문번호 (판매자용, 예: ORD-20250128-A1B2C-01)
 * status            상태
 * product_amount    상품 금액 합계
 * shipping_fee      배송비
 * total_amount      합계
 * seller_name       판매자명 (스냅샷)
 * seller_code       판매자 코드 (스냅샷)
 * confirmed_at      판매자 주문확인(pending→confirmed) 시각 — 발송 SLA 기산점 + 주문상세 타임라인용
 * created_at        생성일시
 * updated_at        수정일시
 */
export const orders = pgTable("orders", {
  id: uuid().primaryKey().defaultRandom(),
  order_group_id: uuid()
    .notNull()
    .references(() => orderGroups.id, { onDelete: "cascade" }),
  seller_id: uuid()
    .notNull()
    .references(() => adminSellers.id),

  order_number: text().notNull().unique(),
  status: orderStatus().notNull().default("pending"),

  // 금액
  product_amount: integer().notNull(),
  shipping_fee: integer().notNull(),
  total_amount: integer().notNull(),

  // 판매자 스냅샷
  seller_name: text().notNull(),
  seller_code: text().notNull(),

  confirmed_at: timestamp({ withTimezone: true }),

  // 취소·환불 (2026-12). status='cancelled'인데 refunded_at이 비어 있고 결제된 묶음이면
  // kend가 이 주문 금액(total_amount)을 Toss로 환불한다 — processCancelledOrderRefunds.
  // 판매자는 cancel_reason만 수정 가능(칼럼 권한), refunded_at·refund_error는 서버만.
  cancelled_by: orderCancelledBy(),
  cancel_reason: text(),
  refunded_at: timestamp({ withTimezone: true }),
  refund_error: text(),

  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("orders_order_group_id_idx").on(table.order_group_id),
    index("orders_seller_id_created_at_idx").on(table.seller_id, table.created_at.desc()),
  ]
);

/**
 * 주문 상품(order_items) 테이블
 *
 * 주문 내 개별 상품, 스냅샷 저장
 *
 * id                            주문 상품 ID (PK)
 * order_id                      주문 ID (FK → orders)
 * sku_id                        SKU ID (FK, nullable - 삭제되어도 주문 데이터 유지)
 * product_id                    상품 ID (FK, nullable - 삭제되어도 주문 데이터 유지)
 * product_name                  상품명 (스냅샷)
 * product_code                  상품 코드 (스냅샷)
 * sku_code                      SKU 코드 (스냅샷)
 * options                       옵션 (스냅샷, 예: {"색상": "검정", "사이즈": "M"})
 * main_image                    대표 이미지 (스냅샷)
 * regular_price                 정가 (스냅샷)
 * sale_price                    판매가 (스냅샷)
 * quantity                      수량
 * subtotal                      소계 (sale_price * quantity)
 * shipping_fee_type             배송비 타입 (스냅샷)
 * base_shipping_fee             기본 배송비 (스냅샷)
 * free_shipping_condition_value 무료배송 조건 금액 (스냅샷)
 * shipping_fee_bearer           배송비 무료 처리 시 부담 주체 (SELLER/PLATFORM, Phase 2.5 정산 입력값)
 * ship_from_region              출고 지역 (스냅샷)
 * created_at                    생성일시
 */
export const orderItems = pgTable("order_items", {
  id: uuid().primaryKey().defaultRandom(),
  order_id: uuid()
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),

  // 원본 참조 (히스토리용)
  sku_id: uuid().references(() => productStockKeepings.id, {
    onDelete: "set null",
  }),
  product_id: uuid().references(() => products.id, { onDelete: "set null" }),

  // 상품 스냅샷
  product_name: text().notNull(),
  product_code: text().notNull(),
  sku_code: text().notNull(),
  options: jsonb().$type<Record<string, string> | null>(),
  main_image: text(),

  // 가격 스냅샷
  regular_price: integer().notNull(),
  sale_price: integer().notNull(),
  quantity: integer().notNull(),
  subtotal: integer().notNull(),

  // 배송 정책 스냅샷
  shipping_fee_type: shippingFeeType().notNull(),
  base_shipping_fee: integer().notNull().default(0),
  free_shipping_condition_value: integer(),
  shipping_fee_bearer: shippingFeeBearer().notNull().default("SELLER"),
  ship_from_region: text(),

  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("order_items_order_id_idx").on(table.order_id),
    index("order_items_product_id_idx").on(table.product_id),
    index("order_items_sku_id_idx").on(table.sku_id),
  ]
);

/**
 * 배송(deliveries) 테이블 - 물류 단위
 *
 * 판매자가 생성/관리하는 배송 단위
 *
 * id               배송 ID (PK)
 * order_id         주문 ID (FK → orders)
 * status           상태
 * courier          택배사
 * tracking_number  송장번호
 * shipping_fee     배송비
 * shipped_at       발송 일시
 * delivered_at     배송 완료 일시
 * tracking_synced_at 스마트택배 API 마지막 조회 시각(캐시 갱신 시각, kend-seller 폴링)
 * created_at       생성일시
 * updated_at       수정일시
 */
export const deliveries = pgTable("deliveries", {
  id: uuid().primaryKey().defaultRandom(),
  order_id: uuid()
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),

  status: deliveryStatus().notNull().default("pending"),

  // 택배 정보
  courier: text(),
  tracking_number: text(),

  // 배송비
  shipping_fee: integer().notNull().default(0),

  // 배송 일시
  shipped_at: timestamp({ withTimezone: true }),
  delivered_at: timestamp({ withTimezone: true }),
  tracking_synced_at: timestamp({ withTimezone: true }),

  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("deliveries_order_id_idx").on(table.order_id),
  ]
);

/**
 * 배송 상품(delivery_items) 테이블 - 부분취소/교환의 핵심 단위
 *
 * 배송 내 개별 상품
 * 배송이 묶여 있어도 취소/교환/반품은 이 단위로 처리
 *
 * id              배송 상품 ID (PK)
 * delivery_id     배송 ID (FK → deliveries)
 * order_item_id   주문 상품 ID (FK → order_items)
 * quantity        수량 (order_item의 일부만 배송될 수 있음)
 * status              상태 (부분취소/교환 처리용) — status가 'returned'로 바뀌는 순간이
 *                     실제 최종 반품 확정(검수 완료) 시점이며, 환불 크론(processApprovedReturns)이
 *                     이 상태만 감시한다. 그 전 단계(1차승인/회수/거절)는 아래 컬럼으로만 표현하고
 *                     status는 계속 'return_requested'에 머문다 (P2.5-3, 판매자 검수 플로우 반영)
 * reason              반품/교환 사유 (return_requested/exchange_requested 전이 시 세팅)
 * return_approved_at  판매자 1차 승인 시각 — 반품 신청 자체를 받아들이고 반송(회수) 택배
 *                     진행에 동의했다는 뜻. 아직 실물 회수 전이라 환불/재고복원은 하지 않는다
 * return_received_at  반송된 실물을 판매자가 회수 확인한 시각 — 검수를 시작할 수 있는 시점
 * reject_reason       판매자가 (1차 검토 또는 검수) 거절 시 남기는 사유. 상태를 되돌리지 않고
 *                     이 필드만 채운다 — 판매자가 재고려해서 승인 쪽으로 진행하면 다시 NULL로
 *                     비운다. 별도 이력 테이블 없이 "현재 거절 상태인지"만 표현
 * refunded_at         Toss 부분환불 처리 완료 시각 (P2.5-3) — status='returned'인데 이 값이
 *                     NULL이면 판매자가 최종 승인은 했지만 환불 크론이 아직 처리 전이라는 뜻
 * purchase_confirmed_at 구매확정 시각 (수동 또는 배송완료 후 자동) — 원래 orders(주문 단위)
 *                     컬럼이었으나, 한 주문 안에서도 상품별로 반품 진행 여부가 갈릴 수 있어
 *                     상품(delivery_item) 단위로 이전(P2.5-3 후속). 확정 이후 반품/교환 채널이
 *                     닫히고, Phase 3.5 정산 대상 판정 기준이 된다
 * created_at          생성일시
 * updated_at          수정일시
 */
export const deliveryItems = pgTable("delivery_items", {
  id: uuid().primaryKey().defaultRandom(),
  delivery_id: uuid()
    .notNull()
    .references(() => deliveries.id, { onDelete: "cascade" }),
  order_item_id: uuid()
    .notNull()
    .references(() => orderItems.id, { onDelete: "cascade" }),

  quantity: integer().notNull(),
  status: deliveryItemStatus().notNull().default("normal"),
  reason: returnReasonType(),
  return_approved_at: timestamp({ withTimezone: true }),
  return_received_at: timestamp({ withTimezone: true }),
  reject_reason: text(),
  refunded_at: timestamp({ withTimezone: true }),
  purchase_confirmed_at: timestamp({ withTimezone: true }),

  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("delivery_items_delivery_id_idx").on(table.delivery_id),
    index("delivery_items_order_item_id_idx").on(table.order_item_id),
  ]
);
