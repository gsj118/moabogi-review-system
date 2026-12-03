<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/functions" prefix="fn" %>
<% request.setAttribute("journalPage", "form"); %>
<%@ include file="common/header.jspf" %>
<c:set var="dateError" value="${fn:startsWith(message,'감상일')}"/>
<c:set var="ratingError" value="${fn:startsWith(message,'평점')}"/>
<c:set var="reviewError" value="${fn:startsWith(message,'감상평')}"/>
<c:set var="completeMode" value="${recordForm.action == 'COMPLETE'}"/>
<c:set var="stateName" value="${stateLabels[historySummary.currentState]}"/>
<c:url var="workUrl" value="/works/${work.id}"/>
<c:choose>
  <c:when test="${editing}">
    <c:url var="recordAction" value="/records/${recordId}"/>
    <c:url var="cancelUrl" value="${editReturnPath}"/>
    <c:url var="latestEditUrl" value="/records/${recordId}/edit">
      <c:if test="${not empty fromRecord}">
        <c:param name="fromRecord" value="${fromRecord}"/>
        <c:param name="view" value="${returnView}"/>
      </c:if>
    </c:url>
  </c:when>
  <c:otherwise><c:url var="recordAction" value="/records"/></c:otherwise>
</c:choose>

<section class="record-entry worksheet" aria-labelledby="entry-heading">
  <header class="selected-work">
    <h1 id="entry-heading"><c:choose>
      <c:when test="${editing}"><c:out value="${pageTitle}"/></c:when>
      <c:otherwise><span class="when-past">과거 감상 작성</span><span class="when-complete">완료하고 기록하기</span></c:otherwise>
    </c:choose></h1>
    <h2 id="record-work-title" data-expandable-title><c:out value="${work.title}"/></h2>
  </header>
  <c:if test="${editing}">
    <p class="edit-note">감상일·평점·감상평을 수정합니다. 현재 시청 상태는 유지됩니다.</p>
  </c:if>
  <c:if test="${conflict}">
    <section class="notice" aria-labelledby="conflict-heading">
      <h2 id="conflict-heading">최신 기록과 작성 중인 내용을 비교하세요.</h2>
      <p>아래 입력은 저장되지 않은 초안입니다. 감상평을 복사한 후 새 창에서 최신 기록을 확인하고 다시 편집하세요.</p>
      <p>최신 감상일 <c:out value="${latestRecord.viewedOn}"/> · 평점 <c:out value="${latestRecord.rating}" default="미평점"/></p>
      <p class="review-text"><c:out value="${empty latestRecord.review ? '감상평 없음' : latestRecord.review}"/></p>
      <div class="form-actions">
        <a class="link" target="_blank" rel="noopener" href="<c:url value='/records/${recordId}'/>">최신 기록 보기 (새 창)</a>
        <a class="link" target="_blank" rel="noopener" href="<c:out value='${latestEditUrl}'/>">최신 기록 다시 편집 (새 창)</a>
      </div>
    </section>
  </c:if>

  <form action="<c:out value='${recordAction}'/>" method="post" data-progress novalidate>
    <%@ include file="common/csrf.jspf" %>
    <input type="hidden" name="workId" value="<c:out value='${recordForm.workId}'/>">
    <input type="hidden" name="token" value="<c:out value='${recordForm.token}'/>">
    <input type="hidden" name="version" value="<c:out value='${recordForm.version}'/>">
    <c:if test="${editing}">
      <input type="hidden" name="openedOn" value="<c:out value='${openedOn}'/>">
      <c:if test="${not empty fromRecord}">
        <input type="hidden" name="fromRecord" value="<c:out value='${fromRecord}'/>">
        <input type="hidden" name="view" value="<c:out value='${returnView}'/>">
      </c:if>
    </c:if>

    <div class="entry-meta">
      <div class="field">
        <label for="viewedOn">감상일 <small>필수</small></label>
        <input id="viewedOn" name="viewedOn" type="${dateError?'text':'date'}" ${conflict?'readonly':''}
               max="${today}" value="<c:out value='${recordForm.viewedOn}'/>" required
               aria-invalid="${dateError}" aria-describedby="date-help${dateError?' date-error':''}">
        <small id="date-help" class="sr-only">오늘 또는 과거 날짜를 YYYY-MM-DD 형식으로 입력하세요. 감상 순서는 입력한 날짜에 맞춰 정해져요.</small>
        <c:if test="${dateError}"><small id="date-error" class="field-error" data-error-for="viewedOn"><c:out value="${message}"/></small></c:if>
        <c:if test="${not conflict}">
          <div class="date-shortcuts" role="group" aria-label="감상일 빠른 입력">
            <button type="button" hidden class="date-shortcut" data-date-offset="0">오늘</button>
            <button type="button" hidden class="date-shortcut" data-date-offset="-1">어제</button>
          </div>
        </c:if>
      </div>
      <div class="field">
        <label for="rating">평점 <small>선택</small></label>
        <c:set var="knownRating" value="${empty recordForm.rating}"/>
        <c:forEach items="${ratingOptions}" var="v"><c:if test="${recordForm.rating==v}"><c:set var="knownRating" value="${true}"/></c:if></c:forEach>
        <select id="rating" name="rating" ${conflict?'disabled':''}
                aria-invalid="${ratingError}" aria-describedby="rating-help${ratingError?' rating-error':''}">
          <c:if test="${not knownRating}">
            <option value="<c:out value='${recordForm.rating}'/>" selected>입력한 평점: <c:out value="${recordForm.rating}"/> · 다시 선택</option>
          </c:if>
          <option value="">미평점</option>
          <c:forEach items="${ratingOptions}" var="v"><option value="${v}" ${recordForm.rating==v?'selected':''}>★ <c:out value="${v}"/></option></c:forEach>
        </select>
        <small id="rating-help">0.5~5.0점 · 0.5점 단위</small>
        <c:if test="${ratingError}"><small id="rating-error" class="field-error" data-error-for="rating"><c:out value="${message}"/></small></c:if>
      </div>
    </div>

    <div class="field writing-field">
      <label for="review">감상평 <small>선택</small></label>
      <textarea id="review" name="review" rows="6" maxlength="4000" ${conflict?'readonly':''}
                <c:if test="${not editing && empty message && empty recordForm.review}">data-start-compact</c:if>
                aria-invalid="${reviewError}" aria-describedby="review-help review-count${reviewError?' review-error':''}"
                placeholder="기억에 남은 장면을 적어보세요."><c:out value="${recordForm.review}"/></textarea>
      <div class="input-help">
        <small id="review-help">같은 날의 감상도 따로 남길 수 있어요.</small>
        <output id="review-count" for="review" aria-live="off">최대 4,000자</output>
      </div>
      <c:if test="${reviewError}"><small id="review-error" class="field-error" data-error-for="review"><c:out value="${message}"/></small></c:if>
    </div>

    <c:if test="${not editing}">
      <fieldset class="save-method">
        <legend>저장 방식</legend>
        <div class="save-choices">
          <label class="choice">
            <input type="radio" name="action" value="COMPLETE" ${completeMode?'checked':''}
                   aria-labelledby="complete-label" aria-describedby="complete-effect">
            <span id="complete-label">완료하고 기록하기</span>
          </label>
          <label class="choice">
            <input type="radio" name="action" value="PAST" ${not completeMode?'checked':''}
                   aria-labelledby="past-label" aria-describedby="past-effect">
            <span id="past-label">과거 감상 추가</span>
          </label>
        </div>
      </fieldset>
      <p id="save-effect" class="save-effect" role="status">
        <span class="sr-only">저장 후</span>
        <strong>감상 <c:out value="${historySummary.recordCount}"/>건 → <c:out value="${historySummary.recordCount + 1}"/>건</strong>
        <span aria-hidden="true"> · </span>
        <span id="past-effect" class="when-past">현재 상태 <c:out value="${stateName}" default="미지정"/> 유지</span>
        <span id="complete-effect" class="when-complete">현재 상태를 완료로 변경</span>
      </p>
    </c:if>
    <div class="entry-submit">
      <c:if test="${not conflict}">
        <button type="submit" class="button"><c:choose>
          <c:when test="${editing}">수정 저장</c:when>
          <c:otherwise><span class="when-past">과거 감상 저장</span><span class="when-complete">완료하고 기록 저장</span></c:otherwise>
        </c:choose></button>
      </c:if>
      <a class="entry-cancel" href="<c:out value='${editing ? cancelUrl : workUrl}'/>">취소</a>
    </div>
  </form>
  <details class="entry-history">
    <summary>이 작품의 나의 전체 이력</summary>
    <%@ include file="common/history-summary.jspf" %>
    <c:if test="${not editing}"><a class="link" href="<c:out value='${workUrl}'/>">기록 없이 시청 상태만 변경하기</a></c:if>
  </details>
</section>
<%@ include file="common/footer.jspf" %>
