// Composition root + HTTP layer. Local-only: plain node:http, files on disk.
import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { FileAudioStore } from "./services/audioStore";
import { FileConversationRepository } from "./repositories/conversationRepository";
import { makeSaveConversation } from "./usecases/saveConversation";
import { makeListConversations } from "./usecases/listConversations";
import { makeGetConversation } from "./usecases/getConversation";
import { makeDeleteConversation } from "./usecases/deleteConversation";
import { makeConversationRoutes, NotFoundError, ValidationError } from "./routes/conversations";

const PORT = Number(process.env.PORT ?? 8787);
const DATA_DIR = path.resolve(process.env.DATA_DIR ?? "data");
const PUBLIC_URL = (process.env.PUBLIC_URL ?? `http://localhost:${PORT}`).replace(/\/$/, "");
const MAX_BODY = 40 * 1024 * 1024;

const audio = new FileAudioStore(DATA_DIR);
const repo = new FileConversationRepository(DATA_DIR);
const routes = makeConversationRoutes({
  save: makeSaveConversation(audio, repo),
  list: makeListConversations(repo),
  get: makeGetConversation(repo),
  remove: makeDeleteConversation(audio, repo),
  publicBaseUrl: PUBLIC_URL,
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function send(res: http.ServerResponse, status: number, body?: unknown) {
  if (body === undefined) {
    res.writeHead(status, CORS).end();
    return;
  }
  res.writeHead(status, { ...CORS, "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new ValidationError("body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new ValidationError("invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

async function serveAudio(req: http.IncomingMessage, res: http.ServerResponse, urlPath: string) {
  const file = path.resolve(DATA_DIR, "." + decodeURIComponent(urlPath));
  const audioRoot = path.resolve(DATA_DIR, "audio") + path.sep;
  if (!file.startsWith(audioRoot)) return send(res, 400, { error: "bad path" });
  try {
    const s = await stat(file);
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    const headers = { ...CORS, "Content-Type": "audio/mpeg", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), s.size - 1) : s.size - 1;
      res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${s.size}`, "Content-Length": end - start + 1 });
      createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { ...headers, "Content-Length": s.size });
      createReadStream(file).pipe(res);
    }
  } catch {
    send(res, 404, { error: "not found" });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", PUBLIC_URL);
  const method = req.method ?? "GET";
  try {
    if (method === "OPTIONS") return send(res, 204);
    if (method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true });
    if (method === "GET" && url.pathname.startsWith("/audio/")) return await serveAudio(req, res, url.pathname);

    if (url.pathname === "/conversations") {
      if (method === "GET") return send(res, 200, await routes.list());
      if (method === "POST") return send(res, 201, await routes.create(await readBody(req)));
    }
    const m = url.pathname.match(/^\/conversations\/([^/]+)$/);
    if (m) {
      if (method === "GET") return send(res, 200, await routes.get(m[1]));
      if (method === "DELETE") {
        await routes.remove(m[1]);
        return send(res, 204);
      }
    }
    send(res, 404, { error: "not found" });
  } catch (e) {
    if (e instanceof ValidationError) return send(res, 400, { error: e.message });
    if (e instanceof NotFoundError) return send(res, 404, { error: e.message });
    console.error(e);
    send(res, 500, { error: "internal error" });
  }
});

server.listen(PORT, () => console.log(`conversation-player backend on ${PUBLIC_URL}  (data: ${DATA_DIR})`));
