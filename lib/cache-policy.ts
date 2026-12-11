// 공개 데이터는 쓰기 뒤에 캐시 태그로 필요할 때 새로 고칩니다.
// 이 경로 밖에서 데이터가 바뀌어도 낡은 상태가 한 시간을 넘지 않도록 하는 대비책입니다.
export const PUBLIC_DATA_REVALIDATE_SECONDS = 60 * 60;
