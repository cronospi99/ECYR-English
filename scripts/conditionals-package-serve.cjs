// Serves a built package with the same strict policy as the private link: node conditionals-package-serve.cjs <folder> <port> "'wasm-unsafe-eval'"
const h=require('http'),f=require('fs'),p=require('path');const R=process.argv[2],csp=process.argv[4];
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.json':'application/json','.mp4':'video/mp4','.webm':'video/webm'};
h.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]).replace(/^\/g\//,'/');const x=p.join(R,u==='/'?'index.html':u);
if(!x.startsWith(R)||!f.existsSync(x)){s.writeHead(404);return s.end()}
s.writeHead(200,{'content-type':T[p.extname(x)]||'application/octet-stream','access-control-allow-origin':'*','content-security-policy':`default-src 'none'; script-src 'self' 'unsafe-inline' blob: ${csp||''}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; media-src 'self' blob: data:`});f.createReadStream(x).pipe(s)}).listen(+process.argv[3])
