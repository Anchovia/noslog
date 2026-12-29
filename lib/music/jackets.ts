import localJacketKeys from "@/lib/generated/music-jacket-indexes.json";
import { musicJacketFallbackUrls } from "@/lib/music/jacket-fallback-urls";

// 생성 목록은 곡 번호의 앞 8자만 담습니다. 겹치면 생성 스크립트가 실패합니다.
const LOCAL_JACKET_KEY_LENGTH = 8;
const localJacketKeySet = new Set<string>(localJacketKeys);

function normalizeJacketUrl(url: string) {
    return url.replace(/^http:\/\//, "https://");
}

export function getLocalJacketUrl(index: string) {
    // 로컬 자켓은 WebP(긴 변 512px)이며 scripts/convert-music-jackets.mjs가 만듭니다.
    return localJacketKeySet.has(index.slice(0, LOCAL_JACKET_KEY_LENGTH))
        ? `/bg/${index}.webp`
        : null;
}

/**
 * 로컬 자켓의 축소판 srcset을 만듭니다(128, 256, 512px). 로컬 파일이 아니면 null입니다(Blob과 외부 주소는 원본 그대로 씁니다).
 * scripts/convert-music-jackets.mjs가 public/bg/{128,256}에 만듭니다.
 */
export function getLocalJacketSrcSet(url: string) {
    const match = /^\/bg\/([^/]+\.webp)$/.exec(url);
    if (!match) return null;
    const file = match[1];
    return `/bg/128/${file} 128w, /bg/256/${file} 256w, /bg/${file} 512w`;
}

// 관리자가 직접 올린 자켓의 공개 Blob 경로입니다. 잘못된 로컬 파일이나 수집 자켓을 바로잡는 값이라 무엇보다 먼저 씁니다.
export const MANUAL_JACKET_PREFIX = "jackets/manual/";

export function isManualJacketUrl(url: string | null | undefined) {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return (
            parsed.protocol === "https:" &&
            parsed.hostname.endsWith(".public.blob.vercel-storage.com") &&
            parsed.pathname.startsWith(`/${MANUAL_JACKET_PREFIX}`)
        );
    } catch {
        return false;
    }
}

// 공식 jacket.html은 KONAMI 로그인 쿠키가 있어야 이미지를 주고(없으면 404) 방문자 브라우저에서는 항상 실패해 후보에서 뺐습니다.
// 없는 자켓은 관리자 동기화 때 북마클릿이 받아 DB background에 채웁니다(jacketCollectionService)
export function getJacketCandidates(index: string, background: string | null) {
    return [
        isManualJacketUrl(background) ? background : null,
        getLocalJacketUrl(index),
        background,
        musicJacketFallbackUrls[index],
    ]
        .filter((url): url is string => Boolean(url))
        .map(normalizeJacketUrl)
        .filter((url, position, urls) => urls.indexOf(url) === position);
}

export function getJacketUrl(index: string, background: string | null) {
    return getJacketCandidates(index, background)[0] ?? null;
}
