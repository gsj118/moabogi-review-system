'use strict';

// Exercise the production controller, database, and JSP through ordinary browser forms.
const fs = require('node:fs');
const path = require('node:path');
const {account, base, fixture, go, idOf, login, out, run, sql, submit} = require('./team_browser_fixture.cjs');

async function saveRecord(page, work, day, rating, review) {
  await go(page, '/records/new?workId=' + work + '&action=PAST');
  await page.locator('#viewedOn').fill(day);
  await page.locator('#rating').selectOption(rating);
  await page.locator('#review').fill(review);
  await submit(page, page.getByRole('button', {name: '과거 감상 저장', exact: true}));
  return idOf(page.url(), 'records');
}

const toggle = (page, expanded) => page.getByRole('button', {name: expanded ? '비교 접기' : '두 감상 비교', exact: true});

async function textLayout(text) {
  return text.evaluate(el => {
    const style = getComputedStyle(el);
    const height = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const firstCharacter = document.createRange();
    const start = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    firstCharacter.setStart(start, 0);
    firstCharacter.setEnd(start, 1);
    return {
      lines: Math.ceil((height - 1) / parseFloat(style.lineHeight)),
      uncut: el.scrollHeight <= el.clientHeight + 1,
      width: el.getBoundingClientRect().width,
      firstLineY: firstCharacter.getBoundingClientRect().top,
      breaks: ['pre', 'pre-line', 'pre-wrap', 'break-spaces'].includes(style.whiteSpace)
    };
  });
}

async function checkLongLayouts(page, url, texts, check, report) {
  const current = page.locator('.current-review'), previous = page.locator('.previous-review');
  const reading = current.locator('.review-text'), preview = previous.locator('.review-text');
  report.longLayouts = [];
  for (const [width,height] of [[1366,768], [960,768], [959,768], [390,844], [320,568]]) {
    const label = width + 'px ';
    await page.setViewportSize({width,height});
    await go(page, url);
    await page.evaluate(() => document.fonts.ready);
    const open = toggle(page, false);
    const start = await current.boundingBox(), below = await previous.boundingBox();
    const currentLayout = await textLayout(reading), previousLayout = await textLayout(preview);
    check(label + '기본 보기에서 이번 감상 전체와 지난 감상 미리보기가 한 단', [
      await open.getAttribute('aria-expanded'), start.y + start.height <= below.y + 1,
      Math.abs(start.x - below.x) <= 1, (await reading.textContent()) === texts.current,
      currentLayout.uncut, currentLayout.breaks, previousLayout.lines > 0 && previousLayout.lines <= 2
    ], ['false', true, true, true, true, true, true]);
    await previous.getByRole('link').focus();
    await page.keyboard.press('Tab');
    check(label + '지난 감상 원본에서 Tab으로 비교 버튼 접근', await open.evaluate(el => el === document.activeElement), true);
    const originalButton = await open.elementHandle();
    await page.keyboard.press('Enter');
    const close = toggle(page, true);
    await close.waitFor();
    // The long current review places the closed-state button many screens below the start.
    await page.waitForFunction(() => {
      const heading = document.querySelector('.current-review h2').getBoundingClientRect();
      return heading.top >= -1 && heading.bottom <= innerHeight;
    });
    const left = await current.boundingBox(), right = await previous.boundingBox();
    const button = await close.boundingBox();
    const isWide = width >= 960;
    const arranged = isWide
      ? Math.abs(left.y - right.y) <= 1 && left.x + left.width <= right.x + 1
      : left.y + left.height <= right.y + 1 && Math.abs(left.x - right.x) <= 1;
    const fullCurrent = await textLayout(reading), fullPrevious = await textLayout(preview);
    report.longLayouts.push({
      width, height, previewLines: previousLayout.lines, currentLines: fullCurrent.lines, previousLines: fullPrevious.lines,
      currentWidth: fullCurrent.width, previousWidth: fullPrevious.width,
      currentFirstLineY: fullCurrent.firstLineY, previousFirstLineY: fullPrevious.firstLineY,
      horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    });
    if (isWide) {
      check(label + '두 본문 폭과 첫 글자의 세로 위치가 일치', [
        Math.abs(fullCurrent.width - fullPrevious.width) <= 1, Math.abs(fullCurrent.firstLineY - fullPrevious.firstLineY) <= 1
      ], [true, true]);
    }
    check(label + '키보드로 비교를 열면 시작 부분과 같은 버튼에 접근', [
      await close.getAttribute('aria-expanded'), await originalButton.evaluate(el => el === document.activeElement),
      button.y >= -1 && button.y + button.height <= height + 1, button.y + button.height <= left.y + 1
    ], ['true', true, true, true]);
    check(label + (isWide ? '두 단' : '이번 감상 다음 지난 감상') + '에서 두 원문·개행·화면 폭 보존', [
      arranged, (await reading.textContent()) === texts.current, (await preview.textContent()) === texts.previous,
      fullPrevious.uncut, fullPrevious.breaks, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ], [true, true, true, true, true, true]);
    await page.keyboard.press('Space');
    await open.waitFor();
    await page.waitForFunction(() => {
      const el = document.activeElement;
      if (!el || el.getAttribute('aria-expanded') !== 'false') return false;
      const r = el.getBoundingClientRect();
      return r.top >= -1 && r.bottom <= innerHeight + 1;
    });
    const collapsedButton = await open.boundingBox();
    const clipped = await preview.boundingBox();
    check(label + '키보드로 접으면 미리보기 아래 같은 버튼에 포커스가 보임', [
      await originalButton.evaluate(el => el === document.activeElement), collapsedButton.y >= clipped.y + clipped.height - 1,
      (await textLayout(preview)).lines <= 2
    ], [true, true, true]);
    await originalButton.dispose();
  }
}

