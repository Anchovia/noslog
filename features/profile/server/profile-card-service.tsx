import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import { type NextRequest, NextResponse } from "next/server";

import ProfileCardImage from "@/features/profile/components/profile-card-image";
import { getProfileCountryCode } from "@/features/profile/profile-utils";
import { toCardAvatar } from "@/features/profile/server/profile-card-avatar";
import { getCachedProfileData } from "@/features/profile/server/public-profile-data";
import { getUserProfileTag } from "@/lib/cache-tags";
import {
    isLocale,
    LOCALE_REQUEST_HEADER,
    localizePath,
    resolveLocale,
} from "@/lib/i18n/routing";
import { MAX_IMAGE_SIZE } from "@/lib/image-upload-rules";
import getSession from "@/lib/session";

let fonts:
    | Promise<
          {
              name: string;
              data: ArrayBuffer;
              weight: 400 | 700;
              style: "normal";
          }[]
      >
    | undefined;
function getFonts() {
    fonts ??= Promise.all(
        (
            [
                { file: "Regular", weight: 400 },
                { file: "Bold", weight: 700 },
            ] as const
        ).map(async ({ file, weight }) => {
            const buffer = await readFile(
                path.join(
                    process.cwd(),
                    "assets/fonts/pretendard-jp/1.3.9",
                    `PretendardJP-${file}.ttf`
                )
            );
            return {
                name: "Pretendard JP",
                data: buffer.buffer.slice(
                    buffer.byteOffset,
                    buffer.byteOffset + buffer.byteLength
                ) as ArrayBuffer,
                weight,
                style: "normal" as const,
            };
        })
    ).catch((error) => {
        fonts = undefined;
        throw error;
    });
    return fonts;
}
const flags = new Map<string, Promise<string | null>>();
function getFlag(country: string) {
    const file =
        country === "KR" ? "kr.png" : country === "JP" ? "jp.png" : null;
    if (!file) return Promise.resolve(null);
    if (!flags.has(file))
        flags.set(
            file,
            readFile(path.join(process.cwd(), "public/flags", file))
                .then(
                    (bytes) =>
                        `data:image/png;base64,${bytes.toString("base64")}`
                )
                .catch(() => null)
        );
    return flags.get(file)!;
}
// 공유 카드는 누구나 부를 수 있습니다. 사진 받기에 Discord 사진 복사와 같은 시간과 크기 상한을 둡니다.
const AVATAR_TIMEOUT_MS = 10_000;
// 글꼴에 없는 닉네임 글자는 그리기 엔진이 바깥 글꼴 서버에서 받아 오고 그 요청에는 시간 상한이 없습니다. 그리기 전체에 사진 받기와 같은 상한을 둡니다.
const RENDER_TIMEOUT_MS = 10_000;

// 사진은 형식과 상관없이 PNG로 바꿔서 넣습니다. 엔진이 webp를 못 읽어 카드가 통째로 실패했습니다.
async function getAvatar(userId: number, avatar: string | null) {
    if (!avatar) return null;
    try {
        // 프로필 태그를 달아 사진 변경, 비공개 전환, 탈퇴 때 프로필 캐시와 함께 비웁니다.
        const response = await fetch(avatar, {
            cache: "force-cache",
            next: { tags: [getUserProfileTag(userId)] },
            signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
        });
        if (!response.ok || !response.body) return null;
        // Content-Length는 보내는 쪽이 정하므로 받은 바이트로 셉니다.
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let size = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.length;
            if (size > MAX_IMAGE_SIZE) {
                await reader.cancel();
                return null;
            }
            chunks.push(value);
        }
        return toCardAvatar(new Uint8Array(Buffer.concat(chunks)));
    } catch {
        return null;
    }
}

export async function createProfileCardResponse(
    request: NextRequest,
    rawId: string
) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 1)
        return new Response("Not found", { status: 404 });
    const session = await getSession();
    if (session.id !== id) return new Response("Forbidden", { status: 403 });
    const profile = await getCachedProfileData(id);
    if (!profile) return new Response("Not found", { status: 404 });
    const mode =
        request.nextUrl.searchParams.get("mode") === "recital"
            ? "recital"
            : "basic";
    return renderProfileCard(request, id, profile, mode, {
        "Cache-Control": "no-store",
        "Content-Disposition": `inline; filename="noslog-profile-${id}-${mode}.png"`,
    });
}

/**
 * 공유 이미지(og:image)로 누구나 받는 Basic 카드입니다.
 * 점수 비공개 프로필은 404이고 메타데이터는 사이트 기본 이미지를 겁니다(기능 규칙상 비공개 값은 생성 이미지로도 내보내지 않습니다)
 */
export async function createProfileShareImageResponse(
    request: NextRequest,
    rawId: string
) {
    // 쿼리마다 CDN 캐시 칸이 따로 생겨 이미지를 매번 새로 그리게 됩니다. 쿼리 없는 같은 주소 하나로 모읍니다.
    if (request.nextUrl.search) {
        const target = request.nextUrl.clone();
        target.search = "";
        // proxy가 언어 앞머리를 떼고 넘기므로 받은 언어로 되붙입니다.
        const locale = request.headers.get(LOCALE_REQUEST_HEADER);
        if (isLocale(locale))
            target.pathname = localizePath(target.pathname, locale);
        return NextResponse.redirect(target, 308);
    }
    const id = Number(rawId);
    if (!Number.isInteger(id) || id < 1)
        return new Response("Not found", { status: 404 });
    const profile = await getCachedProfileData(id);
    if (!profile || profile.user.hide_play_scores)
        return new Response("Not found", { status: 404 });
    // 공개 설정을 바꾼 뒤 CDN에 옛 카드가 남는 시간을 10분 안으로 줄입니다. 오래된 사본을 더 쓰는 창(stale-while-revalidate)은 두지 않습니다.
    return renderProfileCard(request, id, profile, "basic", {
        "Cache-Control": "public, max-age=0, s-maxage=600",
    });
}

async function renderProfileCard(
    request: NextRequest,
    id: number,
    profile: NonNullable<Awaited<ReturnType<typeof getCachedProfileData>>>,
    mode: "basic" | "recital",
    headers: Record<string, string>
) {
    const requestedLocale = request.headers.get(LOCALE_REQUEST_HEADER);
    const locale = resolveLocale(requestedLocale);
    const [fontData, avatar, flag] = await Promise.all([
        getFonts(),
        getAvatar(id, profile.user.avatar),
        getFlag(getProfileCountryCode(profile.user.country)),
    ]);
    const image = new ImageResponse(
        <ProfileCardImage
            user={profile.user}
            mode={mode}
            locale={locale}
            avatar={avatar}
            flag={flag}
            profileUrl={`${request.nextUrl.origin}${localizePath(`/profile/${id}`, locale)}`}
        />,
        {
            width: 1200,
            height: 630,
            fonts: fontData,
            headers,
        }
    );
    // 응답을 흘려보내며 그리면 상한을 걸 수 없어 다 그린 뒤에 보냅니다.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const png = await Promise.race([
        image.arrayBuffer(),
        new Promise<null>((resolve) => {
            timer = setTimeout(() => resolve(null), RENDER_TIMEOUT_MS);
        }),
    ]).finally(() => clearTimeout(timer));
    if (!png)
        return new Response("Gateway Timeout", {
            status: 504,
            headers: { "Cache-Control": "no-store" },
        });
    return new Response(png, { headers: image.headers });
}
