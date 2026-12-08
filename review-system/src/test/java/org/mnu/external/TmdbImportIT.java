package org.mnu.external;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.lang.reflect.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import javax.sql.DataSource;
import com.sun.net.httpserver.HttpServer;
import org.junit.*;
import org.mnu.config.RootConfig;
import org.mnu.domain.InputError;
import org.mnu.mapper.WorkMapper;
import org.mnu.mapper.RecordMapper;
import org.mnu.service.TmdbImportService;
import org.mnu.service.CatalogSearchService;
import org.mnu.domain.QueryFilter;
import org.mnu.service.WorkService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockServletContext;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import static org.junit.Assert.*;

public class TmdbImportIT {
    private static AnnotationConfigWebApplicationContext root;
    private static JdbcTemplate db;
    private static WorkMapper mapper;
    private static PlatformTransactionManager manager;
    private final long externalId = ThreadLocalRandom.current().nextLong(1000000000L, 2000000000L);
    private final String title = "TMDB 합성 시험 " + externalId;
    private long user, genre;
    private boolean createdDefault;
    private HttpServer server;
    private TmdbClient client;
    private TmdbImportService imports;
    private final AtomicInteger requests = new AtomicInteger();
    private final AtomicInteger httpStatus = new AtomicInteger(200);
    private final AtomicReference<String> genreList = new AtomicReference<>();
    private Long secondGenre;

    @BeforeClass public static void database() {
        Assume.assumeTrue("전용 MySQL 시험 설정", System.getProperty("review.config","").contains("test.properties"));
        root = new AnnotationConfigWebApplicationContext();
        root.setServletContext(new MockServletContext());
        root.register(RootConfig.class);
        root.refresh();
        db = new JdbcTemplate(root.getBean(DataSource.class));
        assertEquals("review_system_test", db.queryForObject("SELECT DATABASE()", String.class));
        mapper = root.getBean(WorkMapper.class);
        manager = root.getBean(PlatformTransactionManager.class);
    }

    @AfterClass public static void closeContext() { if (root != null) root.close(); }

    @Before public void prepare() throws Exception {
        String username = "tmdb_fixture_" + externalId;
        db.update("INSERT INTO app_user(username,password_hash,name,email) VALUES(?, ?, ?, ?)",
                username, "not-a-login", "시험 계정", username + "@example.invalid");
        user = db.queryForObject("SELECT id FROM app_user WHERE username=?", Long.class, username);
        db.update("INSERT INTO genre(name) VALUES(?)", title);
        genre = db.queryForObject("SELECT id FROM genre WHERE name=?", Long.class, title);
        createdDefault = db.update("INSERT IGNORE INTO genre(name) VALUES('미분류')") > 0;
        db.update("INSERT INTO external_genre_map(source,media_type,external_genre_id,genre_id) VALUES('TMDB','MOVIE',?,?)", externalId, genre);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        genreList.set("[{\"id\":" + externalId + "},{\"id\":" + (externalId+1) + "}]");
        server.createContext("/3/", e -> {
            requests.incrementAndGet();
            String data = "{\"id\":" + externalId + ", \"title\":\"" + title + "\", \"name\":\"" + title + "\","
                    + "\"genres\":" + genreList.get() + ","
                    + "\"release_date\":\"2022-01-01\",\"first_air_date\":\"2023-02-01\",\"overview\":\"짧은 소개\",\"poster_path\":\"/poster.jpg\"}";
            byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
            try {
            e.sendResponseHeaders(httpStatus.get(),bytes.length);
                e.getResponseBody().write(bytes);
            } finally { e.close(); }
        });
        server.start();
        client = new TmdbClient("http://127.0.0.1:" + server.getAddress().getPort() + "/3", "test-token");
        imports = new TmdbImportService(client, mapper, manager);
    }

