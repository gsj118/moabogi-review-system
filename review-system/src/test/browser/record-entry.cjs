'use strict';

// Set MOA_REVIEW_RUNTIME, MOA_TEST_PORT, MOA_EVIDENCE_DIR and the two fixture work IDs.
// A new synthetic member exercises existing movie/TV catalog entries in review_system_test.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash, randomBytes} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const runtime = path.resolve(process.env.MOA_REVIEW_RUNTIME);
const out = path.resolve(process.env.MOA_EVIDENCE_DIR);
const port = process.env.MOA_TEST_PORT;
assert.match(port || '', /^\d{1,5}$/);
const base = 'http://localhost:' + port;
const movie = Number(process.env.MOA_ENTRY_MOVIE_ID), tv = Number(process.env.MOA_ENTRY_TV_ID);
const reader = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const tools = reader(path.resolve(__dirname, '../../../../.setup/environment.json')).tools;
const mysql = path.join(reader(path.join(tools, 'database-tools.json')).mysql.path, 'bin/mysql.exe');
const war = path.join(runtime, 'tomcat/webapps/ROOT.war');
const warHash = () => createHash('sha256').update(fs.readFileSync(war)).digest('hex');
const checkBox = page => page.getByRole('checkbox', {name:'이 작품을 다 봤어요', exact:true});
const button = (page, name) => page.getByRole('button', {name, exact:true});
const save = page => button(page, '감상 저장');
const report = {passed:false, checks:[], browser:'', warSha256:'', works:{movie,tv}};
const username = 'repov_' + randomBytes(10).toString('hex') + '_ui';
const password = randomBytes(26).toString('base64url') + '!9';
const day = '2026-10-12';

function sql(statement) {
  return execFileSync(mysql, ['--defaults-file=' + path.join(runtime,'mysql-client.cnf'), '--protocol=TCP',
    '--host=127.0.0.1', '--database=review_system_test', '--batch', '--raw', '--skip-column-names', '--default-character-set=utf8mb4'],
    {input:statement, encoding:'utf8', windowsHide:true}).trim();
}

function check(label, actual, expected) {
  report.checks.push({label, actual, expected});
  assert.deepEqual(actual, expected, label);
}

async function submit(page, control, key = false) {
  const [response] = await Promise.all([page.waitForNavigation(), key ? control.press('Enter') : control.click()]);
  return response.status();
}

