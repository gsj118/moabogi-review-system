<%@ page pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/fmt" prefix="fmt" %>
<c:set var="journalPage" value="home" scope="request"/>
<%@ include file="common/header.jspf" %>
<div class="home-journal">
  <h1><c:out value="${pageTitle}"/></h1>

  <section class="home-recent" aria-labelledby="home-recent-heading">
    <header class="home-section-header">
      <h2 id="home-recent-heading">최근에 본 작품</h2>
      <c:if test="${not empty recent}"><span>감상일순</span></c:if>
    </header>
    <c:choose>
      <c:when test="${empty recent}">
        <div class="home-empty">
          <p>아직 남긴 감상이 없어요.</p>
          <a class="home-first-action" href="<c:url value='/works'/>">첫 감상 남기기</a>
        </div>
      </c:when>
      <c:otherwise>
        <ol class="home-record-list">
          <c:forEach var="r" items="${recent}">
            <li>
              <a class="home-record" href="<c:url value='/records/${r.id}'/>"
                 aria-labelledby="home-title-${r.id} home-meta-${r.id} home-score-${r.id}" aria-describedby="home-excerpt-${r.id}">
                <strong class="home-record-title" id="home-title-${r.id}"><c:out value="${r.title}"/></strong>
                <c:choose>
                  <c:when test="${r.rating != null}">
                    <span class="home-record-score rating" id="home-score-${r.id}"><span aria-hidden="true">★</span><span class="sr-only">평점</span> <fmt:formatNumber value="${r.rating}" pattern="0.0"/></span>
                  </c:when>
                  <c:otherwise><span class="home-record-score muted" id="home-score-${r.id}">미평점</span></c:otherwise>
                </c:choose>
                <span class="home-record-meta" id="home-meta-${r.id}">
                  <time class="home-record-date" datetime="<c:out value='${r.viewedOn}'/>"><c:out value="${r.viewedOn}"/></time>
                  · <c:out value="${r.mediaType == 'TV' ? '드라마' : '영화'}"/>
                  · <span class="home-record-order"><c:choose><c:when test="${r.viewingOrder == 1}">첫 기록</c:when><c:otherwise><c:out value="${r.viewingOrder}"/>번째 감상</c:otherwise></c:choose></span>
                </span>
                <span class="home-record-excerpt" id="home-excerpt-${r.id}"><c:choose><c:when test="${not empty r.reviewPreview}"><c:out value="${r.reviewPreview}"/></c:when><c:otherwise><span class="muted">남긴 감상평이 없습니다.</span></c:otherwise></c:choose></span>
              </a>
            </li>
          </c:forEach>
        </ol>
        <a class="home-link home-all" href="<c:url value='/records'/>">전체 기록 보기 <span aria-hidden="true">→</span></a>
      </c:otherwise>
    </c:choose>
  </section>

  <section class="home-tmdb" aria-labelledby="home-tmdb-heading">
    <header class="home-section-header">
      <h2 id="home-tmdb-heading">새로운 영화와 드라마</h2>
    </header>
    <c:choose>
      <c:when test="${empty tmdbWorks}">
        <div class="home-empty">
          <p>작품이 없습니다.</p>
        </div>
      </c:when>
      <c:otherwise>
        <div class="tmdb-works-grid">
          <c:forEach var="w" items="${tmdbWorks}">
            <div class="tmdb-work-card">
              <c:choose>
                <c:when test="${not empty w.posterPath}">
                  <button type="button" class="tmdb-poster-btn" data-work-id="${w.id}" data-work-title="${w.title}" data-work-year="${w.releaseYear}" data-work-synopsis="${w.synopsis}" data-work-genres="${w.genreNames}" data-work-poster="${w.posterPath}" data-work-media="${w.mediaType}" aria-label="${w.title} 상세정보">
                    <img class="tmdb-poster" src="https://image.tmdb.org/t/p/w200${w.posterPath}" alt="" loading="lazy"/>
                  </button>
                </c:when>
                <c:otherwise>
                  <button type="button" class="tmdb-poster-btn tmdb-poster-placeholder" data-work-id="${w.id}" data-work-title="${w.title}" data-work-year="${w.releaseYear}" data-work-synopsis="${w.synopsis}" data-work-genres="${w.genreNames}" data-work-poster="${w.posterPath}" data-work-media="${w.mediaType}" aria-label="${w.title} 상세정보">${w.title}</button>
                </c:otherwise>
              </c:choose>
              <div class="tmdb-work-info">
                <h3 class="tmdb-title"><c:out value="${w.title}"/></h3>
                <p class="tmdb-meta">
                  <c:out value="${w.mediaType == 'TV' ? '드라마' : '영화'}"/>
                  <c:if test="${not empty w.releaseYear}"> · <c:out value="${w.releaseYear}"/></c:if>
                </p>
                <c:if test="${not empty w.genreNames}">
                  <p class="tmdb-genres"><c:out value="${w.genreNames}"/></p>
                </c:if>
                <p class="tmdb-synopsis"><c:out value="${w.synopsis}"/></p>
                <a class="tmdb-view" href="<c:url value='/records/new'/>?workId=${w.id}">감상 기록 추가</a>
              </div>
            </div>
          </c:forEach>
        </div>
        <a class="home-link home-all" href="<c:url value='/works'/>">전체 작품 보기 <span aria-hidden="true">→</span></a>
      </c:otherwise>
    </c:choose>
  </section>

  <section class="home-month" aria-labelledby="home-month-heading">
    <header class="home-section-header">
      <h2 id="home-month-heading">이번 달, 나의 감상</h2>
      <span><time datetime="<c:out value='${filter.from}'/>"><c:out value="${filter.from}"/></time> ~ <time datetime="<c:out value='${filter.to}'/>"><c:out value="${filter.to}"/></time></span>
    </header>
    <%@ include file="common/metrics.jspf" %>
  </section>
  <nav class="home-links" aria-label="내 감상 더 보기">
    <a class="home-link" href="<c:url value='/states'/>">현재 시청 상태 보기 <span aria-hidden="true">→</span></a>
    <c:url var="monthlyStatsUrl" value="/stats">
      <c:param name="from" value="${filter.from}"/>
      <c:param name="to" value="${filter.to}"/>
    </c:url>
    <a class="home-link" href="<c:out value='${monthlyStatsUrl}'/>">이번 달 통계 보기 <span aria-hidden="true">→</span></a>
  </nav>
