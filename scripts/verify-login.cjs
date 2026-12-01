// 无需安装依赖：node scripts/verify-login.cjs
// 验证实际请求封装的 HTTP/业务错误、过期会话和匿名请求行为。
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
let token = 'test-token';
let response = { statusCode: 200, data: { code: 200, msg: '成功', token: 'next-token' } };
let sent;
let clearCount = 0;
const routes = [];
const uni = {
  request(options) { sent = options; options.success(response); },
  uploadFile(options) { sent = options; options.success({ ...response, data: JSON.stringify(response.data) }); },
  reLaunch(options) { routes.push(options.url); if (options.complete) options.complete(); }
};
function load(relative) {
  const source = fs.readFileSync(path.join(root, relative), 'utf8')
    .replace(/^import .*\r?\n/gm, '')
    .replace('export default ', 'globalThis.loaded = ');
  const context = vm.createContext({
    store: { dispatch(action) { assert.equal(action, 'ClearSession'); clearCount++; token = ''; return Promise.resolve(); } },
    appConfig: { baseUrl: 'http://localhost:8080' },
    getToken: () => token,
    toast() {},
    tansParams: () => '',
    uni, Promise, Error, JSON
  });
  vm.runInContext(source, context, { filename: relative });
  return context.loaded;
}
(async () => {
  for (const [relative, options] of [
    ['utils/request.js', { url: '/getInfo' }],
    ['utils/upload.js', { url: '/system/user/profile/avatar', filePath: '/test/avatar.png' }]
  ]) {
    const run = load(relative);
    response = { statusCode: 200, data: { code: 200, msg: '成功' } };
    token = 'test-token'; await run(options); assert.equal(sent.header.Authorization, 'Bearer test-token');
    await run({ ...options, headers: { isToken: false } }); assert.equal(sent.header.Authorization, undefined);
    response = { statusCode: 200, data: { msg: '缺少 code' } }; await assert.rejects(run(options), /响应格式错误/);
    response = { statusCode: 503, data: { code: 200, msg: '不能当成成功' } }; await assert.rejects(run(options), /HTTP 503/);
    response = { statusCode: 200, data: { code: 409, msg: '业务冲突' } }; await assert.rejects(run(options), /业务冲突/);
    response = { statusCode: 200, data: { code: 401, msg: '会话失效' } }; await assert.rejects(run(options), /登录状态已失效/);
    assert.equal(token, ''); assert.equal(routes.at(-1), '/pages/login');
  }
  assert.equal(clearCount, 2);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(manifest.name, 'What2Eat');
  assert.equal(manifest.appid, '');
  assert.equal(manifest['mp-weixin'].appid, '');
  const pages = JSON.parse(fs.readFileSync(path.join(root, 'pages.json'), 'utf8'));
  assert(pages.pages.some(page => '/' + page.path === routes.at(-1)));
  console.log('PASS: request/upload contracts, Bearer/anonymous headers, HTTP failures, business conflicts, 401 cleanup and login route');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
