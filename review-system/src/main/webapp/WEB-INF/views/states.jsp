<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<c:set var="journalPage" value="states" scope="request"/>
<%@ include file="common/header.jspf" %>
<div class="lists-page">
  <h1><c:out value="${pageTitle}"/></h1>
  <p class="lists-intro">감상 기간과 관계없이 지금의 시청 상태를 보여 줍니다.</p>
  <nav class="states-filter" aria-label="시청 상태 선택">
    <a href="<c:url value='/states'/>" ${empty selectedState ? 'aria-current="page"' : ''}>전체</a>
    <c:forEach items="${stateLabels}" var="state">
      <c:url var="stateUrl" value="/states"><c:param name="status" value="${state.key}"/></c:url>
      <a href="<c:out value='${stateUrl}'/>" ${selectedState == state.key ? 'aria-current="page"' : ''}><c:out value="${state.value}"/></a>
    </c:forEach>
  </nav>
  <c:choose>
    <c:when test="${empty states}">
      <div class="empty">
        <h2>이 상태의 작품이 아직 없어요.</h2>
        <p>작품 상세에서 현재 상태를 지정할 수 있어요.</p>
        <a class="button" href="<c:url value='/works'/>">작품 찾기</a>
      </div>
    </c:when>
    <c:otherwise>
      <div class="table-wrap states-table">
        <table>
          <caption class="sr-only">현재 시청 상태별 작품</caption>
          <thead><tr><th scope="col">작품</th><th scope="col">현재 상태</th><th scope="col">변경일시</th><th scope="col">이력</th></tr></thead>
          <tbody>
            <c:forEach items="${states}" var="s">
              <tr>
                <td class="state-work">
                  <strong><c:out value="${s.title}"/></strong>
                  <small class="muted"><c:out value="${s.mediaType == 'MOVIE' ? '영화' : '드라마'}"/><c:if test="${s.releaseYear != null}"> · <c:out value="${s.releaseYear}"/></c:if></small>
                </td>
                <td data-label="현재 상태"><c:out value="${stateLabels[s.status]}"/></td>
                <td data-label="변경일시"><time datetime="<c:out value="${fn:replace(s.updatedAt, ' ', 'T')}"/>"><c:out value="${fn:replace(fn:substring(s.updatedAt, 0, 19), 'T', ' ')}"/></time></td>
                <td class="state-open"><a class="link" href="<c:url value='/works/${s.workId}'/>">상태와 이력 →<span class="sr-only"> <c:out value="${s.title}"/></span></a></td>
              </tr>
            </c:forEach>
          </tbody>
        </table>
      </div>
    </c:otherwise>
  </c:choose>
</div>
<%@ include file="common/footer.jspf" %>
