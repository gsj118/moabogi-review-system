'use strict';

// Exercise the search page and its real result fragments on the isolated test Tomcat.
// Only the external HTTP response in the browser is simulated here. team_tmdb_checks --live
// exercises the actual provider, parsing and import path.
const assert = require('node:assert/strict');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {account, fixture, go, literal, login, out, run, sql, submit} = require('./team_browser_fixture.cjs');

async function scenario({page, browser, check}) {
  const user = Number(fixture.user_ids[0]);
  const term = '합본-' + randomUUID().slice(0,8) + ' & <봄>';
  const key = literal(term), owned = 'created_by=' + user + ' AND title LIKE CONCAT(' + key + ",'%')";
  const rows = page.locator('article.catalog-item');
  const requests = [];
  let first = true, finishFirst;
  const gate = new Promise(resolve => { finishFirst = resolve; });
  const external = url => url.pathname === '/works/search-page' && url.searchParams.get('source') === 'external';
  // Return the actual rendered local fragment twice (as if TMDB had found the same IDs).
  // The existing genre filter, paging links, HTML escaping and session are exercised.
  async function overlap(route) {
    const url = new URL(route.request().url());
    const at = Number(url.searchParams.get('page') || 1);
    requests.push(at);
    if (first) {
      first = false;
      await gate;
      await route.fulfill({status:503,contentType:'text/plain',body:'temporarily unavailable'});
      return;
    }
    url.searchParams.set('source','local');
    const response = await route.fetch({url:url.href});
    assert.equal(response.status(),200);
    await route.fulfill({response});
  }
  let other;
  assert.equal(sql('SELECT COUNT(*) FROM work WHERE ' + owned),'0');
  try {
    // Two exact homonyms and sixteen partial matches produce a second local page.
    for (const [type,year] of [['MOVIE',2006],['TV',2021]]) {
      sql('INSERT INTO work(title,media_type,release_year,created_by) VALUES (' + key + ',' + literal(type) + ',' + year + ',' + user + ')');
    }
    const movie = Number(sql("SELECT id FROM work WHERE " + owned + " AND media_type='MOVIE'"));
    const tv = Number(sql("SELECT id FROM work WHERE " + owned + " AND media_type='TV'"));
    const extras = Array.from({length:16}, (_,i) => '(' + literal(term+' 외전 '+i) + ",'MOVIE'," + user + ')');
    sql('INSERT INTO work(title,media_type,created_by) VALUES ' + extras.join(','));
    sql('INSERT INTO viewing_record(user_id,work_id,viewed_on) VALUES (' + user + ',' + movie + ",'2026-10-01'),(" + user + ',' + movie + ",'2026-10-02')");
    sql('INSERT INTO work_genre(work_id,genre_id) VALUES (' + movie + ',' + Number(fixture.genre_id) + ')');
    await page.route(external, overlap);
    await go(page,'/works');
    await page.locator('#keyword').fill(term);
    check('입력만으로 외부 조회하지 않음',requests.length,0);
    const pending = page.waitForRequest(request => external(new URL(request.url())));
    await Promise.all([page.waitForNavigation(),page.locator('#keyword').press('Enter'),pending]);
    const film = page.locator('article[data-work="' + movie + '"]');
    const drama = page.locator('article[data-work="' + tv + '"]');
    const ids = () => rows.evaluateAll(items => items.map(item => Number(item.dataset.work)));
    const submitted = new URL(page.url());
    check('엔터 한 번으로 설정한 검색어가 전송됨',[submitted.pathname,submitted.searchParams.get('keyword')],['/works',term]);
    check('TMDB 대기 중 첫 로컬 페이지의 동명 영화·드라마가 정확도·내 감상순',[(await ids()).slice(0,2),await rows.count()],[[movie,tv],15]);
    check('내 감상 횟수는 실제 기록이 있는 작품에만 노출',[
      /내 감상\s*2건/.test(await film.innerText()),/내 감상\s*0건|미감상|상태 미지정/.test(await drama.innerText())
    ],[true,false]);
    check('특수문자를 포함한 제목과 두 연도를 구분',[
      await film.locator('h2').innerText(),await drama.locator('h2').innerText(),
      (await film.innerText()).includes('2006'),(await drama.innerText()).includes('2021')
    ],[term,term,true,true]);
    finishFirst();
    const retry = page.locator('[data-retry-external]');
    await retry.waitFor();
    check('외부 실패 후 로컬 결과와 재시도가 남음',[await film.isVisible(),await retry.isVisible(),await rows.count()],[true,true,15]);
    await retry.focus();
    await retry.press('Enter');
    await retry.waitFor({state:'hidden'});
    check('재시도는 실패한 페이지를 요청하고 동일 작품은 한 번만 표시',[requests.slice(),await rows.count()],[[1,1],15]);
    const more = page.locator('[data-more]');
    await more.focus();
    await more.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('article.catalog-item').length === 18);
    await more.waitFor({state:'hidden'});
    check('더 보기 결과 양쪽 중복 제거·표시 건수·다음 요청',[
      new Set(await ids()).size,(await page.locator('[data-result-count]').innerText()).includes('18'),requests.slice()
    ],[18,true,[1,1,2]]);
    for (const width of [1366,390,320]) {
      await page.setViewportSize({width,height:width === 1366 ? 900 : 844});
      check(width+'px에서 넘침 없이 감상 동작 제공',[
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        await film.getByRole('link',{name:'감상 남기기',exact:true}).isVisible()
      ],[true,true]);
      await page.screenshot({path:path.join(out,'catalog-'+width+'.png'),animations:'disabled'});
    }
    await submit(page,film.getByRole('link',{name:'감상 남기기',exact:true}));
    check('통합 검색에서 공통 감상 폼·완료 해제',[
      new URL(page.url()).pathname,await page.locator('#record-work-title').innerText(),await page.locator('#mark-complete').isChecked()
    ],['/records/new',term,false]);
    await go(page,'/works?'+new URLSearchParams({keyword:term,genreId:fixture.genre_id}));
    await film.waitFor();
    check('선택 장르에 해당하는 영화만 표시',await ids(),[movie]);
    other = await login(browser,account.other);
    await other.route(external,overlap);
    await go(other,'/works?'+new URLSearchParams({keyword:term}));
    const otherMovie = other.locator('article[data-work="'+movie+'"]');
    await otherMovie.waitFor();
    check('다른 회원의 화면에 첫 회원의 감상 건수가 나타나지 않음',/내 감상/.test(await otherMovie.innerText()),false);
  } finally {
    finishFirst();
    if (other) await other.context().close();
    // Scope cleanup to this run's newly created titles, including its own records.
    sql('START TRANSACTION; DELETE r FROM viewing_record r JOIN work w ON w.id=r.work_id WHERE r.user_id=' + user +
      ' AND w.created_by=' + user + ' AND w.title LIKE CONCAT(' + key + ",'%'); DELETE FROM work WHERE " + owned + '; COMMIT;');
  }
}

run('catalog-search',scenario).catch(error => { console.error(error.message); process.exitCode=1; });
