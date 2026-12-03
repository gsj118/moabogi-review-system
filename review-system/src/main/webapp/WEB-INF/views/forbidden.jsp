<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="errorTitle" value="요청 권한을 확인해 주세요."/>
<c:set var="message" value="접근 권한이 없거나 요청이 만료되었습니다. 홈에서 다시 시작해 주세요."/>
<c:set var="recoveryPath" value="/"/>
<c:set var="recoveryLabel" value="홈으로"/>
<%@ include file="common/error-page.jspf" %>
