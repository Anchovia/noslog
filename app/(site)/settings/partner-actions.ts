"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { disconnectMusecat } from "@/features/musecat/server/musecat-connection-service";
import {
    revokeGrantByUser,
    updateSharedItems,
} from "@/features/partner/server/oauth-grant-service";
import {
    dispatchPartnerOutbox,
    PARTNER_SHARE_ITEMS,
} from "@/features/partner/server/partner-outbox";
import { MUSECAT_OAUTH_CLIENT_ID } from "@/features/partner/server/partner-settings-data";
import getSession from "@/lib/session";
import { claimUploadTokenQuota } from "@/lib/upload-rate-limit";

/** 아직 형식을 맞추기 전이라 저장하지 않는 항목입니다. */
const UNAVAILABLE = ["song_records"];

/** 보낼 항목을 바꿉니다. 줄었으면 뮤즈캣 캐시 무효화를 같은 트랜잭션에서 outbox에 넣고, 응답 뒤 바로 한 번 보냅니다. */
export async function updateMusecatSharedItems(items: string[]) {
    const session = await getSession();
    if (!session.id) return { ok: false as const };
    // 항목을 줄일 때마다 파트너 알림을 보내므로 설정 저장과 같은 한도로 셉니다.
    if (!(await claimUploadTokenQuota(session.id, "settings-save")).allowed)
        return { ok: false as const };
    const next = PARTNER_SHARE_ITEMS.filter(
        (item) => items.includes(item) && !UNAVAILABLE.includes(item)
    );
    const saved = await updateSharedItems(
        session.id,
        MUSECAT_OAUTH_CLIENT_ID,
        next
    );
    if (!saved) return { ok: false as const };
    after(() => dispatchPartnerOutbox().catch(() => null));
    revalidatePath("/settings");
    return { ok: true as const };
}

/** 뮤즈캣과의 연결을 모두 끊습니다. B(기록 읽기)와 A(내 뮤즈캣 계정) 둘 다 끊고, NosLog 쪽은 바로 막습니다. */
export async function disconnectMusecatAll() {
    const session = await getSession();
    if (!session.id) return { ok: false as const };
    // 끊을 때마다 파트너 알림 줄이 생기므로 설정 저장과 같은 한도로 셉니다.
    if (!(await claimUploadTokenQuota(session.id, "settings-save")).allowed)
        return { ok: false as const };
    await revokeGrantByUser(session.id, MUSECAT_OAUTH_CLIENT_ID);
    await disconnectMusecat(session.id);
    after(() => dispatchPartnerOutbox().catch(() => null));
    revalidatePath("/settings");
    return { ok: true as const };
}
