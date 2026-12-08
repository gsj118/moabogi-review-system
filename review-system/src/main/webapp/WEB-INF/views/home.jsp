<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="journalPage" value="home" scope="request"/>
<%@ include file="common/header.jspf" %>
<div class="home-journal">
  <h1><c:out value="${pageTitle}"/></h1>

  <section class="home-recent" aria-labelledby="home-recent-heading">
    <header class="home-section-header">
      <h2 id="home-recent-heading">최근에 본 작품</h2>
      <c:if test="${not empty recent}"><span>감상일순</span></c:if>
    </header>
    <c:choose>
      <c:when test="${empty recent}">
        <div class="home-empty">
          <p>아직 남긴 감상이 없어요.</p>
          <a class="home-first-action" href="<c:url value='/works'/>">첫 감상 남기기</a>
        </div>
      </c:when>
      <c:otherwise>
        <ol class="home-record-list">
          <c:forEach var="r" items="${recent}">
            <li>
              <a class="home-record" href="<c:url value='/records/${r.id}'/>"
                 aria-labelledby="home-title-${r.id} home-meta-${r.id} home-score-${r.id}" aria-describedby="home-excerpt-${r.id}">
                <strong class="home-record-title" id="home-title-${r.id}"><c:out value="${r.title}"/></strong>
                <c:choose>
                  <c:when test="${r.rating != null}">
                    <span class="home-record-score rating" id="home-score-${r.id}"><span aria-hidden="true">★</span><span class="sr-only">평점</span> <fmt:formatNumber value="${r.rating}" pattern="0.0"/></span>
                  </c:when>
                  <c:otherwise><span class="home-record-score muted" id="home-score-${r.id}">미평점</span></c:otherwise>
                </c:choose>
                <span class="home-record-meta" id="home-meta-${r.id}">
                  <time class="home-record-date" datetime="<c:out value='${r.viewedOn}'/>"><c:out value="${r.viewedOn}"/></time>
                  · <c:out value="${r.mediaType == 'TV' ? '드라마' : '영화'}"/>
                  · <span class="home-record-order"><c:choose><c:when test="${r.viewingOrder == 1}">첫 기록</c:when><c:otherwise><c:out value="${r.viewingOrder}"/>번째 감상</c:otherwise></c:choose></span>
                </span>
                <span class="home-record-excerpt" id="home-excerpt-${r.id}"><c:choose><c:when test="${not empty r.reviewPreview}"><c:out value="${r.reviewPreview}"/></c:when><c:otherwise><span class="muted">남긴 감상평이 없습니다.</span></c:otherwise></c:choose></span>
              </a>
            </li>
          </c:forEach>
        </ol>
        <a class="home-link home-all" href="<c:url value='/records'/>">전체 기록 보기 <span aria-hidden="true">→</span></a>
      </c:otherwise>
    </c:choose>
  </section>

  <section class="home-month" aria-labelledby="home-month-heading">
    <header class="home-section-header">
      <h2 id="home-month-heading">이번 달, 나의 감상</h2>
      <span><time datetime="<c:out value='${filter.from}'/>"><c:out value="${filter.from}"/></time> ~ <time datetime="<c:out value='${filter.to}'/>"><c:out value="${filter.to}"/></time></span>
    </header>
    <%@ include file="common/metrics.jspf" %>
  </section>
  <nav class="home-links" aria-label="내 감상 더 보기">
    <a class="home-link" href="<c:url value='/states'/>">현재 시청 상태 보기 <span aria-hidden="true">→</span></a>
    <c:url var="monthlyStatsUrl" value="/stats">
      <c:param name="from" value="${filter.from}"/>
      <c:param name="to" value="${filter.to}"/>
    </c:url>
    <a class="home-link" href="<c:out value='${monthlyStatsUrl}'/>">이번 달 통계 보기 <span aria-hidden="true">→</span></a>
  </nav>

  <c:if test="${not empty recentTmdbWorks}">
    <section class="home-works" aria-labelledby="home-works-heading">
      <header class="home-section-header">
        <h2 id="home-works-heading">최근 등록된 영화와 드라마</h2>
        <a class="home-link" href="<c:url value='/works'/>">전체 작품 보기 <span aria-hidden="true">→</span></a>
      </header>
      <ul class="home-work-list">
        <c:forEach var="w" items="${recentTmdbWorks}">
          <li>
            <a class="home-work" href="<c:url value='/works/${w.id}'/>">
              <div class="tmdb-poster home-work-poster" aria-hidden="true">
                <span>포스터 없음</span>
                <c:if test="${not empty w.posterPath}">
                  <img hidden alt="" referrerpolicy="no-referrer" data-poster-path="<c:out value='${w.posterPath}'/>">
                </c:if>
              </div>
              <strong><c:out value="${w.title}"/></strong>
              <span class="home-work-meta"><c:out value="${w.mediaType == 'TV' ? '드라마' : '영화'}"/><c:if test="${not empty w.releaseYear}"> · <c:out value="${w.releaseYear}"/></c:if></span>
            </a>
          </li>
        </c:forEach>
      </ul>
      <aside class="tmdb-credit home-work-credit" aria-label="작품 정보 출처">
        <a href="https://www.themoviedb.org/"><img src="<c:url value='/resources/images/tmdb-logo.svg'/>" width="66" alt="TMDB"></a>
        <span lang="en">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</span>
      </aside>
    </section>
  </c:if>
</div>
<%@ include file="common/footer.jspf" %>
