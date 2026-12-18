# 单词雨 · Word Rain

> 单词像雨一样落下，你照着把它敲出来。拼对，它就停在空中，把音标、中文和发音交给你。

一个**纯前端、零联网、零账号**的打字背单词小游戏。为飞牛 fnOS 打包成了原生应用（`.fpk`），也可以直接当网页打开。

![开始页](screenshots/01-start.png)

---

## 玩法

1. 填个名字，选词库（英语四级 / 六级 / 托福）和速度（慢 / 中 / 快）
2. 单词从上方往下掉
3. 在底部输入框里把它敲完整，回车
4. **拼对了**：单词冻在半空 5 秒，显示音标 + 中文释义，自动朗读一遍
5. **没接住**：落到底部堆着，堆满 10 个本局结束
6. 掉到地上的词还能补打——打回来就减一个

没有倒计时，没有体力，没有复活币。慢就是慢，停就是结束。

<p align="center">
  <img src="screenshots/02-playing.png" width="49%">
  <img src="screenshots/03-hit.png" width="49%">
</p>

---

## 特性

| | |
|---|---|
| **26636 个词** | 四级 7508 / 六级 5651 / 托福 13477，全内置 |
| **全离线** | 一个 HTML 文件，不发任何网络请求。断网、内网、飞机上都能玩 |
| **零账号** | 不用登录，不收集任何东西 |
| **成绩只存本机** | 排行榜写在浏览器 `localStorage`，不上传、不同步 |
| **会读出声** | 用浏览器自带 `speechSynthesis`，不需要任何在线 TTS |
| **自定义词库** | 支持导入自己的词表（`word` + 释义 + 音标） |
| **键盘流** | 不用鼠标，全程盲打；切到后台自动暂停 |

<p align="center">
  <img src="screenshots/04-over.png" width="49%">
  <img src="screenshots/05-rank.png" width="49%">
</p>

---

## 在飞牛 fnOS 上安装

从 [Releases](https://github.com/lt91888/word-rain/releases) 下载 `wordrain.fpk`，打开「应用中心 → 手动安装」选它。

装完桌面会出现「单词雨」图标，点开是**浏览器新标签页**（不是内嵌窗口——内嵌 iframe 里浏览器会掐掉语音合成，答对就没声了）。

应用走网关 `/app/wordrain/`，不额外占用端口，没有常驻进程。

---

## 自己跑

不需要构建，它就是单个 HTML：

```bash
git clone https://github.com/lt91888/word-rain.git
cd word-rain
python3 -m http.server 8000
# 打开 http://localhost:8000/index.html
```

> 用 `file://` 直接双击也能玩，但 `speechSynthesis` 在部分浏览器下会被本地文件策略限制，建议起个本地服务。

### 重新打 fpk

```bash
# 需要 fnOS 官方打包工具 fnpack
cd word-rain
cp index.html fpk/app/www/index.html
fnpack build -d ./fpk          # 产出 wordrain.fpk
```

打包源在 `fpk/`：`manifest` 是应用元信息，`cmd/` 是 start/stop/status 等生命周期脚本（`/bin/sh`，dash 兼容），`app/server/server.js` 是个 190 行的静态文件服务，同时支持 TCP 和 unix socket（网关模式用 socket，不占端口）。

---

## 技术

- 单文件 HTML + 原生 JS，无框架、无构建步骤、无外部依赖
- 单词下落用 `requestAnimationFrame` 驱动，位置按时间戳算而不是按帧累加，掉帧不会导致速度漂移
- 输入判定逐字符比对，不区分大小写
- 朗读用 `SpeechSynthesisUtterance`，`lang=en-US`
- 侧栏箴言 9 秒轮播，`visibilitychange` 时暂停
- 屏幕宽度 < 1160px 时两侧留白自动收起

---

## 隐私

这个应用**不联网**。没有埋点、没有统计、没有第三方脚本。你的成绩、你的名字、你导入的词库，全部只在这个浏览器的 `localStorage` 里。清掉浏览器数据就没了，卸载应用不会丢（数据按站点域名存，重装还在）。

---

## 作者

- 开发：**小雨点**
- 发布：**无惧陌路**

公众号「无惧陌路」——不吹不黑的科技观察，聊开源、聊 AI、聊芯片，也聊那点人间事。

<p align="left">
  <img src="screenshots/mp-qr.png" width="200" alt="公众号二维码">
</p>

---

## License

[MIT](LICENSE)
