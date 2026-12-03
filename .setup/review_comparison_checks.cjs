'use strict';

// Exercise the production controller, database, and JSP through ordinary browser forms.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {account, base, fixture, go, idOf, login, out, run, sql, submit} = require('./team_browser_fixture.cjs');

async function saveRecord(page, work, day, rating, review) {
  await go(page, '/records/new?workId=' + work + '&action=PAST');
  await page.locator('#viewedOn').fill(day);
  await page.locator('#rating').selectOption(rating);
  await page.locator('#review').fill(review);
  await submit(page, page.getByRole('button', {name: '감상 저장', exact: true}));
  return idOf(page.url(), 'records');
}

const toggle = (page, expanded) => page.getByRole('button', {name: expanded ? '비교 접기' : '두 감상 비교', exact: true});

const names = {current: '이번 감상 수정', previous: '지난 감상 수정'};
const editLink = (page, side) => page.getByRole('link', {name: names[side], exact: true});
const dateLabel = iso => iso.split('-').slice(1).map(Number).join('월 ') + '일';
const cancel = page => page.getByRole('link', {name: '취소', exact: true});
const save = page => page.getByRole('button', {name: '수정 저장', exact: true});

function visibleFocus(el) {
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return el.matches(':focus-visible') && (style.outlineStyle !== 'none' || style.boxShadow !== 'none')
    && rect.bottom > 0 && rect.top < innerHeight;
}

async function enterEdit(page, pair, side, expanded) {
  await go(page, '/records/' + pair.current.id);
  if (expanded) await toggle(page, false).click();
  const link = editLink(page, side);
  await link.focus();
  await Promise.all([page.waitForNavigation(), link.press('Enter')]);
}

async function assertReturn(page, check, label, pair, side, expanded) {
  const url = new URL(page.url());
  const section = page.locator('.' + side + '-review');
  await page.waitForFunction(id => document.activeElement?.id === id, side + '-review');
  const [onScreen, outline] = await section.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return [rect.top < innerHeight && rect.bottom > 0, getComputedStyle(el).outlineStyle];
  });
  check(label, [url.pathname, url.hash, await toggle(page, expanded).getAttribute('aria-expanded'), onScreen, outline],
    ['/records/' + pair.current.id, '#' + side + '-review', String(expanded), true, 'none']);
  const firstLink = section.getByRole('link').first();
  await page.keyboard.press('Tab');
  check(label + ' 다음 Tab으로 해당 감상의 링크·포커스 표시', [
    await firstLink.evaluate(el => el === document.activeElement), await firstLink.evaluate(visibleFocus)
  ], [true,true]);
}

