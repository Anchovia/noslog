// 관리자 액션이 재인증을 요구하면 디스코드 로그인으로 보냅니다.
export default function redirectIfReauthenticationRequired(result: object) {
    if ("reauthenticationRequired" in result)
        window.location.assign(
            new URL("/discord/start?mode=admin", window.location.origin).href
        );
}
