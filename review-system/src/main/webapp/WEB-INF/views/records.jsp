<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="journalPage" value="records" scope="request"/>
<%@ include file="common/header.jspf" %>
<div class="lists-page">
  <h1><c:out value="${pageTitle}"/></h1>
  <p class="lists-intro">감상 순서와 이전 평점 비교는 나의 전체 이력 기준입니다.</p>
  <c:if test="${filter.workId > 0}">
    <c:url var="scopeClearUrl" value="/records">
      <c:forTokens items="keyword,mediaType,genreId,from,to,sort,ratingLevel" delims="," var="key">
        <c:param name="${key}" value="${filter[key]}"/>
      </c:forTokens>
    </c:url>
    <section class="list-scope" aria-label="작품 범위">
      <p><strong>현재 작품 범위:</strong>
        <c:choose><c:when test="${not empty records}"><c:out value="${records[0].title}"/></c:when><c:otherwise>선택한 작품</c:otherwise></c:choose>의 감상 기록만 조회하고 있습니다.
      </p>
      <p>작품 범위를 해제해도 다른 조회 조건은 유지됩니다.</p>
      <div>
        <a class="link" href="<c:url value='/works/${filter.workId}'/>">선택 작품 보기</a>
        <a class="link" href="<c:out value='${scopeClearUrl}'/>">작품 범위 해제</a>
      </div>
    </section>
  </c:if>
  <div class="records-browser${queryError ? '' : ' records-browser--rail'}">
    <form class="records-filters" action="<c:url value='/records'/>" method="get" aria-labelledby="records-filter-title">
      <h2 id="records-filter-title">조회 조건</h2>
      <%@ include file="common/filter.jspf" %>
    </form>
    <c:if test="${not queryError}">
      <section class="records-results" aria-labelledby="records-list-title">
        <h2 id="records-list-title">감상 기록 <span><c:out value="${total}"/>건</span></h2>
        <%@ include file="common/record-list.jspf" %>
        <%@ include file="common/pagination.jspf" %>
      </section>
    </c:if>
  </div>
</div>
<%@ include file="common/footer.jspf" %>
