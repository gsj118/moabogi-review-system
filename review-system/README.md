# 모아보기 — 영화·드라마 감상 기록 및 개인 취향 분석

## 팀 통합본 실행과 검토

테스트 DB에 아래의 스키마·마이그레이션을 적용하고, 프로젝트 루트에서 `build.cmd`와 전용 시험 서버(8082)를 실행합니다. 실제 TMDB를 쓰려면 서버를 시작할 때 `TMDB_READ_ACCESS_TOKEN`을 서버 프로세스에 전달합니다. 토큰이 없어도 회원·로컬 작품·감상 기록과 통계는 사용할 수 있습니다.

1. 작품 찾기에서 유형을 ‘모든 유형’으로 두고 `괴물`을 검색합니다. 2006년 영화와 2021년 드라마를 구별해 선택할 수 있습니다. 새 작품의 ‘감상 남기기’를 누르면 작성 화면이 열리고 ‘이 작품을 다 봤어요’는 기본 해제입니다. 취소한 뒤 같은 작품을 검색해 공용 작품 ID가 재사용되는지 확인합니다.
2. 같은 작품에 날짜순으로 3.0점/A, 미평점/B, 4.5점/C를 기록합니다. C 상세에서는 직전 감상 B의 원문과 A 대비 +1.5점이 표시되며, 두 원본 링크를 열 수 있습니다.
3. 작품 목록에서 숨길 장르를 선택한 뒤 다른 회원과 비교합니다. 내 감상 기록에서는 5.0점·0.5점 필터를 선택해 페이지를 이동합니다.

