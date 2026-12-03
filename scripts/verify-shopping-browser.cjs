// Google Chrome独立会话接隔离后端；微信替身只在测试启动，不修改生产身份实现。
const { chromium } = require('/Users/tangyulian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const frontend = process.env.WHAT2EAT_SHOPPING_BROWSER_URL, api = process.env.WHAT2EAT_MEAL_TEST_API;
  assert(/^http:\/\/localhost:909\d\/$/.test(frontend)); assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(api));
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = [], writes = [];
    page.on('pageerror', e => errors.push(e.message));
    let drop = false, reject = false;
    await page.route('**/app/**', async route => {
      const request = route.request(), url = new URL(request.url());
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'authorization,content-type' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
      if (reject && url.pathname === '/app/meals/commands') {
        reject = false;
        return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ code: 503, msg: '测试保存不可用', data: false }) });
      }
      const response = await route.fetch({ url: api + url.pathname + url.search });
      if (url.pathname === '/app/meals/commands') {
        writes.push({ request: request.postDataJSON(), response: await response.json() });
        if (drop) { drop = false; return route.abort('failed') }
      }
      return route.fulfill({ response, headers: { ...response.headers(), ...cors } });
    });
    const state = () => page.evaluate(() => getApp().$vm.$store.state.meals);
    const idle = () => page.waitForFunction(() => !getApp().$vm.$store.state.meals.busy);
    const go = url => page.evaluate(url => uni.navigateTo({ url }), url);
    const confirm = () => page.getByText('确定', { exact: true }).last().click();
    const noOverflow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.goto(frontend, { waitUntil: 'networkidle' });
    await page.getByText('刷新重试', { exact: true }).waitFor({ timeout: 18000 });
    await page.evaluate(() => { uni.login = o => o.success({ code: 'shopping-browser' }); return getApp().$vm.$store.dispatch('RestoreIdentity') });
    await page.getByText('开心收下', { exact: true }).click();
    await page.getByText('搭配设置', { exact: true }).click();
    await page.getByText('搜索并选择标准食材', { exact: true }).click();
    await page.locator('.search-field input').fill('西红柿');
    await page.locator('.search-results .chip').filter({ hasText: '西红柿' }).click();
    await page.getByText('保存设置', { exact: true }).click();
    await page.getByText('生成一桌', { exact: true }).click();
    await page.getByText('去采购 · 查看清单', { exact: true }).waitFor(); await idle();
    let table = (await state()).home.current; const id = table.id;
    await page.getByText('去采购 · 查看清单', { exact: true }).click();
    await page.getByText('生成采购清单并开始采购', { exact: true }).click();
    await page.getByText('100克', { exact: true }).waitFor(); await idle();
    table = (await state()).home.current; assert.equal(table.status, 'purchasing');
    assert.equal(table.shopping.items.length, 1); assert.equal(table.shopping.items[0].sources.length, 2);
    await noOverflow(); await page.screenshot({ path: '/private/tmp/what2eat-shopping-list.png', fullPage: true });
    // 已提交但丢响应：UI不假装保存成功，同UUID重试后恢复服务端已购状态。
    drop = true; await page.getByText('○ 待买', { exact: true }).click();
    await page.getByText('确认上次操作结果', { exact: true }).waitFor(); await idle();
    const request = writes.at(-1).request;
    assert.equal((await state()).home.current.shopping.items[0].purchased, false);
    await page.getByText('确认上次操作结果', { exact: true }).click();
    await page.getByText('✓ 已买', { exact: true }).waitFor(); await idle();
    assert.equal(writes.at(-1).request.operationId, request.operationId); assert.equal(writes.at(-1).response.data.replayed, true);
    await page.locator('uni-switch').click(); await page.getByText('都买齐了，关闭筛选可以查看已购买条目。', { exact: true }).waitFor();
    await page.locator('uni-switch').click();
    // 未提交失败不改勾选；重试沿用原命令。
    reject = true; await page.getByText('✓ 已买', { exact: true }).click();
    await page.getByText('确认上次操作结果', { exact: true }).waitFor(); await idle();
    assert.equal((await state()).home.current.shopping.items[0].purchased, true);
    await page.getByText('确认上次操作结果', { exact: true }).click(); await page.getByText('○ 待买', { exact: true }).waitFor(); await idle();
    await page.getByText('删除', { exact: true }).click(); await page.getByText('取消', { exact: true }).last().click();
    assert.equal((await state()).home.current.shopping.items[0].deleted, false);
    await page.getByText('删除', { exact: true }).click(); await confirm();
    await page.getByText('清单条目已全部删除，重新打开不会自动加回。', { exact: true }).waitFor(); await idle();
    await go('/pages/meals/shopping?tableId=' + id); await page.getByText('清单条目已全部删除，重新打开不会自动加回。', { exact: true }).last().waitFor();
    await page.evaluate(() => getApp().$vm.$store.dispatch('SyncMeals'));
    assert.equal((await state()).home.current.shopping.items[0].deleted, true);
    await page.screenshot({ path: '/private/tmp/what2eat-shopping-deleted.png', fullPage: true });
    await go('/pages/meals/table?id=' + id); await page.getByText('重新生成一桌', { exact: true }).last().click();
    await page.getByText('取消', { exact: true }).last().click(); assert.equal((await state()).home.current.id, id);
    await page.getByText('重新生成一桌', { exact: true }).last().click(); await confirm();
    await page.waitForFunction(id => getApp().$vm.$store.state.meals.home.current.id !== id, id); await idle();
    assert.equal((await state()).home.current.shopping, null);
    await go('/pages/meals/shopping?tableId=' + id); await page.getByText('采购记录 · 只读', { exact: true }).waitFor();
    assert.equal(await page.getByText('删除', { exact: true }).count(), 0);
    await page.evaluate(() => { uni.login = o => o.success({ code: 'other-shopping' }); return getApp().$vm.$store.dispatch('RestoreIdentity') });
    await page.waitForFunction(() => getApp().$vm.$store.state.meals.status === 'ready');
    assert.equal((await state()).home.current, null); assert.equal(await page.getByText('100克', { exact: true }).count(), 0);
    for (const width of [320, 390, 768]) { await page.setViewportSize({ width, height: 844 }); await noOverflow() }
    assert.deepEqual(errors, []);
    fs.writeFileSync('/private/tmp/what2eat-shopping-browser-report.json', JSON.stringify({ passed: true, pageErrors: errors, checks: ['真实生成合并与来源', '已提交响应丢失同UUID恢复', '勾选取消与未购买过滤', '保存失败未伪装成功', '删除取消与确认', '重新进入删除不复活', '结构调整取消与确认重建', '历史只读', '跨身份清空', '320/390/768布局'] }, null, 2));
    console.log('PASS: Chrome采购清单完整流程、失败幂等恢复、删除持久化与身份隔离');
  } catch (error) {
    const page = browser.contexts()[0].pages()[0];
    if (page) { await page.screenshot({ path: '/private/tmp/what2eat-shopping-failure.png', fullPage: true }); fs.writeFileSync('/private/tmp/what2eat-shopping-failure.txt', await page.locator('body').innerText()) }
    throw error;
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exit(1) });
