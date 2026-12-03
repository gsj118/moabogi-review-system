<%@ tag pageEncoding="UTF-8" body-content="empty" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/fmt" prefix="fmt" %>
<%@ attribute name="rows" type="java.util.List" required="true" %>
<%@ attribute name="rated" type="java.lang.Boolean" required="true" %>
<%@ attribute name="leaderCount" type="java.lang.Integer" required="true" %>
<%@ attribute name="totalCount" type="java.lang.Number" required="true" %>
<c:if test="${empty rows}">
  <p class="muted"><c:out value="${rated ? '평가한 장르가 없습니다.' : '집계된 장르가 없습니다.'}"/></p>
</c:if>
<c:forEach items="${rows}" var="genre" varStatus="rank" end="2">
  <%@ include file="genre-rank-row.jspf" %>
</c:forEach>
<c:if test="${fn:length(rows) > 3}">
  <details class="genre-ranking-more">
    <summary><span class="sr-only"><c:out value="${rated ? '높게 평가한 장르' : '많이 본 장르'}"/> </span><span class="when-closed">전체 보기</span><span class="when-open">접기</span><c:if test="${leaderCount > 3}"><span class="when-closed stats-tie"> · 공동 1위 외 <c:out value="${leaderCount - 3}"/>개</span></c:if></summary>
    <c:forEach items="${rows}" var="genre" varStatus="rank" begin="3">
      <%@ include file="genre-rank-row.jspf" %>
    </c:forEach>
  </details>
</c:if>
