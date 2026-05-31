const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const sharedVideoRoot = path.resolve(__dirname, "..", "mp4");
const port = Number(process.env.PORT || 4173);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ogg": "video/ogg",
  ".mov": "video/quicktime",
};

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const requestPath = decodeURIComponent(url.pathname);
  const isSharedVideo = requestPath === "/mp4" || requestPath.startsWith("/mp4/");
  const safePath =
    requestPath === "/"
      ? "index.html"
      : path.normalize(isSharedVideo ? requestPath.replace(/^\/mp4\/?/, "") : requestPath)
          .replace(/^[/\\]+/, "")
          .replace(/^(\.\.[/\\])+/, "");
  const fileRoot = isSharedVideo ? sharedVideoRoot : root;
  const filePath = path.join(fileRoot, safePath);

  if (!filePath.startsWith(fileRoot)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    const contentType = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    const range = request.headers.range;

    if (range) {
      const [startPart, endPart] = range.replace(/bytes=/, "").split("-");
      const start = Number.parseInt(startPart, 10);
      const end = endPart ? Number.parseInt(endPart, 10) : stat.size - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start >= stat.size || end >= stat.size) {
        response.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
        response.end();
        return;
      }

      response.writeHead(206, {
        "Content-Type": contentType,
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-cache",
      });

      if (request.method === "HEAD") {
        response.end();
        return;
      }

      fs.createReadStream(filePath, { start, end }).pipe(response);
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-cache",
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(port, () => {
  console.log(`VR experience available at http://localhost:${port}`);
});
