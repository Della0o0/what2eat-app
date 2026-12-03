// 无额外依赖：node scripts/verify-identity.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
function deferred() { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; }
function harness(login) {
  let timerId=0, saved='', codes=0;
  const intervals=new Map(), timeouts=new Map();
  const runtime=vm.createContext({
    setInterval(fn) { const id=++timerId; intervals.set(id,fn); return id; },
    clearInterval(id) { intervals.delete(id); },
    setTimeout(fn) { const id=++timerId; timeouts.set(id,fn); return id; },
    clearTimeout(id) { timeouts.delete(id); }
  });
  vm.runInContext(fs.readFileSync(path.join(root,'services/identity-module.js'),'utf8')
    .replace('export function createIdentityModule','function createIdentityModule'),runtime);
  const module=runtime.createIdentityModule({
    login, getCode: async () => 'code-'+(++codes),
    saveToken(value) { saved=value; }, clearToken() { saved=''; }
  });
  const context={ state:module.state, commit(name,value) { module.mutations[name](context.state,value); },
    dispatch(name,value) { return module.actions[name](context,value); } };
  return {
    state:context.state, run:context.dispatch, saved:() => saved, codes:() => codes,
    tick(n=1) { for(let i=0;i<n;i++) for(const fn of [...intervals.values()]) fn(); },
    timeout() { for(const fn of [...timeouts.values()]) fn(); }
  };
}
function result(newUser=true, number='No.1') {
  return {token:'w2e_app_'+'a'.repeat(43),expiresAt:'2026-12-08T00:00:00Z',identity:{publicNo:number},newUser};
}
(async () => {
  let response=result();
  const app=harness(async () => response);
  await app.run('SetForeground',true);
  assert.equal(await app.run('RestoreIdentity'),true);
  assert.equal(app.state.identity.publicNo,'No.1');
  app.tick(3); assert.equal(app.state.welcomeRemaining,15,'不可见欢迎不计时');
  await app.run('PresentWelcome',{owner:1,visible:true});
  app.tick(3); assert.equal(app.state.welcomeRemaining,12);
  await app.run('SetForeground',false);
  app.tick(8); assert.equal(app.state.welcomeRemaining,12,'后台暂停');
  await app.run('SetForeground',true);
  app.tick(12); assert.equal(app.state.welcomeVisible,false);
  response=result(false);
  await app.run('RestoreIdentity');
  assert.equal(app.state.welcomeVisible,false,'恢复原身份不再欢迎');
  assert.equal(app.state.identity.publicNo,'No.1');
  response=result(true,'No.2');
  await app.run('RestoreIdentity'); await app.run('CloseWelcome');
  assert.equal(app.state.welcomeVisible,false);
  assert.equal(app.state.identity.publicNo,'No.2','更换身份不复用旧缓存编号');

  const slow=deferred(), concurrent=harness(() => slow.promise);
  const a=concurrent.run('RestoreIdentity'), b=concurrent.run('RestoreIdentity');
  assert.equal(a,b,'并发核对合并');
  await Promise.resolve(); assert.equal(concurrent.codes(),1);
  slow.resolve(result()); await a;
  const late=deferred(), timeout=harness(() => late.promise);
  const pending=timeout.run('RestoreIdentity'); await Promise.resolve(); timeout.timeout();
  assert.equal(await pending,false); late.resolve(result()); await Promise.resolve();
  assert.equal(timeout.state.status,'error'); assert.equal(timeout.saved(),'');
  const invalid=harness(async () => ({...result(),newUser:'true'}));
  assert.equal(await invalid.run('RestoreIdentity'),false);
  assert.equal(invalid.state.identity,null);
  const offline=harness(async () => {throw Error('身份服务暂时不可用');});
  assert.equal(await offline.run('RestoreIdentity'),false);
  assert.equal(offline.state.identity,null);
  assert.equal(offline.state.syncStatus,'not_started');

  // 验证生产请求封装本身：匿名登录不发送旧凭证，401 清理并发出核对事件。
  let sent, token='w2e_app_example', expired=0;
  let responseHttp={statusCode:200,data:{code:200,msg:'成功',data:{publicNo:'No.1'}}};
  const uni={
    request(options) {sent=options;options.success(responseHttp);},
    $emit(name) {assert.equal(name,'identity-expired');expired++;}
  };
  const ctx=vm.createContext({uni,config:{baseUrl:'http://localhost:8080'},
    getToken:()=>token,removeToken:()=>{token='';}});
  vm.runInContext(fs.readFileSync(path.join(root,'utils/request.js'),'utf8')
    .replace(/^import .*\r?\n/gm,'').replace('export default function request','function request'),ctx);
  await ctx.request({url:'/app/auth/me',method:'GET'});
  assert.equal(sent.header.Authorization,'Bearer w2e_app_example');
  await ctx.request({url:'/app/auth/wechat',method:'POST',auth:false});
  assert.equal(sent.header.Authorization,undefined);
  responseHttp={statusCode:200,data:{code:401,msg:'失效'}};
  await assert.rejects(ctx.request({url:'/app/auth/me',method:'GET'}),/重新核对/);
  assert.equal(token,'');assert.equal(expired,1);
  responseHttp={statusCode:503,data:{code:200,msg:'服务不可用'}};
  await assert.rejects(ctx.request({url:'/app/auth/wechat',method:'POST'}),/服务不可用/);
  responseHttp={statusCode:200,data:{msg:'缺少状态码'}};
  await assert.rejects(ctx.request({url:'/app/auth/wechat',method:'POST'}),/格式错误/);
  const removed=[], auth=vm.createContext({uni:{
    getStorageSync:()=>false,removeStorageSync:key=>removed.push(key)
  }});
  vm.runInContext(fs.readFileSync(path.join(root,'utils/auth.js'),'utf8').replace(/export function /g,'function '),auth);
  auth.clearLegacyIdentity();
  assert.deepEqual(removed,['What2Eat-App-Token','what2eat_app_user']);
  assert.equal(auth.getToken(),'');
  assert.equal(removed.at(-1),'What2Eat-Member-Token');
  console.log('PASS: 身份状态机、并发合并、超时迟到、缓存隔离、欢迎前后台计时及请求契约');
})().catch(error => {console.error(error);process.exitCode=1;});
