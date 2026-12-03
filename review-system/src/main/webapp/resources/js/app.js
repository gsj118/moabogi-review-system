'use strict';
document.querySelectorAll('nav[aria-label="주요 메뉴"] a').forEach(function(link) {
  var path = new URL(link.href).pathname;
  if (path === location.pathname || (path !== '/' && location.pathname.indexOf(path) === 0)) link.setAttribute('aria-current', 'page');
});
document.querySelectorAll('form[data-confirm]').forEach(function(form) {
  form.addEventListener('submit', function(event) { if (!window.confirm(form.dataset.confirm)) event.preventDefault(); });
});
document.querySelectorAll('form[data-progress]').forEach(function(form) {
  form.addEventListener('submit', function(event) {
    if (form.dataset.submitting === 'true') { event.preventDefault(); return; }
    if (event.defaultPrevented) return;
    form.dataset.submitting = 'true';
    var message = document.createElement('p'); message.className = 'muted submit-progress'; message.setAttribute('role', 'status'); message.textContent = '처리 중입니다. 잠시 기다려 주세요.'; form.appendChild(message);
    setTimeout(function() { form.querySelectorAll('button[type="submit"]').forEach(function(button) { button.disabled = true; }); }, 0);
  });
});
var error = document.querySelector('.notice.error[tabindex]');
var fieldError = document.querySelector('[data-error-for]');
if (error && fieldError) {
  var fieldLink = document.createElement('a');
  fieldLink.className = 'link error-field-link';
  fieldLink.href = '#' + fieldError.dataset.errorFor;
  fieldLink.textContent = '오류 항목으로 이동';
  error.appendChild(fieldLink);
}
if (error) error.focus();

// Use the server's calendar date so shortcuts follow the same day as validation.
document.querySelectorAll('[data-date-offset]').forEach(function(button) {
  button.hidden = false;
  button.addEventListener('click', function() {
    var input = document.getElementById('viewedOn');
    if (!input || input.readOnly || !input.max) return;
    var day = new Date(input.max + 'T12:00:00Z');
    day.setUTCDate(day.getUTCDate() + Number(button.dataset.dateOffset));
    input.value = day.toISOString().slice(0, 10);
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.focus();
  });
});
var reviewInput = document.getElementById('review');
var reviewCount = document.getElementById('review-count');
if (reviewInput && reviewInput.hasAttribute('data-start-compact')) {
  // Keep the writing area open when focus moves from an empty note to Save.
  reviewInput.addEventListener('focus', function() {
    reviewInput.removeAttribute('data-start-compact');
  }, {once: true});
}
if (reviewInput && reviewCount) {
  function countReview() { reviewCount.textContent = reviewInput.value.length.toLocaleString('ko-KR') + ' / 4,000자'; }
  reviewInput.addEventListener('input', countReview);
  countReview();
}
var workTitle = document.querySelector('[data-expandable-title]');
if (workTitle) {
  var titleToggle = document.createElement('button');
  titleToggle.type = 'button';
  titleToggle.className = 'title-disclosure';
  titleToggle.hidden = true;
  titleToggle.setAttribute('aria-controls', workTitle.id);
  workTitle.after(titleToggle);
  function showTitle(expanded) {
    workTitle.classList.toggle('title-is-collapsed', !expanded);
    titleToggle.setAttribute('aria-expanded', String(expanded));
    titleToggle.textContent = expanded ? '작품명 접기' : '작품명 전체 보기';
  }
  function measureTitle() {
    var lineHeight = parseFloat(getComputedStyle(workTitle).lineHeight);
    var needsToggle = window.matchMedia('(max-width: 760px)').matches &&
      workTitle.scrollHeight > 2 * lineHeight + 1;
    if (needsToggle && titleToggle.hidden) showTitle(false);
    if (!needsToggle) workTitle.classList.remove('title-is-collapsed');
    titleToggle.hidden = !needsToggle;
  }
  titleToggle.addEventListener('click', function() {
    showTitle(titleToggle.getAttribute('aria-expanded') !== 'true');
  });
  measureTitle();
  window.addEventListener('resize', measureTitle);
}

