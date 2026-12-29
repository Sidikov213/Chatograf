// Deliberately separate outputs. Pages receives only the preview, which has
// no sign-in implementation, Telegram client dependency or network capability.
import {build,transform} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {fontsCss,ICON} from '../build.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const read = file => readFile(resolve(root,file),'utf8');
const readAll = names => Promise.all(names.map(read)).then(values=>values.join('\n').replace(/\r\n/g,'\n'));
const privateBuild = process.argv.includes('--personal');
const name = privateBuild?'private':'preview';
const location = privateBuild?'private-web/Chatograf-Year.html':'dist/year/index.html';
const scripts = await build({
  absWorkingDir:root, entryPoints:['src/client/'+name+'.js'], bundle:true, write:false,
  format:'iife', charset:'utf8', target:['es2022'], minify:true, legalComments:'none', metafile:true,
  loader:{'.wasm':'binary'}, logOverride:{'empty-import-meta':'silent'},
  define:{
    __STANDALONE__:'true',
    __REPO__:JSON.stringify('https://github.com/Sidikov213/Chatograf'),
    __SITE__:JSON.stringify('sidikov213.github.io/Chatograf'),
    __FONT_LICENSES__:JSON.stringify(await readAll(['licenses/Onest-OFL.txt','licenses/Unbounded-OFL.txt'])),
  },
});
if(!privateBuild && Object.keys(scripts.metafile.inputs).some(path=>/mtcute|client\/(private|session|dialogs)\.js/.test(path))) {
  throw Error('A private module entered the public preview');
}
const js = scripts.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const hash = createHash('sha256').update(js).digest('base64');
const styles = await readAll(['src/styles.css','src/year.css','src/gift.css','src/client/screen.css']);
const css = (await transform(await fontsCss()+styles,{loader:'css',minify:true})).code;
const packages = ['@mtcute/core','@mtcute/file-id','@mtcute/tl-runtime','@mtcute/wasm','@mtcute/web','@fuman/io','@fuman/utils','@fuman/net','long'];
const notices = await readAll(['licenses/uqr-MIT.txt', ...(privateBuild ? packages.map(p=>'node_modules/'+p+'/LICENSE') : [])]);
const endpoints = ['pluto','venus','aurora','vesta','flora'].map(dc=>'wss://'+dc+'.web.telegram.org/apiws').join(' ');
const policy = [
  "default-src 'none'", "script-src 'sha256-"+hash+"'" + (privateBuild?" 'wasm-unsafe-eval'":""),
  "connect-src " + (privateBuild ? endpoints : "'none'"),
  "style-src 'unsafe-inline'", 'img-src data: blob:', 'font-src data:', 'media-src blob:',
  "object-src 'none'","form-action 'none'","base-uri 'none'",
].join('; ');
const html = [
  '<!doctype html><html lang="ru"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  '<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow">',
  '<meta http-equiv="Content-Security-Policy" content="'+policy+'">',
  '<title>Чатограф · '+(privateBuild?'Личная сборка':'Демонстрация')+'</title>',
  '<link rel="icon" href="'+ICON+'"><style data-chatograph>'+css+'</style></head>',
  '<body><div id="app"></div><script>'+js+'</script></body></html>',
  '<!--\n'+notices.replaceAll('--','—')+'\n-->\n',
].join('\n');
const dest=resolve(root,location);
await mkdir(dirname(dest),{recursive:true});
await writeFile(dest,html);
console.log(location,Math.round(Buffer.byteLength(html)/1024)+' KB');
