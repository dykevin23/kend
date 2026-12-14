import { z } from "zod";
import { redirect } from "react-router";
import { makeSSRClient } from "~/supa-client";
import { saveSocialRefreshToken } from "../social-tokens.server";
import { trackAuthCompleted } from "~/lib/analytics.server";
import type { Route } from "./+types/social-complete-page";

const paramsSchema = z.object({
  provider: z.enum(["kakao", "google", "apple"]),
});

export const loader = async ({ params, request }: Route.LoaderArgs) => {
  const { success, data } = paramsSchema.safeParse(params);
  if (!success) return redirect("/auth/login");

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return redirect("/auth/login");

  if (["kakao", "google", "apple"].includes(data.provider)) {
    const { client, headers } = makeSSRClient(request);
    const { data: exchanged, error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw error;

    // Apple: 탈퇴 시 토큰 철회(App Store 5.1.1)를 위해 refresh token 보관
    const appleRefreshToken = exchanged.session?.provider_refresh_token;
    if (data.provider === "apple" && appleRefreshToken && exchanged.user) {
      await saveSocialRefreshToken(exchanged.user.id, "apple", appleRefreshToken);
    }
    trackAuthCompleted(request, exchanged.user, data.provider);
    return redirect("/stores", { headers });
  }
};