document.querySelectorAll('.compare-toggle').forEach(function(button) {
  var comparison = button.closest('.review-comparison');
  var previousBody = document.getElementById(button.getAttribute('aria-controls'));
  function setComparison(opening) {
    comparison.classList.toggle('is-comparing', opening);
    button.setAttribute('aria-expanded', String(opening));
    button.textContent = opening ? '비교 접기' : '두 감상 비교';
    if (opening) {
      previousBody.removeAttribute('aria-hidden');
      comparison.prepend(button);
    } else {
      previousBody.setAttribute('aria-hidden', 'true');
      comparison.append(button);
    }
    comparison.querySelectorAll('[data-record-edit]').forEach(function(link) {
      var url = new URL(link.href);
      if (opening) url.searchParams.set('view', 'compare');
      else url.searchParams.delete('view');
      link.href = url.pathname + url.search;
    });
  }
  setComparison(button.getAttribute('aria-expanded') === 'true');
  button.hidden = false;
  button.addEventListener('click', function() {
    var opening = button.getAttribute('aria-expanded') === 'false';
    setComparison(opening);
    var detailUrl = new URL(location.href);
    if (opening) detailUrl.searchParams.set('view', 'compare');
    else detailUrl.searchParams.delete('view');
    history.replaceState(history.state, '', detailUrl);
    button.focus({preventScroll: true});
    if (opening) comparison.scrollIntoView({block: 'start'});
    else button.scrollIntoView({block: 'nearest'});
  });
});

if (location.hash === '#current-review' || location.hash === '#previous-review') {
  var returnSection = document.getElementById(location.hash.slice(1)) || document.getElementById('current-review');
  if (returnSection) {
    returnSection.focus({preventScroll: true});
    returnSection.scrollIntoView({block: 'start'});
  }
}

// Announce only tables that actually overflow their own container.
document.querySelectorAll('.table-wrap').forEach(function(wrap, index) {
  var hint = document.createElement('p');
  hint.id = 'table-scroll-hint-' + index;
  hint.className = 'muted small-text table-scroll-hint';
  hint.textContent = '좌우로 넘겨 확인할 수 있습니다. 키보드는 표에 초점을 둔 뒤 방향키를 사용하세요.';
  wrap.parentNode.insertBefore(hint, wrap);
  wrap.setAttribute('role', 'region');
  var caption = wrap.querySelector('caption');
  wrap.setAttribute('aria-label', caption ? caption.textContent : '기록 표');
  function update() {
    var overflow = wrap.scrollWidth > wrap.clientWidth + 1;
    hint.hidden = !overflow;
    if (overflow) { wrap.setAttribute('tabindex', '0'); wrap.setAttribute('aria-describedby', hint.id); }
    else { wrap.removeAttribute('tabindex'); wrap.removeAttribute('aria-describedby'); }
  }
  update();
  window.addEventListener('resize', update);
  if (window.ResizeObserver) new ResizeObserver(update).observe(wrap);
});

// A page restored by Back must allow another intentional submission.
window.addEventListener('pageshow', function(event) {
  if (!event.persisted) return;
  document.querySelectorAll('form[data-progress]').forEach(function(form) {
    delete form.dataset.submitting;
    form.querySelectorAll('button[type="submit"]').forEach(function(button) { button.disabled = false; });
    // Keep permanent status text such as the chosen save effect.
    form.querySelectorAll('.submit-progress').forEach(function(message) { message.remove(); });
  });
});

document.querySelectorAll('.tmdb-poster img[data-poster-path]').forEach(function (poster) {
  var path = poster.dataset.posterPath;
  if (!/^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)) return;
  var fallback = poster.previousElementSibling;
  poster.addEventListener('load', function () {
    poster.hidden = false;
    fallback.hidden = true;
  });
  poster.addEventListener('error', function () {
    poster.hidden = true;
    fallback.hidden = false;
  });
  poster.src = 'https://image.tmdb.org/t/p/w185' + path;
});
