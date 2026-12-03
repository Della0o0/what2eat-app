# What2Eat 小程序

基于 uni-app / Vue 2 / Vuex，已实现“小程序用户身份与登录、偏好设置与餐桌、采购清单”。做饭与食记后续接入；管理端仍使用 Vue 3 / TypeScript，两端通过后端接口协作。

独立进度与待验收项见 [小程序开发进度](docs/development-progress.md)。

## 身份流程

冷启动自动通过 `uni.login` 取得微信 code，服务端核验后找回饭友编号，不需要输入后台账号、注册或点击登录。

- 同一微信账号、同一 AppID 恢复原编号；清缓存不重新领号。
- 首次创建的成功响应显示欢迎；收下、关闭、前台可见满 15 秒均关闭，后台暂停。
- 失败显示重试，不把失败当成新用户，不显示上一身份的缓存编号。
- 凭证与后台 `sys_user` / JWT 分离；身份已确认不表示餐桌数据已同步。

业务依据为工作区 `docs/What2Eat-需求文档-v0.1.md` 和 C01/C07 原型基线。接口与验收边界见 [登录说明](docs/login-integration.md)。

## 本地运行

1. 启动 MySQL、Redis，按后端 README 初始化基础表及尚未执行的迁移。本模块新增 V009，禁止重复初始化覆盖用户。
2. 后端运行配置设置 `WHAT2EAT_WECHAT_APP_ID`、`WHAT2EAT_WECHAT_SECRET`，重载 Maven 并重启 `What2EatApplication`，默认 8080。
3. HBuilderX 导入本目录。`manifest.json` 的 `mp-weixin.appid` 与后端必须是同一个本项目 AppID，已有配置值予以保留。
4. 检查 `config.js` 的 `baseUrl`。开发者工具可连接本机 8080；真机改为可达的电脑局域网地址并保持同网；正式环境配置合法 HTTPS 域名。
5. HBuilderX 运行到微信开发者工具，用有该 AppID 开发权限的微信账号验证。

AppSecret 只留在后端受保护环境变量，不能放入小程序、Git 或聊天。DCloud AppID 与微信 AppID 不同，前者留待需要的打包场景配置。

H5 不能取得真实微信小程序 code，普通浏览器显示核对失败是预期行为。生产代码没有模拟微信、后台密码或编号登录入口。H5 仅用于页面开发和隔离自动化回归，开发端口以 HBuilderX 实际输出为准。

本工程无 `npm run dev`。内置 uni 统计已关闭。“关于与隐私说明”为开发草案，正式隐私政策及平台配置仍需完成。

## 验证

```sh
node scripts/verify-identity.cjs
node scripts/verify-meals.cjs
node scripts/verify-shopping.cjs
node scripts/verify-preferences.cjs
node scripts/verify-cooking.cjs
```

无需安装依赖，覆盖身份状态机、并发合并、超时迟到、缓存隔离、欢迎计时与请求契约。后端隔离测试可调用 `scripts/verify-identity-browser.cjs`，在独立 Chrome 会话验证页面；微信替身只存在于测试。

H5 与微信小程序目标开发编译通过；真实微信 code2Session、真机、跨设备与正式发行尚未验收。

移动端仓库：`https://github.com/Della0o0/what2eat-app.git`。上游许可保留在 `LICENSE`、`UPSTREAM_NOTICE.md`，第三方 `uni_modules` 保留原名与许可。

## 偏好与餐桌

新增偏好设置、完整生成、同类换菜、锁定/移除、自选加菜、菜谱快照、最近20桌、餐桌收藏与不喜欢管理。用户数据从服务端同步，响应丢失沿用原请求重试；“我的”提供恢复与历史入口。

后端已有V011后执行尚未应用的V012，本机已完成，不要重复执行。重载Maven并重启后端；后台先发布菜谱、配置候选/默认角色并启用有效模板和约束，再运行配餐试算。本地已准备2人家庭三菜起步配置（详见后端docs/local-starter-menu.md）；其他组合按后台实际启用情况开放，不自动导入测试数据。

采购、做饭步骤、个人备注和单设备计时已接入；整桌完成与食记后续实现；真实微信及真机跨设备待验收。后端完整契约见相邻后端仓库 `docs/app-meals-v0.1.md`，本仓库状态见 [进度](docs/development-progress.md)。


采购入口位于“我的餐桌 → 去采购 · 查看清单”；首次点击生成后开始采购，支持分组、合并来源、勾选/取消、未购买筛选、确认删除与保存恢复。后端须包含本次采购代码且已执行V012；没有额外SQL迁移。前端验证增加 `node scripts/verify-shopping.cjs`；Chrome完整流程脚本 `scripts/verify-shopping-browser.cjs` 仅连接显式指定的隔离测试后端，不提供生产微信模拟登录。


整饭首页与搭配设置已按Figma C01重做，包含人数/口味快捷选择、更多人数、当前桌、场景/投入/忌口及标准食材搜索。配置取真实接口；草稿与已保存偏好分开，生成失败保留原桌。使用前重启更新后的后端并重新编译小程序，无需重新导入SQL。原型节点与验证见 [C01说明](docs/c01-homepage-v0.1.md)。

C05入口：餐桌或采购清单 → 开始做饭/继续做饭；步骤需点击“保存进度”，个人备注独立保存。计时仅本设备，支持暂停/继续/重置和截止时间校准。重启后端并重新编译小程序，无新SQL。详见 [C05说明](docs/cooking-c05-v0.1.md)。
