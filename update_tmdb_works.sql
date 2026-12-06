-- TMDB 작품의 external_fetched_at을 현재 시간으로 업데이트
UPDATE work
SET external_fetched_at = UTC_TIMESTAMP(6),
    poster_path = CASE WHEN poster_path IS NULL THEN '/default-poster.jpg' ELSE poster_path END
WHERE source = 'TMDB' AND (external_fetched_at IS NULL OR external_fetched_at < DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 180 DAY));

-- TMDB 작품 조회 확인
SELECT id, title, media_type, release_year, source, external_id, external_fetched_at, poster_path, synopsis
FROM work
WHERE source = 'TMDB'
LIMIT 20;
