import { z } from "zod";

// 문자열로 온 양의 정수 id를 숫자로 바꿔 검사합니다. 세 오류가 같은 문구를 씁니다.
export function positiveIntId(message: string) {
    return z.coerce.number({ error: message }).int(message).positive(message);
}
