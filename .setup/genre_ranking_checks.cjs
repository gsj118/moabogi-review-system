'use strict';

const {randomUUID} = require('node:crypto');
const {fixture, go, literal, run, sql} = require('./team_browser_fixture.cjs');

run('genre-rankings', async ({page, check}) => {
  const user = Number(fixture.user_ids[0]);
  const title = literal('장르 순위 시험 ' + randomUUID());
  const work = Number(sql("INSERT INTO work(title,media_type,created_by) VALUES(" +
    title + ",'MOVIE'," + user + "); SELECT LAST_INSERT_ID()"));
  try {
    // One work with four tied genres and an old mixed '미분류' link.
    sql('INSERT INTO work_genre(work_id,genre_id) SELECT ' + work +
      ",id FROM genre WHERE name IN ('모험','액션','판타지','SF','미분류')");
    sql('INSERT INTO viewing_record(user_id,work_id,viewed_on,rating) VALUES (' +
      user + ',' + work + ",'2026-11-21',4.0),(" + user + ',' + work + ",'2026-12-03',4.5)");
    for (const width of [1366, 390, 320]) {
      await page.setViewportSize({width, height: 844});
      await go(page, '/stats?workId=' + work);
      check('전체 감상·작품 수 ' + width, (await page.locator('.metric > strong').allTextContents()).slice(0, 2),
        ['2건', '1개']);
      for (const panel of ['.stats-frequency', '.stats-ratings']) {
        const list = page.locator(panel);
        const names = list.locator('.genre-name:visible');
        const summary = list.locator('summary');
        check(panel + ' 상위 세 장르 ' + width, await names.count(), 3);
        check(panel + ' 추가 공동 1위 ' + width, (await summary.innerText()).includes('공동 1위 외 1개'), true);
        await summary.focus();
        await summary.press('Enter');
        check(panel + ' 전체 장르 ' + width, (await names.allTextContents()).sort(), ['모험','액션','판타지','SF'].sort());
        check(panel + ' 공동 순위 ' + width, await list.getByText('공동 1위', {exact:true}).count(), 4);
        if (panel === '.stats-ratings') {
          check('평가 작품 수 ' + width, await list.locator('.genre-sample').allTextContents(), Array(4).fill('평가 작품 1개'));
          check('기간 내 대표 평점 ' + width, await list.locator('.genre-average').allTextContents(), Array(4).fill('평균 4.50점'));
          check('작은 표본 표시 ' + width, await list.locator('small').filter({hasText:'표본 적음'}).count(), 4);
        }
        check(panel + ' 가로 넘침 없음 ' + width, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await summary.press('Space');
        check(panel + ' 키보드 접기 ' + width, await names.count(), 3);
      }
    }
  } finally {
    sql('DELETE FROM viewing_record WHERE user_id=' + user + ' AND work_id=' + work);
    sql('DELETE FROM work WHERE id=' + work + ' AND created_by=' + user + ' AND title=' + title);
  }
}).catch(error => {console.error(error.message); process.exitCode = 1;});
