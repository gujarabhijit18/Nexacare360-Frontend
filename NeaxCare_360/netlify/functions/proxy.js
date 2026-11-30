// Proxies /api/* from the Netlify app to the testing backend.
// Frontend calls /api/v1/... → https://api-testing.nexacare360.com/api/v1/...
const API_ORIGIN = (process.env.API_PROXY_ORIGIN || 'https://api-testing.nexacare360.com').replace(/\/+$/, '');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cache-Control, Pragma, X-Hospital-Id',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};

function readIncomingPath(event) {
  return event.rawPath || event.path || '';
}

function getApiSubpath(event) {
  const path = readIncomingPath(event);
  let subpath = '';
  if (path.includes('/.netlify/functions/proxy/')) {
    subpath = path.split('/.netlify/functions/proxy/')[1] || '';
  } else if (path.includes('/api/')) {
    subpath = path.split('/api/').slice(1).join('/api/');
  } else {
    subpath = path.replace(/^\/+/, '');
  }
  subpath = String(subpath || '').replace(/^\/+/, '');
  if (!subpath.startsWith('api/')) {
    subpath = `api/${subpath}`;
  }
  return subpath;
}

function buildQueryString(event) {
  if (event.rawQuery) return `?${event.rawQuery}`;
  if (event.queryStringParameters && Object.keys(event.queryStringParameters).length > 0) {
    return `?${new URLSearchParams(event.queryStringParameters).toString()}`;
  }
  return '';
}

export const handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders, body: '' };
  }

  const targetUrl = `${API_ORIGIN}/${getApiSubpath(event)}${buildQueryString(event)}`;

  const headers = {};
  const authHeader = event.headers?.authorization || event.headers?.Authorization;
  if (authHeader) headers.Authorization = authHeader;

  const contentTypeHeader = event.headers?.['content-type'] || event.headers?.['Content-Type'];
  headers['Content-Type'] = contentTypeHeader || 'application/json';

  const acceptHeader = event.headers?.accept || event.headers?.Accept;
  if (acceptHeader) headers.Accept = acceptHeader;

  const hospitalIdHeader = event.headers?.['x-hospital-id'] || event.headers?.['X-Hospital-Id'];
  if (hospitalIdHeader) headers['X-Hospital-Id'] = hospitalIdHeader;

  try {
    const options = {
      method: event.httpMethod,
      headers,
    };

    if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD' && event.body) {
      options.body = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64')
        : event.body;
    }

    const response = await fetch(targetUrl, options);
    const contentType = response.headers.get('content-type') || '';
    let body;
    let isBase64Encoded = false;

    if (contentType.includes('application/json')) {
      body = await response.text();
    } else if (
      contentType.includes('text/') ||
      contentType.includes('application/xml') ||
      contentType.includes('application/javascript')
    ) {
      body = await response.text();
    } else {
      const arrayBuffer = await response.arrayBuffer();
      body = Buffer.from(arrayBuffer).toString('base64');
      isBase64Encoded = true;
    }

    const responseHeaders = {};
    response.headers.forEach((value, key) => {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey !== 'transfer-encoding' &&
        lowerKey !== 'content-encoding' &&
        lowerKey !== 'content-length' &&
        lowerKey !== 'connection' &&
        lowerKey !== 'etag' &&
        lowerKey !== 'last-modified' &&
        lowerKey !== 'cache-control'
      ) {
        responseHeaders[key] = value;
      }
    });

    return {
      statusCode: response.status,
      headers: {
        ...responseHeaders,
        ...corsHeaders,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
      },
      body,
      isBase64Encoded,
    };
  } catch (error) {
    console.error('Proxy request failed:', error, { targetUrl });
    return {
      statusCode: 502,
      body: JSON.stringify({
        error: 'Failed to proxy request',
        details: String(error),
        targetUrl,
      }),
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    };
  }
};
