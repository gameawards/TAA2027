// Private editor. No draft data or publication permission is stored in the browser.
const el=(tag,text,cls)=>{
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
};
const button=(text,action,cls)=>{
 const b=el('button',text,cls);b.type='button';b.onclick=action;return b;
};
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const label=n=>String(n).padStart(2,'0');
const empty=()=>Array(5).fill(null);

function modal(title,cls=''){
 const d=el('dialog',null,'studio-modal '+cls);
 d.setAttribute('aria-label',title);
 const heading=el('h2',title);
 const close=button('×',()=>d.close(),'studio-x');
 close.setAttribute('aria-label','Fechar');
 d.append(close,heading);
 document.body.append(d);
 d.addEventListener('close',()=>d.remove(),{once:true});
 return d;
}
function webp(canvas,max){
 for(const q of [.96,.9,.82,.72,.62]){
   const s=canvas.toDataURL('image/webp',q);
   if(!s.startsWith('data:image/webp;'))throw Error('Use um navegador com suporte a WebP, como Chrome ou Edge.');
   if(s.length<max)return s;
 }
 throw Error('Imagem muito pesada. Escolha uma versão menor.');
}
async function crop(source,previous,commit,host){
 const local=source instanceof File;
 const gif=local?source.type==='image/gif':source.startsWith('data:image/gif;');
 if(gif&&(host||source.size>3*1024*1024))throw Error(host?'Use uma foto estática para a equipe.':'Escolha um GIF de até 3 MB.');
 if(local&&!gif&&(!/^image\/(png|jpe?g|webp|avif)$/i.test(source.type)||source.size>32*1024*1024))
   throw Error('Escolha um arquivo JPG, PNG, WebP ou AVIF de até 32 MB.');
 const url=local&&gif?await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
   reader.readAsDataURL(source);
 }):local?URL.createObjectURL(source):source;
 const img=new Image();
 try{img.src=url;await img.decode()}catch{throw Error('Não foi possível abrir a imagem.')}
 finally{if(local&&!gif)URL.revokeObjectURL(url)}
 const d=modal(host?'Recortar foto da equipe':'Recortar capa','studio-crop');
 const canvas=el('canvas');canvas.width=1008;canvas.height=host?1008:900;
 const ctx=canvas.getContext('2d');
 const zoom=el('input');zoom.type='range';zoom.min=1;zoom.max=5;zoom.step=.01;
 zoom.setAttribute('aria-label','Zoom');
 let x=previous?.x??.5,y=previous?.y??.5;
 zoom.value=previous?.z||1;
 let sw,sh,drag;
 function draw(){
   const scale=Math.max(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight)*Number(zoom.value);
   sw=canvas.width/scale;sh=canvas.height/scale;
   const dx=sw/img.naturalWidth/2,dy=sh/img.naturalHeight/2;
   x=clamp(x,dx,1-dx);y=clamp(y,dy,1-dy);
   ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(img,x*img.naturalWidth-sw/2,y*img.naturalHeight-sh/2,sw,sh,0,0,canvas.width,canvas.height);
   if(host){
     ctx.beginPath();ctx.moveTo(504,0);ctx.lineTo(1008,504);ctx.lineTo(504,1008);ctx.lineTo(0,504);ctx.closePath();
     ctx.strokeStyle='#ffaf6f';ctx.lineWidth=4;ctx.stroke();
     ctx.rect(0,0,1008,1008);ctx.fillStyle='#041219cf';ctx.fill('evenodd');
   }
 }
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Posicione a capa arrastando ou usando as setas');
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
 canvas.onpointermove=e=>{
   if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
   x-=(e.clientX-drag[0])/canvas.clientWidth*sw/img.naturalWidth;
   y-=(e.clientY-drag[1])/canvas.clientHeight*sh/img.naturalHeight;
   drag=[e.clientX,e.clientY];draw();
 };
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onkeydown=e=>{
   if(!e.key.startsWith('Arrow'))return;
   e.preventDefault();x+=.01*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));
   y+=.01*((e.key==='ArrowDown')-(e.key==='ArrowUp'));draw();
 };
 canvas.onwheel=e=>{e.preventDefault();zoom.value=+zoom.value-Math.sign(e.deltaY)*.1;draw()};
 zoom.oninput=draw;
 const row=el('div',null,'studio-row'),error=el('p');
 const apply=button('Aplicar recorte',()=>{
   try{
     if(gif){
       commit({file:{cover:url},crop:{x,y,z:+zoom.value,w:sw/img.naturalWidth,h:sh/img.naturalHeight}});
       d.close();return;
     }
     const clean=el('canvas');clean.width=canvas.width;clean.height=canvas.height;
     const output=clean.getContext('2d');output.imageSmoothingQuality='high';
     output.drawImage(img,x*img.naturalWidth-sw/2,y*img.naturalHeight-sh/2,sw,sh,0,0,clean.width,clean.height);
     const cover=webp(clean,1250000);
     let original=source;
     if(local){
       const full=el('canvas'),k=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
       full.width=Math.max(1,Math.round(img.naturalWidth*k));full.height=Math.max(1,Math.round(img.naturalHeight*k));
       const c=full.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(img,0,0,full.width,full.height);
       original=webp(full,4000000);
     }
     commit({file:{original,cover},crop:{x,y,z:+zoom.value}});
     d.close();
   }catch(e){error.textContent=e.message}
 },'studio-primary');
 row.append(button('Centralizar',()=>{x=y=.5;zoom.value=1;draw()}),button('Cancelar',()=>d.close()),apply);
 d.append(el('p','Arraste a imagem para posicionar. Use a barra para aproximar.'),canvas,zoom,error,row);
 draw();d.showModal();
}

