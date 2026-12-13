(async()=>{
 if(!['teste','apuracao'].includes(conta.mode))return;
 const report=conta.mode==='apuracao';
 const node=(tag,txt,cls)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;if(cls)el.className=cls;return el};
 const link=(txt,href)=>{const a=node('a',txt);a.href=href;return a};
 const box=node('div','', 'trial');
 const status=node('span','Carregando…');status.role='status';
 box.append(node('b',report?'Apuração de teste':'Votação de teste'),status,link('Sair do teste','./#nomeados'));
 if(report){
   document.title='Apuração de teste | The Axuléia Awards';
   document.body.replaceChildren(document.querySelector('.site-header'),box);
   document.querySelectorAll('.navbar a').forEach(a=>a.setAttribute('href','./'+a.getAttribute('href')));
 }else{
   document.querySelector('.site-header').before(box);
   document.querySelector('.category-stage p').textContent='Escolha uma opção de teste · Sem efeito na premiação';
 }
 const request=data=>conta.request(conta.mode,data);
 function fail(err){
   if(err.message==='401'){
     const login=node('button',conta.configured?'Entrar com Discord':'Abrir teste anterior','watch-button');
     login.onclick=()=>conta.login().catch(()=>{status.textContent='Falha ao iniciar a sessão.'});
     status.replaceChildren(login);
     if(!report)document.querySelector('.category-stage p').textContent=conta.configured?'Entre para votar · Simulação':'Teste disponível na versão anterior com login do ChatGPT';
   }else status.textContent=err.message==='403'?'Acesso restrito ao host.':'Não foi possível confirmar os dados. Recarregue para conferir.';
 }
 const label=n=>'Opção '+String.fromCharCode(64+n);
 function results(data){
   const totals=awards2027.map(()=>[0,0,0,0,0]);
   for(const {category,choice,total} of data.totals)totals[category][choice-1]=total;
   const rows=[['Categoria',...totals[0].map((_,i)=>label(i+1)),'Total']];
   totals.forEach((votes,i)=>rows.push([awards2027[i].name,...votes,votes.reduce((a,b)=>a+b,0)]));
   const root=node('main','','results');
   root.append(node('h1','Votos de teste'),node('p','Somente o host tem acesso. Cada coluna corresponde a uma opção fictícia.'));
   const table=node('table');
   for(const [i,row] of rows.entries()){
     const tr=table.insertRow();
     row.forEach((v,j)=>tr.append(node(i&&j?'td':'th',String(v))));
   }
   const scroll=node('div');scroll.append(table);root.append(scroll);
   document.body.append(root);
   const csv=link('Baixar CSV',URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})));
   csv.download='TAA-teste.csv';
   status.textContent=rows.slice(1).reduce((n,row)=>n+row.at(-1),0)+' votos';
   box.append(link('Atualizar','./?modo=apuracao'),csv,link('Votar','./?modo=teste'));
 }
 let data;
 try{data=await request()}catch(err){fail(err);return}
 if(report){results(data);return}
 const cards=[...document.querySelectorAll('.candidate-list li')];
 const count=document.querySelector('.vote-count span');
 const dialog=node('dialog','','confirm-trial');
 const info=node('div','','vote-info');
 const question=node('p','','vote-question');
 const heading=node('h2');
 const preview=node('div','','vote-preview');
 const actions=node('div','','nominee-actions');
 const cancel=node('button','','watch-button secondary-action'),confirm=node('button','','watch-button');
 confirm.append(node('span','Confirmar','nav-label'));
 cancel.append(node('span','Cancelar','nav-label'));
 cancel.autofocus=true;
 actions.append(confirm,cancel);
 info.append(question,heading);
 question.id='vote-action';heading.id='vote-award';preview.id='vote-game';
 dialog.setAttribute('aria-labelledby','vote-action vote-award vote-game');
 const mark=node('div','','vote-mark');
 mark.setAttribute('aria-hidden','true');
 const sky=node('div','','vote-stars');
 sky.setAttribute('aria-hidden','true');
 for(let i=1;i<=32;i++){
   const dot=node('i');
   dot.style.cssText='left:'+((i*73+i*i*7)%97+1)+'%;top:'+((i*31+i*i*3)%97+1)+'%;opacity:'+(0.12+i%5*.055);
   sky.append(dot);
 }
 dialog.append(sky,info,preview,actions,mark);
 document.body.append(dialog);
 let pending=null,busy=false;
 cancel.onclick=()=>dialog.close();
 function draw(){
   count.textContent=data.votes.length+'/16';
   const pick=data.votes.find(v=>v.category===lastAward)?.choice;
   [...directory.children].forEach((tile,i)=>{
     const done=data.votes.some(v=>v.category===i);
     tile.classList.toggle('voted',done);
     const badge=tile.querySelector('.voted-badge');
     if(done&&!badge)tile.append(node('small','Votado','voted-badge'));
     if(!done)badge?.remove();
   });
   cards.forEach((card,i)=>{
     const selected=pick===i+1;
     card.classList.toggle('picked',selected);
     card.classList.toggle('unchosen',!!pick&&!selected);
     const credit=card.querySelector('.nominee-credit');
     credit.querySelector('strong').textContent=label(i+1);
     credit.querySelector('span').textContent=selected?'Retirar':pick?'Trocar voto':'Votar';
     const button=card.querySelector('button');
     button.disabled=busy;button.setAttribute('aria-pressed',String(selected));
     button.setAttribute('aria-label',(selected?'Retirar voto da ':'Votar na ')+label(i+1));
   });
 }
 cards.forEach((card,i)=>{
   const btn=node('button','','ballot-button');card.append(btn);
   const surface=card.querySelector('.asset-surface');
   const developer=surface.querySelector('.nominee-credit span').textContent;
   btn.onclick=()=>{
     if(busy||lastAward<0)return;
     const previous=data.votes.find(v=>v.category===lastAward)?.choice;
     const choice=previous===i+1?0:i+1;
     pending={category:lastAward,choice};
     question.textContent=choice?(previous?'Trocar voto?':'Confirmar voto?'):'Retirar voto?';
     heading.replaceChildren(directory.children[lastAward].querySelector('div').cloneNode(true));
     const copy=surface.cloneNode(true);
     copy.querySelector('.nominee-credit span').textContent=copy.querySelector('.pending')?'Estúdio '+String.fromCharCode(65+i):developer;
     preview.replaceChildren(copy);
     dialog.showModal();
   };
 });
 confirm.onclick=async()=>{
   if(!pending||busy)return;
   const vote=pending;pending=null;dialog.close();busy=true;draw();status.textContent='Salvando…';
   try{data=await request(vote);status.textContent=vote.choice?'Voto de teste salvo.':'Voto retirado.'}
   catch(err){fail(err)}finally{busy=false;draw()}
 };
 status.textContent='Os votos não contam para a edição oficial.';
 window.addEventListener('hashchange',()=>{dialog.close();draw()});
 draw();
})();
