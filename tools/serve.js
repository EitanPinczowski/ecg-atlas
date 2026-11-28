// Static server for dist/ (local preview only)
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), port = +process.env.PORT || 8765;
http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'ecg-study.html' : decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(f).pipe(s); }).listen(port, () => console.log('http://localhost:' + port));
