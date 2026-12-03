<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<% request.setAttribute("journalPage", "work"); %>
<%@ include file="common/header.jspf" %>

<c:url var="completeUrl" value="/records/new">
  <c:param name="workId" value="${work.id}"/><c:param name="action" value="COMPLETE"/>
</c:url>
<c:url var="pastUrl" value="/records/new">
  <c:param name="workId" value="${work.id}"/><c:param name="action" value="PAST"/>
</c:url>
<c:url var="workRecordsUrl" value="/records"><c:param name="workId" value="${work.id}"/></c:url>

<article class="work-journal" aria-labelledby="record-work-title">
  <img class="journal-still" src="<c:url value='/resources/images/night-library.webp'/>" alt="">
  <div class="journal-inset">
    <header class="journal-caption">
      <h1 class="work-title" id="record-work-title" data-expandable-title><c:out value="${work.title}"/></h1>
      <p><c:out value="${work.mediaType=='MOVIE'?'영화':'드라마'}"/> · <c:out value="${work.releaseYear}" default="연도 미지정"/><c:if test="${not empty work.genreNames}"> · <c:out value="${work.genreNames}"/></c:if></p>
      <p><span class="sr-only">현재 상태 </span><span><c:out value="${stateLabels[currentState]}" default="미지정"/></span></p>
    </header>

    <section class="journal-recent" aria-labelledby="my-records-title">
      <div class="journal-recent-heading">
        <h2 id="my-records-title">내 감상 <c:out value="${historySummary.recordCount}"/>건</h2>
        <c:if test="${historySummary.recordCount >= 3}">
          <a class="journal-history-link" href="<c:url value='${listPath}'/>#all-records-title">전체 이력 보기</a>
        </c:if>
      </div>
      <c:choose>
        <c:when test="${empty recentRecords}">
          <p class="journal-empty">아직 남긴 감상이 없어요.</p>
        </c:when>
        <c:otherwise>
          <ol class="journal-entries" aria-label="최근 감상일순">
            <c:forEach items="${recentRecords}" var="r" end="1">
              <li>
                <a class="journal-entry" href="<c:url value='/records/${r.id}'/>" aria-labelledby="recent-date-${r.id} recent-rating-${r.id} recent-link-${r.id}">
                  <time id="recent-date-${r.id}" datetime="<c:out value='${r.viewedOn}'/>"><c:out value="${fn:replace(r.viewedOn, '-', '. ')}"/>.</time>
                  <c:choose>
                    <c:when test="${r.rating!=null}"><span id="recent-rating-${r.id}" class="journal-score rating"><span aria-hidden="true">★ </span><span class="sr-only">평점 </span><fmt:formatNumber value="${r.rating}" pattern="0.0"/></span></c:when>
                    <c:otherwise><span id="recent-rating-${r.id}" class="journal-unrated">미평점</span></c:otherwise>
                  </c:choose>
                  <span id="recent-link-${r.id}" class="sr-only">감상 상세 보기</span>
                  <span class="journal-excerpt"><c:choose><c:when test="${not empty fn:trim(r.review)}"><c:out value="${r.review}"/></c:when><c:otherwise>감상평 없음</c:otherwise></c:choose></span>
                </a>
              </li>
            </c:forEach>
          </ol>
        </c:otherwise>
      </c:choose>
    </section>

    <nav class="journal-actions" aria-label="감상 기록 추가">
      <a href="<c:out value='${pastUrl}'/>" aria-labelledby="past-action" aria-describedby="past-help">
        <strong id="past-action">과거 감상 추가</strong>
        <small id="past-help"><span class="sr-only">감상 1건 추가 · </span><c:out value="${stateLabels[currentState]}" default="미지정"/> 유지</small>
      </a>
      <a href="<c:out value='${completeUrl}'/>" aria-labelledby="complete-action" aria-describedby="complete-help">
        <span id="complete-action">완료하고 기록하기</span>
        <small id="complete-help"><span class="sr-only">감상 1건 추가 · </span>완료로 변경</small>
      </a>
    </nav>

    <c:if test="${work.source == 'TMDB'}">
      <section class="tmdb-result" aria-label="TMDB 작품 정보">
        <div class="tmdb-poster">
          <span>포스터 없음</span>
          <img hidden alt="<c:out value='${work.title}'/> 포스터" data-poster-path="<c:out value='${work.posterPath}'/>" referrerpolicy="no-referrer">
        </div>
        <div>
          <p>작품 정보·소개 출처 · <a class="link" href="https://www.themoviedb.org/${work.mediaType == 'TV' ? 'tv' : 'movie'}/<c:out value='${work.externalId}'/>">TMDB 작품 원문</a></p>
          <c:if test="${work.externalExpired == 1}">
            <form method="post" action="<c:url value='/works/import-external'/>" data-progress>
              <%@ include file="common/csrf.jspf" %>
              <input type="hidden" name="externalId" value="<c:out value='${work.externalId}'/>">
              <input type="hidden" name="mediaType" value="<c:out value='${work.mediaType}'/>">
              <button class="button secondary" type="submit">TMDB 작품 정보 갱신</button>
            </form>
          </c:if>
        </div>
      </section>
    </c:if>
    <details class="work-synopsis"><summary>공용 작품 소개</summary><p class="pre-wrap"><c:out value="${work.synopsis}" default="아직 작품 소개가 없습니다."/></p></details>
    <sec:authorize access="hasRole('ADMIN')">
      <div class="admin-actions">
        <a class="link" href="<c:url value='/admin/works/${work.id}/edit'/>">공용 작품 수정</a>
        <form method="post" action="<c:url value='/admin/works/${work.id}/delete'/>" data-confirm="이 공용 작품을 삭제할까요? 참조하는 기록이나 상태가 있으면 삭제할 수 없습니다.">
          <%@ include file="common/csrf.jspf" %><button class="text-button danger" type="submit">공용 작품 삭제</button>
        </form>
      </div>
    </sec:authorize>

    <section class="journal-summary" aria-label="나의 상태와 이력">
      <%@ include file="common/history-summary.jspf" %>
      <div class="state-editor">
        <p>나의 현재 상태: <strong><c:out value="${stateLabels[currentState]}" default="미지정"/></strong></p>
        <form class="inline-form" method="post" action="<c:url value='/works/${work.id}/state'/>" data-progress>
          <%@ include file="common/csrf.jspf" %>
          <label class="sr-only" for="status">현재 상태 변경</label>
          <select name="status" id="status"><option value="">상태 해제</option><c:forEach items="${stateLabels}" var="s"><option value="${s.key}" ${currentState==s.key?'selected':''}><c:out value="${s.value}"/></option></c:forEach></select>
          <button class="button secondary small" type="submit">상태 변경</button>
        </form>
        <details class="state-only">
          <summary>감상일 없이 상태만 완료하기</summary>
          <p>현재 상태만 완료로 바꿉니다. 감상 기록·평점·통계 건수는 추가되지 않아요.</p>
          <form method="post" action="<c:url value='/works/${work.id}/state'/>" data-progress>
            <%@ include file="common/csrf.jspf" %><input type="hidden" name="status" value="COMPLETED">
            <button class="button secondary small" type="submit">상태만 완료</button>
          </form>
        </details>
      </div>
    </section>

    <section class="journal-history" aria-labelledby="all-records-title">
      <div class="section-heading">
        <h2 id="all-records-title" tabindex="-1">이 작품의 나의 감상 이력</h2>
        <a class="link" href="<c:out value='${workRecordsUrl}'/>">이 작품 기록 필터·정렬 →</a>
      </div>
      <p class="muted small-text">감상 순서와 평점 변화는 나의 전체 이력 기준입니다. 미평점은 이전 평점을 지우지 않아요.</p>
      <%@ include file="common/record-list.jspf" %>
      <%@ include file="common/pagination.jspf" %>
    </section>
  </div>
</article>
<%@ include file="common/footer.jspf" %>
