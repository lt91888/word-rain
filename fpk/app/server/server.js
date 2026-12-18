/**
 * 单词雨 · Word Rain — 静态文件服务（飞牛 fnOS 统一网关模式）
 *
 * 运行方式：
 *   - 安装到飞牛 fnOS 后（存在 TRIM_APPDEST）：监听 $TRIM_APPDEST/app.sock，
 *     由飞牛统一网关把 https://<nas>:5666/app/wordrain/ 的请求转发到这个 Unix Socket。
 *   - 本地调试（无 TRIM_APPDEST）：退化为 TCP 端口（PORT 或 TRIM_SERVICE_PORT，默认 5090），
 *     浏览器直接打开 http://127.0.0.1:5090/app/wordrain/ 即可。
 *
 * 网关会把完整路径（含 /app/wordrain 前缀）转发进来，因此这里先剥前缀再映射到 www/ 下的文件。
 *
 * 设计约束：
 *   1. 只从 www/ 目录提供文件，路径规范化后必须仍在 www/ 内（拒绝 .. 穿越）。
 *   2. 显式下发宽松一点的 CSP，覆盖网关默认策略——游戏是单文件内联 CSS/JS，
 *      且要用 speechSynthesis 发音，默认策略会把它拦掉。
 *   3. HTML 不缓存，改词库重新打包升级后立刻生效。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const WWW_DIR = path.join(__dirname, '..', 'www');

// 必须与 app/ui/config 里的 gatewayPrefix 保持一致
const GATEWAY_PREFIX = process.env.GATEWAY_PREFIX || '/app/wordrain';
const GATEWAY_SOCKET = process.env.GATEWAY_SOCKET || 'app.sock';

// 安装到 fnOS 后 TRIM_APPDEST 指向已安装的 target 目录，socket 就放在它下面
const APP_DEST = process.env.TRIM_APPDEST || '';
const SOCKET_PATH = APP_DEST ? path.join(APP_DEST, GATEWAY_SOCKET) : null;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg'
};

// 覆盖网关默认 CSP：游戏是单文件内联样式/脚本，发音走 speechSynthesis
const CSP_VALUE = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self'",
    "frame-ancestors 'self'"
].join('; ');

function sendError(res, status, message) {
    res.writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': Buffer.byteLength(message)
    });
    res.end(message);
}

function sendFile(req, res, filePath) {
    fs.stat(filePath, (statErr, stat) => {
        if (statErr || !stat.isFile()) {
            sendError(res, 404, '404 Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const isHtml = ext === '.html' || ext === '.htm';
        const headers = {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=3600',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': CSP_VALUE
        };

        res.writeHead(200, headers);
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => {
            // 头部已发出，只能中断连接
            res.destroy();
        });
        stream.pipe(res);
    });
}

const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendError(res, 405, '405 Method Not Allowed');
        return;
    }

    let urlPath;
    try {
        urlPath = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    } catch (e) {
        sendError(res, 400, '400 Bad Request');
        return;
    }

    if (!urlPath.startsWith('/')) {
        urlPath = '/' + urlPath;
    }

    // 剥离网关前缀（网关转发的是完整路径）
    if (GATEWAY_PREFIX) {
        if (urlPath === GATEWAY_PREFIX) {
            urlPath = '/';
        } else if (urlPath.startsWith(GATEWAY_PREFIX + '/')) {
            urlPath = urlPath.slice(GATEWAY_PREFIX.length);
        }
    }

    // 规范化并防目录穿越
    const resolved = path.normalize(path.join(WWW_DIR, urlPath));
    if (resolved !== WWW_DIR && !resolved.startsWith(WWW_DIR + path.sep)) {
        sendError(res, 403, '403 Forbidden');
        return;
    }

    fs.stat(resolved, (err, stat) => {
        if (!err && stat.isDirectory()) {
            sendFile(req, res, path.join(resolved, 'index.html'));
            return;
        }
        if (err && urlPath === '/') {
            // www/ 目录不存在时给出明确提示，方便排障
            sendError(res, 500, '500 www directory not found: ' + WWW_DIR);
            return;
        }
        sendFile(req, res, resolved);
    });
});

server.on('error', (err) => {
    console.error('[wordrain] server error:', err && err.message ? err.message : err);
    process.exit(1);
});

if (SOCKET_PATH) {
    // 清掉上一次残留的 socket 文件
    try { fs.unlinkSync(SOCKET_PATH); } catch (e) { /* 不存在即忽略 */ }

    server.listen(SOCKET_PATH, () => {
        // 网关以 root 身份连接，需要 socket 可写
        try { fs.chmodSync(SOCKET_PATH, 0o666); } catch (e) { /* 尽力而为 */ }
        console.log('[wordrain] listening on unix socket ' + SOCKET_PATH);
    });

    function shutdown(exitCode) {
        try { fs.unlinkSync(SOCKET_PATH); } catch (e) { /* 不存在即忽略 */ }
        server.close(() => process.exit(exitCode));
        // 兜底：2 秒内没关干净就强退
        setTimeout(() => process.exit(exitCode), 2000).unref();
    }

    process.on('SIGTERM', () => shutdown(0));
    process.on('SIGINT', () => shutdown(0));
} else {
    const PORT = parseInt(process.env.PORT || process.env.TRIM_SERVICE_PORT || '5090', 10);
    server.listen(PORT, () => {
        console.log('[wordrain] listening on http://127.0.0.1:' + PORT + GATEWAY_PREFIX + '/');
        console.log('[wordrain] serving ' + WWW_DIR);
    });
}
