document.addEventListener("mari-ready",()=>{
(() => {
'use strict';
const links=[
 ['home','Главная','M3 11 12 3 21 11 M5 10v11h5v-7h4v7h5V10'],
 ['reading','Сейчас читаю','M6 3h12v18l-6-4-6 4z'],
 ['books','Все книги','M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1zM12 6v15','archive'],
 ['books','Прочитано','M3 12l6 6L21 5','read'],
 ['books','Хочу прочитать','M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z','want'],
 ['books','Отложенные','M7 5h3v14H7zM14 5h3v14h-3z','paused'],
 ['books','Любимые','M12 21S2 14 2 8a5.4 5.4 0 0 1 10-2 5.4 5.4 0 0 1 10 2q0 6-10 13z','favorite'],
 ['books','На руках','M3 8h18l-2 13H5zM8 10V6a4 4 0 0 1 8 0v4','borrowed'],
 ['worlds','Книжные миры','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18'],
 ['cycles','Циклы','M4 4h4v16H4zM11 4v16M15 5l5 14'],
 ['notes','Впечатления','M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4M13 21h8'],
 ['tracker','Календарь','M3 5h18v16H3zM7 3v5M17 3v5M3 11h18M8 16h2'],
 ['archive','Книжный год','M4 3v18h16V3zM8 3v18M12 8h5'],
 ['home','Статистика','M4 20v-6h3v6zM11 20V4h3v16zM18 20V9h3v11z','','statistics'],
 ['sky','Книжное небо','M9 3Q9 12 18 12 9 12 9 21 9 12 1 12 9 12 9 3M18 2v6m-3-3h6'],
 ['data','Мои данные','M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0']
];
const css=document.createElement('style');
css.textContent=`
#mn-panel,#mn-drawer{box-sizing:border-box;color:#f5e5cd;background:radial-gradient(ellipse at top left,#423041,transparent 58%),linear-gradient(160deg,#201c30,#151625 75%,#2d2031);border:0;border-right:1px solid #dcb57850}
#mn-panel{position:fixed;inset:0 auto 0 0;width:218px;z-index:155;overflow:auto;scrollbar-width:thin;scrollbar-color:#916b51 transparent;padding:12px 10px 24px}
#mn-panel header{display:flex;align-items:center;gap:11px;padding:8px 8px 16px;font:19px Georgia,serif;color:#f2d6a5}
#mn-panel header b{font:20px Georgia;border:1px solid #dcb57888;border-radius:50%;width:32px;text-align:center;line-height:32px}
#mn-panel header button{display:none;margin-left:auto;color:inherit;background:none;border:0;font:26px Georgia;cursor:pointer}
#mn-panel a{display:flex;align-items:center;gap:10px;min-height:clamp(34px,4.9vh,46px);padding:0 10px;border-radius:10px;text-decoration:none;color:#eddfd7;font:14px/1.2 system-ui}
#mn-panel a:is(:hover,:focus-visible,[aria-current]){background:#e2af6630;color:#ffe1a3;box-shadow:inset 2px 0 #e7bc78}
#mn-panel svg{width:18px;height:18px;flex:none;color:#d9b786}
#mn-panel small{margin-left:auto;color:#ddc39f;font:12px system-ui}
#mn-panel hr{border:0;height:1px;background:linear-gradient(90deg,transparent,#ddbb8766,transparent);margin:9px 0}
#mn-drawer{padding:0;margin:0;width:min(295px,89vw);height:100dvh;max-height:none;max-width:none}
#mn-drawer::backdrop{background:#090914aa;backdrop-filter:blur(3px)}
#mn-drawer #mn-panel{position:static;width:100%;height:100%;padding-top:max(env(safe-area-inset-top),12px)}
#mn-drawer #mn-panel a{min-height:44px;font-size:16px}
#mn-drawer #mn-panel header button{display:block;width:40px;height:40px}
body:has(#mn-drawer[open]){overflow:hidden!important}
@media(min-width:1000px){
html body{padding-left:218px!important}
html body nav.floating-dock,html body #search-area #top-menu-trigger,html body #notes-menu-trigger{display:none!important}
}
@media(min-width:1000px) and (max-width:1199px){
html body{padding-left:66px!important}
#mn-panel{width:66px}
#mn-panel span,#mn-panel small{display:none}
#mn-panel a{justify-content:center}
}
#tracker .mn-week,.mn-fields{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center}
#tracker .mn-week>*{min-width:0;padding:7px 0}
#tracker button,.mn-log button,.mn-fields :is(input,select){border-radius:11px;border:1px solid #dbb78355;background:#211e30;color:#f8eaca;padding:10px;font:inherit;max-width:100%;box-sizing:border-box}
#tracker button,.mn-log button{cursor:pointer;min-height:40px}
#tracker button:disabled{opacity:.42;cursor:default}
#tracker button[data-filled],.mn-log button[type=submit]{background:#704052;color:#ffdf9f}
#tracker button[aria-pressed=true],#tracker button:hover,.mn-log button:hover{border-color:#ffdc94;box-shadow:inset 0 0 0 1px #ffdc94}
#tracker .mn-head{display:flex;align-items:center;justify-content:space-between;margin:16px 0}
#tracker .mn-head strong{text-transform:capitalize}
#tracker .mn-entry{display:block;width:100%;margin-top:8px;text-align:left;overflow-wrap:anywhere}
.mn-fields{grid-template-columns:repeat(auto-fit,minmax(min(126px,100%),1fr));text-align:left;margin:12px 0;color:#ead6b6;font-size:14px}
.mn-fields :is(input,select){display:block;width:100%;min-width:0;margin-top:5px;color-scheme:dark}
.mn-log summary{cursor:pointer;color:#f4d197}
.mn-log progress{width:100%;accent-color:#e4b979}
`;
document.head.append(css);
const panel=document.createElement('nav'), drawer=document.createElement('dialog');
panel.id='mn-panel';panel.setAttribute('aria-label','Разделы библиотеки');
drawer.id='mn-drawer';drawer.setAttribute('aria-label','Меню библиотеки');
document.body.append(drawer);
panel.innerHTML='<header><b>М</b><span>Библиотека</span><button aria-label="Закрыть меню">×</button></header>'+links.map(([page,label,path,shelf,anchor],i)=>
 ([2,8,10,15].includes(i)?'<hr>':'')+'<a title="'+label+'" aria-label="'+label+'" href="'+(page==='notes'?'impressions.html':'index.html?page='+page+(shelf?'#shelf-'+shelf:anchor?'#'+anchor:''))+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg><span>'+label+'</span><small></small></a>').join('');
const media=matchMedia('(min-width:1000px)');
function layout(){drawer.close();(media.matches?document.body:drawer).append(panel)}
media.addEventListener('change',layout);layout();
const trigger='#top-menu-trigger,#notes-menu-trigger,.dock-menu,[data-action="open-menu"],[data-imp-open-menu]';
window.addEventListener('click',e=>{
 if(e.target.closest(trigger)){
  e.preventDefault();e.stopImmediatePropagation();
  if(!media.matches)drawer.showModal();
 }
},true);
drawer.onclick=e=>{if(e.target===drawer&&e.clientX>=drawer.getBoundingClientRect().right)drawer.close()};
panel.onclick=e=>{
 const a=e.target.closest('a');
 if(e.target.closest('button'))drawer.close();
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
 drawer.close();
 if(window.mariNav.go&&a.pathname.endsWith('/index.html')){
  e.preventDefault();window.mariNav.go(new URL(a).searchParams.get('page'),a.hash.slice(1));
 }
};
window.mariNav={update(books,page,filter){
 const personal=books.filter(b=>!b.textbook);
 panel.querySelectorAll('a').forEach((a,i)=>{
  const [p,label,,s,anchor]=links[i],key=s||(p==='reading'?'reading':'');
  const count=!key||!books.length?'':key==='archive'?books.length:personal.filter(b=>key==='favorite'?b.favorite:key==='borrowed'?b.loan&&!b.loan.returnedAt:b.status===key).length;
  a.querySelector('small').textContent=count;
  a.title=label+(count!==''?' · '+count:'');
  if((page===p||(page==='diary'&&p==='notes'))&&(p==='books'?s===(links.some(l=>l[3]===filter)?filter:'archive'):p==='home'?!!anchor===(location.hash==='#statistics'):true))a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current');
 });
}};
function init(){
 document.querySelectorAll(trigger).forEach(b=>{b.setAttribute('aria-controls',drawer.id);b.setAttribute('aria-haspopup','dialog')});
 if(!window.mariNav.go){
  let books=[];try{books=JSON.parse(window.mariStore.getItem('mari_between_pages_real_416_v1')||'[]')}catch{}
  window.mariNav.update(Array.isArray(books)?books:[],'notes');
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
},{once:true});