const seoulDateInputFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

// 날짜 전용 필드를 한국 날짜 기준의 input 값으로 변환합니다.
export function formatDateInput(date: Date | null | undefined): string {
    if (!date) return "";

    return seoulDateInputFormatter.format(date);
}
