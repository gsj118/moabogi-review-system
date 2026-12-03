'use strict';

// Run from the project root after seeding the dedicated review_system_test instance.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash, randomUUID} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const runtime = path.resolve(process.env.MOA_REVIEW_RUNTIME);
const out = path.resolve(process.env.MOA_EVIDENCE_DIR);
const httpPort = process.env.MOA_TEST_PORT || '8082';
assert.match(httpPort, /^\d{1,5}$/);
const base = 'http://localhost:' + httpPort;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const member = read(path.join(runtime, process.env.MOA_T05_ACCOUNT_FILE || 'review-login.json')).member;
const {tools} = read('.setup/environment.json');
const mysql = path.join(read(path.join(tools, 'database-tools.json')).mysql.path, 'bin/mysql.exe');
const work = Number(process.env.MOA_T05_WORK_ID);
const day = '2026-10-30', rating = '3.0';
const marker = 'T05 시험 ' + randomUUID().slice(0, 8);
const review = marker + ' · 같은 날의 감상';
const latest = marker + ' · 먼저 저장한 수정';
const draft = marker + ' · 충돌한 창의 초안';
const report = {checks: [], cleanup: [], browser: '', warSha256: '', passed: false};
const tokens = new Set();
const literal = value => 'CONVERT(0x' + Buffer.from(value).toString('hex') + ' USING utf8mb4)';

function sql(statement) {
  return execFileSync(mysql, ['--defaults-file=' + path.join(runtime, 'mysql-client.cnf'),
    '--database=review_system_test', '--batch', '--raw', '--skip-column-names', '--default-character-set=utf8mb4'],
    {input: statement, encoding: 'utf8', windowsHide: true}).trim();
}

function check(name, actual, expected) {
  report.checks.push({name, actual, expected});
  assert.deepEqual(actual, expected, name);
}

function btn(page, name) { return page.getByRole('button', {name, exact: true}); }

async function send(page, name) {
  const [response] = await Promise.all([page.waitForNavigation(), btn(page, name).click()]);
  return response.status();
}

async function checkPeriodRecovery(page) {
  const title = sql('SELECT title FROM work WHERE id=' + work);
  await page.goto(base + '/records?workId=' + work);
  await page.locator('#keyword').fill(title);
  await page.locator('#from').fill('2026-11-05');
  await page.locator('#to').fill('2026-11-01');
  await page.locator('#sort').selectOption('oldest');
  check('역전된 기간 오류', await send(page, '조회하기'), 400);
  check('오류 안내와 실제 조회 결과를 구분', [
    await page.locator('.notice.error').isVisible(), await page.locator('.records-results').count()
  ], [true, 0]);
  await page.locator('#from').fill('2026-10-01');
  check('시작일만 정정한 조회 성공', await send(page, '조회하기'), 200);
  await page.getByRole('link', {name:'선택 작품 보기', exact:true}).click();
  await page.goBack();
  check('기간 보정·작품 상세·Back 뒤 복합 조건 보존', [
    await page.locator('#keyword').inputValue(), await page.locator('#from').inputValue(),
    await page.locator('#to').inputValue(), await page.locator('#sort').inputValue(),
    await page.locator('[name=workId]').inputValue(), await page.locator('.records-results').isVisible()
  ], [title, '2026-10-01', '2026-11-01', 'oldest', String(work), true]);
}

