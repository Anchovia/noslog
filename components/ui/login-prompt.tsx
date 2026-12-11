/**
 * 로그인 안내(Instagram, Pinterest, Spotify 가입 유도 창)입니다. 로그아웃 상태로 연 폼 창의 본문입니다.
 * 제목(component-title), 간격 4, 한 줄 설명으로 이룹니다. 아이콘은 없습니다(안내와 상태 글은 글자만). 취소와 로그인 버튼은 창의 발에 둡니다
 * 원 면은 뺐습니다(정보 없는 장식 원이라서)
 */
export default function LoginPrompt({
    title,
    description,
}: {
    title: string;
    description?: string;
}) {
    return (
        <div className="nl-login-prompt">
            <p className="nl-component-title">{title}</p>
            {description ? (
                <p className="nl-body-secondary nl-muted">{description}</p>
            ) : null}
        </div>
    );
}
