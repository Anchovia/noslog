import "server-only";

import { getProfileRating } from "@/features/profile/server/profile-plays-service";
import db from "@/lib/db";

// 관측값은 이번 가져오기에 속하고, 추정한 과거 플레이 날짜에 붙이지 않습니다.
export async function recordProfileRatings(userId: number, syncId: number) {
    const observedAt = new Date();
    const modes = ["basic", "recital"] as const;
    const results = await Promise.all(
        modes.map((mode) => getProfileRating(userId, mode))
    );
    const rows = results.flatMap((result, index) =>
        result
            ? [
                  {
                      userId: userId,
                      syncId: syncId,
                      mode: modes[index],
                      rating: result.rating,
                      observedAt: observedAt,
                  },
              ]
            : []
    );
    if (rows.length)
        await db.userRatingHistory.createMany({
            data: rows,
            skipDuplicates: true,
        });
}
