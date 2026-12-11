/** 밖으로 한 번 보낸 결과입니다. outbox가 이 값으로 줄 상태를 정합니다. */
export type SocialDeliveryResult =
    /** 보냈다는 뜻입니다. externalId가 있으면 밖에 올라간 글의 id이며, 없으면 건드리지 않고 null이면 지웁니다. */
    | { kind: "delivered"; status: number; externalId?: string | null }
    /** 보낼 일이 없어 건너뛴다는 뜻입니다(지울 글이 없거나 이미 지워진 경우 등). 보낸 것으로 닫습니다. */
    | { kind: "skipped"; reason: string }
    /** 다시 보내도 안 되는 실패입니다. */
    | { kind: "dead"; status: number | null; error: string }
    /** 나중에 다시 보낼 실패입니다. retryAfterMs는 상대가 알려 준 대기입니다. */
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
    // 429와 5xx만 다시 보냅니다. 그 밖의 4xx는 같은 요청을 되풀이해도 같은 답입니다.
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
