# What2Eat App

What2Eat 移动端，基于 uni-app、Vue 2、Vuex 和内置 uni-ui。当前为开发联调基础工程，尚未实现独立饭友身份、微信登录、餐桌及采购清单。

## 代码仓库

- 移动端：https://github.com/Della0o0/what2eat-app.git
- 管理端：https://github.com/Della0o0/what2eat-admin.git
- 后端：https://github.com/Della0o0/what2eat-server.git

当前拉取的移动端为 Vue 2 版本；管理端为 Vue 3 + TypeScript。二者通过 HTTP 接口连接后端，不要求使用同一 Vue 版本，本次未进行技术栈迁移。

## 本地运行

1. 启动 MySQL、Redis 和 `what2eat-server`，后端默认监听 8080。
2. 用 HBuilderX 导入本目录；这是 HBuilderX 工程，当前不提供 `npm run dev`。
3. 检查 `config.js` 中 `baseUrl`，默认 `http://localhost:8080`，已移除演示服务器地址。
4. HBuilderX 选择“运行 → 运行到浏览器 → Chrome”，H5 配置端口为 9090，以实际运行输出为准；端口占用时可能使用相邻端口。
5. 输入自己的后台测试账号及图形验证码登录；页面不再预填账号密码。

真机上的 `localhost` 指手机自身，需将 `baseUrl` 改为电脑局域网 IP，并保证手机和电脑同网且能访问 8080。微信小程序正式环境需要合法 HTTPS 域名。

`manifest.json` 中继承自演示项目的 DCloud AppID 和微信 AppID 已清空。运行微信小程序前填写自己的微信 AppID；App 原生打包等场景需配置自己的 DCloud AppID。微信 AppSecret 只应保存在后端受保护配置中。

本次 HBuilderX 的 H5 开发编译已通过；发行构建被本机未登录 DCloud 的状态阻塞，未执行云端发布。微信开发者工具和手机真机尚未验证。

## 登录边界

当前移动端与管理端共用 `/captchaImage`、`/login`、`/getInfo`、`/logout` 及后台 `sys_user` 身份体系。移动端本地使用 `What2Eat-App-Token`，管理端使用 `Admin-Token`；登录后各自持有独立令牌，但令牌权限仍来自同一套后台角色。

因此当前可以验证后台账号登录链路，不能作为面向普通用户的微信登录交付。下一步应开发独立饭友身份和凭证，隔离管理员权限及个人业务数据。

保留的注册模板调用后台 `/register`，受后台注册开关控制；它创建系统账号，不是饭友注册，登录页默认不展示注册入口。

正式用户协议和隐私政策尚未提供，已移除演示站协议链接及虚假的“同意”声明。上线前需要配置本项目实际政策及对应流程。

## 验证

```sh
node scripts/verify-login.cjs
```

覆盖请求与上传的响应契约、鉴权头、匿名请求、HTTP 错误、业务错误、401 清理及登录路由。三端登录审查及真实联调记录见 [docs/login-integration.md](docs/login-integration.md)。

原始许可与来源说明分别保存在 `LICENSE` 和 `UPSTREAM_NOTICE.md`；第三方 `uni_modules` 保留原名与许可。
