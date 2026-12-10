// Loopback-only successful Redis transport fixture for ordinary browser tests.
// Quota denial, concurrency, expiry and service failure have separate guard tests.
import { createServer } from "node:http";
const port = Number(process.argv[2]);
createServer(async (req, res) => {
  if (req.method === "GET") {
    res.end("ready");
    return;
  }
  if (req.headers.authorization !== "Bearer local-browser-tests") {
    res.writeHead(403);
    res.end();
    return;
  }
  let body = "";
  for await (const chunk of req) body += chunk;
  const [command, script] = JSON.parse(body);
  const result =
    command.toLowerCase() === "get"
      ? null
      : script.includes("zremrangebyscore")
        ? [0, 0]
        : script.includes("redis.call('zrem'")
          ? 1
          : [1, 200];
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ result }));
}).listen(port, "127.0.0.1");
