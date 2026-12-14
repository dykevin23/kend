import {
  type RouteConfig,
  index,
  layout,
  prefix,
  route,
} from "@react-router/dev/routes";

export default [
  index("common/pages/home-page.tsx"),
  ...prefix("stores", [
    index("features/stores/pages/stores-page.tsx"),
    route("/:storeId", "features/stores/pages/store-page.tsx"),
  ]),
  ...prefix("products", [
    route("/:productId", "features/products/pages/product-page.tsx"),
  ]),
  ...prefix("children", [
    layout("features/children/layouts/children-overview-layout.tsx", [
      index("features/children/pages/children-index-page.tsx"),
      route("/:childId", "features/children/pages/children-page.tsx"),
    ]),
    route("/submit", "features/children/pages/submit-child-page.tsx"),
    route("/:childId/edit", "features/children/pages/edit-child-page.tsx"),
    route("/:childId/growth", "features/children/pages/growth-detail-page.tsx"),
  ]),
  ...prefix("likes", [index("features/likes/pages/likes-page.tsx")]),
  ...prefix("carts", [index("features/carts/pages/shopping-cart-page.tsx")]),
  ...prefix("search", [index("features/search/pages/search-page.tsx")]),
  ...prefix("users", [
    route("/addresses", "features/users/pages/address-action.ts"),
    route("/addresses/reverse-geocode", "features/users/pages/reverse-geocode-action.ts"),
  ]),
  ...prefix("myPage", [
    index("features/users/pages/my-page.tsx"),
    route("/addresses", "features/users/pages/addresses-page.tsx"),
    route("/profile/edit", "features/users/pages/edit-profile-page.tsx"),
    route("/recent-products", "features/users/pages/recent-products-page.tsx"),
    route("/notifications", "features/users/pages/notifications-page.tsx"),
    route("/notices", "features/users/pages/notices-page.tsx"),
    route("/inquiries", "features/inquiries/pages/inquiries-list-page.tsx"),
    route("/inquiries/new", "features/inquiries/pages/inquiry-new-page.tsx"),
    route("/inquiries/:inquiryId", "features/inquiries/pages/inquiry-detail-page.tsx"),
    route("/support", "features/users/pages/support-page.tsx"),
    route("/reviews", "features/reviews/pages/my-reviews-page.tsx"),
    route("/reviews/action", "features/reviews/pages/review-action.ts"),
    route("/blocks", "features/users/pages/blocked-users-page.tsx"),
    route("/terms", "features/legal/pages/legal-document-page.tsx", { id: "my-terms" }),
    route("/privacy", "features/legal/pages/legal-document-page.tsx", { id: "my-privacy" }),
    route("/refund-policy", "features/legal/pages/legal-document-page.tsx", { id: "my-refund-policy" }),
  ]),
  route("/notifications", "features/notifications/pages/notifications-page.tsx"),
  ...prefix("orders", [
    index("features/orders/pages/orders-page.tsx"),
    route("/action", "features/orders/pages/order-action.ts"),
    route("/complete/:orderNumber", "features/orders/pages/order-complete-page.tsx"),
    route("/:orderGroupId", "features/orders/pages/order-detail-page.tsx"),
  ]),
  ...prefix("payments", [
    route("/success", "features/payments/pages/payment-success-page.tsx"),
    route("/fail", "features/payments/pages/payment-fail-page.tsx"),
  ]),
  ...prefix("api/cron", [
    route("/process-refunds", "features/orders/pages/process-refunds-cron.ts"),
    // 옛 주소 — 운영 DB 트리거·크론을 새 주소로 바꾸기 전까지 유지 (같은 처리)
    route("/process-returns", "features/orders/pages/process-refunds-cron.ts", {
      id: "cron-process-returns-legacy",
    }),
  ]),
  // 약관·처리방침은 DB 버전 관리 (2026-12) — 공개·마이페이지 모두 같은 화면
  route("/terms", "features/legal/pages/legal-document-page.tsx", { id: "public-terms" }),
  route("/privacy", "features/legal/pages/legal-document-page.tsx", { id: "public-privacy" }),
  route("/refund-policy", "features/legal/pages/legal-document-page.tsx", { id: "public-refund-policy" }),
  route("/marketing", "features/legal/pages/legal-document-page.tsx", { id: "public-marketing" }),
  route("/intro", "common/pages/intro-page.tsx"),
  route("/support", "common/pages/support-page.tsx"),
  ...prefix("auth", [
    route("/login", "features/auth/pages/login-page.tsx"),
    route("/consent", "features/legal/pages/consent-page.tsx"),
    route("/join", "features/auth/pages/join-page.tsx"),
    route("/find-password", "features/auth/pages/find-password-page.tsx"),
    route("/reset-password", "features/auth/pages/reset-password-page.tsx"),
    ...prefix("/social/:provider", [
      route("/start", "features/auth/pages/social-start-page.tsx"),
      route("/complete", "features/auth/pages/social-complete-page.tsx"),
    ]),
    ...prefix("/naver", [
      route("/start", "features/auth/pages/naver-start-page.tsx"),
      route("/complete", "features/auth/pages/naver-complete-page.tsx"),
      route("/callback", "features/auth/pages/naver-callback-page.tsx"),
    ]),
  ]),
] satisfies RouteConfig;
