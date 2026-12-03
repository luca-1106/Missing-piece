import {createServer} from 'node:http';
import worker from '../dist/server/index.js';

const option=(flag,fallback)=>{
  const index=process.argv.indexOf(flag);
  return index>-1?process.argv[index+1]:fallback;
};
const host=option('--host','127.0.0.1');
const port=Number(option('--port','4173'));
createServer(async (req,res)=>{
  try{
    const response=await worker.fetch(new Request('http://'+host+':'+port+req.url,{method:req.method,headers:req.headers}),{});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{
    res.writeHead(500);
    res.end('Preview kon dit verzoek niet verwerken.');
  }
}).listen(port,host);