MySQL 검증은 아래 `verify` 명령을 사용합니다. 브라우저 검증은 전용 시험 서버와 `MOA_EVIDENCE_DIR`를 지정하고 `.setup/repov_fixture.py seed`를 실행한 후 진행합니다. 프로젝트 루트에서 `node .setup/team_tmdb_checks.cjs`(토큰 없음) 또는 `node .setup/team_tmdb_checks.cjs --live`(실제 인증), `node .setup/review_comparison_checks.cjs`, `node .setup/team_filter_checks.cjs`를 실행합니다. 종료 후 같은 증거 폴더로 `.setup/repov_fixture.py cleanup`을 실행합니다. 사례별 실제 결과와 독립 검토는 [팀 시험 위키](http://114.70.92.70:3000/projects/e-team-2026/wiki/시험계획_결과)에 기록합니다.

#91을 재현하려면 같은 시험 회원으로 과거 감상을 저장하고 브라우저에서 뒤로 간 다음 그대로 다시 저장합니다. 두 번째 저장은 첫 번째 감상 원문을 열고, 작품 상세의 이력은 한 건만 늘어야 합니다. 새 작성 화면을 열어 같은 날짜로 한 번 더 저장하면 별도의 감상으로 남습니다.

자동 확인은 전용 Tomcat(8082)과 별도의 로컬 MySQL `review_system_test`에서 실행합니다. `MOA_REVIEW_RUNTIME`은 이 시험 인스턴스의 `test.properties`, `mysql-client.cnf`, 시험용 `review-login.json`과 `tomcat`이 있는 폴더입니다. `MOA_T05_WORK_ID`에 시험용 영화 ID, `MOA_EVIDENCE_DIR`에 결과 폴더를 지정한 뒤 프로젝트 루트에서 `node review-system/src/test/browser/t05-record-recovery.cjs`를 실행합니다. 팀 통합 브라우저 시험은 `MOA_TEST_CONFIG_DIR`와 `MOA_TEST_PORT`로 별도 인스턴스의 설정과 포트를 지정할 수 있습니다.

## 10월 인계 기록

**2026-10-16 인계 기준선:** 기존 F01~F08·Repov 개선을 유지하고 조회 조건 개별 해제, 통계 작품 범위 보존, 뒤로가기 안내 복원, 긴 문자열 줄바꿈과 320px 날짜 표시를 보완했습니다. 현재 로컬 코드의 인계·재현 절차는 [team-handover.md](docs/team-handover.md)의 맨 위 절, 실제 실행 결과는 [verification.md](docs/verification.md)의 맨 위 절이 최신입니다. 아래에 나오는 기존 Redmine ZIP에는 이번 변경이 반영되지 않았습니다. 현재 서버 실행 여부는 실행 시 확인하세요.

현재 로컬 작업본은 **v0.1.1에 2026-10-16 사용 흐름 개선을 반영한 상태**입니다. [Repov 관찰·적용과 화면 전후](docs/사용자_관점_종합분석.md), [최신 검증](docs/verification.md)을 참고하세요. F01–F08과 추가 보완을 반영했습니다. 팀원은 아래 실행 안내를 따라 시작한 뒤 [역할별 인계·검토 절차](docs/team-handover.md)를 읽으세요. [이번 수정·실제 시험 결과](docs/fix-review-20261014.md)와 [레드마인 보완 #33](http://114.70.92.70:3000/issues/33)을 연결합니다. 대표 담당 계획과 팀원의 실제 수행은 구분합니다.
직전 재검토에서는 기록 목록의 작품 범위 표시/해제를 적용하고, 기존 분석 문서에 증거 분류·후보 판단·발표4사례를 통합했습니다. 그 이후의 인계 보완은 위 최신 안내를 따릅니다.

팀 E의 2026-10-12 최종 제안요청서를 기준으로 기존 Spring Legacy MVC 프로젝트를 이어서 개발했습니다. 이번 요청에서 DB를 MySQL·MyBatis로 확정했습니다. 제출한 HWP와 회의록은 수정하지 않았습니다.

## 실행

현재 PC에서는 프로젝트 상위 자료 폴더에서 실행합니다.

1. `start-db.cmd`: 과제용 MySQL 시작. 이미 실행 중이면 중복 실행하지 않습니다. DB가 꺼진 상태의 첫 시작 오류를 보완했습니다.
2. `start-server.cmd`: 8080 사용 여부를 먼저 검사한 뒤 Maven 빌드·외부 Tomcat 9 실행을 수행합니다. DB 시작도 확인합니다.
3. 브라우저에서 **http://localhost:8080/**를 열고 회원가입·로그인합니다.
4. 종료할 때 `stop-server.cmd`, DB도 종료할 때 `stop-db.cmd`를 사용합니다.

실행할 때 앱 서버와 DB의 현재 상태를 확인합니다. 이미 8080 포트가 사용 중이면 새 서버를 중복 실행하지 마세요. STS로 실행하려면 먼저 명령어 서버를 종료하고 `start-sts.cmd` → 프로젝트 우클릭 → Run As → Run on Server를 선택합니다. STS의 서버는 Servers 창에서 종료합니다.

`build.cmd`는 `review-system/target/ROOT.war`를 생성합니다. `dev-shell.cmd`에서는 JDK 15와 Maven이 적용됩니다. 기존 PC의 다른 Java와 Eclipse는 유지했습니다.

시험 DB의 브라우저 재현·fixture 생성/정리는 [인계 문서](docs/team-handover.md)의 전용 8082 서버 절차를 따릅니다. MySQL 통합시험은 review_system_test만 초기화합니다. 실제 앱·시연 DB를 시험 설정으로 지정하지 마세요.

## 고정한 버전

| 구성 | 버전 |
| --- | --- |
| STS / 실제 JDK / Maven | 3.9.18 / OpenJDK 15.0.2 / 3.9.9 |
| Spring Framework 모든 모듈 | 5.3.39, BOM으로 일치 |
| 컴파일 source / target | 1.8 / 1.8, Java 8 문법·API 사용 |
| Tomcat / Servlet | 9.0.123 / javax.servlet 3.1 |
| MySQL Community Server | 8.4.11 LTS, InnoDB, utf8mb4 |
| MyBatis / MyBatis-Spring | 3.5.19 / 2.1.2 |
| Connector/J / HikariCP | 8.4.0 / 4.0.3 |
| Spring Security / BCrypt | 5.8.16 / cost 12 |
| JSP / JSTL / Logback | JSP 2.3 / 1.2 / 1.2.13 |
| DBeaver Community | 26.2.2, 자체 JRE 25.0.4.1 사용 |

MyBatis-Spring 2.1은 Spring 5·Java 8 이상 조합입니다. HikariCP는 Java 8용 4.0.3을 선택했습니다. Java 8에서 실행 가능한 라이브러리를 JDK 15로 검증했습니다. 근거 링크는 [설계 문서](docs/design.md)에 있습니다.

## DB 설정과 비밀값

코드는 `LocalSettings`에서 다음 순서로 실제 설정 파일을 읽습니다.

1. JVM 옵션 `-Dreview.config=절대경로`
2. 환경변수 `REVIEW_CONFIG=절대경로`
3. 기본 경로 `%USERPROFILE%\dev\review-system\config\application.properties`

`DB_URL`, `DB_USER`, `DB_PASSWORD` 환경변수가 있으면 해당 파일의 값을 덮어씁니다. `.env` 자동 로딩에는 의존하지 않습니다. `config/application.properties.example`은 비밀값 없는 예시입니다.

현재 PC에서는 임의의 강한 비밀번호를 생성하여 **프로젝트 밖** 사용자 전용 `config` 폴더에 보관했습니다. 앱은 `review_app` 계정으로 `review_system`의 SELECT·INSERT·UPDATE·DELETE 권한만 사용합니다. root는 초기 스키마와 관리 작업에만 사용합니다. 비밀번호를 코드·문서·명령줄 인수에 넣지 않습니다.

| 용도 | DB / 설정 파일 |
| --- | --- |
| 앱 | `review_system` / 외부 `application.properties` |
| 통합시험 | `review_system_test` / 외부 `test.properties` |
| 합성 성능시험 | `review_system_perf` / 외부 `performance.properties` |
| CLI 관리 | 외부 `mysql-admin.cnf` |
| CLI 앱 / 시험 | 외부 `mysql-app.cnf` / `mysql-test.cnf` |

DB 계정과 앱의 회원 계정은 서로 다릅니다. 앱의 일반 회원에게 관리 권한을 자동 부여하지 않습니다. 등록한 특정 계정을 관리자로 지정할 때만 상위 폴더의 PowerShell에서 아래 명령을 명시적으로 실행합니다.

```powershell
.\.setup\promote_admin.ps1 -Username 등록된아이디
```

해당 회원은 로그아웃 후 다시 로그인해야 권한이 갱신됩니다. 관리자도 다른 회원의 개인 기록은 볼 수 없습니다.

## DBeaver 연결

상위 폴더의 `start-dbeaver.cmd` → **Database → New Database Connection → MySQL**을 선택합니다.

| Main 탭 항목 | 값 |
| --- | --- |
| Server Host | localhost |
| Port | 3306 |
| Database | review_system |
| Username | review_app |
| Password | 외부 `application.properties`의 `db.password` 값 |

로컬 실습 연결에서 필요한 경우 Driver properties의 `allowPublicKeyRetrieval=true`, `sslMode=DISABLED`, `connectionTimeZone=Asia/Seoul`을 지정하고 Test Connection을 실행합니다. 최초 JDBC 드라이버 다운로드에는 인터넷이 필요합니다. DBeaver는 자체 JRE를 사용하므로 STS의 JDK 15를 변경하지 않습니다.

새 PC에서는 전용 DB와 계정을 만들고, 관리자 연결에서 `db/schema.sql`과 기본 장르 데이터를 적용한 뒤 `db/migrations/`의 SQL을 파일명 순으로 실행합니다. 기존 DB는 백업 후 같은 마이그레이션만 실행합니다. `20261127_team_integration.sql`은 기존 작품·감상 ID를 보존하고 회원별 장르 숨김, 외부 장르 매핑과 TMDB 메타데이터 열을 추가합니다. 자동 설치 도구도 같은 순서를 따릅니다. 앱 기동 시에는 스키마를 변경하지 않습니다.

`20261203_tmdb_genres.sql`을 적용한 기존 DB는 새 WAR를 배치한 뒤 장르를 한 차례 갱신합니다. `dev-shell.cmd`에서 대상 Tomcat의 `CATALINA_BASE`, DB 설정 파일과 `TMDB_READ_ACCESS_TOKEN`을 확인하고 아래 명령을 실행합니다.

```bat
java -cp "%CATALINA_BASE%\webapps\ROOT\WEB-INF\classes;%CATALINA_BASE%\webapps\ROOT\WEB-INF\lib\*;%CATALINA_HOME%\lib\*" org.mnu.tools.TmdbGenreRefresh "%USERPROFILE%\dev\review-system\config\application.properties"
```

시험 DB에는 마지막 인수로 해당 인스턴스의 설정 파일을 지정합니다. `COMPLETE`는 장르 갱신 완료를 뜻합니다. `RETRY`는 외부 조회 또는 저장 실패, `UNMAPPED`는 아직 연결할 장르가 남은 경우입니다. 같은 명령을 다시 실행하면 완료된 작품은 건너뜁니다.

## Windows 네이티브 재설치

상위 폴더의 `.setup` 스크립트는 Python 3 표준 라이브러리와 PowerShell을 사용합니다. Docker가 필요하지 않습니다.

```powershell
python .setup/install_tools.py
python .setup/configure_tools.py
python .setup/install_database_tools.py
python .setup/configure_database.py
python .setup/configure_runtime.py
.\build.cmd -B -ntp
.\.setup\configure_workspace.ps1
python .setup/configure_runtime.py
```

DB 설치 스크립트는 다른 DB나 Windows 서비스·데이터 폴더를 삭제하지 않습니다. 3306이 사용 중이면 기존 서비스의 설정을 확인하고 전용 DB와 계정을 별도로 만드세요. `mysqld`가 시작되지 않으면 Microsoft Visual C++ x64 런타임 유무와 외부 `mysql-logs/mysql.err`을 확인합니다. 새 PC에서 이미 초기화된 MySQL을 연결하려면 예시 설정을 수정하고 스키마를 수동 적용합니다.

MySQL은 `%USERPROFILE%\dev\review-system\mysql-data`를 쓰는 전용 네이티브 프로세스로 구성했습니다. Windows 서비스 등록이나 PC 부팅 시 자동 시작은 설정하지 않았습니다.

## 시연 순서

1. 가입·로그인 → 작품 찾기 → 없으면 직접 등록, 여러 장르 선택
2. 작품 상세에서 ‘보고 싶음’ 또는 ‘시청 중’ 지정
3. **감상 남기기**에서 본 날짜와 감상을 입력하고 **감상 저장**을 누릅니다. 기본값은 현재 시청 상태를 유지합니다.
4. 시청 상태도 완료로 바꾸려면 저장 전에 **이 작품을 다 봤어요**를 선택합니다. 이미 완료한 작품에는 감상 한 건만 추가합니다.
5. **상태만 완료**: 날짜 있는 기록 없이 상태만 완료
6. 같은 작품을 별개 기록으로 재감상 → 조건별 조회·수정·삭제
7. 통계에서 기간 설정 → 건수·작품 수·재감상 구분 → 대표 평점의 원본 기록 이동

시연 데이터는 명시적 실행으로 추가했습니다. `demo_viewer` 로그인 정보는 외부 `config/demo-account.properties`에만 있습니다. 임의로 실제 사용자 데이터와 합쳐 초기화하지 않습니다.

```powershell
python .setup/seed_data.py demo
```

2026년 10월 조회 기대값: 기록 4건, 작품 2개, 재감상 작품 2개, 재감상 추가 3회, 미평점 1건. 장르별 대표 평점은 드라마 4.25(n=2), SF 4.50(n=1)입니다. 자세한 SQL은 `db/demo-data.sql`에 있습니다.

## 시험 재현

실제 MySQL 통합시험은 **시험 DB만** 사용합니다. 상위 폴더에서 다음을 실행합니다.

```powershell
.\build.cmd -B -ntp verify "-Dreview.config=$env:USERPROFILE\dev\review-system\config\test.properties"
```

일반 `build.cmd`는 통합시험을 수행하지 않습니다. 시험 설정이 없으면 통합시험은 skip 표시가 나오므로, 빌드 성공을 실제 DB 시험 성공으로 해석하지 마세요. 시험은 DB 이름이 `review_system_test`인지 확인한 뒤 그 DB의 합성 데이터만 초기화합니다.

브라우저 자동 시험은 `.setup/browser_checks.cjs`(새 실행 증거는 docs/evidence/browser-실행일에 저장, 미래 날짜는 서버 오늘의 다음 날, 실제 비율 문자열 검사 포함), 성능 데이터 생성은 `.setup/seed_data.py performance`, 성능 브라우저 측정은 `.setup/performance_checks.cjs`입니다. 브라우저 시험에는 Node·Playwright·Chrome이 추가로 필요하며 앱 실행 자체에는 필요하지 않습니다. 성능 데이터 생성은 `review_system_perf`만 초기화합니다. 성능 서버는 `.setup/server_control.py start --performance`로 8081/8006 포트에 실행합니다.

실제 수행 결과·미실행 항목: [검증 결과](docs/verification.md). 구조·ERD·URL·통계 계산 규칙: [설계](docs/design.md). 요구사항과 코드·시험 연결: [구현 상태](docs/requirements.md).

후속 신규 사용자 탐색 결과: [사용자 관점 종합 분석](docs/사용자_관점_종합분석.md). 30개 시나리오와 화면 증거, 개선 우선순위를 기록했습니다. 이는 2026-10-13 수정 전 관찰입니다. **비율 오류와 F02–F08은 v0.1.1에서 수정·검증했습니다.** 당시 분석은 그대로 보존하고 새 결과를 위 수정 문서에 연결합니다.

## 조건부 기능과 과제 운영 기준

게시판·댓글·파일 첨부는 이번 제출에서 유보했습니다. TMDB는 채택 항목이며 실제 API 검증은 통합본의 시험 커밋과 실행 환경을 기준으로 팀 시험 위키에서 확인합니다.

2026-12-15에 확정한 [과제 운영 기준](http://114.70.92.70:3000/issues/70)을 적용합니다.

- 회원 정보는 계정 확인과 개인 기록 제공에 사용합니다. 문의와 삭제 요청은 E팀 구서준(PM)이 받습니다. 프로젝트 종료 후 30일 이내에 회원 정보·감상 기록·시청 상태와 그 백업 사본을 삭제합니다.
- 주 1회와 주요 변경 전에 백업하고 접근을 제한해 별도 보관합니다. 복원 시 격리 DB에서 원본과 대조한 뒤 적용합니다.
- TMDB 정보는 취득·갱신 후 180일이 지나면 표시를 중단하고 갱신하거나 정리합니다. 로컬 작품 ID와 개인 기록은 보존합니다.
- 입력 오류 안내는 3초 이내, 목록·통계는 최초 2초 이내와 반복 3회 각각 1초 이내가 기준입니다. [성능 기준을 넘긴 3건](docs/verification.md)은 재측정이 필요합니다.

이 기준은 과제용 로컬 실행에 적용합니다. 실제 HTTPS 배포, Secure 쿠키와 TLS DB 연결, 프로젝트 종료 시점의 일괄 삭제는 검증하지 않았습니다.
