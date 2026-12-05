import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {extname,join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=join(root,'dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp'};
async function walk(dir){
  const entries=await readdir(dir,{withFileTypes:true});
  const files=await Promise.all(entries.filter(e=>!e.name.startsWith('.')&&e.name!=='server').map(e=>{
    const p=join(dir,e.name);
    return e.isDirectory()?walk(p):[p];
  }));
  return files.flat();
}
const files=await walk(dist);
const assets=[];
for(const file of files.sort()){
  const type=types[extname(file)];
  if(!type)continue;
  const data=await readFile(file);
  const binary=type.startsWith('image/');
  assets.push(['/'+relative(dist,file).split(sep).join('/'),[type,data.toString(binary?'base64':'utf8'),binary?'base64':'text']]);
}
const localImports=/^import [^\n]+ from ['"](?:[.]\/(?:advice|http)|[.][.]\/dist\/(?:garment-scope|material-looks))[.]js['"];\r?\n/gm;
const worker=(await readFile(join(root,'worker/index.js'),'utf8')).replace(localImports,'').replace('export default {','const runtime={');
const advice=(await readFile(join(root,'worker/advice.js'),'utf8')).replace(localImports,'');
const scope=await readFile(join(dist,'garment-scope.js'),'utf8');
const looks=await readFile(join(dist,'material-looks.js'),'utf8');
const http=await readFile(join(root,'worker/http.js'),'utf8');
const handbook=await readFile(join(root,'outfit-handboek.md'),'utf8');
await mkdir(join(dist,'server'),{recursive:true});
await writeFile(join(dist,'server/index.js'), 'const ASSETS=new Map('+JSON.stringify(assets)+');\nconst HANDBOOK='+JSON.stringify(handbook)+';\n'+http+'\n'+scope+'\n'+looks+'\n'+worker+'\n'+advice+'\nexport default {fetch(request,env){return runtime.fetch(request,Object.assign(Object.create(env),{ASSETS,HANDBOOK}));}};\n');