async function login(page) {
  await page.goto(base + '/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await Promise.all([page.waitForURL(base + '/'), button(page,'로그인').click()]);
}

async function enter(page, link, workId, label) {
  const url = new URL(await link.getAttribute('href'), base);
  check(label + ' 단일 작성 주소', [url.pathname, Array.from(url.searchParams.entries())],
    ['/records/new', [['workId',String(workId)]]]);
  await Promise.all([page.waitForNavigation(), link.click()]);
  const target = new URL(page.url());
  check(label + ' 공통 폼·하나의 제출 버튼', [
    target.pathname, target.searchParams.get('workId'), Boolean(target.searchParams.get('draft')),
    await page.locator('main h1').innerText(), await save(page).count(),
    await page.locator('.record-entry form button[type=submit]').count(), await page.getByRole('radio').count()
  ], ['/records/new',String(workId),true,'감상 남기기',1,1,0]);
}

async function fillRecord(page, body, date = day) {
  await page.locator('#viewedOn').fill(date);
  await page.locator('#rating').selectOption('4.0');
  await page.locator('#review').fill(body);
}

async function responsiveForm(page) {
  const toggle = checkBox(page), hint = page.locator('#complete-effect span');
  for (const [width,height] of [[1366,900],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.locator('#review').focus();
    await page.keyboard.press('Tab');
    check(width + 'px 키보드 체크박스 접근·라벨·초기 상태', [
      await toggle.evaluate(el => el === document.activeElement && el.matches(':focus-visible')),
      await toggle.isChecked(), await hint.isVisible()
    ], [true,false,false]);
    await page.keyboard.press('Space');
    check(width + 'px Space로 완료 선택·전환 안내', [await toggle.isChecked(),await hint.isVisible(),
      (await hint.innerText()).includes('미지정') && (await hint.innerText()).includes('완료')], [true,true,true]);
    const layout = await page.locator('.record-entry').evaluate(section => {
      const fields = [...section.querySelectorAll('#viewedOn,#rating,#review,label[for="mark-complete"],button[type=submit]')];
      const boxes = fields.map(el => el.getBoundingClientRect());
      const overlap = boxes.some((a,i) => boxes.slice(i+1).some(b =>
        Math.min(a.right,b.right) > Math.max(a.left,b.left) + 1 && Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top) + 1));
      return [document.documentElement.scrollWidth <= innerWidth, boxes.length === 5, boxes.every(r => r.width && r.height && r.left >= -1 && r.right <= innerWidth + 1), overlap];
    });
    check(width + 'px 입력·체크·저장 가로 넘침과 겹침',layout,[true,true,true,false]);
    const screenshot = await page.screenshot({path:path.join(out,'entry-' + width + '.png'),fullPage:true,animations:'disabled'});
    assert.equal(screenshot.readUInt32BE(16),width);
    await page.keyboard.press('Space');
    check(width + 'px Space로 해제하면 상태 전환 안내 숨김', [await toggle.isChecked(),await hint.isVisible()], [false,false]);
    await page.keyboard.press('Tab');
    check(width + 'px Tab으로 저장 버튼에 포커스 도달', await save(page).evaluate(el => el === document.activeElement && el.matches(':focus-visible')), true);
  }
}

async function checkReviewEdits(page, workId, state) {
  const detail = page.url();
  const edit = page.getByRole('link', {name:'이번 감상 수정', exact:true});
  const update = button(page, '수정 저장');
  const cancel = page.getByRole('link', {name:'취소', exact:true});
  const body = '다시 본 장면에 대한 감상평을 고쳤습니다.';
  await page.goto(base + '/works/' + workId);
  await page.locator('#status').selectOption('WATCHING');
  assert.equal(await submit(page, button(page,'상태 변경')), 200);
  await page.goto(detail);
  assert.equal(await submit(page, edit), 200);
  check('수정 폼은 완료 선택 해제로 시작', await checkBox(page).isChecked(), false);
  await page.locator('#review').fill(body);
  check('감상평만 수정하면 기록 수·시청 중 유지', [
    await submit(page, update), state(workId), await page.locator('#current-review .review-text').textContent()
  ], [200,'2/WATCHING',body]);
  assert.equal(await submit(page, edit), 200);
  await checkBox(page).check();
  check('완료 선택 후 취소하면 시청 중 유지', [await submit(page,cancel),state(workId)], [200,'2/WATCHING']);
  assert.equal(await submit(page, edit), 200);
  const date = await page.locator('#viewedOn').inputValue();
  await page.locator('#viewedOn').fill('2099-10-12');
  await page.locator('#review').focus();
  await page.keyboard.press('Tab');
  assert.equal(await checkBox(page).evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Space');
  check('수정 폼에서 키보드로 완료 선택 시 현재 상태 안내', [
    await checkBox(page).isChecked(), await page.locator('#complete-effect span').isVisible(),
    (await page.locator('#complete-effect').innerText()).includes('시청 중')
  ], [true,true,true]);
  check('수정 오류는 체크와 본문을 보존하고 시청 중 유지', [
    await submit(page, update), await checkBox(page).isChecked(), await page.locator('#review').inputValue(), state(workId)
  ], [400,true,body,'2/WATCHING']);
  await page.locator('#viewedOn').fill(date);
  check('완료 선택으로 수정 저장하면 같은 두 건·시청 완료·완료 안내', [
    await submit(page, update, true), state(workId), (await page.locator('.record-edit-result').innerText()).includes('시청 상태를 ‘완료’로 표시했어요.')
  ], [200,'2/COMPLETED',true]);
  assert.equal(await submit(page, edit), 200);
  check('완료 작품의 수정 폼에 기존 완료 안내', [
    await checkBox(page).count(), await page.getByText('이미 시청 완료로 표시한 작품입니다.', {exact:true}).count()
  ], [0,1]);
}

async function run() {
  assert.ok(Number.isSafeInteger(movie) && movie > 0 && Number.isSafeInteger(tv) && tv > 0 && movie !== tv, 'Set movie and TV fixture IDs');
  const jdbc = fs.readFileSync(path.join(runtime,'test.properties'),'utf8').match(/^db\.url=jdbc:mysql:\/\/127\.0\.0\.1:(\d+)\/review_system_test(?:\?|$)/m);
  const [dbPort, dataDir] = sql('SELECT @@port, @@datadir').split('\t');
  assert.ok(jdbc && Number(jdbc[1]) !== 3306 && jdbc[1] === dbPort);
  assert.equal(path.resolve(dataDir).toLowerCase(), path.resolve(runtime,'mysql-data').toLowerCase());
  const server = fs.readFileSync(path.join(runtime,'tomcat/conf/server.xml'),'utf8').replace(/<!--[\s\S]*?-->/g,'');
  const connectors = server.match(/<Connector\s[^>]*>/g) || [];
  assert.ok(connectors.some(tag => tag.includes('port="'+port+'"') && /protocol="HTTP\//.test(tag)), 'Test Tomcat HTTP port must match');
  assert.equal(sql('SELECT media_type FROM work WHERE id='+movie),'MOVIE');
  assert.equal(sql('SELECT media_type FROM work WHERE id='+tv),'TV');
  const title = sql('SELECT title FROM work WHERE id='+movie);
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
  const yesterday = new Date(Date.parse(today+'T12:00:00Z') - 86400000).toISOString().slice(0,10);
  assert.equal(sql("SELECT COUNT(*) FROM app_user WHERE username='"+username+"'"),'0');
  fs.mkdirSync(out,{recursive:true});
  report.warSha256 = warHash();
  const browser = await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:['--disable-back-forward-cache']});
  report.browser = browser.version();
  let user = 0;
  const query = work => 'user_id='+user+' AND work_id='+work;
  const state = work => sql('SELECT COUNT(*) FROM viewing_record WHERE '+query(work)) + '/' +
    (sql('SELECT status FROM user_work_state WHERE '+query(work)) || 'NONE');
  const ids = work => sql('SELECT id FROM viewing_record WHERE '+query(work)+' ORDER BY id');
  try {
    const options = {locale:'ko-KR',timezoneId:'Asia/Seoul',viewport:{width:1366,height:900}};
    const context = await browser.newContext(options);
    context.setDefaultTimeout(8000);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base+'/signup');
    for (const [k,v] of Object.entries({username,password,name:'작성 시험 회원',email:username+'@example.invalid'})) await page.locator('#'+k).fill(v);
    assert.equal(await submit(page,button(page,'회원가입')),200);
    assert.ok(new URL(page.url()).searchParams.has('registered'));
    user = Number(sql("SELECT id FROM app_user WHERE username='"+username+"'"));
    assert.ok(Number.isSafeInteger(user) && user > 0);
    await login(page);
    check('신규 회원의 영화·드라마 독립 기준', [state(movie),state(tv)], ['0/NONE','0/NONE']);

    await page.goto(base+'/works?keyword='+encodeURIComponent(title));
    await enter(page,page.locator('[data-work="'+movie+'"]').getByRole('link',{name:'감상 남기기',exact:true}),movie,'작품 목록');
    check('첫 감상일 기본값과 최댓값은 서울의 오늘', [await page.locator('#viewedOn').inputValue(),
      await page.locator('#viewedOn').getAttribute('max')], [today,today]);
    await fillRecord(page,'다시 보니 처음에는 지나쳤던 두 사람의 대화가 기억에 남았다.',today);
    await responsiveForm(page);
    const scratch = page, scratchToken = await scratch.locator('[name=token]').inputValue();
    await fillRecord(scratch,'보존할 별도 시험 초안');
    const form = await context.newPage();
    form.on('pageerror', e => errors.push(e.message));
    await form.goto(base+'/records?workId='+movie);
    await enter(form,form.locator('.records-results .empty').getByRole('link',{name:'감상 남기기',exact:true}),movie,'작품 범위로 연 빈 감상 기록 목록');
    check('첫 영화 감상의 완료 선택 기본 해제',await checkBox(form).isChecked(),false);
    await form.locator('#review').fill('상태를 지정하지 않은 첫 영화 감상');
    check('첫 감상 미체크 저장 한 건·미지정·오늘 날짜', [
      await submit(form,save(form)),state(movie),sql('SELECT viewed_on FROM viewing_record WHERE '+query(movie)),
      (await form.locator('main').innerText()).includes('감상을 저장했어요.')
    ], [200,'1/NONE',today,true]);
    await Promise.all([form.waitForNavigation(),form.getByRole('link',{name:'기록 삭제',exact:true}).click()]);
    check('같은 시험 회원의 첫 감상만 정리한 뒤 체크 저장 시나리오 시작',[
      await submit(form,button(form,'이 기록 삭제')),state(movie)
    ], [200,'0/NONE']);
    await form.goto(base+'/works/'+movie+'#all-records-title');
    check('빈 이력과 작품 상단에서 중복 진입 없음', [await form.locator('.journal-history .empty').count(),
      await form.locator('a[href*="/records/new?"]').count()], [1,1]);
    await enter(form,form.getByRole('link',{name:'감상 남기기',exact:true}),movie,'빈 이력의 작품 상단');
    await fillRecord(form,'완료로 표시할 영화 감상','2099-10-12');
    await checkBox(form).check();
    const request = await form.locator('[name=token]').inputValue();
    check('다른 창에서 연 폼은 독립 요청',request !== scratchToken,true);
    check('감상일 오류 400',await submit(form,save(form)),400);
    check('오류 후 날짜·평점·글·체크·요청·DB 보존', [
      await form.locator('#viewedOn').inputValue(),await form.locator('#rating').inputValue(),await form.locator('#review').inputValue(),
      await checkBox(form).isChecked(),await form.locator('[name=token]').inputValue() === request, state(movie)
    ], ['2099-10-12','4.0','완료로 표시할 영화 감상',true,true,'0/NONE']);
    await form.locator('#viewedOn').fill(day);
    check('오류 수정 후 키보드 저장',await submit(form,save(form),true),200);
    let detail = new URL(form.url()).pathname;
    check('체크 저장 한 건과 완료 안내', [detail, state(movie), (await form.locator('main').innerText()).includes('감상을 저장하고 시청 상태를 ‘완료’로 표시했어요.')],
      ['/records/'+ids(movie),'1/COMPLETED',true]);
    await enter(form,form.locator('.result-add'),movie,'감상 상세의 다른 감상');
    check('기완료 작품은 체크박스 없이 기존 완료 안내', [await checkBox(form).count(),
      (await form.locator('main').innerText()).includes('이미 시청 완료로 표시한 작품입니다.')], [0,true]);
    await fillRecord(form,'이미 완료한 영화의 다음 감상');
    check('기완료의 추가 기록은 한 건·상태 유지', [await submit(form,save(form)),state(movie)], [200,'2/COMPLETED']);
    check('열어 둔 독립 초안의 입력과 요청 보존', [await scratch.locator('#review').inputValue(),
      await scratch.locator('#viewedOn').inputValue(),await scratch.locator('[name=token]').inputValue() === scratchToken], ['보존할 별도 시험 초안',day,true]);
    await checkReviewEdits(form, movie, state);

    await form.goto(base+'/works/'+tv);
    await form.locator('#status').selectOption('WATCHING');
    assert.equal(await submit(form,button(form,'상태 변경')),200);
    await enter(form,form.getByRole('link',{name:'감상 남기기',exact:true}),tv,'보는 중 작품 상단');
    await fillRecord(form,'보는 중인 드라마의 예전 회차',yesterday);
    const tvToken = await form.locator('[name=token]').inputValue();
    await form.locator('#review').focus();
    await form.keyboard.press('Tab');
    await form.keyboard.press('Space');
    check('시청 중에서 완료를 체크하면 현재 상태를 안내', (await form.locator('#complete-effect').innerText()).includes('시청 중'),true);
    await form.keyboard.press('Space');
    await form.keyboard.press('Tab');
    assert.equal(await submit(form,save(form),true),200);
    detail = new URL(form.url()).pathname;
    check('과거 기록 한 건·보는 중 유지·저장 안내', [state(tv),detail,(await form.locator('main').innerText()).includes('감상을 저장했어요.')],
      ['1/WATCHING','/records/'+ids(tv),true]);
    check('과거 감상일·평점·본문 저장값',sql('SELECT viewed_on,rating,review FROM viewing_record WHERE '+query(tv)),
      [yesterday,'4.0','보는 중인 드라마의 예전 회차'].join('\t'));
    await form.goBack();
    check('Back 뒤 같은 초안·체크 해제·제출 복구', [await form.locator('[name=token]').inputValue() === tvToken,
      await form.locator('#viewedOn').inputValue(), await form.locator('#rating').inputValue(),await form.locator('#review').inputValue(),
      await checkBox(form).isChecked(),await save(form).isEnabled()],[true,yesterday,'4.0','보는 중인 드라마의 예전 회차',false,true]);
    check('재전송은 같은 기록·한 건·보는 중 유지', [await submit(form,save(form)),new URL(form.url()).pathname,state(tv),
      (await form.locator('main').innerText()).includes('이미 처리된 저장 요청')], [200,detail,'1/WATCHING',true]);

    const noJs = await browser.newContext({...options,javaScriptEnabled:false});
    const plain = await noJs.newPage();
    await login(plain);
    for (const mark of [false,true]) {
      await plain.goto(base+'/works/'+tv);
      await enter(plain,plain.getByRole('link',{name:'감상 남기기',exact:true}),tv,'JavaScript 꺼짐');
      await fillRecord(plain,'스크립트 없이 저장 '+String(mark));
      await checkBox(plain).setChecked(mark);
      check('JavaScript 없이 체크 설명 표시 '+String(mark),await plain.locator('#complete-effect span').isVisible(),mark);
      check('JavaScript 없이 체크 '+String(mark)+' 저장 건수와 상태', [await submit(plain,save(plain)),state(tv)],
        [200,mark?'3/COMPLETED':'2/WATCHING']);
    }
    await noJs.close();
    check('브라우저 스크립트 오류',errors,[]);
    check('실행 전후 WAR 해시 일치',warHash(),report.warSha256);
    report.passed = true;
  } catch (e) { report.failure = e.message.replace(/draft=[0-9a-f-]+/ig,'draft=…'); throw e; }
  finally {
    try {
      if (user) {
        assert.equal(sql('SELECT username FROM app_user WHERE id='+user),username);
        sql('START TRANSACTION; DELETE FROM record_submission WHERE user_id='+user+'; DELETE FROM viewing_record WHERE user_id='+user+
          '; DELETE FROM user_work_state WHERE user_id='+user+'; DELETE FROM app_user WHERE id='+user+" AND username='"+username+"'; COMMIT;");
        check('이번 실행에서 가입한 시험 회원 정리',sql('SELECT COUNT(*) FROM app_user WHERE id='+user),'0');
      }
    } catch (cleanupError) {
      report.passed = false;
      report.cleanupFailure = cleanupError.message;
      throw cleanupError;
    } finally {
      await browser.close();
      fs.writeFileSync(path.join(out,'record-entry-results.json'),JSON.stringify(report,null,2)+'\n');
    }
  }
}

run().then(() => console.log('record-entry passed (' + report.checks.length + ' checks)')).catch(e => {
  console.error(e.message.replace(/draft=[0-9a-f-]+/ig,'draft=…')); process.exitCode=1;
});
