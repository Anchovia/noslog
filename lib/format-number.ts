// 숫자를 3자리마다 콤마를 찍어 주는 함수입니다.
export function formatToComma(number: number | null): string {
    if (number) {
        return number.toLocaleString("ko-KR");
    } else {
        return "0";
    }
}
