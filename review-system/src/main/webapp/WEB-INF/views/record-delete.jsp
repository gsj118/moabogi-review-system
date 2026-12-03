<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="journalPage" value="delete" scope="request"/>
<%@ include file="common/header.jspf" %>

<article class="delete-page" aria-labelledby="delete-heading">
  <h1 id="delete-heading">이 감상 기록을 삭제할까요?</h1>
  <div class="delete-layout">
    <section class="delete-record" aria-labelledby="delete-work">
      <h2 id="delete-work"><c:out value="${record.title}"/></h2>
      <dl class="delete-meta">
        <div>
          <dt>감상일</dt>
          <dd><time datetime="<c:out value='${record.viewedOn}'/>"><c:out value="${record.viewedOn}"/></time></dd>
        </div>
        <div>
          <dt>감상 순서</dt>
          <dd><c:out value="${record.viewingOrder}"/>번째 감상</dd>
        </div>
        <div>
          <dt>평점</dt>
          <dd>
            <c:choose>
              <c:when test="${record.rating != null}"><span class="rating"><span aria-hidden="true">★</span> <fmt:formatNumber value="${record.rating}" pattern="0.0"/></span></c:when>
              <c:otherwise><span class="muted">미평점</span></c:otherwise>
            </c:choose>
          </dd>
        </div>
      </dl>
      <h3 class="delete-review-label">감상평</h3>
      <p class="delete-excerpt"><c:choose><c:when test="${not empty reviewExcerpt}"><c:out value="${reviewExcerpt}"/></c:when><c:otherwise><span class="muted">남긴 감상평이 없습니다.</span></c:otherwise></c:choose></p>
    </section>
    <section class="delete-decision" aria-labelledby="delete-impact">
      <h2 id="delete-impact">삭제하면</h2>
      <p>이 감상의 평점과 감상평을 함께 삭제합니다.</p>
      <p>공용 작품, 다른 감상 기록과 현재 시청 상태는 그대로입니다. 남은 기록의 감상 순서와 통계를 다시 계산합니다.</p>
      <form action="<c:url value='/records/${record.id}/delete'/>" method="post" data-progress>
        <%@ include file="common/csrf.jspf" %>
        <div class="delete-actions">
          <a class="button" href="<c:url value='/records/${record.id}'/>">취소</a>
          <button class="button danger-button delete-submit" type="submit">이 기록 삭제</button>
        </div>
      </form>
    </section>
  </div>
</article>
<%@ include file="common/footer.jspf" %>
