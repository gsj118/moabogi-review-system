<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="journalPage" value="signup" scope="request"/>
<c:set var="pageHandlesMessage" value="true" scope="request"/>
<%@ include file="common/header.jspf" %>

<section class="signup-page" aria-labelledby="signup-title">
  <h1 id="signup-title">회원가입</h1>
  <form class="signup-form" action="<c:url value='/signup'/>" method="post" data-progress novalidate>
    <%@ include file="common/csrf.jspf" %>
    <c:if test="${not empty message && empty signupErrorField}">
      <p id="signup-error" class="notice error" role="alert" tabindex="-1" autofocus><c:out value="${message}"/></p>
    </c:if>
    <div class="signup-fields">
      <div class="field">
        <label for="username">아이디</label>
        <input id="username" name="username" value="<c:out value='${signupForm.username}'/>"
               autocomplete="username" autocapitalize="none" spellcheck="false" minlength="4" maxlength="40" required
               aria-describedby="${signupErrorField == 'username' ? 'signup-error' : 'username-help'}"
               <c:if test="${empty message || signupErrorField == 'username'}">autofocus</c:if>
               <c:if test="${signupErrorField == 'username'}">aria-invalid="true"</c:if>>
        <c:choose>
          <c:when test="${signupErrorField == 'username'}">
            <p id="signup-error" class="notice error" role="alert"><c:out value="${message}"/></p>
          </c:when>
          <c:otherwise><small id="username-help">영문·숫자·밑줄 4~40자</small></c:otherwise>
        </c:choose>
      </div>
      <div class="field">
        <label for="password">비밀번호</label>
        <input id="password" name="password" type="password" autocomplete="new-password" required
               aria-describedby="${signupErrorField == 'password' ? 'signup-error' : 'password-help'}"
               <c:if test="${signupErrorField == 'password'}">aria-invalid="true" autofocus</c:if>>
        <c:choose>
          <c:when test="${signupErrorField == 'password'}">
            <p id="signup-error" class="notice error" role="alert"><c:out value="${message}"/></p>
          </c:when>
          <c:otherwise><small id="password-help">특수문자 포함 8자 이상, UTF-8 72바이트 이내<c:if test="${not empty message}">. 비밀번호를 다시 입력해 주세요.</c:if></small></c:otherwise>
        </c:choose>
      </div>
      <div class="field">
        <label for="name">이름</label>
        <input id="name" name="name" value="<c:out value='${signupForm.name}'/>" autocomplete="name" maxlength="60" required
               <c:if test="${signupErrorField == 'name'}">aria-invalid="true" aria-describedby="signup-error" autofocus</c:if>>
        <c:if test="${signupErrorField == 'name'}">
          <p id="signup-error" class="notice error" role="alert"><c:out value="${message}"/></p>
        </c:if>
      </div>
      <div class="field">
        <label for="email">메일</label>
        <input id="email" name="email" type="email" value="<c:out value='${signupForm.email}'/>"
               autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" required
               <c:if test="${signupErrorField == 'email'}">aria-invalid="true" aria-describedby="signup-error" autofocus</c:if>>
        <c:if test="${signupErrorField == 'email'}">
          <p id="signup-error" class="notice error" role="alert"><c:out value="${message}"/></p>
        </c:if>
      </div>
    </div>
    <p class="signup-privacy">아이디·이름·메일은 계정 확인과 개인 기록 제공에 사용합니다. 감상 기록은 비공개입니다. 프로젝트 종료 후 30일 이내에 회원 정보, 감상 기록, 시청 상태와 그 백업 사본을 삭제합니다. 문의와 삭제 요청은 E팀 구서준(PM)에게 전달해 주세요.</p>
    <button class="button signup-submit" type="submit">회원가입</button>
  </form>
  <p class="signup-login">이미 계정이 있나요? <a id="signup-login" href="<c:url value='/login'/>">로그인</a></p>
</section>
<%@ include file="common/footer.jspf" %>
