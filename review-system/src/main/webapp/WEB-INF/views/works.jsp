<%@ page pageEncoding="UTF-8" %>
<% request.setAttribute("journalPage", "catalog"); %>
<%@ include file="common/header.jspf" %>
<c:url var="externalUrl" value="/works/search-external">
  <c:param name="query" value="${filter.keyword}"/>
  <c:param name="mediaType" value="${filter.mediaType}"/>
</c:url>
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
  <form class="catalog-search filters" method="get" action="<c:url value='/works'/>" role="search" aria-label="등록된 작품">
    <div class="catalog-query">
      <label class="sr-only" for="keyword">작품 제목</label>
      <input type="search" id="keyword" name="keyword" maxlength="200" placeholder="작품 제목 검색" value="<c:out value='${filter.keyword}'/>">
      <button type="submit">조회하기</button>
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
    <div class="catalog-heading"><h2>검색 결과 <c:out value="${total}" default="0"/>편</h2></div>
    <c:choose>
      <c:when test="${empty works}">
        <section class="catalog-empty empty" aria-labelledby="empty-heading">
          <h3 id="empty-heading">찾는 작품이 아직 없어요.</h3>
          <div class="catalog-empty-actions">
            <c:if test="${externalSearchEnabled && not empty filter.keyword}">
              <a class="catalog-primary" href="<c:out value='${externalUrl}'/>">이 제목으로 TMDB 검색</a>
            </c:if>
            <a class="${externalSearchEnabled && not empty filter.keyword ? 'catalog-link' : 'catalog-primary'}" href="<c:out value='${newWorkUrl}'/>">작품 직접 등록</a>
            <a class="catalog-link" href="#keyword">검색 조건 바꾸기</a>
          </div>
        </section>
      </c:when>
      <c:otherwise>
        <div class="catalog-items">
          <c:forEach items="${works}" var="w">
            <c:set var="myWork" value="${myWorks[w.id]}"/>
            <c:url var="detailUrl" value="/works/${w.id}"/>
            <c:url var="quickRecordUrl" value="/records/new">
              <c:param name="workId" value="${w.id}"/><c:param name="action" value="COMPLETE"/>
            </c:url>
            <article class="catalog-item work-card" data-work="${w.id}" aria-labelledby="work-name-${w.id}" aria-describedby="work-spec-${w.id}">
              <div class="work-info catalog-info">
                <h2 class="catalog-title"><a id="work-name-${w.id}" href="<c:out value='${detailUrl}'/>" aria-describedby="work-spec-${w.id}"><c:out value="${w.title}"/></a></h2>
                <p class="catalog-spec" id="work-spec-${w.id}"><c:out value="${w.mediaType == 'TV' ? '드라마' : '영화'}"/> · <c:out value="${w.releaseYear}" default="연도 미상"/><c:if test="${not empty w.genreNames}"> · 장르 <c:out value="${w.genreNames}"/></c:if></p>
                <a class="catalog-personal work-personal" href="<c:out value='${detailUrl}'/>" aria-describedby="work-name-${w.id} work-spec-${w.id}">
                  <c:out value="${stateLabels[myWork.currentState]}" default="상태 미지정"/> ·
                  <span class="catalog-count">내 감상 <c:out value="${myWork.recordCount}" default="0"/>건 <span aria-hidden="true" class="catalog-arrow">→</span></span><span class="sr-only">상태·이력</span>
                </a>
              </div>
              <a class="catalog-quick" href="<c:out value='${quickRecordUrl}'/>" aria-describedby="work-name-${w.id} work-spec-${w.id}">감상 남기기</a>
            </article>
          </c:forEach>
        </div>
      </c:otherwise>
    </c:choose>
    <%@ include file="common/pagination.jspf" %>
  </c:if>
  <nav class="catalog-tools" aria-label="작품 찾기 도구">
    <a class="catalog-link" href="<c:out value='${externalUrl}'/>">TMDB 작품 검색</a>
    <c:if test="${not externalSearchEnabled}"><small>현재 미연결</small></c:if>
    <a class="catalog-link" href="<c:url value='/works/hidden-genres'/>">장르 숨김 설정</a>
  </nav>
</section>
<%@ include file="common/footer.jspf" %>
