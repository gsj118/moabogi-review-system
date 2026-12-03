package org.mnu.service;

import java.util.*;
import org.mnu.domain.QueryFilter;
import org.mnu.external.TmdbClient;
import org.mnu.mapper.WorkMapper;
import org.springframework.stereotype.Service;

/** TMDB 검색 한 페이지에 기존 작품 ID와 회원별 장르 조건을 적용합니다. */
@Service
public class CatalogSearchService {
    private final TmdbClient client;
    private final WorkMapper mapper;

    public CatalogSearchService(TmdbClient client, WorkMapper mapper) {
        this.client = client;
        this.mapper = mapper;
    }

    public TmdbClient.SearchPage external(long userId, QueryFilter filter, int remotePage) {
        filter.validate();
        TmdbClient.SearchPage page = client.search(filter.getKeyword(), filter.getMediaType(), remotePage);
        if (page.getWorks().isEmpty()) return page;

        Map<String,Map<String,Object>> saved = new HashMap<>();
        for (Map<String,Object> row : mapper.searchIdentities(userId, filter, page.getWorks())) {
            saved.put(key(row), row);
        }
        GenreMappings genres = new GenreMappings(mapper.searchGenreMappings(userId));
        List<Map<String,Object>> visible = new ArrayList<>();
        for (Map<String,Object> candidate : page.getWorks()) {
            Map<String,Object> local = saved.get(key(candidate));
            if (local != null) {
                boolean expired = flag(local, "externalExpired");
                local.put("listedLocally", flag(local, "titleMatches")
                        && (expired ? filter.getGenreId() == 0 : flag(local, "genreMatches") && !flag(local, "hasHiddenGenre")));
            }
            if (local != null && !flag(local, "externalExpired")) {
                if (flag(local, "hasHiddenGenre")) continue;
                if (!flag(local, "genresPending")) {
                    if (flag(local, "genreMatches")) visible.add(local);
                    continue;
                }
            }
            if (!genres.apply(candidate, filter.getGenreId())) continue;
            candidate.put("source", "TMDB");
            if (local != null) {
                candidate.put("id", local.get("id"));
                candidate.put("refreshRequired", true);
                candidate.put("listedLocally", local.get("listedLocally"));
            }
            visible.add(candidate);
        }
        return new TmdbClient.SearchPage(visible, page.getPages());
    }

    private static String key(Map<String,Object> row) {
        return row.get("mediaType") + ":" + row.get("externalId");
    }

    private static boolean flag(Map<String,Object> row, String name) {
        return ((Number) row.get(name)).intValue() != 0;
    }

    /** 검색 응답의 장르 순서와 가져오기 시의 미분류 처리 방식을 따릅니다. */
    private static class GenreMappings {
        private final Map<String,Map<String,Object>> mapped = new HashMap<>();
        private Map<String,Object> unclassified;

        GenreMappings(List<Map<String,Object>> rows) {
            for (Map<String,Object> row : rows) {
                if ("미분류".equals(row.get("name"))) unclassified = row;
                if (row.get("externalId") != null) mapped.put(key(row), row);
            }
        }

        @SuppressWarnings("unchecked")
        boolean apply(Map<String,Object> candidate, long selected) {
            Map<Long,Map<String,Object>> genres = new LinkedHashMap<>();
            for (Long externalId : (Set<Long>) candidate.get("externalGenreIds")) {
                Map<String,Object> genre = mapped.get(candidate.get("mediaType") + ":" + externalId);
                if (genre != null) genres.put(((Number) genre.get("id")).longValue(), genre);
            }
            if (genres.isEmpty() && unclassified != null) {
                genres.put(((Number) unclassified.get("id")).longValue(), unclassified);
            }
            if (selected > 0 && !genres.containsKey(selected)) return false;
            List<String> names = new ArrayList<>();
            for (Map<String,Object> genre : genres.values()) {
                if (flag(genre, "hidden")) return false;
                names.add((String) genre.get("name"));
            }
            candidate.put("genreNames", String.join(" · ", names));
            return true;
        }
    }
}