async function scenario({page, browser, report, check}) {
  // Use the imported movie when a verified live import was run in this same fixture.
  const importsFile = path.join(out, 'tmdb-live-results.json');
  const imports = fs.existsSync(importsFile) ? JSON.parse(fs.readFileSync(importsFile, 'utf8')) : null;
  let work;
  if (imports?.passed && imports.fixture === fixture.prefix) {
    work = Number(imports.works[0].localId);
    check('imported movie has no prior records for this fixture',
      Number(sql('SELECT COUNT(*) FROM viewing_record WHERE user_id=' + fixture.user_ids[0] + ' AND work_id=' + work)), 0);
    report.workSource = 'verified live import';
  } else {
    await go(page, '/works/new');
    await page.locator('#title').fill('통합 비교 ' + fixture.prefix + ' ' + Date.now());
    await page.locator('[name=genreIds][value="' + fixture.genre_id + '"]').check();
    await submit(page, page.getByRole('button', {name: '작품 등록', exact: true}));
    work = idOf(page.url(), 'works');
    report.workSource = 'manual registration';
  }
  const reviews = ['처음 보니 마지막 장면이 낯설었다.', '다시 보니 침묵이 기억에 남았다.', '이번에는 표정이 먼저 보였다.'];
  const a = await saveRecord(page, work, '2026-09-01', '3.0', reviews[0]);
  const b = await saveRecord(page, work, '2026-10-01', '', reviews[1]);
  const c = await saveRecord(page, work, '2026-11-01', '4.5', reviews[2]);
  const current = page.locator('.current-review'), previous = page.locator('.previous-review');
  const previousLink = previous.getByRole('link'), basisLink = page.locator('.record-value a');
  const p = id => '/records/' + id;
  report.records = {work, a, b, c};
  check('T09-05 actual UI submits match chronological database rows',
    sql('SELECT GROUP_CONCAT(CONCAT(id,\':\',COALESCE(CAST(rating AS CHAR),\'NULL\')) ORDER BY viewed_on,created_at,id) FROM viewing_record WHERE user_id=' + fixture.user_ids[0] + ' AND work_id=' + work), a + ':3.0,' + b + ':NULL,' + c + ':4.5');
  check('T09-05 previous review is B', await previous.locator('.review-text').innerText(), reviews[1]);
  check('T09-05 B link and date', [await previousLink.getAttribute('href'), (await previousLink.innerText()).includes('2026-10-01')], [p(b), true]);
  check('T09-05 rated source is A', [await basisLink.getAttribute('href'), (await basisLink.innerText()).includes('2026-09-01')], [p(a), true]);
  check('T09-05 C score difference', (await page.locator('.record-value').innerText()).includes('+1.5점'), true);
  check('current C and unrated B labels', [await current.locator('.review-text').innerText(), (await previous.innerText()).includes('미평점')], [reviews[2], true]);
  await page.setViewportSize({width:1366,height:768});
  check('재감상은 기본 읽기 모드에서 시작', await toggle(page,false).getAttribute('aria-expanded'), 'false');
  const shortPreview = await textLayout(previous.locator('.review-text'));
  check('짧은 지난 감상은 원문 한 줄만 표시', [shortPreview.lines, shortPreview.uncut], [1,true]);
  await toggle(page,false).click();
  const left = await current.boundingBox(), right = await previous.boundingBox();
  check('desktop reviews side by side', left.y === right.y && left.x < right.x, true);
  await page.locator('.review-comparison').screenshot({path: path.join(out, 'comparison-desktop.png')});
  await page.setViewportSize({width: 390, height: 844});
  const top = await current.boundingBox(), below = await previous.boundingBox();
  check('mobile current before previous', top.y + top.height <= below.y && Math.abs(top.x - below.x) < 1, true);
  await page.locator('.record-sheet').screenshot({path: path.join(out, 'comparison-390.png')});
  for (const [link, id, review] of [[previousLink,b,reviews[1]], [basisLink,a,reviews[0]]]) {
    await go(page, p(c));
    await link.focus();
    await Promise.all([page.waitForURL(base + p(id)), link.press('Enter')]);
    check('keyboard opens owned original ' + id, await current.locator('.review-text').innerText(), review);
  }
  await go(page, p(a));
  check('첫 감상은 원문만 제공하고 비교 버튼 없음', [
    await current.locator('.review-text').innerText(), await previous.count(), await toggle(page,false).count()
  ], [reviews[0],0,0]);
  const stats = '/stats?workId=' + work;
  await go(page, stats);
  check('T09-01 records, distinct work, rewatched works, repeat events',
    await page.locator('.metric>strong').allTextContents(), ['3건','1개','1개','2회']);
  check('T09-01 two rated records out of three', await page.locator('#rated-percent').innerText(), '66.7%');
  for (const sample of fixture.cases) {
    const params = new URLSearchParams({workId: sample.work_id, from: sample.date, to: sample.date});
    await go(page, '/stats?' + params);
    check('T09-01 displayed rated fraction ' + sample.rated + '/' + sample.total,
      await page.locator('#rated-percent').innerText(), sample.expected);
  }
  await go(page, stats + '&from=2026-09-01&to=2026-10-31');
  const representative = page.getByRole('link', {name: '원본 보기 →', exact: true});
  check('T09-02 latest unrated B keeps in-period A as representative', await representative.getAttribute('href'), p(a));
  await go(page, stats + '&from=2026-10-01&to=2026-10-31');
  check('T09-02 only unrated B in period gives no rated source', await representative.count(), 0);

  // Preserve the previous suite's long Korean/escaped text coverage on a real record.
  const longText = ('지난 감상의 <마지막 장면> & 여운\n인상 깊었던 대사.\n\n').repeat(160).slice(0, 3999) + '끝';
  const longCurrent = ('이번 감상의 <새로운 장면> & 생각\n다시 읽는 문장.\n\n').repeat(160).slice(0, 3999) + '끝';
  await go(page, p(b) + '/edit');
  await page.locator('#review').fill(longText);
  await page.locator('#viewedOn').fill('2026-08-01');
  await submit(page, page.getByRole('button', {name: '수정 저장', exact: true}));
  await go(page, p(c));
  check('T09-05 date edit reselects both originals as A', [await previousLink.getAttribute('href'), await basisLink.getAttribute('href')], [p(a), p(a)]);
  await go(page, p(a) + '/delete');
  await submit(page, page.getByRole('button', {name: '이 기록 삭제', exact: true}));
  await go(page, p(c));
  check('T09-05 deleting A leaves only B and no prior rating', [await previousLink.getAttribute('href'), await basisLink.count(), (await page.locator('.record-value').innerText()).includes('첫 유효 평점')], [p(b), 0, true]);
  await toggle(page,false).click();
  check('long previous review rendered as text', [(await previous.locator('.review-text').textContent()) === longText, await previous.locator('.review-text *').count(), await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)], [true, 0, true]);
  await go(page, p(c) + '/edit');
  await page.locator('#review').fill(longCurrent);
  await submit(page, page.getByRole('button', {name:'수정 저장', exact:true}));
  check('4,000자 두 원문을 실제 저장', [longText.length,longCurrent.length], [4000,4000]);
  await checkLongLayouts(page, p(c), {current:longCurrent, previous:longText}, check, report);
  await go(page, stats);
  check('T09-03 totals recalculate after delete', [await page.locator('.metric>strong').allTextContents(), await page.locator('#rated-percent').innerText(), await representative.getAttribute('href')],
    [['2건','1개','1개','1회'], '50%', p(c)]);
  await go(page, p(c) + '/edit');
  await page.locator('#rating').selectOption('');
  await submit(page, page.getByRole('button', {name: '수정 저장', exact: true}));
  await go(page, stats);
  check('T09-03 clearing last rating recalculates source and ratio', [await representative.count(), await page.locator('#rated-percent').innerText()], [0, '0%']);
  const extra = await saveRecord(page, work, '2026-11-01', '4.0', '같은 날 한 번 더 본 기록');
  check('same-day second viewing saves another row and reports the existing count',
    [extra !== c, (await page.locator('#content').innerText()).includes('기존 기록 1건'),
      Number(sql("SELECT COUNT(*) FROM viewing_record WHERE viewed_on='2026-11-01' AND user_id=" + fixture.user_ids[0] + ' AND work_id=' + work))],
    [true, true, 2]);
  for (const [value,body] of [['',''], ['2.5',''], ['2.5','  \n \n ']]) {
    await go(page, p(b) + '/edit');
    await page.locator('#review').fill(body);
    await page.locator('#rating').selectOption(value);
    await submit(page, page.getByRole('button', {name:'수정 저장', exact:true}));
    if (body) {
      check('공백·개행만 저장한 현재 감상은 빈 글로 표시', await current.locator('.review-text').innerText(), '남긴 감상평이 없습니다.');
    }
    await go(page, p(c));
    check((body ? '공백·개행만 있는' : '빈') + ' 지난 감상은 날짜·원본·' + (value || '미평점') + '을 표시하고 비교 버튼 없음', [
      await previousLink.getAttribute('href'), (await previousLink.innerText()).includes('2026-08-01'),
      (await previous.locator('.previous-meta').innerText()).includes(value || '미평점'),
      (await previous.innerText()).includes('남긴 감상평이 없습니다.'), await toggle(page,false).count()
    ], [p(b),true,true,true,0]);
  }
  const other = await login(browser, account.other);
  check('other member cannot read previous review', (await other.goto(base + p(b))).status(), 404);
}

run('comparison', scenario).catch(error => { console.error(error.message); process.exitCode = 1; });
