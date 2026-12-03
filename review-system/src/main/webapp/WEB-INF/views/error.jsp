<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:if test="${empty errorTitle}"><c:set var="errorTitle" value="요청을 처리할 수 없습니다."/></c:if>
<c:if test="${empty recoveryPath}">
  <c:set var="recoveryPath" value="/"/>
  <c:set var="recoveryLabel" value="홈으로"/>
</c:if>
<%@ include file="common/error-page.jspf" %>
