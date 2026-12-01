# 三端登录联调审查（2026-12-01）

## 地址与身份

| 工程 | 请求地址 | 账号及凭证 |
|---|---|---|
| what2eat-admin | `/dev-api` 由 Vite 代理到 `http://localhost:8080` | `sys_user`，Cookie `Admin-Token` |
| what2eat-app | `config.js` 的 `http://localhost:8080` | `sys_user`，uni storage `What2Eat-App-Token` |
| what2eat-server | 本地 8080 | Spring Security 验证账号，JWT 关联 Redis 中登录状态 |

两端均发送 `Authorization: Bearer <token>`。本地存储名称不同不构成权限隔离；相同管理员账号可获得相同后台权限。多个登录产生不同令牌，退出当前会话不自动撤销其他会话。

## 接口契约

| 步骤 | 请求 | 响应关键字段 |
|---|---|---|
| 验证码 | GET `/captchaImage`，匿名 | `code/msg/captchaEnabled`；开启时含 `uuid/img` |
| 登录 | POST `/login`，匿名；`username/password/code/uuid` | `code/msg/token`，token 在根节点 |
| 用户资料 | GET `/getInfo`，Bearer | 根节点 `user/roles/permissions`；`user.userId/userName/avatar`，头像可空或省略 |
| 退出 | POST `/logout`，Bearer | 撤销当前 Redis 会话；客户端清理本地身份 |

业务状态以 `code` 为准，后端可以使用 HTTP 200 返回业务 401。缺少 code 或非法格式不得当成成功。获取资料成功后才进入首页；失败清理凭证并恢复登录按钮。

## 本次修正

- 移动端原先连接若依演示服务器，已连接本地 What2Eat 后端。
- 页面、配置、帮助、关于、图标和仓库链接改为 What2Eat；保留 MIT、上游来源与第三方组件说明。
- 清除演示 DCloud/微信 AppID、默认账号密码、虚构联系方式、若依 QQ 群及演示协议链接。
- 工作台原系统管理宫格仅为模板示例，改为明确的当前能力及待开发说明。
- 请求与上传同时识别 HTTP 和业务错误；401 清理凭证、用户、角色、权限，跳转现有 `/pages/login`，不再依赖失效会话调用 `/logout` 成功。
- 用户资料按真实字段消费，取消虚构的默认角色；后端允许无头像时使用本地默认图。
- 登录失败关闭加载提示，验证码失败可重试，登录进行中禁用重复提交；退出失败也清理本地会话并返回登录页。
- 登录拦截器的 `/` 地址修正为 `/pages/index`；移动端缓存命名独立，旧模板令牌不自动迁移。

## 验证及限制

- `node scripts/verify-login.cjs` 通过。
- 独立 MySQL 测试库、独立 Redis 16379、后端 18081：实际移动端 API 请求封装及 Vuex Store 登录、获取资料、退出通过；同账号独立令牌、退出失效及 401 清理通过。测试未改动原业务库。
- HBuilderX 5.24 的 H5 开发编译通过；发行构建提示需登录 DCloud，未完成发行构建或云发布。
- Chrome 真实移动端 H5 与管理端 `/login` 页面登录成功；移动端退出后管理端会话仍可访问资料；390px 布局无横向溢出，无页面运行时异常。浏览器请求转发至隔离后端。
- 微信小程序、App 原生包及手机真机未验证，需要配置自己的 AppID 后继续联调。

## 尚未实现的产品登录

当前没有 `uni.login` → 微信 code 换取身份的业务接口，也没有独立饭友账号、饭友编号、用户业务凭证或餐桌归属隔离。不能将后台账号登录描述为微信登录。

后续应单独设计普通用户身份和 API 权限边界，再接入移动端餐桌、采购及食记。不要为了让注册页面可用就开启后台系统账号注册。

## 继承代码仍存在的兼容取值

`utils/storage.js` 的 `get/remove` 仍保留上游对存储缺失值及返回值的 `||` 默认处理；空数组、空字符串及不存在值的初始语义后续应按具体页面梳理。它不作为本次接口字段兼容方案，也未扩大到请求层或用户资料字段。此次仅将该存储容器改为 What2Eat 专用名称。`plugins/modal.js` 也保留上游弹窗标题的 `||` 默认处理；第三方 `uni_modules` 内部实现未批量改写。
