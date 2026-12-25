import { server } from "./backend/src/server.js";
import { createServer } from "vite";
export async function start(port = 5175, api = 4003) {
  const host = "127.0.0.1",
    target = "http://" + host + ":" + api;
  server.listen(api, host);
  const vite = await createServer({
    root: "frontend",
    server: {
      host,
      port,
      strictPort: true,
      proxy: { "/api": target, "/socket.io": { target, ws: true } },
    },
  });
  await vite.listen();
  vite.printUrls();
  return vite;
}
if (import.meta.main) await start();
