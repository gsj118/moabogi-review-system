'use strict';

(function () {
  const root = document.querySelector('[data-catalog-search]');
  if (!root) return;

  const list = root.querySelector('.catalog-items');
  const status = root.querySelector('[data-search-status]');
  const count = root.querySelector('[data-result-count]');
  const more = root.querySelector('[data-more]');
  const empty = root.querySelector('[data-catalog-empty]');
  const retry = {
    local: root.querySelector('[data-retry-local]'),
    external: root.querySelector('[data-retry-external]')
  };
  const pageUrl = new URL(root.dataset.pageUrl, location.href);
  const normalized = value => value.trim().normalize('NFC').toLocaleLowerCase('ko');
  const keyword = normalized(pageUrl.searchParams.get('keyword'));
  const enabled = root.dataset.externalEnabled === 'true';
  const streams = {
    local: {page: Number(root.dataset.localPage), more: root.dataset.localMore === 'true'},
    external: {page: 0, more: enabled}
  };
  const byLocal = new Map();
  const byExternal = new Map();
  let sequence = 0;
  let externalRank = 0;
  let hasExternalRows = false;

  function merge(row, source) {
    const localId = row.dataset.work;
    const externalKey = row.dataset.externalId && row.dataset.mediaType + ':' + row.dataset.externalId;
    const known = byLocal.get(localId) || byExternal.get(externalKey);
    const entry = known || {order: sequence++};
    if (source === 'external' && entry.remoteOrder === undefined) entry.remoteOrder = externalRank++;
    if (localId) byLocal.set(localId, entry);
    if (externalKey) byExternal.set(externalKey, entry);
    if (known) {
      const preferNew = (source === 'external' && row.dataset.refreshRequired === 'true') ||
        (!known.row.dataset.work && localId);
      if (!preferNew) return;
      // A freshly fetched match can replace a stale local card with an import action.
      const previous = known.row;
      if (list.contains(previous)) {
        const active = previous.contains(document.activeElement) ? document.activeElement : null;
        previous.replaceWith(row);
        if (active) {
          const selector = active.closest('.catalog-quick') ? '.catalog-quick' :
            active.closest('.catalog-personal') && row.querySelector('.catalog-personal') ? '.catalog-personal' :
              '.catalog-title a, .catalog-title button';
          row.querySelector(selector).focus({preventScroll: true});
        }
      }
    }
    entry.row = row;
    entry.exact = normalized(row.querySelector('.catalog-title').textContent) === keyword;
    entry.recorded = row.dataset.hasRecord === 'true';
  }

  function orderRows() {
    const entries = Array.from(new Set([...byLocal.values(), ...byExternal.values()]));
    entries.sort((a, b) =>
      Number(b.exact) - Number(a.exact) || Number(b.recorded) - Number(a.recorded) ||
      (a.remoteOrder ?? Infinity) - (b.remoteOrder ?? Infinity) || a.order - b.order);
    const focused = document.activeElement;
    entries.forEach((entry, index) => {
      const atIndex = list.children[index] || null;
      if (entry.row !== atIndex) list.insertBefore(entry.row, atIndex);
    });
    if (focused && list.contains(focused) && focused !== document.activeElement) {
      focused.focus({preventScroll: true});
    }
    count.textContent = String(entries.length);
  }

  function renderStatus() {
    const local = streams.local;
    const remote = streams.external;
    const size = list.childElementCount;
    const loading = local.busy || remote.busy;
    const canLoad = Object.values(streams).some(s => s.more && !s.error);
    const messages = [];
    if (!enabled) {
      messages.push('TMDB에 연결되지 않아 등록된 작품만 표시 중입니다.');
    } else if (remote.error && !remote.busy) {
      messages.push(remote.error, hasExternalRows ? '앞서 찾은 작품을 표시 중입니다.' : '등록된 작품만 표시 중입니다.');
    }
    if (local.error && !local.busy) messages.push(local.error);
    if (loading) messages.push(remote.busy && remote.page === 0 ? 'TMDB 작품을 찾고 있습니다.' : '작품을 더 불러오고 있습니다.');
    if (!messages.length && !size && canLoad) messages.push('다음 결과에서 계속 찾을 수 있습니다.');
    status.textContent = messages.join(' ');
    retry.external.hidden = !remote.error;
    retry.local.hidden = !local.error;
    retry.external.setAttribute('aria-disabled', String(Boolean(remote.busy)));
    retry.local.setAttribute('aria-disabled', String(Boolean(local.busy)));
    more.hidden = !canLoad || (!remote.page && remote.busy && !local.more);
    more.setAttribute('aria-disabled', String(Boolean(loading)));
    empty.hidden = Boolean(size || loading || canLoad || !enabled || remote.error || local.error);
    root.querySelector('[data-count-label]').hidden = !size && empty.hidden;
  }

  async function loadPage(source) {
    const stream = streams[source];
    if (stream.busy || !stream.more) return;
    stream.busy = true;
    renderStatus();
    try {
      const url = new URL(pageUrl);
      url.searchParams.set('source', source);
      url.searchParams.set('page', String(stream.page + 1));
      const response = await fetch(url, {headers: {Accept: 'text/html'}});
      if (!response.ok) throw new Error();
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const fragment = template.content.querySelector('[data-catalog-page]');
      if (!fragment) throw new Error();
      const error = fragment.querySelector('[data-search-error]');
      if (error) {
        stream.error = error.textContent.trim();
        return;
      }
      stream.error = '';
      const rows = fragment.querySelectorAll('.catalog-item');
      rows.forEach(row => merge(row, source));
      if (source === 'external' && rows.length) hasExternalRows = true;
      stream.page++;
      stream.more = fragment.dataset.hasMore === 'true';
      orderRows();
    } catch (error) {
      stream.error = source === 'local' ? '등록된 작품을 더 불러오지 못했습니다.' : 'TMDB 작품을 불러오지 못했습니다.';
    } finally {
      stream.busy = false;
      renderStatus();
    }
  }

  // When a paging control disappears, keep keyboard navigation at the new results.
  async function loadFrom(button, sources) {
    const before = new Set(list.children);
    const startedHere = document.activeElement === button;
    await Promise.all(sources.map(loadPage));
    if (!startedHere || !button.hidden || (document.activeElement !== document.body && document.activeElement !== button)) return;
    const next = Array.from(list.children).find(row => !before.has(row));
    const target = next ? next.querySelector('.catalog-title a, .catalog-title button') :
      [retry.external, retry.local, more].find(control => !control.hidden) || root.querySelector('[data-results-heading]');
    target.focus({preventScroll: false});
  }

  more.addEventListener('click', () => {
    if (more.getAttribute('aria-disabled') === 'true') return;
    loadFrom(more, Object.keys(streams).filter(source => streams[source].more && !streams[source].error));
  });
  Object.keys(retry).forEach(source => retry[source].addEventListener('click', () => loadFrom(retry[source], [source])));
  list.addEventListener('error', event => {
    if (event.target.matches('.catalog-poster')) event.target.hidden = true;
  }, true);
  list.querySelectorAll('.catalog-poster').forEach(poster => {
    if (poster.complete && !poster.naturalWidth) poster.hidden = true;
  });
  Array.from(list.children).forEach(row => merge(row, 'local'));
  if (enabled) loadPage('external');
  else renderStatus();
}());
