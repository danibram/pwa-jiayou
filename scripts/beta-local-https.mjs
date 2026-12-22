import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { createServer } from 'node:https';
import { join } from 'node:path';

export async function localHttps(dir, kernelPort) {
  const name = 'jiayou-beta.localhost';
  const upstream = new URL(`http://${name}:${kernelPort}`);
  const certFile = join(dir, 'localhost.pem');
  const keyFile = join(dir, 'localhost.key');
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes',
    '-days', '1', '-subj', `/CN=${name}`, '-addext', `subjectAltName=DNS:${name}`,
    '-keyout', keyFile, '-out', certFile,
  ], { stdio: 'pipe' });
  const cert = await readFile(certFile);
  const publicKey = new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' });
  const pin = createHash('sha256').update(publicKey).digest('base64');

  const server = createServer({ cert, key: await readFile(keyFile) }, (req, res) => {
    if (req.headers.host !== address.host || !req.url.startsWith('/')) {
      res.writeHead(400).end();
      return;
    }
    const headers = { ...req.headers, host: upstream.host };
    if (headers.origin === address.origin) headers.origin = upstream.origin;
    if (headers.referer?.startsWith(address.origin + '/')) {
      headers.referer = upstream.origin + headers.referer.slice(address.origin.length);
    }
    const proxy = request({ hostname: '127.0.0.1', port: kernelPort, method: req.method, path: req.url, headers }, reply => {
      const location = reply.headers.location;
      if (location?.startsWith(upstream.origin + '/')) {
        reply.headers.location = address.origin + location.slice(upstream.origin.length);
      }
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    proxy.on('error', () => res.destroy());
    req.pipe(proxy);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = new URL(`https://${name}:${server.address().port}`);
  return {
    origin: address.origin,
    args: [`--ignore-certificate-errors-spki-list=${pin}`],
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
