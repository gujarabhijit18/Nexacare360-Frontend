import path from 'path'
import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { lookup } from 'node:dns/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

dns.setDefaultResultOrder('ipv4first')

const DEFAULT_API_PROXY_TARGET = 'https://api-testing.nexacare360.com/'

interface ResolvedProxyTarget {
  target: string
  hostHeader?: string
}

async function resolveProxyTargetWithRetry(
  target: string,
  attempts = 4,
): Promise<ResolvedProxyTarget> {
  let url: URL
  try {
    url = new URL(target)
  } catch {
    return { target }
  }

  if (!url.hostname || url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return { target }
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname)) {
    return { target }
  }

  // IMPORTANT:
  // Resolving the hostname to a single IP and proxying to that IP can cause
  // intermittent "socket hang up" when the upstream uses load balancers/CDNs.
  // Prefer proxying to the hostname (with ipv4first), and only resolve to IP
  // when explicitly enabled via env.
  if (process.env.VITE_API_PROXY_RESOLVE_IP !== 'true') {
    return { target }
  }

  const hostname = url.hostname
  let lastError: unknown

  for (let i = 0; i < attempts; i++) {
    try {
      const { address } = await lookup(hostname, { family: 4 })
      const port = url.port || (url.protocol === 'https:' ? '443' : '80')
      console.log(`[vite] Resolved API proxy ${hostname} -> ${address}`)
      return {
        target: `${url.protocol}//${address}:${port}`,
        hostHeader: hostname,
      }
    } catch (error) {
      lastError = error
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (i + 1)))
      }
    }
  }

  console.warn(
    `[vite] DNS lookup failed for ${hostname} after ${attempts} attempts; using hostname. ` +
    'If proxy errors continue, check your network or set VITE_API_PROXY_TARGET in .env.development.',
    lastError,
  )
  return { target }
}

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const configuredTarget = env.VITE_API_PROXY_TARGET || DEFAULT_API_PROXY_TARGET
  const { target: apiProxyTarget, hostHeader } = await resolveProxyTargetWithRetry(configuredTarget)
  const tlsServername = hostHeader ?? new URL(configuredTarget).hostname

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: false,
          timeout: 20_000,
          proxyTimeout: 20_000,
          rewrite: (reqPath: string) => {
            return reqPath
              .replace(/\/pharmacy\/low-stock-alerts\b/, '/pharmacy/low-stock')
              .replace(/\/pharmacy\/alerts\/low-stock\b/, '/pharmacy/low-stock')
              .replace(/\/pharmacy\/reorder-alerts\b/, '/pharmacy/low-stock')
              .replace(/\/pharmacy\/medicines\/export\b/, '/pharmacy/medicines')
              .replace(/\/medicines\/export\b/, '/pharmacy/medicines')
              .replace(/\/inventory\/items\/export\b/, '/inventory/items')
              .replace(/\/inventory-items\/export\b/, '/inventory/items')
              .replace(/\/inventory\/export\b/, '/inventory/items')
          },
          agent: apiProxyTarget.startsWith('https://')
            ? new https.Agent({
              keepAlive: true,
              rejectUnauthorized: false,
              servername: tlsServername,
            })
            : new http.Agent({ keepAlive: true }),
          ...(hostHeader
            ? {
              headers: {
                Host: hostHeader,
              },
            }
            : {}),
          configure: (proxy: any) => {
            proxy.on('proxyReq', (proxyReq: any) => {
              // Strip Cookie header to match Netlify proxy behavior and avoid cookie/session conflicts
              proxyReq.setHeader('cookie', '');
            });
            proxy.on('error', (err: any, _req: any, res: any) => {
              console.error('[vite] http proxy error:', err?.message ?? String(err))
              const response = res as ServerResponse<IncomingMessage> | undefined
              if (response && !response.headersSent && typeof response.writeHead === 'function') {
                response.writeHead(502, { 'Content-Type': 'application/json' })
                response.end(
                  JSON.stringify({
                    detail:
                      'Backend API unreachable. Check your internet connection or VITE_API_PROXY_TARGET in .env.development.',
                  }),
                )
              }
            })
          },
        },
        '/uploads': {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: false,
          timeout: 20_000,
          proxyTimeout: 20_000,
          agent: apiProxyTarget.startsWith('https://')
            ? new https.Agent({
              keepAlive: true,
              rejectUnauthorized: false,
              servername: tlsServername,
            })
            : new http.Agent({ keepAlive: true }),
          ...(hostHeader
            ? {
              headers: {
                Host: hostHeader,
              },
            }
            : {}),
        },
        '/app/uploads': {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: false,
          timeout: 20_000,
          proxyTimeout: 20_000,
          agent: apiProxyTarget.startsWith('https://')
            ? new https.Agent({
              keepAlive: true,
              rejectUnauthorized: false,
              servername: tlsServername,
            })
            : new http.Agent({ keepAlive: true }),
          ...(hostHeader
            ? {
              headers: {
                Host: hostHeader,
              },
            }
            : {}),
        },
      },
    },
  }
})
