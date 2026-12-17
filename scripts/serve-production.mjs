import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';

const root=resolve('dist');
const base='/genesis-web/';
const port=Number(process.env.GENESIS_PREVIEW_PORT||4173);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'};
createServer(async (request,response)=>{
  try {
    const path=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);
    if(!path.startsWith(base)) {response.writeHead(404).end();return;}
    const file=resolve(root,path.slice(base.length)||'index.html');
    if(!file.startsWith(root+sep)){response.writeHead(404).end();return;}
    const data=await stat(file);
    if(!data.isFile()){response.writeHead(404).end();return;}
    response.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':data.size});
    createReadStream(file).pipe(response);
  } catch {response.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log(`http://127.0.0.1:${port}${base}`));
