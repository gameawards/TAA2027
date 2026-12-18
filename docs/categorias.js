const awards2027 = [
  'Jogo do Ano','Melhor Gameplay','Melhor Direção de Arte','Melhor Trilha Sonora',
  'Melhor Design de Áudio','Melhor Jogo Coop','Melhor Multiplayer','Melhor Jogo de Ação',
  'Melhor RPG','Melhor Narrativa','Melhor Jogo Indie','Melhor Roguelike',
  'Inovação','Melhor Game Design','Melhor Expansão','Pior Jogo do Ano'
].map(name=>({name,route:'nomeados/'+name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-')}));
const directory=document.querySelector('.category-grid');
const stage=document.querySelector('.category-stage');
const categoryTitle=stage.querySelector('h1');
const categoryNav=document.querySelector('.category-nav');
for(const award of awards2027){
  const link=document.createElement('a');
  link.href='#'+award.route;
  const split=award.name.match(/^(Jogo do|Pior Jogo|Melhor Direção|Melhor Design|Melhor Trilha|Melhor Jogo de|Melhor) (.+)$/);
  const top=document.createElement('strong');
  top.textContent=split?split[1]:award.name;
  const label=document.createElement('div');
  label.append(top);
  if(split){
    const bottom=document.createElement('span');
    bottom.textContent=split[2];
    label.append(' ',bottom);
  }
  link.append(label);
  directory.append(link);
}
function setGold(heading,text){
  const grain=document.createElement('span');
  grain.className='gold-grain';
  grain.textContent=text;
  heading.replaceChildren(grain);
}
const directoryTitle=document.querySelector('.category-directory h1');
directoryTitle.dataset.gleam=directoryTitle.textContent;
setGold(directoryTitle,directoryTitle.textContent);
let lastAward=-1;
function changeAward(index){
  const previous=lastAward;
  lastAward=index;
  if(index<0)return;
  const award=awards2027[index], count=awards2027.length;
  categoryNav.firstElementChild.href='#'+awards2027[(index+count-1)%count].route;
  categoryNav.lastElementChild.href='#'+awards2027[(index+1)%count].route;
  setGold(categoryTitle,award.name);
  if(index===0)categoryTitle.dataset.gleam=award.name;
  else delete categoryTitle.dataset.gleam;
  stage.getAnimations().forEach(a=>a.cancel());
  if(previous<0||previous===index||motionPreference.matches)return;
  const direction=(previous+1)%count===index?1:-1;
  stage.animate([
    {transform:'translateX('+direction*24+'vw)',filter:'blur(12px)',opacity:0},
    {transform:'translateX(0)',filter:'blur(0)',opacity:1}
  ],{duration:270,easing:'cubic-bezier(.18,.68,.28,1)'});
}

// R2 distributes horizontal position and initial progress across a plane.
// Small, repeatable offsets break up the lattice without a startup burst.
function lightPath(index,duration,innerPage){
  const n=index+1;
  const x=(.5+n*.754877666+.034*Math.sin(n*43.17))%1;
  const progress=(.5+n*.569840291+.038*Math.sin(n*71.43))%1;
  // Cover the full horizontal travel, even on portrait screens.
  const start=innerPage ? `calc(${100*x}% - ${49*(1-x)}cqh)` : (-26+x*122)+'%';
  return `--x:${start};--time:${duration}s;--delay:${-progress*duration}s`;
}
const categoryLights=document.querySelector('.category-lights');
for(let n=0;n<60;n++){
  const light=document.createElement('i');
  const speed=13+(n%7)*1.1;
  light.style.cssText = lightPath(n,speed,true)
    + ';--len:'+Math.round((48+n%5*13)*1.1)+'px;color:'+(n%3?'#72d8ee':'#ec9147');
  categoryLights.append(light);
}

function revealAwards(route){
  revealObserver?.disconnect();
  if(motionPreference.matches)return;
  function fade(el,delay,duration){
    el.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],
      {duration,delay,easing:'cubic-bezier(.2,.65,.25,1)',fill:'backwards'});
  }
  if(route==='categorias'){
    fade(directoryTitle,0,425);
    [...directory.children].forEach((tile,i)=>fade(tile,65+i*38,300));
  }else{
    fade(categoryNav,0,330);
    fade(stage,80,560);
  }
}
