import zlib from 'node:zlib';

const COMPRESSIBLE_TYPES = /^(application\/json|text\/|application\/javascript|image\/svg\+xml)/i;
const MIN_COMPRESS_BYTES = 1024;

/**
 * Lightweight zero-dependency gzip response compression middleware using Node's built-in zlib.
 */
export const compressionMiddleware = (req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(acceptEncoding) || req.method === 'HEAD') {
    return next();
  }

  const originalJson = res.json.bind(res);
  const originalSend = res.send.bind(res);

  const trySendCompressed = (payload, isJson = false) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return isJson ? originalJson(payload) : originalSend(payload);
    }

    const bodyString = isJson
      ? JSON.stringify(payload)
      : Buffer.isBuffer(payload)
        ? null
        : typeof payload === 'string'
          ? payload
          : null;

    const rawBuffer = Buffer.isBuffer(payload)
      ? payload
      : bodyString !== null
        ? Buffer.from(bodyString, 'utf8')
        : null;

    if (!rawBuffer || rawBuffer.length < MIN_COMPRESS_BYTES) {
      return isJson ? originalJson(payload) : originalSend(payload);
    }

    const contentType = String(
      res.getHeader('Content-Type') || (isJson ? 'application/json; charset=utf-8' : '')
    );
    if (contentType && !COMPRESSIBLE_TYPES.test(contentType)) {
      return isJson ? originalJson(payload) : originalSend(payload);
    }

    if (isJson && !res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }

    zlib.gzip(rawBuffer, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
      if (err || !compressed || compressed.length >= rawBuffer.length) {
        return isJson ? originalJson(payload) : originalSend(payload);
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', compressed.length);
      return originalSend(compressed);
    });
    return res;
  };

  res.json = (body) => trySendCompressed(body, true);
  res.send = (body) => {
    if (res.getHeader('Content-Encoding')) {
      return originalSend(body);
    }
    return trySendCompressed(body, false);
  };

  next();
};