async function run() {
  assert(Number.isSafeInteger(work) && work > 0, 'set MOA_T05_WORK_ID to the synthetic fixture work');
  const properties = fs.readFileSync(path.join(runtime, 'test.properties'), 'utf8');
  const jdbc = properties.match(/^db\.url=jdbc:mysql:\/\/127\.0\.0\.1:(\d+)\/review_system_test(?:\?|$)/m);
  assert(jdbc && Number(jdbc[1]) !== 3306, 'requires a dedicated local test instance');
  const [port, dataDir] = sql('SELECT @@port, @@datadir').split('\t');
  assert.equal(port, jdbc[1]);
  assert.equal(path.resolve(dataDir).toLowerCase(), path.resolve(runtime, 'mysql-data').toLowerCase());
  const userId = Number(sql('SELECT id FROM app_user WHERE username=' + literal(member.username)));
  assert(Number.isSafeInteger(userId) && userId > 0);
  const scope = 'user_id=' + userId + ' AND work_id=' + work;
  const ourRecords = scope + ' AND review IN (' + literal(review) + ',' + literal(latest) + ')';
  const count = () => Number(sql('SELECT COUNT(*) FROM viewing_record WHERE ' + scope));
  const before = count();
  assert.equal(sql('SELECT COUNT(*) FROM viewing_record WHERE ' + ourRecords), '0');
  fs.mkdirSync(out, {recursive: true});
  report.warSha256 = createHash('sha256').update(fs.readFileSync(path.join(runtime, 'tomcat/webapps/ROOT.war'))).digest('hex');
  const browser = await chromium.launch({channel: 'chrome', headless: true, ignoreDefaultArgs: ['--disable-back-forward-cache']});
  report.browser = browser.version();
  const context = await browser.newContext({locale: 'ko-KR', timezoneId: 'Asia/Seoul', viewport: {width:1366, height:768}});
  const page = await context.newPage();
  context.setDefaultTimeout(10000);
  let scenarioPassed = false;
  try {
    await page.goto(base + '/login');
    await page.locator('#username').fill(member.username);
    await page.locator('#password').fill(member.password);
    await Promise.all([page.waitForURL(base + '/'), btn(page, '로그인').click()]);
    await checkPeriodRecovery(page);
    const start = base + '/records/new?workId=' + work + '&action=PAST';
    await page.goto(start);
    const independent = await context.newPage();
    await independent.goto(start);
    const completed = sql('SELECT COUNT(*) FROM user_work_state WHERE ' + scope + " AND status='COMPLETED'") === '1';
    const completion = page.locator('input[type=checkbox][name=action][value=COMPLETE]');
    check('기존 완료 상태에 따른 완료 선택 표시', await completion.count(), completed ? 0 : 1);
    if (completed) {
      check('이미 완료한 작품 안내', await page.getByText('이미 시청 완료로 표시한 작품입니다.', {exact:true}).isVisible(), true);
    } else {
      check('작성 기본값은 완료 미선택', await completion.isChecked(), false);
    }
    const firstToken = await page.locator('[name=token]').inputValue();
    const secondToken = await independent.locator('[name=token]').inputValue();
    tokens.add(firstToken); tokens.add(secondToken);
    check('서로 다른 두 작성 폼은 독립', firstToken !== secondToken, true);
    await page.reload();
    check('작성 화면 새로고침은 같은 작성 요청', await page.locator('[name=token]').inputValue() === firstToken, true);
    for (const form of [page, independent]) {
      await form.locator('#viewedOn').fill(day);
      await form.locator('#rating').selectOption(rating);
      await form.locator('#review').fill(review);
    }
    let posts = 0;
    page.on('request', req => { if (req.method() === 'POST' && req.url() === base + '/records') posts++; });
    const save = btn(page, '감상 저장');
    await save.scrollIntoViewIfNeeded();
    const box = await save.boundingBox();
    await Promise.all([page.waitForURL(/\/records\/\d+$/), page.mouse.dblclick(box.x + box.width/2, box.y + box.height/2, {delay:10})]);
    const original = page.url();
    check('빠른 두 번 클릭 후 POST와 DB 증가량', [posts, count()-before], [1,1]);
    await page.goBack();
    check('브라우저 Back 후 같은 요청과 입력 복원', [
      await page.locator('[name=token]').inputValue() === firstToken, await page.locator('#viewedOn').inputValue(),
      await page.locator('#rating').inputValue(), await page.locator('#review').inputValue(),
      await page.locator('#review').evaluate(input => !new FormData(input.form).has('action')), await save.isEnabled()
    ], [true, day, rating, review, true, true]);
    await send(page, '감상 저장');
    check('Back 후 재저장은 같은 원본과 DB 한 건', [page.url() === original, count()-before], [true,1]);
    check('다시 저장했을 때 기존 기록 안내', (await page.locator('main').innerText()).includes('이미 처리된 저장 요청'), true);
    await page.locator('main').screenshot({path: path.join(out, 't05-03-back-replay.png')});
    await send(independent, '감상 저장');
    check('의도적으로 따로 작성한 동일 감상은 두 건', [independent.url() !== original, count()-before], [true,2]);
    check('같은 날 별개 감상 안내', (await independent.locator('main').innerText()).includes('별개의 감상으로 저장했습니다'), true);
    await independent.close();
    const stale = await context.newPage();
    await stale.goto(original + '/edit');
    await page.goto(original + '/edit');
    await page.locator('#review').fill(latest);
    check('첫 편집 저장', await send(page,'수정 저장'), 200);
    await stale.locator('#review').fill(draft);
    await stale.locator('#rating').selectOption('2.0');
    check('이전 버전 수정 응답', await send(stale,'수정 저장'), 409);
    check('충돌 화면에서 초안과 최신 원문 대조', [
      await stale.locator('#review').inputValue(), await stale.locator('#rating').inputValue(),
      await stale.locator('[aria-labelledby="conflict-heading"] .review-text').innerText()
    ], [draft, '2.0', latest]);
    const [fresh] = await Promise.all([stale.waitForEvent('popup'),stale.getByRole('link',{name:'최신 기록 다시 편집 (새 창)'}).click()]);
    check('새 편집 창에서 최신 저장값 확인', [await fresh.locator('#review').inputValue(),await fresh.locator('#rating').inputValue()], [latest,rating]);
    await stale.locator('section.record-entry').screenshot({path: path.join(out, 't05-03-conflict.png')});
    scenarioPassed = true;
  } finally {
    try {
      const rows = sql('SELECT id FROM viewing_record WHERE ' + ourRecords);
      for (const id of rows.split(/\s+/).filter(Boolean)) {
        assert.match(id, /^\d+$/);
        await page.goto(base + '/records/' + id + '/delete');
        await send(page, '이 기록 삭제');
        report.cleanup.push(Number(id));
      }
      for (const token of tokens) {
        sql('DELETE FROM record_submission WHERE user_id=' + userId + ' AND record_id IS NULL AND request_token=' + literal(token));
      }
      check('해당 회원·작품의 시험 전 DB 건수 복원', count(), before);
      report.passed = scenarioPassed;
    } finally {
      await browser.close();
      fs.writeFileSync(path.join(out,'t05-03-regression.json'), JSON.stringify(report,null,2) + '\n');
    }
  }
}

run().then(() => console.log('T05-03 passed (' + report.checks.length + ' checks)')).catch(error => {
  console.error(error.message.replace(/draft=[0-9a-f-]+/gi,'draft=…'));
  process.exitCode = 1;
});
