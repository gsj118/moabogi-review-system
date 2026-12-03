'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {fixture, go, idOf, literal, out, run, sql, submit} = require('./team_browser_fixture.cjs');
const live = process.argv.includes('--live');

async function fallback({page, check}) {
  const title = '로컬 & 직접 등록 ' + fixture.prefix;
  await go(page, '/works/search-external?' + new URLSearchParams({query:title,mediaType:'TV'}));
  const local = new URL(page.url());
  check('기존 검색 주소에서 제목·유형을 통합 검색에 복원', [local.pathname, local.searchParams.get('keyword'), local.searchParams.get('mediaType')], ['/works',title,'TV']);
  check('미연결이면 등록 작품만 조회한 점을 안내', (await page.locator('[data-search-status]').innerText()).includes('등록된 작품'), true);
  check('미연결을 전체 검색 결과 없음으로 안내하지 않음', await page.getByText('검색 결과가 없습니다.',{exact:true}).isVisible(), false);
  await submit(page, page.getByRole('link',{name:/작품 직접 등록/}).first());
  check('manual fallback preserves title', await page.locator('#title').inputValue(), title);

  // A stale provider entry must not delete or change the member's own work history.
  const user = Number(fixture.user_ids[0]);
  const expiredTitle = '만료 시험 ' + fixture.prefix;
  const work = Number(sql('INSERT INTO work(title,media_type,release_year,source,external_id,external_fetched_at,created_by) VALUES (' +
    literal(expiredTitle) + ",'MOVIE',2015,'TMDB'," + Date.now() + ",'2000-01-01'," + user + ');SELECT LAST_INSERT_ID()'));
  sql('INSERT INTO work_genre(work_id,genre_id) VALUES (' + work + ',' + Number(fixture.genre_id) + ')');
  const memo = '내가 직접 남긴 평점과 감상평';
  const record = Number(sql('INSERT INTO viewing_record(user_id,work_id,viewed_on,rating,review) VALUES (' + user +
    ',' + work + ",'2026-10-03',4.0," + literal(memo) + ');SELECT LAST_INSERT_ID()'));
  await go(page, '/records/' + record);
  check('T02-08 expired provider title is hidden in history detail', await page.locator('#record-work-title').innerText(), '외부 작품 정보 갱신 필요');
  check('T02-08 member review and rating survive expiry', [await page.locator('.current-review .review-text').innerText(),
    (await page.locator('.record-value').innerText()).includes('4.0')], [memo, true]);
  await go(page, '/stats?workId=' + work);
  check('T02-08 private activity count and rated source still present',
    [await page.locator('.metric>strong').allTextContents(), await page.getByRole('link',{name:'원본 보기 →',exact:true}).getAttribute('href')],
    [['1건','1개','0개','0회'], '/records/' + record]);
  check('T02-08 expiry excludes source genre from its ranking', await page.locator('.genre-rating').count(), 0);
}

async function expectedDetails(kind, id) {
  // Never send the credential to a test URL and never include it in evidence.
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw Error('TMDB_READ_ACCESS_TOKEN is required for independent live verification');
  const response = await fetch('https://api.themoviedb.org/3/' + kind + '/' + id + '?language=ko-KR',
    {headers: {Authorization:'Bearer ' + token}, redirect:'error', signal:AbortSignal.timeout(6000)});
  if (!response.ok) throw Error('TMDB detail unavailable: HTTP ' + response.status);
  return response.json();
}

