import "server-only";

import { randomUUID } from "node:crypto";

import { BlobNotFoundError, del, get, head, put } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";

import { serverEnv } from "@/lib/env/server";
import {
    detectImageContentType,
    type ImageContentType,
    isImageContentType,
    MAX_IMAGE_SIZE,
} from "@/lib/image-upload-rules";
import { logServerError } from "@/lib/observability/server";
import { stripImageMetadata } from "@/lib/uploads/strip-image-metadata";

export { isImageContentType } from "@/lib/image-upload-rules";

function imageExtension(contentType: ImageContentType) {
    return contentType === "image/jpeg" ? "jpg" : contentType.split("/")[1];
}

// 클라이언트 토큰은 30초 동안 몇 번이든 쓸 수 있습니다. 무작위 경로를 여기서 정하고 덮어쓰기를 막아(기본값)
// 같은 토큰으로 두 번째 파일을 올리면 `이미 있음`으로 실패하게 합니다. 발급 한도가 실제 업로드 한도가 됩니다.
function singleUsePathname(
    pathnameWithoutExtension: string,
    contentType: ImageContentType
) {
    return `${pathnameWithoutExtension}-${randomUUID()}.${imageExtension(contentType)}`;
}

// 우리 저장소의 호스트는 읽기와 쓰기 토큰(vercel_blob_rw_<저장소 id>_<비밀>)의 저장소 id로 만듭니다(next.config.mjs와 같은 규칙입니다).
// 접미사만 보면 다른 사람의 Vercel Blob 저장소 주소도 통과합니다.
function blobHostname(access: "public" | "private") {
    const token =
        access === "public"
            ? serverEnv.BLOB_READ_WRITE_TOKEN
            : serverEnv.PRIVATE_BLOB_READ_WRITE_TOKEN;
    const storeId = token?.trim().split("_")[3]?.toLowerCase();
    return storeId ? `${storeId}.${access}.blob.vercel-storage.com` : null;
}

function hasBlobHostname(url: string, access: "public" | "private") {
    try {
        const parsed = new URL(url);

        return (
            parsed.protocol === "https:" &&
            parsed.hostname === blobHostname(access) &&
            !parsed.search &&
            !parsed.hash
        );
    } catch {
        return false;
    }
}

function privateBlobToken() {
    const token = serverEnv.PRIVATE_BLOB_READ_WRITE_TOKEN;
    if (!token) {
        throw new Error("PRIVATE_BLOB_READ_WRITE_TOKEN is not configured");
    }
    return token;
}

async function issueImageUploadToken(
    access: "public" | "private",
    pathnameWithoutExtension: string,
    contentType: string
) {
    if (!isImageContentType(contentType)) return null;

    const pathname = singleUsePathname(pathnameWithoutExtension, contentType);
    const token = await generateClientTokenFromReadWriteToken({
        ...(access === "private" ? { token: privateBlobToken() } : {}),
        pathname,
        allowedContentTypes: [contentType],
        maximumSizeInBytes: MAX_IMAGE_SIZE,
        addRandomSuffix: false,
    });

    return { pathname, token };
}

// 로그인 확인을 마친 서버 액션에서 이미지 한 장 전용 토큰을 발급합니다.
export async function createImageUploadToken(
    pathnameWithoutExtension: string,
    contentType: string
) {
    return issueImageUploadToken(
        "public",
        pathnameWithoutExtension,
        contentType
    );
}

// 검정 증빙과 피드백은 공개 URL로 노출되지 않는 별도 Blob Store를 사용합니다.
export async function createPrivateImageUploadToken(
    pathnameWithoutExtension: string,
    contentType: string
) {
    return issueImageUploadToken(
        "private",
        pathnameWithoutExtension,
        contentType
    );
}

const IMAGE_SIGNATURE_BYTES = 12;

// 선언한 형식과 실제 파일 머리가 같은지 봅니다. 이미지 형식만 붙여 올린 다른 파일을 걸러 냅니다.
async function hasDeclaredImageBytes(
    url: string,
    access: "public" | "private",
    contentType: string
) {
    const result = await get(url, {
        access,
        useCache: false,
        ...(access === "private" ? { token: privateBlobToken() } : {}),
    });
    if (!result?.stream) return false;
    const reader = result.stream.getReader();
    const bytes = new Uint8Array(IMAGE_SIGNATURE_BYTES);
    let filled = 0;
    while (filled < IMAGE_SIGNATURE_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value.subarray(0, IMAGE_SIGNATURE_BYTES - filled);
        bytes.set(chunk, filled);
        filled += chunk.length;
    }
    await reader.cancel();
    return detectImageContentType(bytes.subarray(0, filled)) === contentType;
}

