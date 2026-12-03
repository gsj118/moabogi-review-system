package org.mnu.tools;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import com.zaxxer.hikari.HikariDataSource;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionTemplate;
import org.mnu.config.RootConfig;
import org.mnu.domain.InputError;
import org.mnu.external.TmdbClient;
import org.mnu.mapper.WorkMapper;
import org.mnu.service.TmdbImportService;
import org.springframework.dao.DataAccessException;

/** 선택한 설정의 기존 TMDB 작품만 갱신합니다. 미완료 작품은 다음 실행 대상에 남습니다. */
public final class TmdbGenreRefresh {
    private TmdbGenreRefresh() {}

    public static void main(String[] args) throws Exception {
        if (args.length != 1 || !Files.isRegularFile(Paths.get(args[0]))) {
            System.err.println("Usage: TmdbGenreRefresh <review.properties>");
            System.exit(2);
        }
        System.setProperty("review.config", args[0]);
        RootConfig config = new RootConfig();
        TmdbClient client = config.tmdbClient();
        if (!client.isEnabled()) {
            System.err.println("TMDB is not configured.");
            System.exit(2);
        }
        boolean complete;
        try (HikariDataSource data = config.dataSource()) {
            SqlSessionFactory factory = config.sqlSessionFactory(data);
            WorkMapper mapper = new SqlSessionTemplate(factory).getMapper(WorkMapper.class);
            complete = refresh(new TmdbImportService(client, mapper, config.transactionManager(data)));
        }
        if (!complete) System.exit(1);
    }

    private static boolean refresh(TmdbImportService service) {
        long afterId = 0;
        boolean complete = true;
        List<Map<String,Object>> page;
        while (!(page = service.pendingGenreRefreshes(afterId)).isEmpty()) {
            for (Map<String,Object> work : page) {
                afterId = ((Number) work.get("id")).longValue();
                try {
                    TmdbImportService.GenreRefresh result = service.refreshStoredGenres(work);
                    System.out.println("work=" + afterId + " " + result);
                    if (result != TmdbImportService.GenreRefresh.COMPLETE) complete = false;
                } catch (TmdbClient.Failure failure) {
                    System.err.println("work=" + afterId + " RETRY " + failure.getKind());
                    if (failure.getStatus() == 429 || "AUTH_ERROR".equals(failure.getKind())) return false;
                    complete = false;
                } catch (InputError failure) {
                    System.err.println("work=" + afterId + " RETRY status=" + failure.getStatus());
                    complete = false;
                } catch (DataAccessException failure) {
                    System.err.println("work=" + afterId + " RETRY database=" + failure.getClass().getSimpleName());
                    complete = false;
                }
            }
        }
        return complete;
    }
}
