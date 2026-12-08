<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<% request.setAttribute("journalPage", "catalog"); %>
<%@ include file="common/header.jspf" %>
<c:url var="newWorkUrl" value="/works/new">
  <c:param name="title" value="${filter.keyword}"/>
  <c:if test="${not empty filter.mediaType}"><c:param name="mediaType" value="${filter.mediaType}"/></c:if>
  <c:if test="${filter.genreId > 0}"><c:param name="genreId" value="${filter.genreId}"/></c:if>
</c:url>
<section class="catalog" aria-labelledby="catalog-title">
  <header class="catalog-head">
    <h1 id="catalog-title">작품 찾기</h1>
    <a class="catalog-link" href="<c:out value='${newWorkUrl}'/>">＋ 작품 직접 등록</a>
  </header>
  <form class="catalog-search filters" method="get" action="<c:url value='/works'/>" role="search" aria-label="작품 검색">
    <noscript><input type="hidden" name="combined" value="true"></noscript>
    <div class="catalog-query">
      <label class="sr-only" for="keyword">작품 제목</label>
      <input type="search" id="keyword" name="keyword" maxlength="200" placeholder="작품 제목 검색" value="<c:out value='${filter.keyword}'/>">
      <button type="submit">검색</button>
    </div>
    <div class="catalog-facets">
      <label class="catalog-facet" for="mediaType"><span class="sr-only">작품 </span><span class="facet-caption sr-only">유형</span>
      <select id="mediaType" name="mediaType">
        <option value="">모든 유형</option>
        <option value="MOVIE" ${filter.mediaType == 'MOVIE' ? 'selected' : ''}>영화</option>
        <option value="TV" ${filter.mediaType == 'TV' ? 'selected' : ''}>드라마</option>
      </select></label>
      <label class="catalog-facet" for="genreId"><span class="facet-caption sr-only">장르</span>
      <select id="genreId" name="genreId">
        <option value="0">모든 장르</option>
        <c:forEach items="${genres}" var="g">
          <option value="${g.id}" ${filter.genreId == g.id ? 'selected' : ''}><c:out value="${g.name}"/></option>
        </c:forEach>
      </select></label>
      <c:if test="${not empty filter.keyword || not empty filter.mediaType || filter.genreId > 0 || queryError}">
        <a class="catalog-link" href="<c:url value='/works'/>">조회 조건 초기화</a>
      </c:if>
    </div>
    <%@ include file="common/applied-filters.jspf" %>
  </form>

  <c:if test="${not queryError}">
    <c:set var="searching" value="${not empty filter.keyword}"/>
    <c:set var="combinedView" value="${searching && param.combined == 'true'}"/>
    <c:set var="progressive" value="${searching && not combinedView}"/>
    <c:set var="showEmpty" value="${empty works && (not searching || (combinedView && empty searchError && not hasMore && externalSearchEnabled))}"/>
    <c:url var="pageUrl" value="/works/search-page">
      <c:param name="keyword" value="${filter.keyword}"/><c:param name="mediaType" value="${filter.mediaType}"/><c:param name="genreId" value="${filter.genreId}"/>
    </c:url>
    <c:url var="combinedUrl" value="/works">
      <c:param name="keyword" value="${filter.keyword}"/><c:param name="mediaType" value="${filter.mediaType}"/><c:param name="genreId" value="${filter.genreId}"/><c:param name="combined" value="true"/>
    </c:url>
    <div <c:if test="${progressive}">data-catalog-search data-page-url="<c:out value='${pageUrl}'/>" data-local-page="${filter.page}" data-local-more="${total > filter.page * filter.size}" data-external-enabled="${externalSearchEnabled}"</c:if>>
      <div class="catalog-heading"><h2 tabindex="-1" data-results-heading>검색 결과 <span data-count-label <c:if test="${progressive && empty works}">hidden</c:if>><span data-result-count><c:choose><c:when test="${searching}"><c:out value="${fn:length(works)}"/></c:when><c:otherwise><c:out value="${total}" default="0"/></c:otherwise></c:choose></span>편</span></h2></div>
      <c:if test="${searching}">
        <p class="catalog-status" data-search-status role="status"><c:choose>
          <c:when test="${not externalSearchEnabled}">TMDB에 연결되지 않아 등록된 작품만 표시 중입니다.</c:when>
          <c:when test="${not empty searchError}"><c:out value="${searchError}"/> 등록된 작품만 표시 중입니다.</c:when>
          <c:when test="${progressive}">TMDB 작품을 찾고 있습니다.</c:when>
        </c:choose></p>
      </c:if>
      <div class="catalog-items"><%@ include file="common/catalog-rows.jspf" %></div>
      <section class="catalog-empty empty" data-catalog-empty <c:if test="${not showEmpty}">hidden</c:if> aria-labelledby="empty-heading">
        <h3 id="empty-heading">검색 결과가 없습니다.</h3>
        <div class="catalog-empty-actions">
          <a class="catalog-primary" href="<c:out value='${newWorkUrl}'/>">작품 직접 등록</a>
          <a class="catalog-link" href="#keyword">검색 조건 바꾸기</a>
        </div>
      </section>
      <c:choose>
        <c:when test="${not searching}"><%@ include file="common/pagination.jspf" %></c:when>
        <c:when test="${progressive}">
          <div class="catalog-controls">
            <button type="button" class="catalog-link" data-retry-external hidden>다시 시도</button>
            <button type="button" class="catalog-link" data-retry-local hidden>등록된 작품 다시 불러오기</button>
            <button type="button" class="catalog-link" data-more hidden>더 보기</button>
          </div>
          <noscript><a class="catalog-link" href="<c:out value='${combinedUrl}'/>">통합 검색 결과 보기</a></noscript>
          <script defer src="<c:url value='/resources/js/catalog-search.js'/>"></script>
        </c:when>
        <c:otherwise>
          <c:if test="${not empty searchError && externalSearchEnabled}"><a class="catalog-link" href="">다시 시도</a></c:if>
          <c:if test="${filter.page > 1}"><a class="catalog-link" href="<c:out value='${combinedUrl}'/>&amp;page=${filter.page - 1}">이전 결과</a></c:if>
          <c:if test="${hasMore}"><a class="catalog-link" href="<c:out value='${combinedUrl}'/>&amp;page=${filter.page + 1}">다음 결과</a></c:if>
        </c:otherwise>
      </c:choose>
    </div>
    <c:set var="showsTmdbPoster" value="${false}"/>
    <c:forEach var="result" items="${works}">
      <c:if test="${not empty result.posterPath}"><c:set var="showsTmdbPoster" value="${true}"/></c:if>
    </c:forEach>
    <c:if test="${showsTmdbPoster || (searching && externalSearchEnabled)}">
      <aside class="catalog-credit tmdb-credit" aria-label="작품 정보 출처">
        <a href="https://www.themoviedb.org/"><img src="<c:url value='/resources/images/tmdb-logo.svg'/>" width="66" alt="TMDB"></a>
        <span lang="en">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</span>
      </aside>
    </c:if>
  </c:if>
  <nav class="catalog-tools" aria-label="작품 찾기 도구"><a class="catalog-link" href="<c:url value='/works/hidden-genres'/>">장르 숨김 설정</a></nav>
</section>
<%@ include file="common/footer.jspf" %>
