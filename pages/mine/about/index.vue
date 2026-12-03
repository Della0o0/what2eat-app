<template>
  <view class="about-page">
    <text class="title">What2Eat</text>
    <text class="paragraph">帮助你安排“吃什么、买什么、怎么做”。当前版本已开发饭友身份基础，其他业务模块正在接入。</text>
    <text class="subtitle">身份与数据说明 · 开发草案</text>
    <text class="paragraph">小程序会使用微信临时登录凭证，由服务端核对当前小程序范围内的微信身份，关联内部用户及永久公开饭友编号。无需手动注册，不索取头像、昵称或手机号。</text>
    <text class="paragraph">服务端保存微信身份关联与会话凭证摘要；设备保存项目会话凭证。公开编号只用于展示，不能用来访问个人数据。同一微信账号、同一 AppID 且服务端记录保留时，可找回原编号。</text>
    <text class="paragraph">餐桌、采购和食记接入后，恢复范围以成功保存到服务端的数据为准；未上传输入和本地计时不承诺恢复。</text>
    <text class="paragraph">本页为与当前实现对应的开发说明，正式发布前仍需完成隐私内容、运营联系信息与平台配置审核。</text>
    <view class="back" @click="back">返回</view>
  </view>
</template>
<script>
export default { methods: { back() { uni.navigateBack() } } }
</script>
<style scoped>
.about-page { padding: 44rpx 36rpx; }
.title { display: block; font-size: 48rpx; font-weight: 600; color: #0f766e; }
.subtitle { display: block; margin-top: 36rpx; font-size: 32rpx; font-weight: 600; }
.paragraph { display: block; font-size: 27rpx; line-height: 1.9; color: #65776c; margin-top: 24rpx; }
.back { color: #0f766e; margin-top: 40rpx; font-size: 28rpx; }
</style>