export function editor({applyCrop,data,manage,images,readStream,setStream,update}){
 const open=button('Editar nomeados',show,'studio-open');
 document.body.append(open);
 const root=el('dialog',null,'studio-modal studio');
 root.setAttribute('aria-label','Editor de nomeados');
 document.body.append(root);
 root.innerHTML=`
 <header><div class="studio-brand"><img src="./axuleia.svg" alt=""><div><small>The Axuléia Awards · 2027</small><h2>Editor de nomeados</h2></div></div>
 <div class="studio-row"><span class="studio-state"></span><button data-stream>Transmissão</button><button data-results>Apuração</button><button data-release>Publicação</button><button class="studio-x" aria-label="Fechar editor">×</button></div></header>
 <div class="studio-body"><aside><strong>Categorias</strong><nav aria-label="Editar categoria"></nav></aside>
 <main><div class="studio-head"><div><small data-number></small><h3></h3></div><button data-preview>Ver prévia ↗</button></div>
 <p class="studio-guide">Escolha um cartão para editar. Arraste os cartões para trocar a ordem ou solte uma imagem sobre uma posição.</p>
 <div class="studio-grid"></div>
 <div class="studio-detail">
 <div><div class="studio-row"><strong data-slot></strong><button data-left aria-label="Mover para a esquerda">←</button><button data-right aria-label="Mover para a direita">→</button></div>
 <label>Nome do jogo<input maxlength="110" type="text" data-title placeholder="Nome do jogo"></label>
 <label>Desenvolvedora<input maxlength="90" type="text" data-dev placeholder="Estúdio"></label></div>
 <div><button class="studio-drop">＋ Enviar imagem<small>Solte o arquivo aqui ou clique para escolher</small></button>
 <input hidden type="file" accept="image/png,image/jpeg,image/webp,image/avif">
 <div class="studio-row"><button data-recrop>Ajustar recorte</button><button data-remove>Limpar posição</button></div></div>
 <div><strong>Tipografia</strong><div class="studio-scales"></div>
 <div class="studio-row"><button data-auto>Automático</button><button data-all>Aplicar aos 5</button></div></div>
 </div>
 <div class="studio-track" hidden>
 <strong>Trilha do jogo · MP3 até 12 MB</strong>
 <input hidden type="file" accept=".mp3,audio/mpeg" data-track>
 <button data-choose-track>Enviar faixa</button><span data-track-info></span>
 <button data-clear-track>Remover faixa</button></div>
 <footer><span role="status"></span><div class="studio-row"><button data-reset>Desfazer alterações</button><button class="studio-primary" data-save>Salvar categoria</button></div></footer>
 </main></div>`;
 const q=s=>root.querySelector(s);
 const grid=q('.studio-grid'),notice=q('[role=status]'),nav=q('nav');
 let cat=0,pos=0,items=empty(),cache=new Map(),dirty=false,busy=false,drag=-1;
 const controls=[],sections=[...awards2027,{name:'Produção'}];
 const titles=q('[data-title]'),studio=q('[data-dev]'),file=q('[type=file]');
 function state(){
   return {revision:data.revision,published:data.published,opened:data.opened};
 }
 function say(msg,bad=false){notice.textContent=msg;notice.classList.toggle('studio-error',bad)}
 function explain(e){
   return ({'UPDATE requires a WHERE clause':'O banco bloqueou a atualização. As alterações ainda não foram salvas.','401':'Entre novamente com o Discord.','403':'Apenas a conta mestra pode editar.',stale:'Outra aba alterou os dados. Recarregue antes de editar.',
    voted:'Um jogo com votos reais não pode ser retirado.',empty:'Salve pelo menos um nomeado.',
    duplicate:'Há dois jogos com o mesmo nome nesta categoria.',image:'Não foi possível processar a capa.',
    expired:'A confirmação expirou. Abra a proteção novamente.',invalid:'Confira os nomes, as imagens e os tamanhos.',
    request:'Falha de conexão. Confira sua internet e tente novamente.'})[e.message]||'Não foi possível concluir. Confira a conexão e tente novamente.';
 }
 function change(){dirty=true;say('Alterações ainda não salvas');q('[data-save]').disabled=false}
 function edit(){return items[pos]??(items[pos]={title:'',studio:''})}
 function discard(){return !dirty||confirm('Descartar as alterações não salvas desta categoria?')}
 function close(){if(!busy&&discard()){root.close();dirty=false;items=empty()}}
 root.oncancel=e=>{e.preventDefault();close()};
 q('.studio-x').onclick=close;
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 function menu(){
   q('.studio-state').textContent=data.opened?'Votação aberta':data.published==null?'Prévia privada':'Votação encerrada';
   [...nav.children].forEach((b,i)=>{
     b.setAttribute('aria-current',String(i===cat));
     b.lastChild.textContent=(data.doc[i]||[]).filter(Boolean).length+(i===16?'/2':'/5');
   });
 }
 sections.forEach(({name},i)=>{
   const b=button('',()=>{if(i!==cat&&discard())load(i)});
   b.append(el('span',name),el('small'));nav.append(b);
 });
 async function load(i){
   if(busy)return;
   const host=i===16;
   cat=i;pos=0;dirty=false;items=structuredClone(data.doc[i]||(host?[null,null]:empty()));
   root.classList.toggle('editing-hosts',host);
   file.accept='image/png,image/jpeg,image/webp,image/avif'+(host?'':',image/gif');
   q('.studio-drop small').textContent=host?'Solte a foto aqui ou clique para escolher':'Solte uma imagem ou um GIF (GIF até 3 MB)';
   titles.parentElement.firstChild.nodeValue=host?'Nome':'Nome do jogo';
   titles.placeholder=host?'Nome':'Nome do jogo';
   studio.parentElement.firstChild.nodeValue=host?'Função':'Desenvolvedora';
   studio.placeholder=host?'Ex.: Compositor oficial':'Estúdio';
   controls[0].input.parentElement.firstChild.nodeValue=host?'Nome':'Jogo';
   controls[1].input.parentElement.firstChild.nodeValue=host?'Função':'Estúdio';
   q('[data-all]').textContent=host?'Aplicar aos 2':'Aplicar aos 5';
   q('[data-save]').textContent=host?'Salvar produção':'Salvar categoria';
   [...grid.children].forEach((b,j)=>b.hidden=j>=items.length);
   menu();q('h3').textContent=sections[i].name;q('[data-number]').textContent=host?'Sobre · Equipe':'Categoria '+label(i+1)+' / 16';
   render();say('Carregando capas…');
   try{const lookup=await images(items);if(i!==cat)return;cache=lookup;paint();if(!dirty)say('Rascunho salvo · Visível só para a conta mestra')}
   catch{if(i===cat)say('Falha ao carregar as capas. Reabra a categoria.',true)}
 }
 function show(){
   if(root.open)return;
   root.showModal();load(lastAward>=0?lastAward:cat);
 }
 q('[data-reset]').onclick=()=>{if(discard())load(cat)};
 function move(from,to){
   if(from<0||to<0||to>=items.length||from===to||busy)return;
   [items[from],items[to]]=[items[to],items[from]];pos=to;change();render();
 }
 q('[data-left]').onclick=()=>move(pos,pos-1);q('[data-right]').onclick=()=>move(pos,pos+1);
 function drop(target,index){
   target.ondragover=e=>{e.preventDefault();target.classList.add('drag-over')};
   target.ondragleave=()=>target.classList.remove('drag-over');
   target.ondrop=e=>{
     e.preventDefault();target.classList.remove('drag-over');
     const f=e.dataTransfer.files[0],to=index??pos;
     if(busy)return;
     if(f){pos=to;render();choose(f)}
     else if(drag!==-1)move(drag,to);
     drag=-1;
   };
 }
 for(let i=0;i<5;i++){
   const b=button('',()=>{pos=i;render();if(!items[i])file.click()},'studio-card');
   b.draggable=true;
   b.innerHTML='<span class="studio-index">'+label(i+1)+'</span><div class="nominee-cover"><img alt=""><b>＋</b></div><div class="nominee-credit"><strong></strong><span></span></div>';
   b.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'};
   b.ondragend=()=>{drag=-1;[...grid.children].forEach(n=>n.classList.remove('drag-over'))};
   b.querySelector('img').draggable=false;drop(b,i);grid.append(b);
 }
 function paint(){
   [...grid.children].forEach((b,i)=>{
     const g=items[i],src=g?.file?.cover||cache.get(g?.art);
     const img=b.querySelector('img'),title=b.querySelector('strong'),dev=b.querySelector('.nominee-credit span');
     applyCrop(img,g?.crop);
     img.hidden=!src;if(src&&img.getAttribute('src')!==src)img.src=src;
     b.querySelector('b').hidden=!!src;
     b.setAttribute('aria-pressed',String(pos===i));
     b.setAttribute('aria-label','Posição '+(i+1)+' · '+(g?.title||(cat===16?'Adicionar pessoa':'Adicionar jogo')));
     title.textContent=g?.title||(cat===16?'Adicionar pessoa':'Adicionar jogo');dev.textContent=g?.studio||'';
     title.style.fontSize=(g?.size||8.2)+'cqw';dev.style.fontSize=(g?.dev||6.2)+'cqw';
   });
   // Match the automatic two-line limit on the ballot.
   let auto=9.8;
   [...grid.children].forEach((b,i)=>{
     if(!items[i]||items[i].size||!b.clientWidth)return;
     const t=b.querySelector('strong');
     for(;auto>5;auto-=.1){
       t.style.fontSize=auto+'cqw';
       if(t.offsetHeight<=b.clientWidth*.224+.5&&t.scrollWidth<=t.clientWidth)break;
     }
   });
   [...grid.children].forEach((b,i)=>{if(items[i]&&!items[i].size)b.querySelector('strong').style.fontSize=auto.toFixed(1)+'cqw'});
 }
 const track=q('[data-track]');
 q('[data-choose-track]').onclick=()=>track.click();
 q('[data-clear-track]').onclick=()=>{
   const g=edit();delete g.audioFile;g.track=null;change();render();
 };
 track.onchange=()=>{
   const f=track.files[0];track.value='';
   if(!f||cat!==3)return;
   if(!/\.mp3$/i.test(f.name)||!f.size||f.size>12582912){say('Escolha um MP3 de até 12 MB.',true);return}
   edit().audioFile=f;change();render();
 };
 function render(){
   paint();
   const g=items[pos];
   q('.studio-track').hidden=cat!==3;
   q('[data-track-info]').textContent=g?.audioFile?.name||(g?.track?'Faixa salva':'Sem faixa');
   q('[data-clear-track]').hidden=!(g?.audioFile||g?.track);
   titles.value=g?.title||'';studio.value=g?.studio||'';
   q('[data-slot]').textContent='Posição '+label(pos+1);
   q('[data-left]').disabled=pos===0;q('[data-right]').disabled=pos===items.length-1;
   q('[data-recrop]').disabled=!(g?.file||g?.art);
   q('[data-remove]').disabled=!g;
   q('[data-save]').disabled=!dirty;
   for(const {key,input,output} of controls){
     input.value=g?.[key]||(key==='size'?8.2:6.2);output.textContent=g?.[key]?input.value+'%':'Auto';
   }
 }
 for(const [key,name,min,max] of [['size','Jogo',4,12],['dev','Estúdio',3,9]]){
   const l=el('label',name),input=el('input'),output=el('output');
   input.type='range';input.min=min;input.max=max;input.step=.1;
   input.oninput=()=>{edit()[key]=+input.value;output.textContent=input.value+'%';change();paint()};
   l.append(output,input);q('.studio-scales').append(l);controls.push({key,input,output});
 }
 q('[data-auto]').onclick=()=>{if(items[pos]){Object.assign(items[pos],{size:null,dev:null});change();render()}};
 q('[data-all]').onclick=()=>{
   const g=items[pos];if(!g)return;
   items.forEach(n=>{if(n){n.size=g.size;n.dev=g.dev}});change();render();
 };
 for(const [input,key] of [[titles,'title'],[studio,'studio']]){
   input.oninput=()=>{edit()[key]=input.value;change();paint();q('[data-remove]').disabled=false};
 }
 q('[data-remove]').onclick=()=>{
   if(confirm('Limpar esta posição do rascunho? A mudança só será salva ao salvar a categoria.')){
     items[pos]=null;change();render();
   }
 };
 async function choose(f){
   if(busy)return;
   busy=true;root.inert=true;
   try{
     const g=items[pos];
     const source=f||g.file?.original||g.file?.cover||await manage('original',{id:g.art});
     root.inert=false;
     await crop(source,f?null:g.crop,patch=>{Object.assign(edit(),patch);change();render()},cat===16);
   }catch(e){say(e.message.includes(' ')?e.message:explain(e),true)}
   finally{busy=false;root.inert=false}
 }
 file.onchange=()=>{const f=file.files[0];file.value='';if(f)choose(f)};
 q('.studio-drop').onclick=()=>file.click();drop(q('.studio-drop'));
 q('[data-recrop]').onclick=()=>choose();
 async function save(){
   if(busy)return false;
   if(!dirty)return true;
   for(const [i,g] of items.entries()){
     if(g&&(!g.title.trim()||(cat!==16&&!g.studio.trim())||!(g.art||g.file))){
       pos=i;render();say((cat===16?'Complete nome e foto da posição ':'Complete nome, desenvolvedora e imagem da posição ')+(i+1)+'.',true);return false;
     }
   }
   busy=true;root.inert=true;say('Salvando categoria…');
   try{
     for(const g of items){
       if(cat!==3||!g?.audioFile)continue;
       say('Enviando faixa de '+g.title+'…');
       const name=crypto.randomUUID()+'.mp3';
       await conta.soundtrack(name,g.audioFile);
       g.track=name;delete g.audioFile;
     }
     const next=await manage('save',{...state(),category:cat,items});
     items.forEach((g,i)=>{if(g?.file)cache.set(next.doc[cat][i].art,g.file.cover)});
     data=next;dirty=false;items=structuredClone(data.doc[cat]);render();menu();
     say(cat===16?'Produção salva na prévia privada.':'Categoria salva na prévia privada.');
     try{await update(next)}catch{say('Salvo. Atualize a página para conferir a prévia.',true)}
     return true;
   }catch(e){say(explain(e),true);return false}
   finally{busy=false;root.inert=false}
 }
 q('[data-save]').onclick=save;
 q('[data-preview]').onclick=async()=>{
   if(dirty&&!confirm('Salvar as alterações e ver a prévia?'))return;
   if(!await save())return;
   root.close();
   if(cat!==16){location.hash=sections[cat].route;return}
   const visit=()=>requestAnimationFrame(()=>document.querySelector('[data-target="hosts"]').click());
   if(location.hash==='#sobre')visit();
   else{window.addEventListener('hashchange',visit,{once:true});location.hash='sobre'}
 };
 q('[data-stream]').onclick=async()=>{
   const d=modal('Transmissão ao vivo','studio-stream');
   const status=el('p','Consultando o link…');status.role='status';
   const label=el('label','Link da transmissão');
   const input=el('input');input.type='url';input.maxLength=2048;
   input.placeholder='https://www.youtube.com/live/…';input.autocomplete='off';
   label.append(input);
   const controls=el('div',null,'studio-row');
   let current='',loading=true;
   function address(){
     try{
       const url=new URL(input.value.trim());
       if(url.protocol==='https:'&&url.hostname.includes('.')&&!url.username&&!url.password&&url.href.length<=2048)return url.href;
     }catch{}
     status.textContent='Confira o endereço. Use um link público que comece com https://.';
     input.focus();return null;
   }
   const test=button('Testar link ↗',()=>{
     const url=address();if(url)window.open(url,'_blank','noopener,noreferrer');
   });
   const publish=button('Publicar link',()=>{const url=address();if(url)saveLink(url)},'studio-primary');
   const remove=button('Remover link',()=>saveLink(''));
   function render(){
     input.disabled=loading;
     publish.disabled=test.disabled=loading||!input.value.trim();
     remove.hidden=!current;remove.disabled=loading;
     publish.textContent=current?'Atualizar link':'Publicar link';
   }
   input.oninput=()=>{render();status.textContent=current?'O link público só muda após a confirmação.':'Nenhum link publicado.'};
   async function saveLink(url){
     if(loading||!confirm(url?'Publicar este link no botão ASSISTIR para todos?\n\n'+url:'Remover o link público e voltar a mostrar o aviso em ASSISTIR?'))return;
     loading=true;render();d.inert=true;d.oncancel=e=>e.preventDefault();
     status.textContent='Salvando…';
     try{
       await conta.request('stream',{new_url:url,previous_url:current});
       current=input.value=url;setStream(url);
       status.textContent=url?'Link publicado. ASSISTIR abre a transmissão em outra aba.':'Link removido. ASSISTIR voltou a mostrar o aviso.';
     }catch(e){
       status.textContent=e.message==='stale_link'?'O link mudou em outra aba. Feche e reabra Transmissão.':
         e.message==='invalid_link'?'Endereço inválido. Confira o link da transmissão.':explain(e);
     }finally{loading=false;render();d.inert=false;d.oncancel=null}
   }
   controls.append(test,remove,publish);
   d.append(el('p','Use o link para o público assistir. Nunca cole a chave de transmissão do OBS.'),label,
     el('p','A publicação altera apenas o botão ASSISTIR da página inicial. A votação e os nomeados continuam como estão.'),controls,status);
   render();d.showModal();
   try{
     current=input.value=await readStream();
     loading=false;render();
     status.textContent=current?'O link acima está público.':'Sem link público. ASSISTIR exibe o aviso de disponibilidade.';
     input.focus();
   }catch{status.textContent='Não foi possível consultar o link. Feche e reabra Transmissão.'}
 };
 q('[data-results]').onclick=async()=>{
   const d=modal('Apuração oficial'),list=el('div',null,'studio-report');
   d.append(list);d.showModal();
   try{
     const {doc,counts}=await manage('results');
     if(!Object.keys(doc).length)list.textContent='Nenhuma edição publicada.';
     awards2027.forEach(({name},i)=>{
       const games=(doc[i]||[]).filter(Boolean);
       if(!games.length)return;
       list.append(el('h3',name));
       games.sort((a,b)=>(counts[b.id]||0)-(counts[a.id]||0)).forEach(g=>{
         const row=el('p',g.title);row.append(el('b',String(counts[g.id]||0)));list.append(row);
       });
     });
   }catch(e){list.textContent=explain(e)}
 };
 q('[data-release]').onclick=()=>{
   if(dirty){say('Salve ou desfaça as alterações antes de publicar.',true);return}
   const d=modal('Publicação e votação','studio-release');
   const sizes=awards2027.map((_,i)=>(data.doc[i]||[]).filter(Boolean).length);
   const total=sizes.reduce((a,b)=>a+b,0);
   const summary=total+' de 80 jogos · '+sizes.filter(n=>n===5).length+' de 16 categorias completas · '+(data.doc[16]||[]).filter(Boolean).length+'/2 na produção';
   const note=el('p',summary,'studio-summary');
   const message=el('p');message.role='alert';
   const warning=total<80?'As '+(80-total)+' posições vazias continuarão como “A ser anunciado”, sem voto.':'Todas as posições estão preenchidas.';
   d.append(note,el('p',warning),el('p','A versão salva ficará visível para todos. Só quem entrar pelo Discord poderá votar. Votos de teste ficam de fora. Os votos oficiais já registrados serão mantidos.'));
   if(total<80){
     const details=el('details');details.append(el('summary','Ver categorias incompletas'));
     sizes.forEach((n,i)=>{if(n<5)details.append(el('p',awards2027[i].name+' · '+n+'/5'))});
     d.append(details);
   }
   const guard=el('div',null,'studio-guard');
   const publish=button('Publicar e abrir votação',arm,'studio-primary');
   const glass=button('Abrir proteção',()=>{
     guard.classList.add('unlocked');glass.disabled=true;glass.tabIndex=-1;
     setTimeout(()=>{if(d.open){publish.disabled=false;publish.focus()}},650);
   },'studio-glass');
   publish.disabled=true;
   guard.append(publish,glass);
   const close=button('Encerrar votação',async()=>{
     if(!confirm('Encerrar a votação agora? Os jogos e os votos serão mantidos.'))return;
     await execute('close',{});
   });
   close.hidden=!data.opened;
   const row=el('div',null,'studio-row');
   row.append(button('Voltar',()=>d.close()),close);
   d.append(guard,message,row);
   d.showModal();
   function lock(){
     guard.classList.remove('unlocked');glass.disabled=false;glass.tabIndex=0;publish.disabled=true;
   }
   async function arm(){
     publish.disabled=true;close.disabled=true;
     try{
       const token=await manage('arm',state());
       if(!d.open)return;
       const confirmBox=modal('Publicar e abrir a votação?','studio-confirm');
       const actions=el('div',null,'studio-row');
       const back=button('Cancelar',()=>confirmBox.close());
       const yes=button('Sim, publicar e abrir',()=>{
         confirmBox.close();execute('publish',{token,confirm:'PUBLICAR'});
       },'studio-primary');
       back.autofocus=true;
       actions.append(back,yes);
       confirmBox.append(el('strong',summary),el('p',warning),el('p','Tem certeza? Esta ação substitui os cartões públicos pela prévia salva e libera os votos oficiais imediatamente.'),actions);
       confirmBox.showModal();
     }catch(e){message.textContent=explain(e)}
     finally{lock();close.disabled=false}
   }
   async function execute(op,extra){
     d.inert=true;busy=true;message.textContent='Atualizando…';
     d.oncancel=e=>e.preventDefault();
     try{
       data=await manage(op,{...state(),...extra});menu();d.close();
       say(op==='close'?'Votação encerrada.':'Nomeados publicados. Votação aberta.');
     }catch(e){message.textContent=explain(e)+' Confira o estado antes de repetir.'}
     finally{busy=false;d.inert=false;d.oncancel=null}
   }
 };
 if(new URLSearchParams(location.search).get('editor')==='1')show();
}
