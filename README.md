# CSGO 爆破战云中继部署

这个文件夹只部署云端 WebSocket 中继服务器，不托管游戏画面。

## Deno Deploy 新版步骤

1. 在 Deno 当前页面点击 `Create organization`。
2. 进入控制台后点击 `+ New App`。
3. 选择从 GitHub 部署，连接/选择你的 GitHub 仓库。
4. 仓库里放入本文件夹的 `main.ts`。
5. App 的入口文件选择 `main.ts`，然后部署。
6. 打开 Deno 给你的网址，如果看到 `CSGO 爆破战 云中继运行中`，说明成功。
7. 把网址里的 `https://` 改成 `wss://`，写进游戏 HTML 里的：

```js
const BAKED_ADDR = "wss://你的-deno-地址";
```

然后你和朋友打开改好的 HTML，就会连接这台云中继。
