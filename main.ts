/* CSGO 爆破战 —— 云端中继服务器（部署到新版 Deno Deploy）
 *
 * ===== 新版 console.deno.com 部署步骤 =====
 *  1. 当前页面点击 Create organization。
 *  2. 进入控制台后点击 + New App。
 *  3. 选择 GitHub 仓库部署，并把入口文件设为 main.ts。
 *  4. 部署完会得到一条 https://...deno.net 或 https://...deno.dev 网址。
 *  5. 把 https:// 改成 wss:// 后写进游戏 HTML 的 BAKED_ADDR。
 *
 * 作用：把进入“同一个房间号”的两名玩家的消息互相转发（1v1 爆破对战）。
 */

interface Client { id: number; name: string; room: string; socket: WebSocket; isHost: boolean; }
const rooms = new Map<string, Set<Client>>();
let nextId = 1;

function send(ws: WebSocket, obj: unknown) {
  try { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); } catch (_) { /* 忽略 */ }
}
function assignHost(set: Set<Client>) {
  let host: Client | null = null;
  for (const c of set) if (!host || c.id < host.id) host = c;     // 房主 = 房间里 id 最小（最先进来）的人
  for (const c of set) c.isHost = c === host;
}
function announce(room: string) {
  const set = rooms.get(room); if (!set) return;
  assignHost(set);
  const list = [...set].map((c) => ({ id: c.id, name: c.name, isHost: c.isHost }));
  for (const c of set) send(c.socket, { t: "roster", you: c.id, players: list, count: set.size });
}

Deno.serve((req) => {
  // 普通访问（非 WebSocket）返回一句话，方便确认服务在运行
  if ((req.headers.get("upgrade") || "").toLowerCase() !== "websocket") {
    return new Response("CSGO 爆破战 云中继运行中 ✅", {
      status: 200, headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const { socket, response } = Deno.upgradeWebSocket(req);
  const client: Client = { id: nextId++, name: "玩家", room: "", socket, isHost: false };

  socket.onmessage = (e) => {
    let msg: { t?: string; name?: string; room?: string; from?: number };
    try { msg = JSON.parse(e.data as string); } catch (_) { return; }

    if (msg.t === "hello") {
      client.name = (msg.name || client.name).toString().slice(0, 16);
      if (!client.room) { // 第一次 hello：按房间号入房
        const room = (msg.room || "default").toString().slice(0, 40);
        let set = rooms.get(room);
        if (!set) { set = new Set(); rooms.set(room, set); }
        if (set.size >= 2) { send(socket, { t: "full" }); try { socket.close(); } catch (_) {} return; }
        client.room = room; set.add(client);
      }
      announce(client.room);
      return;
    }

    // 其余消息：原样转发给同房间的另一名玩家，并补上发送者 id
    if (!client.room) return;
    const set = rooms.get(client.room); if (!set) return;
    msg.from = client.id;
    const raw = JSON.stringify(msg);
    for (const c of set) if (c !== client && c.socket.readyState === 1) { try { c.socket.send(raw); } catch (_) {} }
  };

  const cleanup = () => {
    const room = client.room; if (!room) return;
    client.room = "";
    const set = rooms.get(room); if (!set) return;
    set.delete(client);
    for (const c of set) send(c.socket, { t: "peerleft", id: client.id });
    if (set.size === 0) rooms.delete(room); else announce(room);
  };
  socket.onclose = cleanup;
  socket.onerror = cleanup;
  return response;
});
