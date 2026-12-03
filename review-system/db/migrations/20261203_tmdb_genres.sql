-- Apply after 20261127_team_integration.sql, then run TmdbGenreRefresh on existing imports.
SET NAMES utf8mb4;
SET @add_genre_order = IF(EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='work_genre' AND column_name='tmdb_position'),
    'DO 0', 'ALTER TABLE work_genre ADD COLUMN tmdb_position INT UNSIGNED NULL');
PREPARE migration_step FROM @add_genre_order;
EXECUTE migration_step;
DEALLOCATE PREPARE migration_step;

SET @add_genre_sync = IF(EXISTS (
    SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='work' AND column_name='tmdb_genres_synced_at'),
    'DO 0', 'ALTER TABLE work ADD COLUMN tmdb_genres_synced_at DATETIME(6) NULL');
PREPARE migration_step FROM @add_genre_sync;
EXECUTE migration_step;
DEALLOCATE PREPARE migration_step;

CREATE TABLE IF NOT EXISTS work_tmdb_unmapped_genre (
    work_id BIGINT NOT NULL,
    external_genre_id BIGINT NOT NULL,
    PRIMARY KEY (work_id, external_genre_id),
    CONSTRAINT fk_unmapped_genre_work FOREIGN KEY (work_id) REFERENCES work(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- TMDB /3/genre/{movie,tv}/list, 2026-12-03. Compound TV genres each have one ID.
DROP TEMPORARY TABLE IF EXISTS tmdb_catalog_seed, tmdb_local_seed;
CREATE TEMPORARY TABLE tmdb_catalog_seed (
    media_type VARCHAR(10) NOT NULL, external_id BIGINT NOT NULL, local_name VARCHAR(40) NOT NULL,
    PRIMARY KEY(media_type, external_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
INSERT INTO tmdb_catalog_seed VALUES
    ('MOVIE',28,'액션'),('MOVIE',12,'모험'),('MOVIE',16,'애니메이션'),('MOVIE',35,'코미디'),
    ('MOVIE',80,'범죄'),('MOVIE',99,'다큐멘터리'),('MOVIE',18,'드라마'),('MOVIE',10751,'가족'),
    ('MOVIE',14,'판타지'),('MOVIE',36,'역사'),('MOVIE',27,'공포'),('MOVIE',10402,'음악'),
    ('MOVIE',9648,'미스터리'),('MOVIE',10749,'로맨스'),('MOVIE',878,'SF'),('MOVIE',10770,'TV 영화'),
    ('MOVIE',53,'스릴러'),('MOVIE',10752,'전쟁'),('MOVIE',37,'서부'),
    ('TV',10759,'액션·모험'),('TV',16,'애니메이션'),('TV',35,'코미디'),('TV',80,'범죄'),
    ('TV',99,'다큐멘터리'),('TV',18,'드라마'),('TV',10751,'가족'),('TV',10762,'어린이'),
    ('TV',9648,'미스터리'),('TV',10763,'뉴스'),('TV',10764,'리얼리티'),('TV',10765,'SF·판타지'),
    ('TV',10766,'연속극'),('TV',10767,'토크쇼'),('TV',10768,'전쟁·정치'),('TV',37,'서부');

-- A pre-existing mapping can refer to a locally renamed genre. Keep that ID and its preferences.
CREATE TEMPORARY TABLE tmdb_local_seed (
    local_name VARCHAR(40) PRIMARY KEY, genre_id BIGINT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
START TRANSACTION;
INSERT INTO tmdb_local_seed
SELECT s.local_name, COALESCE(MIN(m.genre_id), MIN(g.id))
FROM tmdb_catalog_seed s
LEFT JOIN external_genre_map m ON m.source='TMDB' AND m.media_type=s.media_type AND m.external_genre_id=s.external_id
LEFT JOIN genre g ON g.name=s.local_name
GROUP BY s.local_name;
INSERT INTO genre(name) SELECT local_name FROM tmdb_local_seed WHERE genre_id IS NULL;
UPDATE tmdb_local_seed l JOIN genre g ON g.name=l.local_name SET l.genre_id=g.id WHERE l.genre_id IS NULL;
INSERT INTO external_genre_map(source,media_type,external_genre_id,genre_id)
SELECT 'TMDB',s.media_type,s.external_id,l.genre_id
FROM tmdb_catalog_seed s JOIN tmdb_local_seed l ON l.local_name=s.local_name
LEFT JOIN external_genre_map m ON m.source='TMDB' AND m.media_type=s.media_type AND m.external_genre_id=s.external_id
WHERE m.genre_id IS NULL;
COMMIT;
DROP TEMPORARY TABLE tmdb_local_seed, tmdb_catalog_seed;
