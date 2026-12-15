import type { NextRequest } from "next/server";

import { createProfileShareImageResponse } from "@/features/profile/server/profile-card-service";

export const dynamic = "force-dynamic";

// 프로필 공유 이미지(og:image)는 공개 프로필의 Basic 카드이고 점수 비공개면 404입니다.
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return createProfileShareImageResponse(request, (await params).id);
}
