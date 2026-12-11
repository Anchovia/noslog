import "server-only";

import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";

import {
    maskOfficialXPostLinks,
    type OfficialXPostLink,
    type OfficialXPostTranslations,
} from "@/features/home/official-x-post-content";
import { serverEnv } from "@/lib/env/server";

// 무료 등급 Gemini Flash를 실측 기준으로 안정적인 순서로 둡니다. 무료 구간은 503으로 부하를 덜어 내므로
// 포기하기 전에 목록의 다음 모델을 시도합니다.
export const OFFICIAL_X_TRANSLATION_MODELS = [
    // 앞에서부터 시도합니다. 3.6을 맨 앞에 둔 이유는 실측(같은 지시문 4회)에서 3.6이 4/4, 3.8이 1/4, 3.5가 0/4 성공했기 때문입니다.
    // 무료 한도는 모델마다 따로입니다(AI Studio 기준 Flash는 하루 20회, Flash Lite는 하루 500회).
    // 이용자 글 번역도 같은 키와 같은 목록을 쓰므로 Flash 둘이 바닥나면 Lite가 받칩니다. 3.5 Flash는 무료 한도 표에 없어서 뺐습니다.
    "gemini-3.6-flash",
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.7-flash",
    "gemini-3-flash-preview",
] as const;
export const OFFICIAL_X_TRANSLATION_MODEL = OFFICIAL_X_TRANSLATION_MODELS[0];
const TRANSLATION_TIMEOUT_MS = 20_000;
// 리듬게임 공지 특유의 용어를 고정하고 링크, 해시태그, 고유명사는 손대지 않게 합니다.
export const OFFICIAL_X_TRANSLATION_INSTRUCTION = `You translate short Japanese posts from the official X account of NOSTALGIA, a Konami arcade rhythm game played on a piano-style keyboard, into Korean and English for a fan site.

Rules:
- Output JSON with exactly two string fields: "ko" (Korean) and "en" (English).
- Keep the meaning and line breaks of the original. Do not add or drop information.
- Copy these verbatim: placeholders like [[LINK_1]], hashtags (e.g. #ノスタルジア), URLs, song titles inside 『』 or quotes, difficulty names (Normal, Hard, Expert, Real), version names (Op.3), and proper nouns written in Latin letters.
- Terminology: 譜面 → 채보 / chart. 高難度 → 고난도 / high-difficulty. 楽曲 → 악곡 / song. 稼働 → 가동 / in operation. 筐体 → 기체 / cabinet. NOSTALGIA / ノスタルジア → NOSTALGIA in English and 노스탤지어 is NOT used; keep NOSTALGIA in Korean too.
- Keep dates and times as written (e.g. 9月10日(木)10:00 → 9월 10일(목) 10:00 / Sep 10 (Thu) 10:00).
- Korean uses polite formal style (합니다체). English is concise and natural.
- Return only the JSON object.`;

const translationSchema = z.object({
    ko: z.string().trim().min(1),
    en: z.string().trim().min(1),
});

const responseJsonSchema = {
    type: "object",
    properties: { ko: { type: "string" }, en: { type: "string" } },
    required: ["ko", "en"],
    additionalProperties: false,
};

export function parseOfficialXPostTranslations(
    raw: string | undefined
): OfficialXPostTranslations | null {
    if (!raw) return null;
    try {
        const parsed = translationSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : null;
    } catch {
        return null;
    }
}

// 다음 모델로 넘어갈 가치가 있는 오류는 429(쿼터), 5xx(과부하), 404(그 키에서 안 되는 모델), 403(권한)이고
// 시간 초과와 네트워크 오류(ApiError가 아닙니다)도 해당합니다. 예전에는 첫 모델에서 막히면 나머지를
// 시도조차 하지 않아 번역이 통째로 멈췄습니다(무료 등급은 과부하가 날마다 모델을 옮겨 다닙니다. 실측으로 3.8은 0/3, 3.5는 3/3이었습니다).
// 잘못된 요청(400)처럼 모델을 바꿔도 같은 결과인 오류만 즉시 포기합니다.
export function shouldTryNextTranslationModel(error: unknown) {
    if (!(error instanceof ApiError)) return true;
    return (
        error.status === 403 ||
        error.status === 404 ||
        error.status === 429 ||
        error.status >= 500
    );
}

/**
 * 글 하나를 ko와 en으로 번역합니다. 번역이 설정되지 않았거나 모든 모델이 실패하면
 * null을 돌려 주고, 카드는 원문으로 되돌아갑니다.
 */
export async function translateOfficialXPost(
    text: string,
    links: OfficialXPostLink[]
): Promise<OfficialXPostTranslations | null> {
    const apiKey = serverEnv.GEMINI_API_KEY;
    if (!apiKey) return null;
    const { masked, restore } = maskOfficialXPostLinks(text, links);
    const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
            timeout: TRANSLATION_TIMEOUT_MS,
            retryOptions: { attempts: 1 },
        },
    });
    for (const model of OFFICIAL_X_TRANSLATION_MODELS) {
        try {
            const response = await ai.models.generateContent({
                model,
                contents: masked,
                config: {
                    abortSignal: AbortSignal.timeout(TRANSLATION_TIMEOUT_MS),
                    systemInstruction: OFFICIAL_X_TRANSLATION_INSTRUCTION,
                    responseMimeType: "application/json",
                    responseJsonSchema,
                },
            });
            const parsed = parseOfficialXPostTranslations(response.text);
            if (!parsed) {
                console.error(
                    `[official-x] ${model} returned no usable translation JSON`
                );
                return null;
            }
            return { ko: restore(parsed.ko), en: restore(parsed.en) };
        } catch (error) {
            // 어느 모델이 어떤 상태로 막혔는지 로그 한 줄로 남깁니다. 운영에서 원인을 좁히는 단서입니다.
            const status = error instanceof ApiError ? error.status : "?";
            console.error(
                `[official-x] ${model} failed to translate the latest post (status ${status})`,
                error
            );
            if (!shouldTryNextTranslationModel(error)) return null;
        }
    }
    return null;
}
