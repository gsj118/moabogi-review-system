<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://java.sun.com/jsp/jstl/core" prefix="c" %>
<div data-catalog-page data-has-more="${hasMore}">
  <c:if test="${not empty searchError}"><p data-search-error><c:out value="${searchError}"/></p></c:if>
  <%@ include file="common/catalog-rows.jspf" %>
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

// 포스터 버튼 클릭 이벤트 처리
(function() {
  console.log('Initializing catalog-page poster popup event listeners');

  function handlePosterClick(e) {
    const btn = e.target.closest('.catalog-poster-btn');
    if (!btn) return;

    e.preventDefault();
    e.stopPropagation();

    console.log('Catalog-page poster clicked:', btn.dataset.workId);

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
      console.log('Catalog-page event listener attached on DOMContentLoaded');
    });
  } else {
    document.addEventListener('click', handlePosterClick, true);
    console.log('Catalog-page event listener attached immediately');
  }

  // Also attach directly to all existing buttons
  setTimeout(function() {
    const buttons = document.querySelectorAll('.catalog-poster-btn');
    console.log('Found ' + buttons.length + ' catalog-page poster buttons');
    buttons.forEach(function(btn, index) {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        console.log('Direct click on catalog-page button', index);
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
