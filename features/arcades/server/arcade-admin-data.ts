import "server-only";

import { requireAdmin } from "@/lib/admin";
import { adminPageArgs } from "@/lib/admin/page";
import db from "@/lib/db";

/** 관리자 오락실 편집 목록이며 공개 페이지가 읽는 기체, 영업시간, 공개 정보를 담습니다(화면에서 옮겼습니다). */
export async function listAdminArcades(page = 1) {
    await requireAdmin();
    const [arcades, total] = await Promise.all([
        listAdminArcadePage(page),
        db.arcade.count(),
    ]);
    return { arcades, total };
}

function listAdminArcadePage(page: number) {
    return db.arcade.findMany({
        ...adminPageArgs(page),
        include: {
            _count: { select: { users: true } },
            // 공개 페이지가 읽는 기체와 영업시간을 그대로 편집합니다.
            cabinets: {
                where: { isActive: true },
                orderBy: { position: "asc" },
                select: {
                    id: true,
                    label: true,
                    note: true,
                    conditionNote: true,
                    tags: true,
                    keyWeight: true,
                    screenLag: true,
                    soundVolume: true,
                    featureNote: true,
                    cameraNote: true,
                    availability: true,
                    condition: true,
                    position: true,
                    verifiedAt: true,
                },
            },
            publicDetails: {
                select: {
                    hours: true,
                    administrativeArea: true,
                    addressLines: true,
                    phone: true,
                    website: true,
                    creditLabel: true,
                    facilities: true,
                },
            },
            // 공개 상세 맨 위 사진은 자리(slot) 순서가 공개 순서입니다.
            publicPhotos: {
                orderBy: { slot: "asc" },
                select: { id: true, url: true, alt: true },
            },
        },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
}