// No fixed catalogue record needs to be removed to exercise a first import.
async function discoverNewWork({page, check}, query) {
  const user = Number(fixture.user_ids[0]);
  const count = table => Number(sql('SELECT COUNT(*) FROM ' + table));
  const before = [count('work'),count('viewing_record'),count('user_work_state')];
  const url = '/works?' + new URLSearchParams({keyword:query});
  const remote = page.locator('article[data-work=""][data-external-id]:not([data-external-id=""])');
  await go(page,'/works/search-external?' + new URLSearchParams({query}));
  check('기존 전체 유형 TMDB 주소에서 검색어 보존',[
    new URL(page.url()).pathname,new URL(page.url()).searchParams.get('keyword'),await page.locator('#mediaType').inputValue()
  ],['/works',query,'']);
  await remote.first().waitFor({timeout:15000});
  const media = await page.locator('article[data-external-id]:not([data-external-id=""])')
    .evaluateAll(works => [...new Set(works.map(work => work.dataset.mediaType))].sort());
  check('전체 유형 실제 검색에 영화와 드라마만 표시',media,['MOVIE','TV']);
  check('검색 자체로 작품·감상·상태를 추가하지 않음',
    [count('work'),count('viewing_record'),count('user_work_state')],before);
  const row = remote.first();
  const type = await row.getAttribute('data-media-type');
  const externalId = Number(await row.getAttribute('data-external-id'));
  const selector = 'article[data-media-type="' + type + '"][data-external-id="' + externalId + '"]';
  const selected = page.locator(selector);
  const details = await expectedDetails(type === 'MOVIE' ? 'movie' : 'tv',externalId);
  const externalGenres = details.genres.map(g => Number(g.id));
  assert.ok(externalGenres.length && externalGenres.every(id => Number.isSafeInteger(id) && id > 0));
  const genre = Number(sql("SELECT genre_id FROM external_genre_map WHERE source='TMDB' AND media_type=" +
    literal(type) + ' AND external_genre_id IN (' + externalGenres.join(',') + ') ORDER BY genre_id LIMIT 1'));
  assert.ok(Number.isSafeInteger(genre) && genre > 0, 'chosen official result has a mapped genre');
  const filtered = url + '&genreId=' + genre;
  await go(page,filtered);
  await selected.waitFor();
  check('미등록 결과에도 선택한 장르가 적용됨',await selected.count(),1);
  const pref = 'user_id=' + user + ' AND genre_id=' + genre;
  assert.equal(sql('SELECT COUNT(*) FROM user_hidden_genre WHERE ' + pref),'0');
  try {
    sql('INSERT INTO user_hidden_genre(user_id,genre_id) VALUES (' + user + ',' + genre + ')');
    // The synchronous fallback makes the completed, server-filtered page observable.
    await go(page,filtered + '&combined=true');
    check('장르 숨김을 같은 TMDB 검색 및 선택 장르에 적용',await selected.count(),0);
  } finally {
    sql('DELETE FROM user_hidden_genre WHERE ' + pref);
  }
  await go(page,url);
  await selected.waitFor();
  const openRecord = selected.getByRole('button',{name:'감상 남기기',exact:true});
  await Promise.all([page.waitForNavigation(),openRecord.press('Enter')]);
  const confirm = page.locator('form').filter({has:page.locator('input[name="confirmDuplicate"][value="true"]')});
  if (await confirm.count()) await submit(page,confirm.getByRole('button'));
  const id = Number(new URL(page.url()).searchParams.get('workId'));
  assert.ok(Number.isSafeInteger(id) && id > 0);
  const target = 'source=\'TMDB\' AND media_type=' + literal(type) + ' AND external_id=' + externalId;
  try {
    check('미등록 작품에서 바로 공통 작성 화면과 기본 체크 해제',[
      new URL(page.url()).pathname,await page.locator('#entry-heading').innerText(),
      await page.locator('#mark-complete').isChecked(),Number(sql('SELECT id FROM work WHERE ' + target))
    ],['/records/new','감상 남기기',false,id]);
    await submit(page,page.getByRole('link',{name:'취소',exact:true}));
    check('작성 취소로 감상·상태를 바꾸지 않음',[count('viewing_record'),count('user_work_state')],before.slice(1));
    await go(page,url);
    await selected.waitFor();
    await page.locator('[data-more][aria-disabled="false"]').waitFor({state:'attached'});
    check('검색을 다시 해도 같은 외부 작품 행 한 개와 기존 작성 링크',[
      await selected.count(),await selected.getAttribute('data-work'),await selected.getByRole('link',{name:'감상 남기기',exact:true}).count()
    ],[1,String(id),1]);
  } finally {
    sql('DELETE FROM work WHERE ' + target + ' AND id=' + id + ' AND created_by=' + user);
  }
}

