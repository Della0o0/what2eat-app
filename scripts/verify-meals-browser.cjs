// 独立Chrome会话 + 后端随机端口真实HTTP；微信替身仅在测试，不改生产登录。
const {chromium}=require('/Users/tangyulian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const frontend=process.env.WHAT2EAT_MEAL_BROWSER_URL,api=process.env.WHAT2EAT_MEAL_TEST_API;
 assert(/^http:\/\/localhost:909\d/.test(frontend));assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(api));
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));let dropNext=false,failSync=false,failSave=false,firstId='',lastCommands=[];
  await page.route('**/app/**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(req.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type'}});
   if(failSync && url.pathname==='/app/meals/home'){failSync=false;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:503,msg:'测试同步中断',data:false}),headers:{'access-control-allow-origin':'*'}})}
   if(failSave && url.pathname==='/app/meals/commands'){failSave=false;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({code:422,msg:'测试保存失败，输入已保留',data:false}),headers:{'access-control-allow-origin':'*'}})}
   const response=await route.fetch({url:api+url.pathname+url.search});
   if(url.pathname==='/app/meals/commands'){
    const b=await response.json();lastCommands.push({request:req.postDataJSON(),response:b});
    if(dropNext){dropNext=false;return route.abort('failed')}
   }
   return route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}});
  });
  const store=()=>page.evaluate(()=>getApp().$vm.$store.state.meals);
  const go=url=>page.evaluate(url=>uni.navigateTo({url}),url);
  const idle=()=>page.waitForFunction(()=>!getApp().$vm.$store.state.meals.busy);
  const closeModal=async()=>{await page.getByText('确定',{exact:true}).last().click()};
  const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'390px无横向溢出');
  await page.goto(frontend,{waitUntil:'networkidle'});await page.getByText('刷新重试',{exact:true}).waitFor({timeout:18000});
  await page.evaluate(()=>{uni.login=o=>o.success({code:'alice-browser'});return getApp().$vm.$store.dispatch('RestoreIdentity')});
  await page.getByText('开心收下',{exact:true}).click();await page.getByText('几个人吃',{exact:true}).waitFor();
  await page.locator('.people-row .chip').filter({hasText:'更多'}).click();await page.getByText('选择人数',{exact:true}).waitFor();
  assert.equal(await page.locator('.people-grid .chip').count(),13);assert.equal(await page.locator('.people-grid .chip').filter({hasText:/^1人$/}).getAttribute('disabled'),'true');
  await page.screenshot({path:'/private/tmp/what2eat-c01-people.png',fullPage:true});await page.getByText('关闭',{exact:true}).last().click();
  await noOverflow();await page.screenshot({path:'/private/tmp/what2eat-c01-home.png',fullPage:true});
  await page.getByText('搭配设置',{exact:true}).click();await page.getByText('什么场景',{exact:true}).waitFor();
  await page.getByText('搜索并选择标准食材',{exact:true}).click();await page.locator('.search-field input').fill('不存在的食材');await page.getByText('未匹配到标准食材，请换个名称再试。未选择的文字不会生效。',{exact:true}).waitFor();
  await page.screenshot({path:'/private/tmp/what2eat-c01-search-empty.png',fullPage:true});await page.locator('.search-field input').fill('西红柿');await page.locator('.search-results .chip').filter({hasText:'西红柿'}).click();
  await page.locator('.footer .action').first().click();await closeModal();await page.getByText('几个人吃',{exact:true}).waitFor();assert.equal((await store()).home.preference,null);
  await page.getByText('搭配设置',{exact:true}).click();await page.getByText('什么场景',{exact:true}).waitFor();
  await noOverflow();await page.screenshot({path:'/private/tmp/what2eat-c01-settings.png',fullPage:true});
  failSave=true;await page.getByText('保存设置',{exact:true}).click();await page.locator('.sync .error').filter({hasText:'测试保存失败，输入已保留'}).waitFor();await idle();assert.equal((await store()).home.preference,null);await page.getByText('什么场景',{exact:true}).waitFor();
  await page.screenshot({path:'/private/tmp/what2eat-c01-save-failure.png',fullPage:true});await page.getByText('保存设置',{exact:true}).click();await page.getByText('生成一桌',{exact:true}).waitFor();
  dropNext=true;await page.getByText('生成一桌',{exact:true}).click();await page.getByText('确认上次操作结果',{exact:true}).waitFor();
  const firstRequest=lastCommands.at(-1).request;assert.equal(lastCommands.at(-1).response.code,200);firstId=lastCommands.at(-1).response.data.tableId;
  await page.waitForFunction(()=>!getApp().$vm.$store.state.meals.busy);await page.getByText('确认上次操作结果',{exact:true}).click();await page.getByText('继续当前餐桌',{exact:true}).waitFor();assert.equal(lastCommands.at(-1).request.operationId,firstRequest.operationId);assert.equal(lastCommands.at(-1).response.data.replayed,true);assert.equal((await store()).home.current.id,firstId);
  await page.getByText('继续当前餐桌',{exact:true}).click();await page.getByText('我的餐桌',{exact:true}).last().waitFor();assert.equal((await store()).home.current.snapshot.items.length,2);
  await page.getByText('锁定',{exact:true}).first().click();await page.getByText('解锁',{exact:true}).first().waitFor();
  let table=(await store()).home.current;const oldDish=table.snapshot.items[0].revision.dishId,kept=JSON.stringify(table.snapshot.items[1]);
  await idle();await page.getByText('解锁',{exact:true}).first().click();await page.waitForFunction(()=>!getApp().$vm.$store.state.meals.home.current.snapshot.items[0].locked && !getApp().$vm.$store.state.meals.busy);await page.getByText('换一道',{exact:true}).first().click();await closeModal();
  await page.waitForFunction(old=>getApp().$vm.$store.state.meals.home.current.snapshot.items[0].revision.dishId!==old,oldDish);await idle();table=(await store()).home.current;assert.equal(JSON.stringify(table.snapshot.items[1]),kept);
  await page.getByText('收藏这一桌',{exact:true}).click();await page.getByText('取消收藏这一桌',{exact:true}).waitFor();await noOverflow();await page.screenshot({path:'/private/tmp/what2eat-meals-table.png',fullPage:true});
  await page.getByText('查看本桌菜谱与用量 ›',{exact:true}).first().click();await page.getByText('这一桌的用料',{exact:true}).waitFor();await page.getByText('洗净后烹煮。',{exact:false}).waitFor();await noOverflow();await page.screenshot({path:'/private/tmp/what2eat-meals-recipe.png',fullPage:true});
  await idle();await page.evaluate(()=>uni.navigateBack());await page.getByText('自选加一道',{exact:false}).click();await page.getByText('加入这一桌',{exact:true}).first().waitFor();await page.getByText('加入这一桌',{exact:true}).first().click();await page.waitForFunction(()=>getApp().$vm.$store.state.meals.home.current.snapshot.items.length===3);
  await idle();await page.getByText('不喜欢',{exact:true}).first().click();await closeModal();await page.getByText('已标记不喜欢',{exact:true}).waitFor();assert.equal((await store()).home.dislikes.length,1);
  await idle();await go('/pages/meals/collection?mode=dislikes');await page.getByText('撤销不喜欢',{exact:true}).click();await closeModal();await page.getByText('还没有标记不喜欢的菜。',{exact:true}).waitFor();
  await idle();await page.evaluate(()=>uni.navigateBack());await page.getByText('重新生成一桌',{exact:true}).click();await page.waitForFunction(id=>getApp().$vm.$store.state.meals.home.current.id!==id,firstId);
  await go('/pages/meals/collection?mode=favorite');await page.getByText('#'+firstId,{exact:false}).waitFor();await page.getByText('查看已保存的菜谱快照 ›',{exact:true}).first().click();await page.getByText('历史桌只读，收藏不会将它恢复为当前桌。',{exact:true}).waitFor();assert.equal(await page.getByText('换一道',{exact:true}).count(),0);
  await noOverflow();await page.screenshot({path:'/private/tmp/what2eat-meals-history.png',fullPage:true});
  failSync=true;await page.evaluate(()=>getApp().$vm.$store.dispatch('SyncMeals'));await page.getByText('重新同步',{exact:true}).waitFor();await page.getByText('重新同步',{exact:true}).click();await page.waitForFunction(()=>getApp().$vm.$store.state.meals.status==='ready');
  await page.evaluate(()=>{uni.login=o=>o.success({code:'bob-browser'});return getApp().$vm.$store.dispatch('RestoreIdentity')});await page.getByText('开心收下',{exact:true}).count();
  // 隐藏页不会弹欢迎，身份切换仍必须清除其本地历史快照。
  await page.waitForFunction(()=>getApp().$vm.$store.state.meals.status==='ready');assert.equal((await store()).home.current,null);assert.equal((await store()).home.preference,null);
  await page.evaluate(()=>uni.switchTab({url:'/pages/index'}));const welcome=page.getByText('开心收下',{exact:true});if(await welcome.count())await welcome.click();await page.getByText('生成一桌',{exact:true}).waitFor();
  for(const width of [320,390,768]){await page.setViewportSize({width,height:844});await page.screenshot({path:'/private/tmp/what2eat-c01-home-'+width+'.png',fullPage:true});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  assert.equal(await page.getByText('测试热菜',{exact:false}).count(),0);await noOverflow();assert.deepEqual(errors,[]);
  fs.writeFileSync('/private/tmp/what2eat-meals-browser-report.json',JSON.stringify({passed:true,viewport:'390x844',pageErrors:errors,checks:['C01首页/设置原型结构','更多人数与禁用组合','忌口搜索未匹配','设置取消隔离','偏好选择保存','请求已提交但响应丢失的幂等恢复','生成','锁定/解锁','同类换菜保留快照','收藏','菜谱缩放和步骤','自选加菜','不喜欢与撤销','新桌与历史只读','同步失败重试','跨身份隔离','移动宽度无溢出']},null,2));
  console.log('PASS: Chrome小程序偏好与餐桌完整流程、失败恢复及390px布局');
 }catch(error){const pages=browser.contexts()[0].pages();if(pages.length){await pages[0].screenshot({path:'/private/tmp/what2eat-meals-browser-failure.png',fullPage:true});fs.writeFileSync('/private/tmp/what2eat-meals-browser-failure.txt',await pages[0].locator('body').innerText());}throw error;}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
