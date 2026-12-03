<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:set var="journalPage" value="genres" scope="request"/>
<c:set var="pageHandlesMessage" value="true" scope="request"/>
<%@ include file="common/header.jspf" %>

<section class="genres-page" aria-labelledby="genres-title">
  <h1 id="genres-title">공용 장르 관리</h1>
  <p class="genres-intro">공용 장르의 수정은 모든 작품과 장르 통계에 반영됩니다. 연결된 장르는 삭제할 수 없습니다.</p>
  <div class="genre-layout">
    <form class="genre-create" action="<c:url value='/admin/genres'/>" method="post" data-progress>
      <%@ include file="common/csrf.jspf" %>
      <h2><label for="newGenre">새 장르명</label></h2>
      <div class="genre-create-fields">
        <input type="text" id="newGenre" name="name" maxlength="40" required
               value="<c:out value='${genreAction == "create" ? genreDraft : ""}'/>"
               <c:if test="${genreAction == 'create'}">aria-invalid="true" aria-describedby="create-error"</c:if>>
        <button class="button" type="submit">장르 등록</button>
      </div>
      <c:if test="${genreAction == 'create'}">
        <p id="create-error" class="notice error" role="alert" tabindex="-1"><c:out value="${message}"/></p>
      </c:if>
    </form>
    <section class="genre-list" aria-labelledby="registered-genres">
      <h2 id="registered-genres">등록된 장르</h2>
      <c:choose>
        <c:when test="${empty genres}"><p class="genres-empty">등록된 장르가 없습니다.</p></c:when>
        <c:otherwise>
          <ul class="genre-rows">
            <c:forEach items="${genres}" var="g">
              <c:set var="rowError" value="${genreTargetId == g.id && not empty message}"/>
              <c:set var="renameError" value="${rowError && genreAction == 'rename'}"/>
              <c:set var="renamed" value="${renamedGenreId == g.id && not empty genreRenameNotice}"/>
              <li class="genre-row">
                <form class="genre-rename" action="<c:url value='/admin/genres/${g.id}'/>" method="post">
                  <%@ include file="common/csrf.jspf" %>
                  <label class="sr-only" for="genre-${g.id}"><c:out value="${g.name}"/> 장르명 수정</label>
                  <input type="text" id="genre-${g.id}" name="name" maxlength="40"
                         value="<c:out value='${renameError ? genreDraft : g.name}'/>"
                         <c:if test="${renamed}">autofocus aria-describedby="genre-saved-${g.id}"</c:if>
                         <c:if test="${renameError}">aria-invalid="true" aria-describedby="genre-error-${g.id}"</c:if>>
                  <button class="button secondary" type="submit" aria-label="수정 · <c:out value='${g.name}'/>">수정</button>
                </form>
                <form class="genre-delete" action="<c:url value='/admin/genres/${g.id}/delete'/>" method="post"
                      data-confirm="‘<c:out value='${g.name}'/>’ 장르를 삭제할까요?">
                  <%@ include file="common/csrf.jspf" %>
                  <button class="text-button danger" type="submit" aria-label="삭제 · <c:out value='${g.name}'/>"
                          <c:if test="${rowError && genreAction == 'delete'}">aria-describedby="genre-error-${g.id}"</c:if>>삭제</button>
                </form>
                <c:if test="${renamed}">
                  <p id="genre-saved-${g.id}" class="notice success"><c:out value="${genreRenameNotice}"/></p>
                </c:if>
                <c:if test="${rowError}">
                  <p id="genre-error-${g.id}" class="notice error" role="alert" tabindex="-1"><c:out value="${message}"/></p>
                </c:if>
              </li>
            </c:forEach>
          </ul>
        </c:otherwise>
      </c:choose>
    </section>
  </div>
</section>
<%@ include file="common/footer.jspf" %>