    @After public void cleanup() {
        if (server != null) server.stop(0);
        if (user != 0) {
            db.update("DELETE FROM viewing_record WHERE user_id=?", user);
            db.update("DELETE FROM work WHERE created_by=?", user);
            db.update("DELETE FROM app_user WHERE id=?", user);
        }
        if (genre != 0) db.update("DELETE FROM genre WHERE id=?", genre);
        if (secondGenre != null) db.update("DELETE FROM genre WHERE id=?", secondGenre);
        if (createdDefault) db.update("DELETE FROM genre WHERE name='미분류' AND NOT EXISTS (SELECT 1 FROM work_genre WHERE genre_id=genre.id)");
    }

    @Test public void homeListsFreshTmdbWorksBeforePagingAndRespectsHiddenGenres() {
        List<Long> ids = new ArrayList<>();
        for (int index = 0; index < 7; index++) {
            long tmdbId = externalId + index;
            db.update("INSERT INTO work(title,media_type,source,external_id,created_by,external_fetched_at,created_at,poster_path) "
                    + "VALUES(?, 'MOVIE', 'TMDB', ?, ?, UTC_TIMESTAMP(), '2099-01-01', ?)",
                    title + " " + index, tmdbId, user, index == 3 ? null : "/poster.jpg");
            ids.add(db.queryForObject("SELECT id FROM work WHERE created_by=? AND external_id=?", Long.class, user, tmdbId));
        }
        db.update("UPDATE work SET external_fetched_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 181 DAY) WHERE id=?", ids.get(5));
        db.update("UPDATE work SET external_fetched_at=NULL WHERE id=?", ids.get(6));
        db.update("INSERT INTO work_genre(work_id,genre_id) VALUES(?,?)", ids.get(4), genre);
        db.update("INSERT INTO user_hidden_genre(user_id,genre_id) VALUES(?,?)", user, genre);

        for (int index = 0; index < 16; index++) {
            db.update("INSERT INTO work(title,media_type,created_by,created_at) VALUES(?, 'MOVIE', ?, '2099-01-02')",
                    title + " 직접 등록 " + index, user);
        }

        List<Map<String,Object>> works = mapper.recentTmdbWorks(user);
        List<Long> shown = new ArrayList<>();
        for (Map<String,Object> work : works) shown.add(((Number) work.get("id")).longValue());
        assertEquals(Arrays.asList(ids.get(3), ids.get(2), ids.get(1), ids.get(0)), shown);
        assertNull(works.get(0).get("posterPath"));
        assertEquals("/poster.jpg", works.get(1).get("posterPath"));

        db.update("DELETE FROM user_hidden_genre WHERE user_id=? AND genre_id=?", user, genre);
        assertEquals(ids.get(4).longValue(), ((Number) mapper.recentTmdbWorks(user).get(0).get("id")).longValue());
    }