async function realImports({page, report, check}) {
  report.works = [];
  for (const item of [
    {query:'인셉션', mediaType:'MOVIE', kind:'movie', id:27205},
    {query:'브레이킹 배드', mediaType:'TV', kind:'tv', id:1396}
  ]) {
    const details = await expectedDetails(item.kind, item.id);
    const isMovie = item.kind === 'movie';
    const expectedTitle = isMovie ? details.title || details.original_title : details.name || details.original_name;
    const year = Number((isMovie ? details.release_date : details.first_air_date).slice(0,4));
    const sourceGenres = details.genres.map(g => Number(g.id));
    const localGenreNames = new Set();
    for (const id of sourceGenres) {
      const match = sql("SELECT g.name FROM external_genre_map eg JOIN genre g ON g.id=eg.genre_id WHERE eg.source='TMDB' AND eg.media_type=" + literal(item.mediaType) + ' AND eg.external_genre_id=' + id);
      if (match) localGenreNames.add(match);
    }
    const names = localGenreNames.size ? [...localGenreNames] : ['미분류'];
    const before = sql('SELECT COUNT(*) FROM viewing_record WHERE user_id=' + fixture.user_ids[0]);
    let localId;
    for (let attempt = 0; attempt < 2; attempt++) {
      await go(page, '/works');
      await page.locator('#keyword').fill(item.query);
      await page.locator('#mediaType').selectOption(item.mediaType);
      await submit(page, page.getByRole('button', {name:'검색',exact:true}));
      const row = page.locator('article[data-external-id="' + item.id + '"][data-media-type="' + item.mediaType + '"]');
      await row.waitFor();
      check(item.kind + ' official source is shown once in combined results ' + attempt, await row.count(), 1);
      // The heading opens either the external import confirmation or the known work.
      await Promise.all([page.waitForNavigation(), row.locator('h2').locator('button,a').click()]);
      const duplicate = page.locator('form').filter({has:page.locator('input[name="confirmDuplicate"][value="true"]')});
      if (await duplicate.count()) await submit(page, duplicate.getByRole('button'));
      const savedId = idOf(page.url(), 'works');
      if (attempt === 0) localId = savedId;
      check(item.kind + ' reuses stable ID ' + attempt, savedId, localId);
    }
    await go(page, '/works/' + localId);
    check(item.kind + ' saved title on detail', await page.locator('.work-title').innerText(), expectedTitle);
    check(item.kind + ' detail links to the official work',
      await page.getByRole('link', {name:'TMDB 작품 원문',exact:true}).getAttribute('href'),
      'https://www.themoviedb.org/' + item.kind + '/' + item.id);
    const poster = page.locator('.work-journal .tmdb-poster img');
    check(item.kind + ' poster path matches the current official response',
      await poster.getAttribute('data-poster-path'), details.poster_path || '');
    if (details.poster_path) {
      await poster.waitFor({state:'visible', timeout:10000});
      check(item.kind + ' official poster loads on the work detail',
        await poster.evaluate(img => img.complete && img.naturalWidth > 0 &&
          new URL(img.currentSrc).hostname === 'image.tmdb.org'), true);
    }
    const meta = await page.locator('.journal-caption p').first().innerText();
    check(item.kind + ' saved year and ordered genres visible', meta,
      [isMovie ? '영화' : '드라마', ...names, year].join(' · '));
    const stored = sql('SELECT title,release_year,source,media_type,external_id FROM work WHERE id=' + localId).split('\t');
    check(item.kind + ' local metadata matches fresh TMDB response', stored, [expectedTitle,String(year),'TMDB',item.mediaType,String(item.id)]);
    check(item.kind + ' mapped genre names match official genre IDs',
      sql('SELECT g.name FROM work_genre wg JOIN genre g ON g.id=wg.genre_id WHERE wg.work_id=' + localId + ' ORDER BY wg.tmdb_position').split(/\r?\n/).filter(Boolean), names);
    check(item.kind + ' importing did not create a personal record', sql('SELECT COUNT(*) FROM viewing_record WHERE user_id=' + fixture.user_ids[0]), before);
    report.works.push({type:item.mediaType,externalId:item.id,localId,title:expectedTitle,year,genres:names});
    await page.locator('.work-journal').screenshot({path:path.join(out, 'tmdb-live-' + item.kind + '.png')});
  }
  await discoverNewWork({page,check},'괴물');
}

run(live ? 'tmdb-live' : 'tmdb-offline', live ? realImports : fallback)
  .catch(error => { console.error(error.message); process.exitCode = 1; });
