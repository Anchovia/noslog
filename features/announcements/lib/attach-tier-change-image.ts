import { appendTierChangeImage } from "@/features/announcements/lib/tier-change-image";
import { ANNOUNCEMENT_CONTENT_MAX_LENGTH } from "@/features/announcements/schemas/announcement-schema";

/** 호출할 때 선택한 언어의 getter와 setter를 받습니다. 업로드를 기다린 뒤 최신 본문에만 덧붙입니다. */
export async function attachAnnouncementImage({
    file,
    alt,
    upload,
    getContent,
    setContent,
}: {
    file: File;
    alt: string;
    upload: (file: File) => Promise<string>;
    getContent: () => string;
    setContent: (content: string) => void;
}) {
    const withinLimit = (content: string) => {
        if (content.length > ANNOUNCEMENT_CONTENT_MAX_LENGTH)
            throw new Error(
                "이미지 설명을 포함하면 본문 글자 수 제한을 초과합니다. 본문을 줄여주세요."
            );
        return content;
    };
    withinLimit(appendTierChangeImage(getContent(), "", alt));
    const url = await upload(file);
    const next = withinLimit(appendTierChangeImage(getContent(), url, alt));
    setContent(next);
}
