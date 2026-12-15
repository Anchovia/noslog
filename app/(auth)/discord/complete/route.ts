import type { NextRequest } from "next/server";

import { completeDiscordOAuth } from "@/features/auth/server/discord-complete-service";

export async function GET(request: NextRequest) {
    return completeDiscordOAuth(request);
}
