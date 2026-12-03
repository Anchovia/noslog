/** 밖으로 한 번 보낸 결과. outbox 가 이 값으로 줄 상태를 정한다 */
export type SocialDeliveryResult =
    /** 보냈다. externalId 가 있으면 밖에 올라간 글의 id(없으면 건드리지 않는다, null 이면 지움) */
    | { kind: "delivered"; status: number; externalId?: string | null }
    /** 보낼 일이 없어 건너뜀(지울 글이가 없다, 이미 지워짐 등). 보낸 것으로 닫는다 */
    | { kind: "skipped"; reason: string }
    /** 다시 보내도 안 되는 실패 */
    | { kind: "dead"; status: number | null; error: string }
    /** 나중에 다시 보낼 실패. retryAfterMs 는 상대가 알려 준 대기 */
    | {
          kind: "retry";
          status: number | null;
          error: string;
          retryAfterMs?: number;
      };

export function retryOrDead(
    status: number,
    error: string,
    retryAfterMs?: number
): SocialDeliveryResult {
    // 429, 5xx 만 다시 보낸다. 그 밖의 4xx 는 같은 요청을 되풀이해도 같은 답이다
    if (status === 429 || status >= 500) {
        return { kind: "retry", status, error, retryAfterMs };
    }
    return { kind: "dead", status, error };
}

export function networkFailure(error: unknown): SocialDeliveryResult {
    return {
        kind: "retry",
        status: null,
        error: error instanceof Error ? error.name : "network_error",
    };
}