// The first pass saves an observable edit. The second restores the supplied reviews.
async function editCycles(page, pair, check) {
  const expected = {current: pair.current.text, previous: pair.previous.text};
  for (const expanded of [false, true]) {
    for (const side of ['current','previous']) {
      const rec = pair[side], other = side === 'current' ? 'previous' : 'current';
      const label = (expanded ? '비교 · ' : '읽기 · ') + names[side];
      await enterEdit(page, pair, side, expanded);
      check(label + ' 날짜·선택한 감상·본문', [
        new URL(page.url()).pathname, await page.locator('h1').innerText(),
        await page.locator('#viewedOn').inputValue(), await page.locator('#rating').inputValue(),
        (await page.locator('#review').inputValue()) === expected[side]
      ], ['/records/' + rec.id + '/edit', dateLabel(rec.date) + ' 감상 수정', rec.date, rec.rating, true]);
      const before = sql('SELECT version FROM viewing_record WHERE id=' + rec.id);
      await page.locator('#review').fill('취소할 임시 문장');
      await submit(page, cancel(page));
      await assertReturn(page, check, label + ' 취소 후 출발한 글·보기 상태·포커스', pair, side, expanded);
      check(label + ' 취소 시 저장된 본문과 버전 보존', [
        await page.locator('.' + side + '-review .review-text').textContent(),
        sql('SELECT version FROM viewing_record WHERE id=' + rec.id)
      ], [expected[side], before]);

      await enterEdit(page, pair, side, expanded);
      expected[side] = expanded ? rec.text : rec.text + '\n수정 저장 확인.';
      await page.locator('#review').fill(expected[side]);
      await submit(page, save(page));
      await assertReturn(page, check, label + ' 저장 후 출발한 글·보기 상태·포커스', pair, side, expanded);
      check(label + ' 날짜 안내·선택한 본문 저장·짝 감상 보존', [
        (await page.locator('main').innerText()).includes(dateLabel(rec.date) + ' 감상을 수정했습니다'),
        (await page.locator('.' + side + '-review .review-text').textContent()) === expected[side],
        (await page.locator('.' + other + '-review .review-text').textContent()) === expected[other],
        Number(sql('SELECT version FROM viewing_record WHERE id=' + rec.id)) === Number(before) + 1
      ], [true, true, true, true]);
      if (expanded && page.viewportSize().width >= 960) {
        const current = await textLayout(page.locator('.current-review .review-text'));
        const previous = await textLayout(page.locator('.previous-review .review-text'));
        check(label + ' 성공 안내 뒤 PC 두 본문 첫 줄 정렬', Math.abs(current.firstLineY - previous.firstLineY) <= 1, true);
      }
    }
  }
}

async function failedSubmit(page) {
  const [response] = await Promise.all([page.waitForNavigation(), save(page).click()]);
  return response.status();
}

async function recoveryChecks(page, pair, check) {
  const draft = '두 창에 남겨 둔 시험용 문장';
  await enterEdit(page, pair, 'previous', true);
  await page.locator('#viewedOn').fill('2099-01-01');
  await page.locator('#review').fill(draft);
  check('지난 감상 날짜 오류는 입력과 출발 문맥을 보존', [
    await failedSubmit(page), await page.locator('#viewedOn').inputValue(), await page.locator('#review').inputValue(),
    await page.locator('#viewedOn').getAttribute('aria-invalid')
  ], [400, '2099-01-01', draft, 'true']);
  await page.locator('#viewedOn').fill(pair.previous.date);
  await page.locator('#review').fill(pair.previous.text);
  await submit(page, save(page));
  await assertReturn(page, check, '입력 오류를 바로잡으면 지난 감상 비교로 복귀', pair, 'previous', true);

  await enterEdit(page, pair, 'previous', true);
  const concurrent = await page.context().newPage();
  try {
    await go(concurrent, '/records/' + pair.previous.id + '/edit');
    await concurrent.locator('#review').fill('다른 창에서 먼저 저장한 감상');
    await submit(concurrent, save(concurrent));
    check('직접 연 편집을 저장하면 자기 상세로 복귀', new URL(concurrent.url()).pathname, '/records/' + pair.previous.id);
    await page.locator('#review').fill(draft);
    check('충돌에서 저장된 최신 글과 미저장 초안을 구분', [
      await failedSubmit(page), await page.locator('#review').inputValue(), await save(page).count(),
      (await page.locator('[aria-labelledby="conflict-heading"]').innerText()).includes('다른 창에서 먼저 저장한 감상')
    ], [409, draft, 0, true]);
    const reopen = page.getByRole('link', {name: '최신 기록 다시 편집 (새 창)', exact: true});
    const [fresh] = await Promise.all([page.waitForEvent('popup'), reopen.click()]);
    try {
      await fresh.locator('#review').waitFor();
      check('최신 재편집은 직전 기록의 현재 저장본으로 시작',
        await fresh.locator('#review').inputValue(), '다른 창에서 먼저 저장한 감상');
      await fresh.locator('#review').fill(pair.previous.text);
      await submit(fresh, save(fresh));
      await assertReturn(fresh, check, '충돌 후 최신본을 저장해도 출발한 비교로 복귀', pair, 'previous', true);
    } finally { await fresh.close(); }
    await submit(page, cancel(page));
    await assertReturn(page, check, '충돌한 초안을 취소하면 원래 비교로 복귀', pair, 'previous', true);
  } finally { await concurrent.close(); }
}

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

