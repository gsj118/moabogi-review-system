<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<c:set var="journalPage" value="stats" scope="request"/>
<%@ include file="common/header.jspf" %>
<div class="stats-journal">
  <h1><c:out value="${pageTitle}"/></h1>
  <div class="stats-scope">
    <div>
      <c:choose>
        <c:when test="${empty filter.from && empty filter.to}">전체 기간</c:when>
        <c:when test="${empty filter.to}"><c:out value="${filter.from}"/>부터</c:when>
        <c:when test="${empty filter.from}"><c:out value="${filter.to}"/>까지</c:when>
        <c:otherwise><c:out value="${filter.from}"/> ~ <c:out value="${filter.to}"/></c:otherwise>
      </c:choose>
      <c:if test="${not empty filter.keyword}"> · 제목 ‘<c:out value="${filter.keyword}"/>’</c:if>
      <c:if test="${not empty filter.mediaType}"> · <c:out value="${filter.mediaType == 'TV' ? '드라마' : (filter.mediaType == 'MOVIE' ? '영화' : filter.mediaType)}"/></c:if>
      <c:if test="${filter.genreId > 0}"><c:forEach var="g" items="${genres}"><c:if test="${g.id == filter.genreId}"> · <c:out value="${g.name}"/></c:if></c:forEach></c:if>
      <c:if test="${filter.workId > 0}"> · 선택 작품 #<c:out value="${filter.workId}"/></c:if>
    </div>
    <a class="stats-link" href="#stats-filters">조회 조건</a>
  </div>

  <c:if test="${not empty report}">
    <section aria-labelledby="stats-genres-title" class="stats-genres">
      <div class="stats-heading">
        <h2 id="stats-genres-title">장르별 감상</h2>
        <c:if test="${not empty report.representatives}">
          <a class="stats-link stats-source-jump" href="#stats-sources">평점 원본 보기 <span aria-hidden="true">↓</span></a>
        </c:if>
      </div>
      <c:choose>
        <c:when test="${report.summary.recordCount == 0}">
          <p class="notice" role="status">선택한 조건의 감상 기록이 없습니다. 기간이나 작품 조건을 바꿔 보세요.</p>
        </c:when>
        <c:otherwise>
          <dl class="stats-leaders">
            <div class="frequency-leader">
              <dt>가장 많이 봄<c:if test="${fn:length(report.mostViewedGenres) > 1}"><span class="stats-tie">공동 1위</span></c:if></dt>
              <dd>
                <c:if test="${empty report.mostViewedGenres}">집계된 장르 없음</c:if>
                <c:forEach items="${report.mostViewedGenres}" var="g">
                  <span class="stats-leader-item"><strong class="genre-name"><c:out value="${g.name}"/></strong>
                    <span class="genre-count"><c:out value="${g.recordCount}"/>건</span></span>
                </c:forEach>
              </dd>
            </div>
            <div class="rating-leader">
              <dt>가장 높게 평가함<c:if test="${fn:length(report.topRatedGenres) > 1}"><span class="stats-tie">공동 1위</span></c:if></dt>
              <dd>
                <c:if test="${empty report.topRatedGenres}"><span class="muted">평가한 작품 없음</span></c:if>
                <c:forEach items="${report.topRatedGenres}" var="g">
                  <span class="stats-leader-item"><strong class="genre-name"><c:out value="${g.name}"/></strong>
                    <span class="genre-average rating">평균 <fmt:formatNumber value="${g.averageRating}" pattern="0.00"/>점</span>
                    <span class="genre-sample">평가 작품 <c:out value="${g.sampleSize}"/>개</span></span>
                </c:forEach>
              </dd>
            </div>
          </dl>
        </c:otherwise>
      </c:choose>
      <div class="two-column stats-rankings">
        <section class="stats-frequency" aria-labelledby="stats-frequency-title">
          <header class="stats-rank-heading">
            <h3 id="stats-frequency-title">많이 본 장르</h3><span>감상 횟수</span>
          </header>
          <c:forEach items="${report.genres}" var="g">
            <div class="chart-row">
              <span><span class="genre-name"><c:out value="${g.name}"/></span>
                <c:if test="${fn:length(report.mostViewedGenres) > 1 && g.recordCount == report.mostViewedGenres[0].recordCount}"><small class="stats-tie">공동 1위</small></c:if></span>
              <progress max="${report.summary.recordCount == 0 ? 1 : report.summary.recordCount}" value="${g.recordCount}"
                        aria-label="<c:out value='${g.name}'/> 감상 기록 건수"></progress>
              <strong class="genre-count"><c:out value="${g.recordCount}"/>건</strong>
            </div>
          </c:forEach>
          <p class="chart-note">복수 장르 작품은 각 장르에 반영됩니다. 장르 건수 합계가 전체 기록 수를 넘을 수 있어요.</p>
        </section>
        <section class="stats-ratings" aria-labelledby="stats-ratings-title">
          <header class="stats-rank-heading">
            <h3 id="stats-ratings-title">높게 평가한 장르</h3><span>작품별 대표 평점</span>
          </header>
          <c:forEach items="${report.highRatedGenres}" var="g">
            <div class="genre-rating">
              <div><strong class="genre-name"><c:out value="${g.name}"/></strong>
                <c:if test="${fn:length(report.topRatedGenres) > 1 && g.averageRating == report.topRatedGenres[0].averageRating}"><span class="stats-tie">공동 1위</span></c:if>
                <small><span class="genre-sample">평가 작품 <c:out value="${g.sampleSize}"/>개</span>
                  <c:if test="${g.sampleSize > 0 && g.sampleSize < 3}"><span> · 표본 적음</span></c:if>
                </small>
              </div>
              <c:choose>
                <c:when test="${g.averageRating != null}">
                  <strong class="genre-average rating">평균 <fmt:formatNumber value="${g.averageRating}" pattern="0.00"/>점</strong>
                </c:when>
                <c:otherwise><span class="muted">평점 없음</span></c:otherwise>
              </c:choose>
            </div>
          </c:forEach>
          <p class="chart-note">기간 내 최신 유효 평점 1개를 작품별로 반영합니다. 미평점은 0점이 아니며, 장르 평균의 단순 평균을 전체 평균으로 사용하지 않습니다.</p>
        </section>
      </div>
    </section>

    <section class="stats-section" aria-labelledby="stats-sources">
      <h2 id="stats-sources" tabindex="-1">장르 평가에 사용한 대표 기록</h2>
      <c:choose>
        <c:when test="${empty report.representatives}">
          <p>선택 기간에 유효 평점이 없어요. 기록에 평점을 남기면 장르별 평가를 볼 수 있어요.</p>
        </c:when>
        <c:otherwise>
          <div class="table-wrap"><table class="stats-sources-table">
            <caption class="sr-only">작품별 최신 유효 평점의 원본 기록</caption>
            <thead><tr><th scope="col">작품</th><th scope="col">감상일</th><th scope="col">대표 평점</th><th scope="col">원본 기록</th></tr></thead>
            <tbody>
              <c:forEach items="${report.representatives}" var="r">
                <c:url var="sourceUrl" value="/records/${r.recordId}"/>
                <tr><td><a class="link" href="<c:out value='${sourceUrl}'/>"><c:out value="${r.title}"/></a></td>
                  <td data-label="감상일"><c:out value="${r.viewedOn}"/></td>
                  <td class="rating" data-label="대표 평점">★ <fmt:formatNumber value="${r.rating}" pattern="0.0"/></td>
                  <td><a class="link" href="<c:out value='${sourceUrl}'/>">원본 보기 →</a></td></tr>
              </c:forEach>
            </tbody>
          </table></div>
        </c:otherwise>
      </c:choose>
    </section>
  </c:if>

  <section class="stats-section" aria-labelledby="stats-filters">
    <h2 id="stats-filters" tabindex="-1">조회 조건</h2>
    <c:if test="${not empty message}">
      <p class="muted small-text">입력한 기간: 시작일 <c:out value="${filter.from}"/> · 종료일 <c:out value="${filter.to}"/>. 아래에서 날짜를 고쳐 다시 조회하세요.</p>
    </c:if>
    <form class="filters" action="<c:url value='/stats'/>" method="get">
      <%@ include file="common/filter.jspf" %>
      <c:if test="${filter.sort == 'oldest' || filter.sort == 'rating' || filter.sort == 'ratingLow'}"><input type="hidden" name="sort" value="<c:out value='${filter.sort}'/>"></c:if>
    </form>
    <p class="muted small-text">감상일의 시작·종료일을 모두 포함합니다. 날짜를 비우면 전체 기간을 조회합니다.</p>
  </section>

  <c:if test="${not empty report}">
    <section class="stats-section" aria-labelledby="stats-activity-title">
      <h2 id="stats-activity-title">감상 활동</h2>
      <%@ include file="common/metrics.jspf" %>
      <c:url var="statsRecordsUrl" value="/records">
        <c:forTokens items="keyword,mediaType,genreId,workId,from,to,sort" delims="," var="condition">
          <c:param name="${condition}" value="${filter[condition]}"/>
        </c:forTokens>
      </c:url>
      <p><a class="stats-link stats-records-link" href="<c:out value='${statsRecordsUrl}'/>">이 조건의 감상 기록 보기 →</a></p>
      <details class="stats-basis"><summary>이 통계를 읽는 기준</summary>
        <p>이 화면은 선택한 기간·조건에 해당하는 감상을 집계합니다. 작품 상세의 전체 이력 요약과 범위가 다를 수 있어요.</p>
        <ul><li>기록 수는 감상 횟수, 작품 수는 중복을 뺀 작품 수입니다.</li>
          <li>재감상 여부는 기간 밖의 첫 감상까지 포함한 전체 이력의 순서로 판정합니다.</li>
          <li>장르 평가는 선택 기간 안의 작품별 최신 유효 평점 1개를 사용합니다. 최신 기록이 미평점이어도 그 전의 기간 내 유효 평점을 사용해요.</li>
          <li>복수 장르는 각 장르에 반영하며, 유효 평점 비율의 분모는 전체 기록 수입니다. 현재 상태별 작품 수는 기간과 무관합니다.</li>
        </ul>
      </details>
    </section>
