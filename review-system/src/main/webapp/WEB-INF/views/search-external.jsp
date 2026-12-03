<%@ page pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<c:set var="journalPage" value="catalog-external" scope="request"/>
<c:set var="pageHandlesMessage" value="${true}"/>
<c:url var="catalogBackUrl" value="/works">
  <c:if test="${not empty query}"><c:param name="keyword" value="${query}"/></c:if>
  <c:if test="${not empty searchType}"><c:param name="mediaType" value="${searchType}"/></c:if>
  <c:if test="${genreId > 0}"><c:param name="genreId" value="${genreId}"/></c:if>
</c:url>
<%@ include file="common/header.jspf" %>
<div class="catalog-subpage">
  <h1>작품 선택</h1>
  <section class="panel pad form-card">
    <c:choose>
      <c:when test="${not empty externalMatches}">
        <p>선택한 작품은 <strong><c:out value="${externalCandidate}"/> · <c:out value="${mediaType == 'TV' ? '드라마' : '영화'}"/> · <c:out value="${externalYear}" default="연도 미상"/></strong>입니다. 같은 제목으로 직접 등록한 작품이 있어요. 기존 작품을 선택하거나 별개 작품으로 열 수 있습니다.</p>
        <ul>
          <c:forEach items="${externalMatches}" var="candidate">
            <c:choose>
              <c:when test="${intent == 'record'}">
                <c:url var="existingUrl" value="/records/new"><c:param name="workId" value="${candidate.id}"/></c:url>
              </c:when>
              <c:otherwise><c:url var="existingUrl" value="/works/${candidate.id}"/></c:otherwise>
            </c:choose>
            <li><a class="link" href="<c:out value='${existingUrl}'/>"><c:out value="${candidate.title}"/> · <c:out value="${candidate.mediaType == 'TV' ? '드라마' : '영화'}"/> · <c:out value="${candidate.releaseYear}" default="연도 미상"/> · ${intent == 'record' ? '감상 남기기' : '작품 보기'}</a></li>
          </c:forEach>
        </ul>
        <form method="post" action="<c:url value='/works/import-external'/>" data-progress>
          <%@ include file="common/csrf.jspf" %>
          <input type="hidden" name="externalId" value="<c:out value='${externalId}'/>">
          <input type="hidden" name="mediaType" value="<c:out value='${mediaType}'/>">
          <input type="hidden" name="intent" value="<c:out value='${intent}'/>">
          <input type="hidden" name="query" value="<c:out value='${query}'/>">
          <input type="hidden" name="searchType" value="<c:out value='${searchType}'/>">
          <input type="hidden" name="genreId" value="<c:out value='${genreId}'/>">
          <input type="hidden" name="confirmDuplicate" value="true">
          <button class="button" type="submit">${intent == 'record' ? '별개 작품으로 감상 남기기' : '별개 작품으로 열기'}</button>
        </form>
      </c:when>
      <c:otherwise><p role="alert"><c:out value="${message}"/></p></c:otherwise>
    </c:choose>
    <a class="link" href="<c:out value='${catalogBackUrl}'/>">검색 결과로 돌아가기</a>
  </section>
</div>
<%@ include file="common/footer.jspf" %>