</div>

<!-- 포스터 팝업 모달 -->
<div id="posterPopup" class="poster-popup hidden">
  <div class="poster-popup-content">
    <div class="poster-popup-header">
      <div>
        <h2 class="poster-popup-title" id="popupTitle"></h2>
        <p class="poster-popup-meta" id="popupMeta"></p>
      </div>
      <button type="button" class="poster-popup-close" onclick="closePosterPopup()">×</button>
    </div>
    <div class="poster-popup-body">
      <div id="popupContent" class="poster-popup-loading">로딩 중...</div>
    </div>
  </div>
</div>

<script>
function openPosterPopup(workId, title, year, synopsis, genres, posterPath, mediaType) {
  const popup = document.getElementById('posterPopup');
  const titleEl = document.getElementById('popupTitle');
  const metaEl = document.getElementById('popupMeta');
  const contentEl = document.getElementById('popupContent');

  titleEl.textContent = title;
  metaEl.textContent = (mediaType === 'TV' ? '드라마' : '영화') + ' · ' + (year || '연도 미상');
  contentEl.innerHTML = '<div class="poster-popup-loading">로딩 중...</div>';
  popup.classList.remove('hidden');

  // 포스터 정보 조회
  fetch('/works/' + workId + '/popup')
    .then(response => response.json())
    .then(data => {
      let html = '';

      if (data.posterPath) {
        html += '<div style="margin-bottom: 16px;">';
        html += '<img class="poster-popup-poster" src="https://image.tmdb.org/t/p/w300' + data.posterPath + '" alt="' + title + '" style="width: 100%; height: auto; border-radius: 8px; margin-bottom: 16px;">';
        html += '</div>';
      }

      if (data.genreNames) {
        html += '<div class="poster-popup-section">';
        html += '<div class="poster-popup-section-title">장르</div>';
        html += '<p class="poster-popup-genres">' + (data.genreNames || '미분류') + '</p>';
        html += '</div>';
      }

      if (data.synopsis) {
        html += '<div class="poster-popup-section">';
        html += '<div class="poster-popup-section-title">줄거리</div>';
        html += '<p class="poster-popup-synopsis">' + data.synopsis + '</p>';
        html += '</div>';
      }

      if (data.recordCount > 0) {
        html += '<div class="poster-popup-section">';
        html += '<div class="poster-popup-section-title">나의 평점 기록 (' + data.recordCount + '건)</div>';

        if (data.recentRecords && data.recentRecords.length > 0) {
          html += '<ul class="poster-popup-ratings">';
          data.recentRecords.forEach(record => {
            html += '<li>';
            if (record.rating) {
              html += '<span class="poster-popup-rating-score">' + record.rating + '점</span>';
            } else {
              html += '<span class="poster-popup-rating-score">미평점</span>';
            }
            html += ' · ' + record.viewedOn;
            html += '</li>';
          });
          html += '</ul>';
        }

        if (data.averageRating) {
          html += '<p class="poster-popup-average-rating">평균 평점: ' + data.averageRating + '점</p>';
        }
        html += '</div>';
      }

      contentEl.innerHTML = html || '상세 정보를 불러올 수 없습니다.';
    })
    .catch(error => {
      contentEl.innerHTML = '<p style="color: var(--muted);">정보를 불러올 수 없습니다.</p>';
      console.error('Error:', error);
    });
}

