// netlify/functions/proxy.js

export const handler = async function (event, context) {
  // Extract the relative subpath after the function route prefix
  let subpath = '';
  if (event.path.includes('/.netlify/functions/proxy/')) {
    subpath = event.path.split('/.netlify/functions/proxy/')[1] || '';
  } else if (event.path.includes('/api/')) {
    subpath = event.path.split('/api/')[1] || '';
  }

  // Reconstruct query parameters if they exist
  let queryStr = '';
  if (event.queryStringParameters && Object.keys(event.queryStringParameters).length > 0) {
    queryStr = '?' + new URLSearchParams(event.queryStringParameters).toString();
  }

  const targetUrl = `https://api-testing.nexacare360.com//api/${subpath}${queryStr}`;

  // Filter incoming headers to forward only necessary ones to the backend
  const headers = {};
  const authHeader = event.headers.authorization || event.headers.Authorization;
  if (authHeader) headers['Authorization'] = authHeader;

  const contentTypeHeader = event.headers['content-type'] || event.headers['Content-Type'];
  if (contentTypeHeader) headers['Content-Type'] = contentTypeHeader;

  const acceptHeader = event.headers.accept || event.headers.Accept;
  if (acceptHeader) headers['Accept'] = acceptHeader;

  try {
    const options = {
      method: event.httpMethod,
      headers: headers,
    };

    // Include the request body for write methods
    if (event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD' && event.body) {
      options.body = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64')
        : event.body;
    }

    const response = await fetch(targetUrl, options);

    // Read the response content
    const contentType = response.headers.get('content-type') || '';
    let body;
    let isBase64Encoded = false;

    if (contentType.includes('application/json')) {
      const json = await response.json();
      body = JSON.stringify(json);
    } else if (
      contentType.includes('text/') || 
      contentType.includes('application/xml') || 
      contentType.includes('application/javascript')
    ) {
      body = await response.text();
    } else {
      // Treat everything else (Excel, PDF, images) as binary
      const arrayBuffer = await response.arrayBuffer();
      body = Buffer.from(arrayBuffer).toString('base64');
      isBase64Encoded = true;
    }

    // Extract headers from the proxy response, excluding those that can conflict
    const responseHeaders = {};
    response.headers.forEach((value, key) => {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey !== 'transfer-encoding' &&
        lowerKey !== 'content-encoding' &&
        lowerKey !== 'content-length' &&
        lowerKey !== 'connection'
      ) {
        responseHeaders[key] = value;
      }
    });

    return {
      statusCode: response.status,
      headers: {
        ...responseHeaders,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
      },
      body: body,
      isBase64Encoded: isBase64Encoded
    };
  } catch (error) {
    console.error('Proxy request failed:', error);
    return {
      statusCode: 502,
      body: JSON.stringify({ error: "Failed to proxy request", details: String(error) }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
};
