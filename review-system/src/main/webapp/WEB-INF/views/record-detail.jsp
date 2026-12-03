<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<% request.setAttribute("journalPage", "result"); %>
<%@ include file="common/header.jspf" %>
<c:url var="workUrl" value="/works/${record.workId}"/>
<c:url var="anotherUrl" value="/records/new">
  <c:param name="workId" value="${record.workId}"/><c:param name="action" value="PAST"/>
</c:url>
<c:url var="currentEditUrl" value="/records/${record.id}/edit">
  <c:param name="fromRecord" value="${record.id}"/>
  <c:if test="${compareOpen}"><c:param name="view" value="compare"/></c:if>
</c:url>

<article class="record-sheet" aria-labelledby="record-work-title">
  <header class="result-heading">
    <h1 id="record-work-title" data-expandable-title><c:out value="${record.title}"/></h1>
    <p><c:out value="${record.mediaType == 'MOVIE' ? '영화' : '드라마'}"/><c:if test="${not empty record.genreNames}"> · <c:out value="${record.genreNames}"/></c:if></p>
  </header>

  <dl class="record-meta">
    <div>
      <dt>감상일</dt>
      <dd>
        <time datetime="<c:out value='${record.viewedOn}'/>"><c:out value="${record.viewedOn}"/></time>
        <small><c:out value="${record.viewingOrder}"/>번째 · <c:out value="${record.viewingOrder > 1 ? '재감상' : '첫 기록'}"/></small>
      </dd>
    </div>
    <div>
      <dt>이 감상의 평점</dt>
      <dd class="record-value">
        <c:choose>
          <c:when test="${record.rating != null}">
            <strong class="result-score rating"><i aria-hidden="true">★</i> <fmt:formatNumber value="${record.rating}" pattern="0.0"/></strong>
            <c:set var="r" value="${record}"/><%@ include file="common/rating-change.jspf" %>
            <c:if test="${record.previousRating != null}">
              <small>이전 유효 평점 <b class="rating">★ <fmt:formatNumber value="${record.previousRating}" pattern="0.0"/></b></small>
              <c:if test="${not empty ratingBasis.id && not empty ratingBasis.viewedOn}">
                <a class="source-link" href="<c:url value='/records/${ratingBasis.id}'/>"><c:out value="${ratingBasis.viewedOn}"/> 평점 기준 기록</a>
              </c:if>
            </c:if>
          </c:when>
          <c:otherwise>
            <strong class="result-unrated">미평점</strong>
            <small>평점 비교 없음</small>
          </c:otherwise>
        </c:choose>
      </dd>
    </div>
  </dl>

  <div class="review-comparison${compareOpen ? ' is-comparing' : ''}">
    <section id="current-review" class="current-review" tabindex="-1" aria-labelledby="current-review-title">
      <div class="note-heading">
        <h2 id="current-review-title">이번 감상</h2>
        <div class="review-controls">
          <p class="review-date-rating"><time datetime="${record.viewedOn}"><c:out value="${record.viewedOn}"/></time>
            · <c:choose><c:when test="${record.rating != null}"><span class="rating">★ <fmt:formatNumber value="${record.rating}" pattern="0.0"/></span></c:when><c:otherwise>미평점</c:otherwise></c:choose></p>
          <a class="source-link" data-record-edit href="<c:out value='${currentEditUrl}'/>">이번 감상 수정</a>
        </div>
      </div>
      <c:if test="${not empty editedId && (editedId == record.id || empty previousViewing.id)}"><%@ include file="common/record-edit-result.jspf" %></c:if>
      <p class="review-text"><c:choose><c:when test="${not empty fn:trim(record.review)}"><c:out value="${record.review}"/></c:when><c:otherwise><span class="muted">남긴 감상평이 없습니다.</span></c:otherwise></c:choose></p>
    </section>
    <c:if test="${not empty previousViewing.id && not empty previousViewing.viewedOn}">
      <c:set var="hasPreviousReview" value="${not empty fn:trim(previousViewing.review)}"/>
      <c:url var="previousEditUrl" value="/records/${previousViewing.id}/edit">
        <c:param name="fromRecord" value="${record.id}"/>
        <c:if test="${compareOpen}"><c:param name="view" value="compare"/></c:if>
      </c:url>
      <section id="previous-review" class="previous-review" tabindex="-1" aria-labelledby="previous-review-title">
        <div class="note-heading">
          <h2 id="previous-review-title">지난 감상</h2>
          <div class="review-controls"><p class="previous-meta">
            <a class="source-link" href="<c:url value='/records/${previousViewing.id}'/>"><c:out value="${previousViewing.viewedOn}"/><span class="sr-only"> 지난 감상 원본</span></a>
            · <c:choose><c:when test="${previousViewing.rating != null}"><span class="rating">★ <fmt:formatNumber value="${previousViewing.rating}" pattern="0.0"/></span></c:when><c:otherwise>미평점</c:otherwise></c:choose>
          </p>
          <a class="source-link" data-record-edit href="<c:out value='${previousEditUrl}'/>">지난 감상 수정</a></div>
        </div>
        <c:if test="${not empty editedId && editedId != record.id}"><%@ include file="common/record-edit-result.jspf" %></c:if>
        <p class="review-text" id="previous-review-body"<c:if test="${hasPreviousReview && !canCompare}"> data-preview-only</c:if>><c:choose><c:when test="${hasPreviousReview}"><c:out value="${previousViewing.review}"/></c:when><c:otherwise><span class="muted">남긴 감상평이 없습니다.</span></c:otherwise></c:choose></p>
      </section>
      <c:if test="${canCompare}">
        <button type="button" class="compare-toggle" aria-controls="previous-review-body" aria-expanded="${compareOpen}" hidden>${compareOpen ? '비교 접기' : '두 감상 비교'}</button>
      </c:if>
    </c:if>
  </div>

  <section class="result-history" aria-labelledby="result-history-title">
    <div class="note-heading">
      <h2 id="result-history-title">작품 전체 이력</h2>
      <a class="source-link" href="<c:out value='${workUrl}'/>#all-records-title">전체 이력 보기</a>
    </div>
    <%@ include file="common/history-summary.jspf" %>
  </section>
  <nav class="result-actions" aria-label="다른 감상 기록">
    <a class="result-add" href="<c:out value='${anotherUrl}'/>">이 작품의 다른 감상 추가 <span aria-hidden="true">→</span></a>
    <a class="source-link" href="<c:url value='/records'/>">전체 기록 목록</a>
  </nav>
  <footer class="entry-imprint">
    <p>작성 <c:out value="${fn:replace(fn:substring(record.createdAt, 0, 16), 'T', ' ')}"/><c:if test="${record.version > 0}"><br>수정 <c:out value="${fn:replace(fn:substring(record.updatedAt, 0, 16), 'T', ' ')}"/></c:if></p>
    <a class="source-link" href="<c:url value='/records/${record.id}/delete'/>">기록 삭제</a>
  </footer>
</article>
<%@ include file="common/footer.jspf" %>
