BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- 체감 패턴 투표를 축 5개 x 0-4 에서 3칸(0 약함, 1 보통, 2 강함)으로 바꾼다. 옛 투표는 옮기지 않고 지운다.
-- 의견 · 답글 · 운영자 제외 · 숨김은 그대로 둔다.
ALTER TABLE community_chart_evaluations DROP CONSTRAINT community_chart_evaluations_rating_range;

UPDATE community_chart_evaluations
SET stairs = NULL, repetition = NULL, polyrhythm = NULL, "offset" = NULL, chords = NULL
WHERE stairs IS NOT NULL OR repetition IS NOT NULL OR polyrhythm IS NOT NULL
   OR "offset" IS NOT NULL OR chords IS NOT NULL;

-- 투표만 있던 행은 비었으니 지운다. 의견 · 답글 · 신고 · 제외 · 숨김이 있는 행은 남긴다.
DELETE FROM community_chart_evaluations e
WHERE e.opinion IS NULL
  AND NOT e.excluded
  AND NOT e.opinion_hidden
  AND NOT EXISTS (SELECT 1 FROM community_opinion_replies r WHERE r.evaluation_id = e.id)
  AND NOT EXISTS (SELECT 1 FROM community_opinion_reports p WHERE p.evaluation_id = e.id);

-- 평가 표는 줄이 많지 않아 검사 중 쓰기를 잠깐 막아도 되고, 파일 하나가 한 트랜잭션이라 NOT VALID 로 나눠도 잠금은 같다
-- squawk-ignore constraint-missing-not-valid
ALTER TABLE community_chart_evaluations ADD CONSTRAINT community_chart_evaluations_rating_range CHECK (
    (stairs IS NULL OR stairs BETWEEN 0 AND 2) AND
    (repetition IS NULL OR repetition BETWEEN 0 AND 2) AND
    (polyrhythm IS NULL OR polyrhythm BETWEEN 0 AND 2) AND
    ("offset" IS NULL OR "offset" BETWEEN 0 AND 2) AND
    (chords IS NULL OR chords BETWEEN 0 AND 2)
);

COMMIT;
