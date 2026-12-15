(async()=>{
 if(conta.mode!=='apuracao')return;

 const node=(tag,txt,cls)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;if(cls)el.className=cls;return el};
 const link=(txt,href)=>{const a=node('a',txt);a.href=href;return a};
 const box=node('div','', 'trial');
 const status=node('span','Carregando…');status.role='status';
 box.append(node('b','Apuração anterior'),status,link('Sair do teste','./#nomeados'));
 {
   document.title='Apuração de teste | The Axuléia Awards';
   document.body.replaceChildren(document.querySelector('.site-header'),box);
   document.querySelectorAll('.navbar a').forEach(a=>a.setAttribute('href','./'+a.getAttribute('href')));
 }
 const request=data=>conta.request(conta.mode,data);
 function fail(err){
   if(err.message==='401'){
     const login=node('button',conta.configured?'Entrar com Discord':'Abrir teste anterior','watch-button');
     login.onclick=()=>conta.login().catch(()=>{status.textContent='Falha ao iniciar a sessão.'});
     status.replaceChildren(login);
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
   box.append(link('Atualizar','./?modo=apuracao'),csv,link('Prévia e votação','./?modo=previa#categorias'));
 }
 let data;
 try{data=await request()}catch(err){fail(err);return}
 {results(data);return}
})();
