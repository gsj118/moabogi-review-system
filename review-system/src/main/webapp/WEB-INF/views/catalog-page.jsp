<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<div data-catalog-page data-has-more="${hasMore}">
  <c:if test="${not empty searchError}"><p data-search-error><c:out value="${searchError}"/></p></c:if>
  <%@ include file="common/catalog-rows.jspf" %>
</div>
