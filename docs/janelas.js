const decoratePanel=(()=>{
 const logo=document.querySelector('.site-footer .footer-signature').cloneNode(true);
 logo.classList.add('panel-logo');
 logo.setAttribute('aria-hidden','true');
 const sky=document.createElement('div');
 sky.className='vote-stars';
 sky.setAttribute('aria-hidden','true');
 for(let i=1;i<=50;i++){
   const dot=document.createElement('i');
   dot.style.cssText='left:'+((i*73+i*i*7)%97+1)+'%;top:'+((i*31+i*i*3)%97+1)+'%;opacity:'+(0.12+i%5*.055);
   sky.append(dot);
 }
 document.querySelector('#edicao-2026').prepend(sky.cloneNode(true));
 // Keep the edition page's own rings separate from the dialogs.
 for(let n=0;n<4;n++) sky.append(document.createElement('span'));
 return (panel,close)=>{
   panel.classList.add('award-panel');
   const x=document.createElement('button');
   x.type='button';
   x.className='panel-close';
   x.setAttribute('aria-label','Fechar');
   x.textContent='×';
   x.onclick=close;
   panel.append(sky.cloneNode(true),logo.cloneNode(true),x);
 };
})();
for(const note of document.querySelectorAll('.nav-note[popover]')){
 const button=note.querySelector('button');
 button.className='watch-button';
 if(!note.querySelector('h2')){
   const title=document.createElement('h2');
   title.textContent=note.id==='live-info'?'Onde assistir':'Votação de 2027';
   note.prepend(title);
 }
 decoratePanel(note,()=>note.hidePopover());
}
