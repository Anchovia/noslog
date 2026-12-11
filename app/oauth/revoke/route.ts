import { authenticateOAuthClient } from "@/features/partner/server/oauth-client-service";
import {
    invalidClient,
    oauthError,
    oauthJson,
    readOAuthForm,
} from "@/features/partner/server/oauth-http";
import { revokeOAuthToken } from "@/features/partner/server/oauth-token-service";

export const dynamic = "force-dynamic";

/** RFC 7009에 따라 이 클라이언트의 토큰일 때만 효과가 있고 모르는 토큰에도 200을 돌려줍니다. */
export async function POST(request: Request) {
    const client = await authenticateOAuthClient(
        request.headers.get("authorization")
    );
    if (!client) return invalidClient();
    const form = await readOAuthForm(request);
    const token = form?.get("token");
    if (!token) return oauthError("invalid_request");
    await revokeOAuthToken(client.id, token);
    return oauthJson({});
}