// 저장 전에 현재 Blob Store의 파일과 경로, 형식, 크기, 파일 머리를 다시 검증합니다.
async function isValidBlobImage(
    url: string,
    pathnamePrefix: string,
    access: "public" | "private"
) {
    if (!hasBlobHostname(url, access)) return false;

    try {
        const blob =
            access === "private"
                ? await head(url, { token: privateBlobToken() })
                : await head(url);

        return (
            blob.pathname.startsWith(pathnamePrefix) &&
            isImageContentType(blob.contentType) &&
            blob.size <= MAX_IMAGE_SIZE &&
            (await hasDeclaredImageBytes(url, access, blob.contentType))
        );
    } catch (error) {
        if (!(error instanceof BlobNotFoundError)) {
            logServerError(error, {
                event: "blob.image.verify.failed",
                routeType: "blob",
            });
        }
        return false;
    }
}

export async function isValidImageBlob(url: string, pathnamePrefix: string) {
    return isValidBlobImage(url, pathnamePrefix, "public");
}

// 본문 화면이 그리는 폴더는 features/announcements/components/announcement-body.tsx의 BODY_IMAGE_PATHS와 같습니다.
const BODY_IMAGE_PREFIXES = ["announcements/", "events/"];

// 본문에 새로 들어온 우리 공개 저장소 이미지가 실제 이미지인지 봅니다. 올리기 토큰은 형식 선언만 확인하므로 글을 저장할 때 파일 머리를 봅니다.
// 고치기 전 본문에 이미 있던 주소는 다시 보지 않습니다. 화면이 그리지 않는 주소(다른 호스트, 다른 폴더)는 건너뜁니다.
// 화면은 여기서 읽는 글자 그대로 적힌 주소만 그립니다. 주소 끝을 가르는 글자는 announcement-body.tsx의 BODY_IMAGE_URL_END와 같습니다.
export async function hasInvalidBodyImage(content: string, previous = "") {
    const host = blobHostname("public");
    if (!host) return false;
    const mark = `https://${host}/`;
    const urls = (text: string) =>
        text
            .split(mark)
            .slice(1)
            .map((rest) => mark + rest.split(/[\s)>\]"']/, 1)[0]);
    const known = new Set(urls(previous));
    for (const url of new Set(urls(content))) {
        if (known.has(url)) continue;
        const prefix = BODY_IMAGE_PREFIXES.find((folder) =>
            url.startsWith(mark + folder)
        );
        if (prefix && !(await isValidImageBlob(url, prefix))) return true;
    }
    return false;
}

export async function isValidPrivateImageBlob(
    url: string,
    pathnamePrefix: string
) {
    return isValidBlobImage(url, pathnamePrefix, "private");
}

export async function getPrivateImageBlob(url: string) {
    if (!hasBlobHostname(url, "private")) return null;
    return get(url, {
        access: "private",
        token: privateBlobToken(),
        useCache: false,
    });
}

// 브라우저가 바로 올린 원본을 촬영 정보를 뺀 파일로 같은 경로에 덮어씁니다. 주소가 그대로라서 기록과 중복 확인이 달라지지 않습니다.
// 읽기, 다시 만들기, 덮어쓰기 가운데 하나라도 안 되면 오류를 던집니다. 부르는 쪽은 그 주소를 기록하지 않습니다.
export async function stripPrivateImageBlobMetadata(url: string) {
    const original = await getPrivateImageBlob(url);
    if (original?.statusCode !== 200)
        throw new Error("private image blob is not readable");
    const stripped = await stripImageMetadata(
        new Uint8Array(await new Response(original.stream).arrayBuffer())
    );
    await put(original.blob.pathname, stripped.data, {
        access: "private",
        token: privateBlobToken(),
        contentType: stripped.contentType,
        allowOverwrite: true,
    });
}

export async function deleteBlobStrict(url: string | null) {
    if (!url) return;

    if (hasBlobHostname(url, "private")) {
        await del(url, { token: privateBlobToken() });
        return;
    }
    if (hasBlobHostname(url, "public")) {
        await del(url);
    }
}

export async function deleteBlobIfOwned(url: string | null) {
    await deleteBlobStrict(url).catch((error) => {
        logServerError(error, {
            event: "blob.delete.failed",
            routeType: "blob",
        });
    });
}
