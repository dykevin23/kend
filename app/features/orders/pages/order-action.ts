import { trackServer } from "~/lib/analytics.server";
import { makeSSRClient } from "~/supa-client";
import { makeAdminClient } from "~/lib/supa-admin.server";
import { createOrder, confirmPurchase, requestReturn } from "~/features/orders/mutations";
import type { ReturnReasonType } from "~/features/orders/types";
import { cancelOrdersByBuyer } from "~/features/orders/mutations.server";
import { actionErrorResponse } from "~/lib/error-handler";
import type { Route } from "./+types/order-action";
import type { OrderItem, SellerOrderGroup } from "~/features/orders/types";
import type { UserAddress } from "~/features/users/queries";

/**
 * POST: 주문 생성
 */
export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const formData = await request.formData();

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return { success: false, error: "로그인이 필요합니다." };
  }

  const intent = formData.get("intent") as string;

  // 주문·결제 상태 쓰기는 서버 권한으로만 (구매자 권한엔 주문 테이블 쓰기를 열지 않는다 — RLS 부록 A 원칙 1).
  // 아래 함수들은 모두 user.id로 본인 주문인지 먼저 확인한다.
  const db = makeAdminClient();

  if (intent === "create") {
    try {
      const addressJson = formData.get("address") as string;
      const sellerGroupsJson = formData.get("sellerGroups") as string;
      const itemsJson = formData.get("items") as string;
      const deliveryMessage = (formData.get("deliveryMessage") as string) || null;

      const address: UserAddress = JSON.parse(addressJson);
      const sellerGroups: SellerOrderGroup[] = JSON.parse(sellerGroupsJson);
      const items: OrderItem[] = JSON.parse(itemsJson);

      const result = await createOrder(db, {
        userId: user.id,
        address,
        sellerGroups,
        items,
        deliveryMessage,
      });

      // 결제 시작 (주문 생성 직후 Toss 결제창으로 이동) — 금액은 상품 금액 합(배송비 제외)
      trackServer(request, user.id, "checkout_started", {
        order_group_id: result.orderGroupId,
        item_count: items.reduce((sum, item) => sum + item.quantity, 0),
        items_amount: items.reduce((sum, item) => sum + item.sku.salePrice * item.quantity, 0),
      });

      return {
        success: true,
        orderGroupId: result.orderGroupId,
        orderNumber: result.orderNumber,
      };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  if (intent === "cancel") {
    try {
      const orderGroupId = formData.get("orderGroupId") as string;
      const cancelReason =
        (formData.get("cancelReason") as string) || "구매자 주문 취소";

      if (!orderGroupId) {
        return { success: false, error: "주문 정보가 없습니다." };
      }

      // 판매자 주문 단위 취소 (#33) — orderId가 있으면 그 판매자 주문만, 없으면 남은 주문 전부
      const orderId = formData.get("orderId") as string | null;
      const result = await cancelOrdersByBuyer(db, {
        userId: user.id,
        orderGroupId,
        orderIds: orderId ? [orderId] : undefined,
        cancelReason,
      });
      trackServer(request, user.id, "order_cancelled", {
        order_group_id: result.orderGroupId,
        scope: orderId ? "seller_order" : "all_remaining",
        order_count: result.cancelledOrderIds.length,
      });

      return {
        success: true,
        orderGroupId: result.orderGroupId,
        orderNumber: result.orderNumber,
      };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  if (intent === "confirmPurchase") {
    try {
      const deliveryItemId = formData.get("deliveryItemId") as string;

      if (!deliveryItemId) {
        return { success: false, error: "상품 정보가 없습니다." };
      }

      const result = await confirmPurchase(db, { userId: user.id, deliveryItemId });
      trackServer(request, user.id, "purchase_confirmed", { count: 1 });

      return { success: true, deliveryItemId: result.deliveryItemId };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  if (intent === "confirmPurchaseBulk") {
    try {
      const deliveryItemIds = formData.getAll("deliveryItemId") as string[];

      if (deliveryItemIds.length === 0) {
        return { success: false, error: "상품 정보가 없습니다." };
      }

      for (const deliveryItemId of deliveryItemIds) {
        await confirmPurchase(db, { userId: user.id, deliveryItemId });
      }
      trackServer(request, user.id, "purchase_confirmed", { count: deliveryItemIds.length });

      return { success: true, deliveryItemIds };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  if (intent === "requestReturn") {
    try {
      const deliveryItemId = formData.get("deliveryItemId") as string;
      const reason = formData.get("reason") as ReturnReasonType;

      if (!deliveryItemId || !reason) {
        return { success: false, error: "반품 신청 정보가 부족합니다." };
      }

      const result = await requestReturn(db, {
        userId: user.id,
        deliveryItemId,
        reason,
      });
      trackServer(request, user.id, "return_requested", { reason });

      return { success: true, deliveryItemId: result.deliveryItemId };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  return { success: false, error: "잘못된 요청입니다." };
};
