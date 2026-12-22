(()=>{
 const options=[
   {name:'Cobre',base:'#62371f',ink:'#ffb575'},
   {name:'Ciano',base:'#074351',ink:'#7fe1ed'},
   {name:'Violeta',base:'#392954',ink:'#ceb2ff'},
   {name:'Verde',base:'#124638',ink:'#7ce6b6'},
   {name:'Rosa',base:'#612439',ink:'#ffa6be'},
   ...['Geralt','Ciri','Cavaleiro','Hornet','Retrato em vermelho','Leon','Astarion','Devorador de intelecto','Cavaleiro de armadura','Artorias','Homem-Aranha','Gato','Boneco de madeira','May','Retrato em contraluz','Arthur Morgan','Link','Kratos','Ellie','Doom Slayer','Master Chief'].map((name,i)=>({name,image:'./avatars/'+(i+5)+'.webp'}))
 ];
 const account=document.querySelector('#account'),icon=account.querySelector('i'),chart=document.querySelector('.profile-chart');
 const panel=document.createElement('dialog');
 panel.className='profile-sheet';panel.setAttribute('aria-labelledby','profile-heading');
 panel.innerHTML='<h2 id="profile-heading">Conta Axuléia</h2><p role="status"></p><div class="options" role="group" aria-label="Escolha um avatar" hidden></div><a class="watch-button login" target="_top">Entrar com Discord</a><button class="watch-button save" hidden>Salvar</button><div class="profile-links" hidden><a class="edit-link" hidden href="./?modo=previa&amp;editor=1#categorias">Editar nomeados</a><a class="draft-link" hidden href="./?modo=previa#categorias">Prévia e votação</a><a class="past-results" hidden href="./?modo=apuracao">Apuração anterior</a><a target="_top" class="logout" href="./">Sair da conta</a></div>';
 document.body.append(panel);
 const get=s=>panel.querySelector(s);
 const msg=get('p'),grid=get('.options'),save=get('.save'),login=get('.login');
 function paint(el,opt){
   el.style.setProperty('--base',opt.base||'#081519');el.style.setProperty('--ink',opt.ink||'#fff');
   el.classList.toggle('photo',!!opt.image);
   el.style.backgroundImage=opt.image?'url("'+opt.image+'")':'';
 }
 let selected=0,profile=null;
 function select(i){
   grid.children[selected]?.firstElementChild?.getAnimations?.().forEach(a=>a.cancel());
   selected=i;
   [...grid.children].forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)));
 }
 options.forEach((option,i)=>{
   const btn=document.createElement('button');
   btn.className='avatar-option';btn.title=option.name;btn.setAttribute('aria-label',option.name);
   const face=document.createElement('span');
   face.className='portrait';
   paint(face,option);
   btn.append(face);
   btn.onclick=()=>{
     select(i);
     if(!face.animate || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
     face.animate([
       {transform:'perspective(400px) rotateY(0deg)'},
       {transform:'perspective(400px) rotateY(180deg) scale(.9)',offset:.4},
       {transform:'perspective(400px) rotateY(360deg)'}
     ],{duration:680,easing:'cubic-bezier(.3,.05,.15,1)'});
   };
   grid.append(btn);
 });
 function render(){
   const connected=!!profile;
   account.querySelector('span').hidden=connected;
   account.setAttribute('aria-label',connected?'Minha conta Axuléia':'Entrar na conta Axuléia');
   account.title=account.getAttribute('aria-label');
   chart.hidden=!profile?.host;
   get(".edit-link").hidden=get(".draft-link").hidden=get('.past-results').hidden=!profile?.host;
   if(conta.mode==='previa'){
     chart.classList.add('active-preview');
     chart.href='./'+(location.hash||'#categorias');
     chart.title='Prévia privada · Sair da votação de teste';
     chart.setAttribute('aria-label',chart.title);
     get('.draft-link').textContent='Sair da prévia';
     get('.draft-link').href=chart.href;
   }
   grid.hidden=save.hidden=get('.profile-links').hidden=!connected;
   login.hidden=connected;
   icon.removeAttribute('style');icon.classList.remove('photo');
   if(!connected){
     msg.textContent='Entre para escolher seu avatar.';
     login.href='#';
     login.textContent='Entrar com Discord';
     if(!conta.configured){
       msg.textContent='O login com Discord ainda está em preparação. A votação de teste continua disponível na versão anterior com acesso pelo ChatGPT.';
       login.textContent='Abrir teste anterior';
     }
     return;
   }
   if(profile.avatar!==null)paint(icon,options[profile.avatar]);
   select(profile.avatar??0);
   msg.textContent=profile.avatar===null?'Escolha um avatar para criar seu perfil.':'Escolha seu avatar.';
   save.textContent=profile.avatar===null?'Criar perfil':'Salvar avatar';
 }
 function showProfile(){
   render();
   panel.showModal();
 }
 account.onclick=showProfile;
 decoratePanel(panel,()=>panel.close());
 panel.addEventListener('click',e=>{if(e.target===panel){
   const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close();
 }});
 save.onclick=async()=>{
   save.disabled=true;
   try{
     profile=await conta.request('perfil',selected);render();panel.close();
   }catch(err){if(err.message==='401'){profile=null;render()}else msg.textContent='Não foi possível salvar. Tente novamente.'}finally{save.disabled=false}
 };
 login.onclick=async e=>{e.preventDefault();try{await conta.login()}catch{msg.textContent='Falha ao iniciar o login. Tente novamente.'}};
 get('.logout').onclick=async e=>{e.preventDefault();try{await conta.logout()}catch{msg.textContent='Não foi possível sair. Tente novamente.'}};
 async function load(){
   try{profile=await conta.request('perfil')}catch{profile=null}
   render();
   if(profile&&profile.avatar===null&&!panel.open)showProfile();
 }
 window.addEventListener('hashchange',()=>{
   if(conta.mode==='previa')chart.href=get('.draft-link').href='./'+location.hash;
 });
 load();
 window.addEventListener('pageshow',e=>{if(e.persisted)load()});
})();
