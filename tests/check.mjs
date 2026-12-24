import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('docs/index.html','utf8');
const scripts=[...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)];
for(const [,src,script] of scripts)new vm.Script(src?fs.readFileSync('docs/'+src.split('?')[0],'utf8'):script);
for(const [,file] of html.matchAll(/(?:src|href|data-animation)="\.\/([\w.-]+)"/g))assert.ok(fs.existsSync('docs/'+file), file);
assert.equal(html.match(/class="nominee-cover pending"/g).length,5);
const config={window:{taaConfig:{url:'',publishableKey:''}},location:{search:'',href:'https://gameawards.github.io/TAA2027/'},URLSearchParams,URL};
vm.runInNewContext(fs.readFileSync('docs/conta.js','utf8')+';this.api=conta',config);
await assert.rejects(config.api.request('apuracao'),/401/);
console.log('Scripts, links locais, cartões e bloqueio sem sessão OK');
const source=fs.readFileSync('docs/conta.js','utf8');
for (const enabled of [false,true]){
 let call;
 const fake={...config,AbortSignal,window:{taaConfig:{url:'https://example.org',publishableKey:'test'}},fetch:async()=>({ok:true,json:async()=>({external:{discord:enabled,google:!enabled}})}),sessionStorage:{setItem(){}},location:{...config.location,assign(url){call=url}},mock:{createClient:()=>({auth:{onAuthStateChange(){},signInWithOAuth:async options=>{call=options;return {}}}})}};
 vm.runInNewContext(source.replace(/import\('[^']+'\)/,'Promise.resolve(mock)')+';this.api=conta',fake);
 await fake.api.login();
 assert.equal(fake.api.configured,enabled);
 if(enabled){assert.equal(call.provider,'discord');assert.equal(call.options.redirectTo,config.location.href)}
 else assert.match(call,/chatgpt\.site\/teste$/);
}
console.log('Discord simulado e acesso anterior OK');
const options=vm.runInNewContext(fs.readFileSync('docs/perfil.js','utf8').split('const options=')[1].split(';')[0]);
assert.equal(options.length,26);
for(let i=5;i<26;i++){
 assert.equal(options[i].image,'./avatars/'+i+'.webp');
 assert.equal(fs.readFileSync('docs/'+options[i].image).toString('ascii',8,12),'WEBP');
}