function closePosterPopup() {
  document.getElementById('posterPopup').classList.add('hidden');
}

document.getElementById('posterPopup')?.addEventListener('click', function(e) {
  if (e.target === this) {
    closePosterPopup();
  }
});

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    closePosterPopup();
  }
});

// 페이지 로드 시 포스터 팝업 초기화
document.addEventListener('DOMContentLoaded', function() {
  const popup = document.getElementById('posterPopup');
  if (popup && !popup.classList.contains('hidden')) {
    popup.classList.add('hidden');
  }
});

// 포스터 버튼 클릭 이벤트 처리
(function() {
  console.log('Initializing poster popup event listeners');

  function handlePosterClick(e) {
    const btn = e.target.closest('.tmdb-poster-btn');
    if (!btn) return;

    e.preventDefault();
    e.stopPropagation();

    console.log('Poster clicked:', btn.dataset.workId);

    openPosterPopup(
      btn.dataset.workId,
      btn.dataset.workTitle,
      btn.dataset.workYear,
      btn.dataset.workSynopsis,
      btn.dataset.workGenres,
      btn.dataset.workPoster,
      btn.dataset.workMedia
    );
  }

  // Multiple ways to attach the listener
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      document.addEventListener('click', handlePosterClick, true);
      console.log('Event listener attached on DOMContentLoaded');
    });
  } else {
    document.addEventListener('click', handlePosterClick, true);
    console.log('Event listener attached immediately');
  }

  // Also attach directly to all existing buttons
  setTimeout(function() {
    const buttons = document.querySelectorAll('.tmdb-poster-btn');
    console.log('Found ' + buttons.length + ' poster buttons');
    buttons.forEach(function(btn, index) {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        console.log('Direct click on button', index);
        openPosterPopup(
          btn.dataset.workId,
          btn.dataset.workTitle,
          btn.dataset.workYear,
          btn.dataset.workSynopsis,
          btn.dataset.workGenres,
          btn.dataset.workPoster,
          btn.dataset.workMedia
        );
      });
    });
  }, 100);
})();
</script>

<%@ include file="common/footer.jspf" %>