async function checkLongLayouts(page, pair, texts, check, report) {
  const current = page.locator('.current-review'), previous = page.locator('.previous-review');
  const reading = current.locator('.review-text'), preview = previous.locator('.review-text');
  report.longLayouts = [];
  for (const [width,height] of [[1366,768], [960,768], [959,768], [390,844], [320,568]]) {
    const label = width + 'px ';
    await page.setViewportSize({width,height});
    await enterEdit(page, pair, 'current', false);
    await submit(page, save(page));
    await assertReturn(page, check, label + '4,000자 수정 직후 본문 테두리 없이 복귀', pair, 'current', false);
    await page.evaluate(() => document.fonts.ready);
    const open = toggle(page, false);
    const start = await current.boundingBox(), below = await previous.boundingBox();
    const currentLayout = await textLayout(reading), previousLayout = await textLayout(preview);
    check(label + '기본 보기에서 이번 감상 전체와 지난 감상 미리보기가 한 단', [
      await open.getAttribute('aria-expanded'), start.y + start.height <= below.y + 1,
      Math.abs(start.x - below.x) <= 1, (await reading.textContent()) === texts.current,
      currentLayout.uncut, currentLayout.breaks, previousLayout.lines > 0 && previousLayout.lines <= 2
    ], ['false', true, true, true, true, true, true]);
    const currentEdit = editLink(page, 'current'), previousEdit = editLink(page, 'previous');
    const previousOriginal = previous.locator('.previous-meta a');
    const reached = new Set();
    await current.focus();
    for (let step = 0; step < 6; step++) {
      await page.keyboard.press('Tab');
      for (const [key, item] of [['이번 수정',currentEdit], ['지난 수정',previousEdit], ['지난 원문',previousOriginal], ['비교',open]]) {
        if (await item.evaluate(el => el === document.activeElement) && await item.evaluate(visibleFocus)) reached.add(key);
      }
      if (await open.evaluate(el => el === document.activeElement)) break;
    }
    check(label + '읽기 모드 키보드로 양쪽 수정·지난 원문·비교 접근', reached.size, 4);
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
    for (const link of [currentEdit, previousEdit]) {
      check(label + await link.innerText() + ' 링크는 제목·원본·본문과 겹치지 않음', await link.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const neighbours = el.closest('section').querySelectorAll('h2, .previous-meta a, .review-text');
        return rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.right <= innerWidth + 1
          && [...neighbours].every(node => {
            if (el === node) return true;
            const other = node.getBoundingClientRect();
            return Math.min(rect.bottom,other.bottom) <= Math.max(rect.top,other.top) + 1
              || Math.min(rect.right,other.right) <= Math.max(rect.left,other.left) + 1;
          });
      }), true);
    }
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
    const expandedEdits = new Set();
    for (let step = 0; step < 4 && expandedEdits.size < 2; step++) {
      await page.keyboard.press('Tab');
      for (const [side, link] of [['current',currentEdit],['previous',previousEdit]]) {
        if (await link.evaluate(el => el === document.activeElement) && await link.evaluate(visibleFocus)) expandedEdits.add(side);
      }
    }
    check(label + '비교 모드에서 양쪽 수정 링크에 Tab으로 접근하고 포커스 표시', expandedEdits.size, 2);
    await close.focus();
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
  const deployment = process.env.MOA_TEST_WAR;
  const deployedHash = () => createHash('sha256').update(fs.readFileSync(deployment)).digest('hex');
  if (deployment) report.warSha256 = deployedHash();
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
  const previousLink = previous.locator('.previous-meta a'), basisLink = page.locator('.record-value a');
  const p = id => '/records/' + id;
  report.records = {work, a, b, c};
  check('T09-05 actual UI submits match chronological database rows',
    sql('SELECT GROUP_CONCAT(CONCAT(id,\':\',COALESCE(CAST(rating AS CHAR),\'NULL\')) ORDER BY viewed_on,created_at,id) FROM viewing_record WHERE user_id=' + fixture.user_ids[0] + ' AND work_id=' + work), a + ':3.0,' + b + ':NULL,' + c + ':4.5');
  check('T09-05 previous review is B', await previous.locator('.review-text').innerText(), reviews[1]);
  check('T09-05 B link and date', [await previousLink.getAttribute('href'), (await previousLink.innerText()).includes('2026-10-01')], [p(b), true]);
  check('T09-05 rated source is A', [await basisLink.getAttribute('href'), (await basisLink.innerText()).includes('2026-09-01')], [p(a), true]);
  check('T09-05 C score difference', (await page.locator('.record-value').innerText()).includes('+1.5점'), true);
  check('current C and unrated B labels', [await current.locator('.review-text').innerText(), (await previous.innerText()).includes('미평점')], [reviews[2], true]);
  const pair = {
    current: {id:c, date:'2026-11-01', rating:'4.5', text:reviews[2]},
    previous: {id:b, date:'2026-10-01', rating:'', text:reviews[1]}
  };
  check('직전 미평점 B 수정과 유효 평점 기준 A 원본 목적지가 다름', [
    new URL(await editLink(page, 'previous').getAttribute('href'), base).pathname,
    await basisLink.getAttribute('href')
  ], [p(b) + '/edit', p(a)]);
  await editCycles(page, pair, check);
  await recoveryChecks(page, pair, check);
  for (const side of ['current','previous']) {
    await enterEdit(page, pair, side, true);
    await page.locator('#review').fill('  \n ');
    await submit(page, page.getByRole('button', {name:'수정 저장', exact:true}));
    check(names[side] + ' 본문이 비면 기존 상세의 읽기 모드에서 양쪽 수정 유지', [
      new URL(page.url()).pathname, new URL(page.url()).hash, await page.locator('.compare-toggle').count(),
      await editLink(page,'current').count(), await editLink(page,'previous').count(),
      await page.locator('.' + side + '-review .review-text').innerText()
    ], [p(c), '#' + side + '-review', 0, 1, 1, '남긴 감상평이 없습니다.']);
    await enterEdit(page, pair, side, false);
    await page.locator('#review').fill(pair[side].text);
    await submit(page, page.getByRole('button', {name:'수정 저장', exact:true}));
  }
  await go(page, p(b) + '/edit');
  await submit(page, cancel(page));
  check('직접 연 편집 취소는 자기 상세로 복귀', new URL(page.url()).pathname, p(b));
  await go(page, p(c));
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
  await enterEdit(page, pair, 'previous', true);
  await page.locator('#review').fill(longText);
  await page.locator('#viewedOn').fill('2026-08-01');
  await submit(page, page.getByRole('button', {name: '수정 저장', exact: true}));
  const changedRecord = page.getByRole('link', {name: '수정한 감상 보기', exact: true});
  check('날짜가 바뀌어 비교쌍에서 빠진 B를 기존 C 비교에서 다시 찾음', [
    new URL(page.url()).pathname, await toggle(page, true).getAttribute('aria-expanded'),
    await previousLink.getAttribute('href'), await changedRecord.getAttribute('href')
  ], [p(c), 'true', p(a), p(b)]);
  await changedRecord.focus();
  await Promise.all([page.waitForNavigation(), changedRecord.press('Enter')]);
  check('재정렬 안내 링크는 수정한 B 원문으로 연결', [new URL(page.url()).pathname,
    (await current.locator('.review-text').textContent()) === longText], [p(b), true]);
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
  await checkLongLayouts(page, pair, {current:longCurrent, previous:longText}, check, report);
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
  if (deployment) check('브라우저 회귀 동안 시험 WAR 유지', deployedHash(), report.warSha256);
}

if (require.main === module) {
  run('comparison', scenario).catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = {editCycles};