<div class="two-column section-gap"><section class="panel pad"><h2>기간별 감상량</h2><c:choose><c:when test="${empty report.months}"><p class="muted">이 기간의 감상 기록이 없습니다.</p></c:when><c:otherwise><c:forEach items="${report.months}" var="m"><div class="chart-row"><span><c:out value="${m.month}"/></span><progress max="${report.summary.recordCount==0?1:report.summary.recordCount}" value="${m.recordCount}" aria-label="${m.month} 감상량"></progress><strong><c:out value="${m.recordCount}"/>건</strong></div><small class="muted">서로 다른 작품 <c:out value="${m.workCount}"/>개</small></c:forEach></c:otherwise></c:choose></section><section class="panel pad"><h2>평점 분포</h2><c:if test="${empty report.distribution}"><p class="muted" data-rating-empty><c:choose><c:when test="${report.summary.recordCount==0}">집계할 감상 기록이 없습니다.</c:when><c:otherwise>이 조건의 기록은 모두 미평점입니다. 평점을 남기면 분포를 볼 수 있어요.</c:otherwise></c:choose></p></c:if><c:forEach items="${report.distribution}" var="d"><div class="chart-row"><span class="rating">★ <fmt:formatNumber value="${d.rating}" pattern="0.0"/></span><progress max="${report.summary.recordCount==0?1:report.summary.recordCount}" value="${d.recordCount}" aria-label="${d.rating}점 기록 수"></progress><strong><c:out value="${d.recordCount}"/>건</strong></div></c:forEach><p class="chart-note">미평점 기록: <strong><c:out value="${report.summary.unratedCount}"/>건</strong> · 유효 평점 비율: <c:choose><c:when test="${report.summary.recordCount==0}"><span id="rated-percent">—</span></c:when><c:otherwise><span id="rated-percent"><fmt:formatNumber value="${report.summary.ratedPercent}" pattern="0.#"/>%</span></c:otherwise></c:choose></p></section></div>
<div class="two-column section-gap"><section class="panel pad soft"><h2>현재 상태별 작품 수</h2><p class="muted small-text">조회 기간과 관계없이 작품의 현재 상태를 보여 줍니다. 감상 횟수는 직접 남긴 기록을 셉니다.</p><div class="state-grid"><c:forEach items="${stateLabels}" var="s"><div><span><c:out value="${s.value}"/></span><strong><c:out value="${report.stateCounts[s.key]}"/><small>개</small></strong></div></c:forEach></div><a class="link" href="<c:url value='/states'/>">상태 목록 보기 →</a></section><section class="panel pad"><h2>영화와 드라마</h2><div class="state-grid"><div><span>영화 감상 기록</span><strong><c:out value="${report.mediaCounts.MOVIE}"/><small>건</small></strong></div><div><span>드라마 감상 기록</span><strong><c:out value="${report.mediaCounts.TV}"/><small>건</small></strong></div></div><c:forEach items="${report.media}" var="m"><p class="muted small-text"><c:out value="${m.mediaType=='MOVIE'?'영화':'드라마'}"/>: 고유 작품 <c:out value="${m.workCount}"/>개</p></c:forEach><p class="chart-note">건수는 감상 기록·작품 단위입니다. 시청 시간이나 회차 수를 의미하지 않습니다.</p></section></div>
  </c:if>
</div>
<%@ include file="common/footer.jspf" %>
