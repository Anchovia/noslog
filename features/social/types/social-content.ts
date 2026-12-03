/** 밖으로 보낼 글의 원본 내용. outbox 줄의 payload 로 저장하고, 디스코드 · X 모양은 보낼 때 만든다 */
export type SocialContent =
    | {
          kind: "announcement";
          slug: string;
          ko: { title: string; content: string; bannerUrl: string | null };
          ja: { title: string };
          en: { title: string };
      }
    | {
          kind: "event";
          id: number;
          title: string;
          content: string;
          bannerUrl: string | null;
      }
    | { kind: "official_x"; postId: string; url: string };

export function isSocialContent(value: unknown): value is SocialContent {
    if (!value || typeof value !== "object") return false;
    const kind = (value as { kind?: unknown }).kind;
    return kind === "announcement" || kind === "event" || kind === "official_x";
}
