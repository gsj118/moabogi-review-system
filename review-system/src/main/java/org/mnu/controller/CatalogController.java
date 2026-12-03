package org.mnu.controller;

import java.util.*;
import javax.servlet.http.HttpServletResponse;
import org.mnu.domain.InputError;
import org.mnu.domain.QueryFilter;
import org.mnu.external.TmdbClient;
import org.mnu.service.CatalogSearchService;
import org.mnu.service.RecordService;
import org.mnu.service.WorkService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/** 공용 작품을 먼저 표시하고 같은 검색 조건으로 TMDB 결과를 합칩니다. */
@Controller
public class CatalogController {
    private final WorkService works;
    private final RecordService records;
    private final CatalogSearchService catalog;
    private final TmdbClient tmdb;

    public CatalogController(WorkService works, RecordService records, CatalogSearchService catalog, TmdbClient tmdb) {
        this.works = works;
        this.records = records;
        this.catalog = catalog;
        this.tmdb = tmdb;
    }

    @GetMapping("/works/search-external")
    public String legacySearch(@RequestParam(defaultValue="") String query,
            @RequestParam(defaultValue="") String mediaType, RedirectAttributes redirect) {
        if (!query.trim().isEmpty()) redirect.addAttribute("keyword", query.trim());
        if (!mediaType.isEmpty()) redirect.addAttribute("mediaType", mediaType);
        return "redirect:/works";
    }

    @GetMapping("/works")
    public String list(Authentication auth, @ModelAttribute("filter") QueryFilter q, BindingResult binding,
            @RequestParam(defaultValue="false") boolean combined, Model model, HttpServletResponse response) {
        model.addAttribute("genres", works.genres());
        model.addAttribute("pageTitle", "작품 찾기");
        model.addAttribute("listPath", "/works");
        model.addAttribute("externalSearchEnabled", tmdb.isEnabled());
        try {
            validate(q, binding);
            long user = Current.id(auth);
            long total = works.count(user, q);
            if (q.getKeyword().isEmpty()) q.clampPage(total);
            List<Map<String,Object>> rows = new ArrayList<>(works.catalogPage(user, q));
            boolean more = q.getOffset() + q.getSize() < total;
            boolean synchronous = combined && !q.getKeyword().isEmpty();
            if (synchronous && q.getPage() <= 500) {
                List<Map<String,Object>> remote = new ArrayList<>();
                more = external(user, q, remote, model) || more;
                merge(rows, remote);
            }
            present(user, q, rows, synchronous, model);
            model.addAttribute("hasMore", more);
            model.addAttribute("total", synchronous ? rows.size() : total);
        } catch (InputError error) {
            model.addAttribute("queryError", true);
            model.addAttribute("message", error.getMessage());
            response.setStatus(error.getStatus());
        }
        return "works";
    }

    @GetMapping("/works/search-page")
    public String page(Authentication auth, @ModelAttribute("filter") QueryFilter q, BindingResult binding,
            @RequestParam String source, Model model) {
        validate(q, binding);
        if (q.getKeyword().isEmpty()) throw new InputError("작품 제목을 입력하세요.");
        long user = Current.id(auth);
        List<Map<String,Object>> rows = new ArrayList<>();
        boolean more;
        if ("local".equals(source)) {
            rows.addAll(works.catalogPage(user, q));
            more = q.getOffset() + q.getSize() < works.count(user, q);
        } else if ("external".equals(source)) {
            more = external(user, q, rows, model);
        } else {
            throw new InputError("검색 범위를 확인하세요.");
        }
        present(user, q, rows, false, model);
        model.addAttribute("hasMore", more);
        return "catalog-page";
    }

    private void validate(QueryFilter q, BindingResult binding) {
        if (binding.hasErrors()) throw new InputError("검색 조건을 확인하세요.");
        q.validate();
    }

    private boolean external(long user, QueryFilter q, List<Map<String,Object>> rows, Model model) {
        try {
            TmdbClient.SearchPage result = catalog.external(user, q, q.getPage());
            rows.addAll(result.getWorks());
            return q.getPage() < result.getPages();
        } catch (TmdbClient.Failure error) {
            model.addAttribute("searchError", error.getMessage());
            return false;
        }
    }

    // The external service resolves saved IDs even when TMDB matched an alternative title.
    private void merge(List<Map<String,Object>> local, List<Map<String,Object>> remote) {
        Map<String,Map<String,Object>> unique = new LinkedHashMap<>();
        Set<String> localPage = new HashSet<>();
        for (Map<String,Object> row : local) localPage.add(identity(row));
        // Plain HTML uses numbered pages. A saved match belonging to a different
        // local page will appear on that page even if TMDB ranks it earlier or later.
        for (Map<String,Object> row : remote) {
            String key = identity(row);
            if (!Boolean.TRUE.equals(row.get("listedLocally")) || localPage.contains(key)) unique.put(key, row);
        }
        for (Map<String,Object> row : local) unique.putIfAbsent(identity(row), row);
        local.clear();
        local.addAll(unique.values());
    }

    private String identity(Map<String,Object> row) {
        return row.get("id") != null ? "local:" + row.get("id") : row.get("mediaType") + ":" + row.get("externalId");
    }

    private void present(long user, QueryFilter q, List<Map<String,Object>> rows, boolean sort, Model model) {
        List<Long> ids = new ArrayList<>();
        for (Map<String,Object> row : rows) {
            if (row.get("id") != null) ids.add(((Number) row.get("id")).longValue());
        }
        Map<Long,Map<String,Object>> history = records.workSummaries(user, ids);
        if (sort) {
            rows.sort(Comparator.<Map<String,Object>,Boolean>comparing(
                row -> !q.getKeyword().equalsIgnoreCase((String) row.get("title")))
                .thenComparing(row -> {
                    Map<String,Object> summary = history.get(row.get("id"));
                    return summary == null || ((Number) summary.get("recordCount")).longValue() == 0;
                }));
        }
        model.addAttribute("works", rows);
        model.addAttribute("myWorks", history);
    }
}
