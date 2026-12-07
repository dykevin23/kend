import { trackServer } from "~/lib/analytics.server";
import { useState } from "react";
import { redirect, useLoaderData } from "react-router";
import Content from "~/common/components/content";
import { Tab, Tabs } from "~/common/components/tabs";
import LikeProductCard from "../components/like-product-card";
import LikeStoreCard from "../components/like-store-card";
import { makeSSRClient } from "~/supa-client";
import { getLikedProducts, getLikedStores } from "../queries";
import { toggleStoreLike } from "../mutations";
import type { Route } from "./+types/likes-page";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return redirect("/auth/login", { headers });
  }

  const [likedProducts, likedStores] = await Promise.all([
    getLikedProducts(client, user.id),
    getLikedStores(client, user.id),
  ]);
  return { likedProducts, likedStores };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client, headers } = makeSSRClient(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return redirect("/auth/login", { headers });
  }

  if (intent === "unlikeStore") {
    const sellerId = formData.get("sellerId") as string;
    const isLiked = await toggleStoreLike(client, user.id, sellerId);
    trackServer(request, user.id, "like_toggled", { target: "store", liked: isLiked });
    return { success: true };
  }

  return { success: false };
};

export default function LikesPage() {
  const { likedProducts, likedStores } = useLoaderData<typeof loader>();
  const [isActiveTab, setIsActiveTab] = useState<string>("product");

  const handleClickTab = (key: string) => () => {
    setIsActiveTab(key);
  };

  return (
    <Content headerPorps={{ title: "좋아요" }}>
      <div className="pb-20">
        <div className="flex w-full items-center">
          <Tabs scrollable>
            <Tab
              title={`제품 ${likedProducts.length}`}
              isActive={isActiveTab === "product"}
              onClick={handleClickTab("product")}
            />
            <Tab
              title={`스토어 ${likedStores.length}`}
              isActive={isActiveTab === "store"}
              onClick={handleClickTab("store")}
            />
          </Tabs>
        </div>

        <div className="flex w-full flex-col items-start">
          {isActiveTab === "product" ? (
            likedProducts.length > 0 ? (
              likedProducts.map((item) => (
                <LikeProductCard key={item.productId} item={item} />
              ))
            ) : (
              <div className="flex w-full py-10 justify-center items-center">
                <span className="text-sm text-gray-500">좋아요한 상품이 없습니다.</span>
              </div>
            )
          ) : likedStores.length > 0 ? (
            likedStores.map((item) => (
              <LikeStoreCard key={item.sellerId} item={item} />
            ))
          ) : (
            <div className="flex w-full py-10 justify-center items-center">
              <span className="text-sm text-gray-500">찜한 스토어가 없습니다.</span>
            </div>
          )}
        </div>
      </div>
    </Content>
  );
}
