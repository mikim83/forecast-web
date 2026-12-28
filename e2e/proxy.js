// Puente en localhost (contexto seguro: geolocalización, portapapeles) hacia la web que se prueba.
// Por defecto, el contenedor. Con PROD=1, la web pública con la cabecera que se salta el WAF,
// que así solo viaja a nuestro dominio y nunca a las APIs de terceros.
const http = require('http');
const https = require('https');

const target = new URL(process.env.PROD ? 'https://forecast.dob-world.com' : process.env.ORIGIN || 'http://172.17.0.1:8430');
const lib = target.protocol === 'https:' ? https : http;

http.createServer((req, res) => {
  const headers = { ...req.headers, host: target.host };
  if (process.env.PROD && process.env.WAF_TRUSTED) headers['waf-trusted'] = process.env.WAF_TRUSTED;
  const up = lib.request({ hostname: target.hostname, port: target.port || undefined, path: req.url, method: req.method, headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(up);
}).listen(18430, '127.0.0.1');