    @Test public void repeatedConcurrentAndCrossMediaSelectionsKeepIdentity() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        Callable<Long> run = () -> { start.await(); return imports.importWork(user, "MOVIE", externalId, false); };
        long id;
        try {
            Future<Long> first = pool.submit(run), second = pool.submit(run);
            start.countDown();
            id = first.get(15, TimeUnit.SECONDS);
            assertEquals(id, (long) second.get(15, TimeUnit.SECONDS));
        } finally { pool.shutdownNow(); }
        int existingRequests = requests.get();
        assertEquals(id, imports.importWork(user, "MOVIE", externalId, false));
        assertEquals(existingRequests, requests.get());
        assertNotEquals(id, imports.importWork(user, "TV", externalId, false));
        assertEquals(2, db.queryForObject("SELECT COUNT(*) FROM work WHERE source='TMDB' AND external_id=?", Integer.class, externalId).intValue());
        List<Long> mapped = mapper.genreIds(id);
        assertEquals(Collections.singletonList(genre), mapped);
        assertEquals(Long.valueOf(externalId+1), db.queryForObject(
                "SELECT external_genre_id FROM work_tmdb_unmapped_genre WHERE work_id=?", Long.class, id));
        Map<String,Object> movie = mapper.get(id);
        assertEquals("/poster.jpg", movie.get("posterPath")); assertEquals("TMDB", movie.get("source"));
        assertEquals(externalId, ((Number) movie.get("externalId")).longValue());
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM viewing_record WHERE work_id=?", Integer.class, id).intValue());
    }

    @Test public void unifiedSearchAppliesMemberGenresAndReusesEvenExpiredIdentityWithoutWriting() {
        long movieId = imports.importWork(user, "MOVIE", externalId, false);
        String search = "{\"total_pages\":2,\"results\":["
                + "{\"id\":" + externalId + ",\"media_type\":\"movie\",\"title\":\"" + title + "\",\"genre_ids\":[" + externalId + "]},"
                + "{\"id\":" + externalId + ",\"media_type\":\"tv\",\"name\":\"" + title + "\",\"genre_ids\":[" + externalId + "]}]}";
        server.createContext("/3/search/multi", exchange -> {
            byte[] bytes = search.getBytes(StandardCharsets.UTF_8);
            try {
                exchange.sendResponseHeaders(200, bytes.length);
                exchange.getResponseBody().write(bytes);
            } finally { exchange.close(); }
        });
        CatalogSearchService searcher = new CatalogSearchService(client, mapper);
        QueryFilter q = new QueryFilter();
        q.setKeyword(title);
        TmdbClient.SearchPage all = searcher.external(user, q, 1);
        assertEquals(2, all.getPages());
        assertEquals(2, all.getWorks().size());
        assertEquals(movieId, all.getWorks().get(0).get("id"));
        assertEquals(true, all.getWorks().get(0).get("listedLocally"));
        assertNull(all.getWorks().get(1).get("id"));
        assertEquals("미분류", all.getWorks().get(1).get("genreNames"));

        q.setGenreId(genre);
        assertEquals(1, searcher.external(user, q, 1).getWorks().size());
        db.update("INSERT INTO user_hidden_genre(user_id,genre_id) VALUES(?,?)", user, genre);
        assertTrue(searcher.external(user, q, 1).getWorks().isEmpty());
        q.setGenreId(0);
        assertEquals("TV", searcher.external(user, q, 1).getWorks().get(0).get("mediaType"));
        db.update("DELETE FROM user_hidden_genre WHERE user_id=?", user);
        db.update("INSERT INTO user_hidden_genre(user_id,genre_id) VALUES(?,?)", user, mapper.unclassifiedGenre());
        db.update("UPDATE work SET external_fetched_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 181 DAY) WHERE id=?", movieId);
        List<Map<String,Object>> visible = searcher.external(user, q, 1).getWorks();
        assertEquals(1, visible.size());
        assertEquals(title, visible.get(0).get("title"));
        assertEquals(movieId, visible.get(0).get("id"));
        assertEquals(true, visible.get(0).get("refreshRequired"));
        assertEquals(false, visible.get(0).get("listedLocally"));
        assertEquals("외부 작품 정보 갱신 필요", mapper.get(movieId).get("title"));
        assertNull(mapper.externalWork("TV", externalId));
    }

    @Test public void manualCandidateRequiresExplicitSeparateRegistrationAndStaleEntryRefreshes() {
        db.update("INSERT INTO work(title,media_type,source,external_id,external_fetched_at,created_by) VALUES(?,'MOVIE','TMDB',?,UTC_TIMESTAMP(),?)",
                title, externalId + 1, user);
        db.update("INSERT INTO work(title,media_type,source,created_by) VALUES(?,'MOVIE','MANUAL',?)", title, user);
        long manual = db.queryForObject("SELECT id FROM work WHERE title=? AND created_by=? AND source='MANUAL'", Long.class, title,user);
        assertEquals(2, mapper.duplicates(title, "MOVIE").size());
        TmdbImportService.ConfirmationRequired conflict = assertThrows(TmdbImportService.ConfirmationRequired.class,
                () -> imports.importWork(user,"MOVIE",externalId,false));
        assertEquals(1, conflict.getMatches().size());
        assertEquals(manual, ((Number) conflict.getMatches().get(0).get("id")).longValue());
        long external = imports.importWork(user,"MOVIE",externalId,true);
        assertNotEquals(manual, external);
        assertEquals("MANUAL", mapper.get(manual).get("source"));
        db.update("UPDATE work SET external_fetched_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 181 DAY) WHERE id=?", external);
        assertEquals("외부 작품 정보 갱신 필요", mapper.get(external).get("title"));
        assertNull(mapper.get(external).get("posterPath"));
        int before = requests.get();
        assertEquals(external, imports.importWork(user,"MOVIE",externalId,false));
        assertEquals(before+1,requests.get());
        assertEquals(title, mapper.get(external).get("title"));
    }

    @Test public void sameTitleWithDistinctExternalIdOpensDirectlyAndLocalRankingUsesMyHistory() {
        db.update("INSERT INTO work(title,media_type,source,external_id,external_fetched_at,created_by) VALUES(?,'MOVIE','TMDB',?,UTC_TIMESTAMP(),?)",
                title, externalId + 1, user);
        long first = ((Number) mapper.externalWork("MOVIE", externalId + 1).get("id")).longValue();
        long second = imports.importWork(user, "MOVIE", externalId, false);
        assertNotEquals(first, second);
        db.update("INSERT INTO work(title,media_type,created_by) VALUES(?,'MOVIE',?)", title + " 2", user);
        long partial = db.queryForObject("SELECT id FROM work WHERE title=? AND created_by=?", Long.class, title + " 2", user);
        db.update("INSERT INTO viewing_record(user_id,work_id,viewed_on) VALUES(?,?,CURRENT_DATE),(?,?,CURRENT_DATE)",
                user, first, user, partial);
        QueryFilter q = new QueryFilter();
        q.setKeyword(title);
        List<Map<String,Object>> ordered = mapper.list(user, q);
        assertEquals(3, ordered.size());
        assertEquals(first, ordered.get(0).get("id"));
        assertEquals(second, ordered.get(1).get("id"));
        assertEquals(partial, ordered.get(2).get("id"));
    }

    @Test public void defaultGenreSurvivesAdminDeletionBeforeFirstUnmappedImport() {
        Long defaultGenre = mapper.unclassifiedGenre();
        assertNotNull(defaultGenre);
        assertNull(mapper.externalWork("TV", externalId));

        WorkService works = root.getBean(WorkService.class);
        InputError denial = assertThrows(InputError.class, () -> works.deleteGenre(defaultGenre, true));
        assertEquals(409, denial.getStatus());
        assertTrue(denial.getMessage().contains("미분류"));
        assertEquals(defaultGenre, mapper.unclassifiedGenre());

        // The fixture maps only a movie genre. Both TV genres must use the surviving default.
        long workId = imports.importWork(user, "TV", externalId, false);
        assertEquals(Collections.singletonList(defaultGenre), mapper.genreIds(workId));
    }

    @Test public void freshLegacyWorkRetriesWithoutChangingIdentityExpiryOrPersonalData() {
        long work = imports.importWork(user, "MOVIE", externalId, true);
        db.update("UPDATE work SET tmdb_genres_synced_at=NULL WHERE id=?",work);
        db.update("INSERT INTO viewing_record(user_id,work_id,viewed_on,rating,review) VALUES(?,?,'2026-11-01',4.5,'원문')",user,work);
        long record = db.queryForObject("SELECT id FROM viewing_record WHERE work_id=?",Long.class,work);
        db.update("INSERT INTO user_hidden_genre(user_id,genre_id) VALUES(?,?)",user,genre);
        java.sql.Timestamp expiryBasis = db.queryForObject("SELECT external_fetched_at FROM work WHERE id=?",java.sql.Timestamp.class,work);
        Map<String,Object> candidate = mapper.externalWork("MOVIE",externalId);
        assertNull(candidate.get("genresSyncedAt"));

        httpStatus.set(404);
        assertThrows(TmdbClient.Failure.class,()->imports.refreshStoredGenres(candidate));
        assertNull(mapper.externalWork("MOVIE",externalId).get("genresSyncedAt"));
        assertEquals(Collections.singletonList(genre),mapper.genreIds(work));
        httpStatus.set(200);
        genreList.set("[{\"id\":-1}]");
        assertThrows(TmdbClient.Failure.class,()->imports.refreshStoredGenres(candidate));
        assertNull(mapper.externalWork("MOVIE",externalId).get("genresSyncedAt"));

        db.update("INSERT INTO genre(name) VALUES(?)",title+" 둘");
        secondGenre = db.queryForObject("SELECT id FROM genre WHERE name=?",Long.class,title+" 둘");
        db.update("INSERT INTO external_genre_map VALUES('TMDB','MOVIE',?,?)",externalId+2,secondGenre);
        genreList.set("[{\"id\":"+(externalId+2)+"},{\"id\":"+(externalId+1)+"},{\"id\":"+externalId+"}]");
        assertEquals(TmdbImportService.GenreRefresh.UNMAPPED,imports.refreshStoredGenres(candidate));
        assertEquals(title+" 둘 · "+title,mapper.get(work).get("genreNames"));
        assertEquals(mapper.get(work).get("genreNames"),root.getBean(RecordMapper.class).get(user,record).get("genreNames"));
        assertEquals(Arrays.asList(1,3),db.queryForList("SELECT tmdb_position FROM work_genre WHERE work_id=? ORDER BY tmdb_position",Integer.class,work));
        assertEquals(TmdbImportService.GenreRefresh.CHANGED,imports.refreshStoredGenres(candidate));
        assertEquals(Integer.valueOf(1),db.queryForObject("SELECT COUNT(*) FROM work_tmdb_unmapped_genre WHERE work_id=?",Integer.class,work));

        db.update("INSERT INTO external_genre_map VALUES('TMDB','MOVIE',?,?)",externalId+1,genre);
        assertEquals(TmdbImportService.GenreRefresh.COMPLETE,imports.refreshStoredGenres(mapper.externalWork("MOVIE",externalId)));
        assertEquals(Arrays.asList(1,2),db.queryForList("SELECT tmdb_position FROM work_genre WHERE work_id=? ORDER BY tmdb_position",Integer.class,work));
        assertEquals(Integer.valueOf(0),db.queryForObject("SELECT COUNT(*) FROM work_tmdb_unmapped_genre WHERE work_id=?",Integer.class,work));
        assertEquals(expiryBasis,db.queryForObject("SELECT external_fetched_at FROM work WHERE id=?",java.sql.Timestamp.class,work));
        assertEquals("원문",root.getBean(RecordMapper.class).get(user,record).get("review"));
        assertEquals(Integer.valueOf(1),db.queryForObject("SELECT COUNT(*) FROM user_hidden_genre WHERE user_id=? AND genre_id=?",Integer.class,user,genre));
    }

    @Test public void genreFailureRollsBackWorkInsertion() {
        WorkMapper rejecting = (WorkMapper) Proxy.newProxyInstance(WorkMapper.class.getClassLoader(),
                new Class<?>[]{WorkMapper.class}, (object, method, args) -> {
                    if ("addExternalGenre".equals(method.getName())) throw new InputError("합성 장르 저장 실패", 409);
                    try { return method.invoke(mapper,args); }
                    catch (InvocationTargetException e) { throw e.getCause(); }
                });
        TmdbImportService isolated = new TmdbImportService(client,rejecting,manager);
        assertThrows(InputError.class, () -> isolated.importWork(user,"MOVIE",externalId,false));
        assertNull(mapper.externalWork("MOVIE",externalId));
    }
}
