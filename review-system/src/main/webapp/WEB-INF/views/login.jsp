<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="journalPage" value="login" scope="request"/>
<%@ include file="common/header.jspf" %>
<c:set var="loginFailed" value="${param.error != null}"/>
<c:set var="retryPassword" value="${loginFailed && not empty loginUsername}"/>

<section class="login-page" aria-labelledby="login-title">
  <h1 id="login-title">로그인</h1>
  <c:if test="${param.logout != null}">
    <p class="notice success login-status" role="status">로그아웃했습니다.</p>
  </c:if>
  <c:if test="${param.registered != null}">
    <p class="notice success login-status" role="status">회원가입이 완료되었습니다. 로그인해 주세요.</p>
  </c:if>
  <form class="login-form" action="<c:url value='/login'/>" method="post" data-progress>
    <%@ include file="common/csrf.jspf" %>
    <div class="field login-username">
      <label for="username">아이디</label>
      <input id="username" name="username" value="<c:out value='${loginUsername}'/>"
             autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" required
             <c:if test="${not retryPassword}">autofocus</c:if>
             <c:if test="${loginFailed}">aria-describedby="login-error"</c:if>>
    </div>
    <c:if test="${loginFailed}">
      <p id="login-error" class="notice error" role="alert">아이디 또는 비밀번호를 확인하세요.</p>
    </c:if>
    <div class="field login-password">
      <label for="password">비밀번호</label>
      <input id="password" name="password" type="password" autocomplete="current-password" maxlength="72" required
             <c:if test="${retryPassword}">autofocus</c:if>
             <c:if test="${loginFailed}">aria-describedby="login-error"</c:if>>
    </div>
    <button class="button login-submit" type="submit">로그인</button>
  </form>
  <p class="login-register">처음 방문하셨나요? <a id="login-signup" href="<c:url value='/signup'/>">회원가입</a></p>
</section>
<%@ include file="common/footer.jspf" %>
