package org.mnu.service;

import java.util.*;
import org.mnu.domain.InputError;
import org.mnu.external.TmdbClient;
import org.mnu.mapper.WorkMapper;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/** 선택한 TMDB 작품을 외부 식별자로 재사용하고 메타데이터·장르를 함께 저장합니다. */
@Service
public class TmdbImportService {
    private final TmdbClient client;
    private final WorkMapper mapper;
    private final TransactionTemplate transaction;

    public TmdbImportService(TmdbClient client, WorkMapper mapper, PlatformTransactionManager manager) {
        this.client = client;
        this.mapper = mapper;
        this.transaction = new TransactionTemplate(manager);
        this.transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public static class ConfirmationRequired extends InputError {
        private static final long serialVersionUID = 1L;
        private final List<Map<String,Object>> matches;
        private final String title;
        private final Integer releaseYear;
        ConfirmationRequired(String title, Integer releaseYear, List<Map<String,Object>> matches) {
            super("같은 제목·유형의 작품이 있습니다. 기존 작품을 확인하세요.", 409);
            this.title = title;
            this.releaseYear = releaseYear;
            this.matches = matches;
        }
        public String getTitle() { return title; }
        public Integer getReleaseYear() { return releaseYear; }
        public List<Map<String,Object>> getMatches() { return matches; }
    }

    private static class ConcurrentInsert extends RuntimeException {
        private static final long serialVersionUID = 1L;
        ConcurrentInsert(DuplicateKeyException cause) { super(cause); }
    }

    public long importWork(long userId, String mediaType, long externalId, boolean confirmDuplicate) {
        TmdbClient.apiType(mediaType);
        if (externalId <= 0) throw new InputError("외부 작품 번호를 확인하세요.");
        Map<String,Object> existing = mapper.externalWork(mediaType, externalId);
        if (ready(existing)) return id(existing);

        // Network I/O finishes before any transaction or database lock is taken.
        Map<String,Object> row = client.getDetails(externalId, mediaType);
        row.put("createdBy", userId);
        try {
            return transaction.execute(status -> {
                Map<String,Object> latest = mapper.externalWork(mediaType, externalId);
                if (latest != null) latest = mapper.lockExternalWork(id(latest));
                if (ready(latest)) return id(latest);
                if (latest == null) {
                    if (!confirmDuplicate) {
                        List<Map<String,Object>> matches = mapper.manualImportMatches((String) row.get("title"), mediaType);
                        if (!matches.isEmpty()) throw new ConfirmationRequired((String) row.get("title"),
                                (Integer) row.get("releaseYear"), matches);
                    }
                    try { mapper.insertExternal(row); }
                    catch (DuplicateKeyException collision) { throw new ConcurrentInsert(collision); }
                } else {
                    row.put("id", id(latest));
                    if (!fresh(latest) && mapper.refreshExternal(row) != 1)
                        throw new InputError("작품이 변경되었습니다. 다시 선택하세요.", 409);
                }
                replaceGenres(id(row), mediaType, row);
                return id(row);
            });
        } catch (ConcurrentInsert collision) {
            // The failed transaction has rolled back. Read the committed winner using a new transaction.
            Long winner = transaction.execute(status -> {
                Map<String,Object> saved = mapper.externalWork(mediaType, externalId);
                return saved == null ? null : id(saved);
            });
            if (winner != null) return winner;
            throw collision;
        }
    }

    private long id(Map<String,Object> row) { return ((Number) row.get("id")).longValue(); }

    private boolean fresh(Map<String,Object> row) { return ((Number) row.get("fresh")).intValue() != 0; }

    private boolean ready(Map<String,Object> row) {
        return row != null && fresh(row) && row.get("genresSyncedAt") != null;
    }

    public enum GenreRefresh { COMPLETE, UNMAPPED, CHANGED }

    /** 한 회차의 커서는 성공·실패와 관계없이 전진하며 다음 실행에서는 미완료 작품을 다시 읽습니다. */
    public List<Map<String,Object>> pendingGenreRefreshes(long afterId) {
        return mapper.genreRefreshCandidates(afterId, 100);
    }

    /** 장르만 갱신합니다. 개인 기록·작품 메타데이터의 180일 만료 시각에는 손대지 않습니다. */
    public GenreRefresh refreshStoredGenres(Map<String,Object> candidate) {
        long workId = id(candidate);
        String type = (String) candidate.get("mediaType");
        long externalId = ((Number) candidate.get("externalId")).longValue();
        Map<String,Object> details = client.getDetails(externalId, type);
        return transaction.execute(status -> {
            Map<String,Object> locked = mapper.lockExternalWork(workId);
            if (locked == null || !type.equals(locked.get("mediaType"))
                    || externalId != ((Number) locked.get("externalId")).longValue()
                    || !Objects.equals(locked.get("genresSyncedAt"), candidate.get("genresSyncedAt")))
                return GenreRefresh.CHANGED;
            return replaceGenres(workId, type, details);
        });
    }

    private GenreRefresh replaceGenres(long workId, String mediaType, Map<String,Object> row) {
        @SuppressWarnings("unchecked")
        Set<Long> external = (Set<Long>) row.get("externalGenreIds");
        mapper.clearGenres(workId);
        mapper.clearUnmappedGenres(workId);
        Set<Long> known = new HashSet<>();
        boolean unmapped = false;
        int position = 0;
        for (long externalId : external) {
            position++;
            Long mapped = mapper.mappedGenre(mediaType, externalId);
            if (mapped == null) {
                mapper.addUnmappedGenre(workId, externalId);
                unmapped = true;
            } else if (known.add(mapped)) {
                mapper.addExternalGenre(workId, mapped, position);
            }
        }
        if (known.isEmpty()) {
            Long unclassified = mapper.unclassifiedGenre();
            if (unclassified == null) throw new InputError("미분류 장르 설정이 필요합니다. 작품을 저장하지 못했습니다.", 503);
            mapper.addExternalGenre(workId, unclassified, 1);
        }
        mapper.markGenresSynced(workId);
        return unmapped ? GenreRefresh.UNMAPPED : GenreRefresh.COMPLETE;
    }
}
