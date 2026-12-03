// 由后端隔离测试启动：真实页面与接口链路，微信 code 仅在独立浏览器测试中替换。
const { chromium } = require('/Users/tangyulian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
(async () => {
  const frontend=process.env.WHAT2EAT_IDENTITY_BROWSER_URL, api=process.env.WHAT2EAT_IDENTITY_TEST_API;
  assert(frontend && /^http:\/\/localhost:909[0-9]/.test(frontend));
  assert(api && /^http:\/\/127\.0\.0\.1:[0-9]+$/.test(api));
  const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844}});
    const page=await context.newPage(), errors=[], results=[];
    page.on('pageerror',e=>errors.push(e.message));
    let failNext=false;
    await page.route('**/app/auth/**',async route => {
      const request=route.request(), pathname=new URL(request.url()).pathname;
      if(request.method()==='OPTIONS') return route.fulfill({status:200,headers:{
        'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS',
        'access-control-allow-headers':'authorization,content-type'}});
      if(failNext && pathname.endsWith('/wechat')) {
        failNext=false; return route.fulfill({status:503,contentType:'application/json',
          body:JSON.stringify({code:503,msg:'隔离测试：身份服务暂不可用'})});
      }
      const response=await route.fetch({url:api+pathname});
      if(pathname.endsWith('/wechat')) {
        const body=await response.json();
        if(body.code===200) results.push({number:body.data.identity.publicNo,newUser:body.data.newUser});
      }
      await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}});
    });
    await page.goto(frontend,{waitUntil:'networkidle'});
    await page.getByText('刷新重试',{exact:true}).waitFor({timeout:17000});
    const patchLogin=code=>page.evaluate(code=>{
      // H5 本身无法取得真实微信 code；替身只存在于这次 Chrome 会话。
      uni.login=options=>options.success({code});
    },code);
    await patchLogin('alice-browser-first');
    await page.getByText('刷新重试',{exact:true}).click();
    await page.getByText('开心收下',{exact:true}).waitFor();
    assert.deepEqual(results.at(-1),{number:'No.1',newUser:true});
    await page.screenshot({path:'/private/tmp/what2eat-identity-welcome.png'});
    const remaining=()=>page.evaluate(()=>getApp().$vm.$store.state.user.welcomeRemaining);
    await page.evaluate(()=>getApp().$vm.$store.dispatch('SetForeground',false));
    const paused=await remaining();await page.waitForTimeout(1200);assert.equal(await remaining(),paused);
    await page.evaluate(()=>getApp().$vm.$store.dispatch('SetForeground',true));
    await page.getByText('开心收下',{exact:true}).click();
    assert.equal(await page.getByText('开心收下',{exact:true}).count(),0);
    await page.evaluate(()=>{uni.clearStorageSync();return getApp().$vm.$store.dispatch('RestoreIdentity');});
    assert.deepEqual(results.at(-1),{number:'No.1',newUser:false});
    assert.equal(await page.getByText('开心收下',{exact:true}).count(),0);
    failNext=true;
    await page.evaluate(()=>getApp().$vm.$store.dispatch('RestoreIdentity'));
    await page.getByText('刷新重试',{exact:true}).waitFor();
    assert.equal(await page.getByText('No.1',{exact:true}).count(),0,'服务失败不显示旧编号');
    await page.getByText('刷新重试',{exact:true}).click();
    await page.getByText('No.1',{exact:true}).waitFor();
    await patchLogin('bob-browser-other');
    await page.evaluate(()=>getApp().$vm.$store.dispatch('RestoreIdentity'));
    await page.getByText('开心收下',{exact:true}).waitFor();
    assert.deepEqual(results.at(-1),{number:'No.2',newUser:true});
    await page.locator('.welcome-dialog .close').click();
    await page.locator('.uni-tabbar__label').filter({hasText:'我的'}).click();
    await page.getByText('关于 What2Eat 与隐私说明',{exact:false}).waitFor();
    assert.equal(await page.getByText('No.2',{exact:true}).count(),1);
    const body=await page.locator('body').innerText();
    assert(!body.includes('账号密码'));assert(!body.includes('注册账号'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[]);
    console.log('PASS: Google Chrome 390px 首次欢迎、收下/关闭、后台暂停、清缓存恢复、故障重试、换身份与我的页面');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
