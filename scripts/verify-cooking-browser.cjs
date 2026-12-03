// Google Chrome独立会话接隔离后端；微信替身只在测试启动，不修改生产身份实现。
const { chromium } = require('/Users/tangyulian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const frontend = process.env.WHAT2EAT_COOKING_BROWSER_URL, api = process.env.WHAT2EAT_MEAL_TEST_API;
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
    await page.evaluate(() => { uni.login = o => o.success({ code: 'cooking-browser' }); return getApp().$vm.$store.dispatch('RestoreIdentity') });
    await page.getByText('开心收下', { exact: true }).click();
    await page.getByText('搭配设置', { exact: true }).click();
    await page.getByText('搜索并选择标准食材', { exact: true }).click();
    await page.locator('.search-field input').fill('西红柿');
    await page.locator('.search-results .chip').filter({ hasText: '西红柿' }).click();
    await page.getByText('保存设置', { exact: true }).click();
    await page.getByText('生成一桌', { exact: true }).click();
    await page.getByText('去采购 · 查看清单', { exact: true }).waitFor(); await idle();
    let table = (await state()).home.current; const id = table.id;
    await page.getByText('开始做饭', { exact: true }).click();
    await page.getByText('保存进度', { exact: true }).waitFor(); await idle();
    assert.equal((await state()).home.current.status, 'cooking'); assert.equal((await state()).home.current.shopping, null);
    const currentPage = () => page.locator('uni-page').last();
    await currentPage().locator('.check').click();
    assert.equal((await state()).home.current.cooking.completedSteps.length, 0, '未保存不伪装服务端已保存');
    await currentPage().getByText('已勾选 1/2 个步骤', { exact: true }).waitFor();
    drop = true; await page.getByText('保存进度', { exact: true }).click();
    await page.getByText('确认上次操作结果', { exact: true }).last().waitFor(); await idle();
    const command = writes.at(-1).request; assert.equal((await state()).home.current.cooking.completedSteps.length, 0);
    await page.getByText('确认上次操作结果', { exact: true }).last().click(); await idle();
    await page.waitForFunction(() => getApp().$vm.$store.state.meals.home.current.cooking.completedSteps.length === 1);
    assert.equal(writes.at(-1).request.operationId, command.operationId); assert.equal(writes.at(-1).response.data.replayed, true);
    await noOverflow(); await page.waitForTimeout(2600); await page.screenshot({ path: '/private/tmp/what2eat-cooking-steps.png', fullPage: true });
    await page.getByText('个人备注', { exact: true }).last().click();
    const textarea = () => currentPage().locator('textarea');
    await textarea().fill('😀'.repeat(501)); await page.getByText('个人备注最多500字，超出内容尚未保存，请删减后重试。', { exact: true }).waitFor();
    assert(await currentPage().getByText('保存备注', { exact: true }).evaluate(el => el.hasAttribute('disabled')));
    await textarea().fill('这顿少放盐😀'); reject = true;
    await currentPage().locator('uni-button:not([disabled])').filter({ hasText: '保存备注' }).click();
    await page.getByText('确认上次操作结果', { exact: true }).last().waitFor(); await idle();
    assert.equal(await textarea().inputValue(), '这顿少放盐😀'); assert.equal((await state()).home.current.cooking.note, '');
    await page.getByText('确认上次操作结果', { exact: true }).last().click(); await idle();
    await page.waitForFunction(() => getApp().$vm.$store.state.meals.home.current.cooking.note === '这顿少放盐😀');
    await page.screenshot({ path: '/private/tmp/what2eat-cooking-note.png', fullPage: true });
    await textarea().fill('临时输入不要保存'); await currentPage().getByText('取消', { exact: true }).click();
    await page.getByText('取消', { exact: true }).last().click(); assert.equal(await textarea().inputValue(), '临时输入不要保存');
    await currentPage().getByText('取消', { exact: true }).click(); await confirm();
    await page.getByText('保存进度', { exact: true }).last().waitFor();
    await go('/pages/meals/cooking?tableId=' + id); await currentPage().getByText('已勾选 1/2 个步骤', { exact: true }).waitFor();
    await page.getByText('个人备注 · 已填写', { exact: true }).last().click(); await textarea().waitFor(); assert.equal(await textarea().inputValue(), '这顿少放盐😀');
    await page.evaluate(() => uni.navigateBack());
    // 使用快照中的2秒时长，而非注入生产计时字段；暂停/继续/重置与重新进入恢复。
    await currentPage().getByText('计时 2 秒 ›', { exact: true }).click();
    await currentPage().getByText('00:00:02', { exact: true }).waitFor();
    await currentPage().getByText('开始计时', { exact: true }).click(); await currentPage().getByText('暂停', { exact: true }).click();
    await currentPage().getByText('已暂停', { exact: true }).waitFor();
    await page.evaluate(() => uni.navigateBack()); await currentPage().getByText('计时 2 秒 ›', { exact: true }).click();
    await currentPage().getByText('已暂停', { exact: true }).waitFor();
    await currentPage().getByText('继续', { exact: true }).click();
    await page.evaluate(() => uni.navigateBack());
    await page.waitForTimeout(2300);
    await currentPage().getByText('计时 2 秒 ›', { exact: true }).click(); await currentPage().getByText('计时结束', { exact: true }).waitFor();
    await currentPage().getByText('00:00:00', { exact: true }).waitFor();
    await currentPage().getByText('重置', { exact: true }).click(); await currentPage().getByText('00:00:02', { exact: true }).waitFor();
    const minutes = currentPage().locator('.duration input'); await minutes.fill('1'); await currentPage().getByText('设置', { exact: true }).click();
    await currentPage().getByText('00:01:00', { exact: true }).waitFor(); await currentPage().getByText('开始计时', { exact: true }).click();
    await page.screenshot({ path: '/private/tmp/what2eat-cooking-timer.png', fullPage: true });
    // 刷新整个H5后按同设备缓存恢复；测试微信替身仍只在浏览器会话内。
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('刷新重试', { exact: true }).waitFor({ timeout: 18000 });
    await page.evaluate(() => { uni.login = o => o.success({ code: 'cooking-browser' }); return getApp().$vm.$store.dispatch('RestoreIdentity') });
    await page.waitForFunction(() => getApp().$vm.$store.state.meals.status === 'ready');
    await currentPage().getByText('计时进行中', { exact: true }).waitFor();
    for (const width of [320, 390, 768]) { await page.setViewportSize({ width, height: 844 }); await noOverflow() }
    await go('/pages/meals/cooking?tableId=' + id); await currentPage().getByText('已勾选 1/2 个步骤', { exact: true }).waitFor();
    // 他端更新同字段：保留本地草稿，禁用覆盖保存，显式丢弃后才重新编辑。
    await currentPage().locator('.check').click();
    await page.evaluate(async () => {
      const store=getApp().$vm.$store,h=store.state.meals.home,t=h.current;
      const response=await fetch('/app/meals/commands',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+store.state.user.token},body:JSON.stringify({action:'cooking_steps',operationId:crypto.randomUUID(),homeVersion:h.version,tableId:t.id,tableVersion:t.version,completedSteps:[...t.cooking.completedSteps,{itemKey:t.snapshot.items[1].key,stepKey:'step1'}]})});
      if((await response.json()).code!==200)throw new Error('other device write failed');
      await store.dispatch('SyncMeals');
    });
    await currentPage().getByText('重新读取已保存进度', { exact: true }).waitFor();
    await currentPage().getByText('重新读取已保存进度', { exact: true }).click(); await confirm();
    await currentPage().getByText('已完成 2/2 道菜', { exact: true }).waitFor(); assert.equal((await state()).home.current.status,'cooking');
    await go('/pages/meals/table?id=' + id); await currentPage().getByText('重新生成一桌', { exact: true }).click();
    await page.getByText('取消', { exact: true }).last().click(); assert.equal((await state()).home.current.id,id);
    await currentPage().getByText('重新生成一桌', { exact: true }).click(); await confirm();
    await page.waitForFunction(id => getApp().$vm.$store.state.meals.home.current.id !== id,id); await idle();assert.equal((await state()).home.current.cooking,null);
    await go('/pages/meals/cooking?tableId=' + id);await currentPage().getByText('历史记录仅供查看。', { exact: true }).waitFor();
    assert.equal(await currentPage().getByText('保存进度', { exact: true }).count(),0);
    await page.evaluate(() => { uni.login = o => o.success({ code:'bob-cooking-browser' });return getApp().$vm.$store.dispatch('RestoreIdentity') });
    await page.waitForFunction(() => getApp().$vm.$store.state.meals.status === 'ready');assert.equal((await state()).home.current,null);
    assert.equal(await currentPage().locator('.step').count(),0);
    assert.deepEqual(errors,[]);
    fs.writeFileSync('/private/tmp/what2eat-cooking-browser-report.json',JSON.stringify({passed:true,pageErrors:errors,checks:['未买齐显式开始','步骤草稿与保存恢复','响应丢失同UUID重试','备注失败输入保留与500字','备注取消及重新进入恢复','快照计时/暂停/继续/重置','离页截止时间校准和刷新缓存恢复','多设备冲突保留草稿','结构取消和成功重建','全部勾选不自动完成','历史只读/身份清理','320/390/768布局']},null,2));
    console.log('PASS: Chrome C05步骤备注持久化、失败重试、计时恢复与权限保护');
  } catch(error) {
    const page=browser.contexts()[0].pages()[0];if(page){await page.screenshot({path:'/private/tmp/what2eat-cooking-failure.png',fullPage:true});fs.writeFileSync('/private/tmp/what2eat-cooking-failure.txt',await page.locator('body').innerText())}throw error;
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
