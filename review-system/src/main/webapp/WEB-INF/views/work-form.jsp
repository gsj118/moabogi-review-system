<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<c:choose>
  <c:when test="${editing}">
    <c:set var="journalPage" value="work-edit" scope="request"/>
    <c:set var="pageHandlesMessage" value="true" scope="request"/>
    <c:url var="workAction" value="/admin/works/${workId}"/>
    <c:url var="cancelUrl" value="/works/${workId}"/>
  </c:when>
  <c:otherwise>
    <c:set var="journalPage" value="catalog-form" scope="request"/>
    <c:set var="searchKeyword" value="${pageContext.request.method == 'GET' ? param.title : param.searchKeyword}"/>
    <c:set var="searchType" value="${pageContext.request.method == 'GET' ? param.mediaType : param.searchMediaType}"/>
    <c:set var="searchGenre" value="${pageContext.request.method == 'GET' ? param.genreId : param.searchGenreId}"/>
    <c:url var="workAction" value="/works"/>
    <c:url var="cancelUrl" value="/works">
      <c:if test="${not empty searchKeyword}"><c:param name="keyword" value="${searchKeyword}"/></c:if>
      <c:if test="${searchType == 'TV' || searchType == 'MOVIE'}"><c:param name="mediaType" value="${searchType}"/></c:if>
      <c:if test="${not empty searchGenre && searchGenre != '0'}"><c:param name="genreId" value="${searchGenre}"/></c:if>
    </c:url>
    <c:set var="catalogBackUrl" value="${cancelUrl}"/>
  </c:otherwise>
</c:choose>
<%@ include file="common/header.jspf" %>
<div class="${editing ? 'work-edit-page' : 'catalog-subpage'}">
  <h1><c:out value="${pageTitle}"/></h1>
  <section class="${editing ? 'work-edit-form' : 'panel pad form-card'}">
    <p class="muted">공용 작품 정보입니다. 작품은 모든 회원이 사용하고, 감상 기록은 개인별로 저장됩니다.</p>
    <c:if test="${editing && not empty message}">
      <div class="notice error" role="alert" tabindex="-1"><strong>입력 또는 요청을 확인해 주세요.</strong><p><c:out value="${message}"/></p></div>
    </c:if>
    <c:if test="${not empty duplicates}">
      <div class="notice"><strong>같은 제목의 작품을 확인해 주세요.</strong>
        <ul><c:forEach items="${duplicates}" var="d">
          <li><a class="link" href="<c:url value='/works/${d.id}'/>"><c:out value="${d.title}"/> (<c:out value="${d.releaseYear}" default="연도 미지정"/>)</a></li>
        </c:forEach></ul>
      </div>
    </c:if>
    <form action="<c:out value='${workAction}'/>" method="post" data-progress novalidate>
      <%@ include file="common/csrf.jspf" %>
      <c:if test="${not editing}">
        <input type="hidden" name="searchKeyword" value="<c:out value='${searchKeyword}'/>">
        <input type="hidden" name="searchMediaType" value="<c:out value='${searchType}'/>">
        <input type="hidden" name="searchGenreId" value="<c:out value='${searchGenre}'/>">
      </c:if>
      <div class="work-edit-fields">
        <div class="work-edit-metadata">
          <div class="field">
            <label for="title">제목 <span class="required">필수</span></label>
            <input id="title" name="title" maxlength="200" required value="<c:out value='${workForm.title}'/>">
          </div>
          <div class="two-column">
            <div class="field">
              <label for="mediaType">유형</label>
              <select id="mediaType" name="mediaType">
                <option value="MOVIE" ${workForm.mediaType == 'MOVIE' ? 'selected' : ''}>영화</option>
                <option value="TV" ${workForm.mediaType == 'TV' ? 'selected' : ''}>드라마</option>
              </select>
            </div>
            <div class="field">
              <label for="releaseYear">공개 연도 <span class="optional">선택</span></label>
              <input id="releaseYear" name="releaseYear" type="number" min="1888" max="2100" value="<c:out value='${workForm.releaseYear}'/>">
            </div>
          </div>
          <fieldset class="field">
            <legend>장르 <span class="optional">여러 개 선택 가능</span></legend>
            <div class="checkbox-grid">
              <c:forEach items="${genres}" var="g">
                <c:set var="chosen" value="false"/>
                <c:forEach items="${workForm.genreIds}" var="selected">
                  <c:if test="${selected == g.id}"><c:set var="chosen" value="true"/></c:if>
                </c:forEach>
                <label class="check"><input type="checkbox" name="genreIds" value="${g.id}" ${chosen ? 'checked' : ''}><c:out value="${g.name}"/></label>
              </c:forEach>
            </div>
          </fieldset>
        </div>
        <div class="work-edit-synopsis field">
          <label for="synopsis">작품 소개 <span class="optional">선택</span></label>
          <textarea id="synopsis" name="synopsis" maxlength="1000" rows="4" aria-describedby="synopsis-help"><c:out value="${workForm.synopsis}"/></textarea>
          <small id="synopsis-help">1,000자 이내의 일반 텍스트</small>
        </div>
      </div>
      <c:if test="${not editing}">
        <label class="check duplicate-check"><input name="confirmDuplicate" type="checkbox" value="true" ${workForm.confirmDuplicate ? 'checked' : ''}>같은 제목의 기존 작품을 확인했으며 별개 작품으로 등록합니다.</label>
      </c:if>
      <div class="form-actions work-edit-actions">
        <button class="button" type="submit"><c:out value="${editing ? '변경 사항 저장' : '작품 등록'}"/></button>
        <a class="button secondary" href="<c:out value='${cancelUrl}'/>">취소</a>
      </div>
    </form>
  </section>
</div>
<%@ include file="common/footer.jspf" %>
