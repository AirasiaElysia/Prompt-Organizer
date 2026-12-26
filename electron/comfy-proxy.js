'use strict';

/**
 * 本机 ComfyUI CORS 代理，兼容原页面默认地址 http://127.0.0.1:8199
 * 以及 /__proxy/health 自检口。
 */
const http = require('http');
const { URL } = require('url');

const PROXY_HOST = '127.0.0.1';
const PROXY_PORT = 8199;
const UPSTREAM_HOST = '127.0.0.1';
const UPSTREAM_PORT = 8188;

function corsHeaders(extra) {
  return Object.assign(
    {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS,HEAD',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Expose-Headers': '*',
      'Access-Control-Max-Age': '86400'
    },
    extra || {}
  );
}

function probeUpstream(timeoutMs) {
  return new Promise((resolve) => {
    const req = http.request(
      {
        hostname: UPSTREAM_HOST,
        port: UPSTREAM_PORT,
        path: '/system_stats',
        method: 'GET',
        timeout: timeoutMs || 2500
      },
      (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 500);
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
    req.end();
  });
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, corsHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store'
  }));
  res.end(body);
}

function startComfyProxy() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, corsHeaders());
        res.end();
        return;
      }

      const url = new URL(req.url || '/', 'http://127.0.0.1:' + PROXY_PORT);
      if (url.pathname === '/__proxy/health') {
        const upstreamOk = await probeUpstream(2000);
        sendJson(res, 200, {
          proxy: true,
          upstreamOk,
          upstream: 'http://' + UPSTREAM_HOST + ':' + UPSTREAM_PORT
        });
        return;
      }

      const headers = Object.assign({}, req.headers);
      delete headers.host;
      headers.host = UPSTREAM_HOST + ':' + UPSTREAM_PORT;

      const upstream = http.request(
        {
          hostname: UPSTREAM_HOST,
          port: UPSTREAM_PORT,
          path: req.url,
          method: req.method,
          headers
        },
        (upRes) => {
          const outHeaders = Object.assign({}, upRes.headers, corsHeaders());
          res.writeHead(upRes.statusCode || 502, outHeaders);
          upRes.pipe(res);
        }
      );

      upstream.on('error', (err) => {
        sendJson(res, 502, {
          proxy: true,
          error: err && err.message ? err.message : 'ComfyUI 没响应'
        });
      });

      req.pipe(upstream);
    });

    server.on('error', (err) => {
      resolve({
        started: false,
        alreadyRunning: err && err.code === 'EADDRINUSE',
        error: err
      });
    });

    server.listen(PROXY_PORT, PROXY_HOST, () => {
      resolve({ started: true, alreadyRunning: false, server });
    });
  });
}

module.exports = { startComfyProxy, PROXY_HOST, PROXY_PORT };
