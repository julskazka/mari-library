// The site contains no password, activation key or plain-text catalogue.
(() => {
'use strict';
const vault='mari.locked.v1', jump='mari.transfer.v1', legacy='mari_between_pages_real_416_v1', worlds='mari_custom_worlds_v1';
const enc=new TextEncoder(),dec=new TextDecoder();
function encode(bytes){
 let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const random=n=>crypto.getRandomValues(new Uint8Array(n));
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,256));
}
const aes=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
async function seal(data,key,salt){
 const iv=random(12);
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(data));
 return JSON.stringify({format:'mari-locked-1',salt,iv:encode(iv),data:encode(new Uint8Array(bytes))});
}
async function open(box,key){
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(box.iv)},key,decode(box.data));
 const doc=JSON.parse(dec.decode(bytes));
 if(!Array.isArray(doc.books)||!Array.isArray(doc.customWorlds))throw Error();
 return doc;
}
function merge(seed,old,custom){
 if(!Array.isArray(old)||!Array.isArray(custom))throw Error();
 const ids=new Set(old.map(x=>x.id));
 // Existing edits and deleted titles are respected. Only add the four new records.
 const added=seed.books.filter(x=>x.sourceRow>=432&&!ids.has(x.id)&&!old.some(y=>y.title===x.title&&y.author===x.author));
 return {books:[...old,...added],customWorlds:custom};
}
function saveFile(text){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
 a.download='Mari-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
const gate=document.createElement('dialog');
gate.id='mari-door';
gate.innerHTML=`<form><p class="md-kicker">Библиотека Мари</p><h1>Между страницами</h1>
<p id="md-info"></p><label id="md-file">Файл-ключ или зашифрованный архив<input type="file" accept=".json,application/json"></label>
<input autocomplete="username" type="text" value="Мари" hidden>
<label id="md-prompt"><span>Пароль</span><input type="password" required autocomplete="current-password"></label>
<label id="md-repeat">Повтори пароль<input type="password" autocomplete="new-password"></label>
<label id="md-remember"><input type="checkbox"> Запомнить на этом устройстве до выхода</label>
<button type="submit">Открыть библиотеку</button>
<p role="alert"></p></form>`;
const css=document.createElement('style');
css.textContent=`
html.mari-closed body>*:not(#mari-door){display:none!important}
html.mari-closed{overflow:hidden;background:#151523}
#mari-door{padding:18px;border:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;margin:0;background:linear-gradient(90deg,#100f20cc,#23172655),url("assets/hero-library-0397865d9c39.webp") center/cover,#211927;color:#f8e6d3;overflow:auto}
#mari-door[open]{display:flex}
#mari-door form{box-sizing:border-box;margin:auto;width:min(438px,100%);background:linear-gradient(135deg,#35263bf7,#151e31f7);border:1px solid #dcb58080;box-shadow:0 18px 72px #090712ad;border-radius:26px;padding:clamp(20px,4vw,36px);font:15px/1.5 system-ui;color:#eee0d5}
#mari-door h1{font:normal clamp(27px,5vw,39px)/1.1 Georgia,serif;color:#ffebcd;margin:10px 0 18px}
#mari-door p{font:inherit;margin:10px 0;color:#e3d3cc}
#mari-door .md-kicker{font:12px system-ui;letter-spacing:2px;color:#edc590;text-transform:uppercase}
#mari-door label{display:block;margin:14px 0;color:#efd1ac;font:14px system-ui}
#mari-door [hidden]{display:none!important}
#mari-door input:not([type=checkbox]),#mari-door button{box-sizing:border-box;display:block;padding:13px;width:100%;min-width:0;margin-top:8px;border:1px solid #ddbc8b88;border-radius:12px;background:#141627;color:#fff4e8;font-size:16px}
#mari-door input[type=file]{font-size:13px}
#mari-door input::file-selector-button{border:0;border-radius:6px;padding:8px;background:#493750;color:#ffe6c1;cursor:pointer}
#mari-door button{background:linear-gradient(115deg,#f9dfae,#d5a477);color:#32202c;font-weight:600;cursor:pointer}
#mari-door button:disabled{opacity:.55}
#mari-door [role=alert]{color:#ffbfae;font-size:14px}
#md-lock{display:block;width:100%;background:transparent;color:#edc895;border:1px solid #d7ad7755;border-radius:10px;padding:10px 0;margin-top:13px;cursor:pointer}
#md-state{position:fixed;inset:auto 10px 10px auto;background:#302234;color:#ffdfab;z-index:50000;padding:12px;border-radius:12px;max-width:90vw}
`;
document.head.append(css);document.body.append(gate);
const form=gate.querySelector('form'),file=form.querySelector('input[type=file]'),[pass,again]=form.querySelectorAll('input[type=password]'),submit=form.querySelector('button'),error=form.querySelector('[role=alert]'),remember=form.querySelector('[type=checkbox]');
const info=form.querySelector('#md-info');
const savedKey='mari.device.v1';
let previous,raw,key,salt,cache,active=false,busy=0,queue=Promise.resolve(),failure=false;
const state=document.createElement('div');state.id='md-state';state.hidden=true;state.setAttribute('role','status');document.body.append(state);
// A remembered device stores a non-exportable CryptoKey, never the password.
function device(action,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('mari-device',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('access');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('access','readwrite'),os=tx.objectStore('access');
   const op=action==='read'?os.get('key'):action==='forget'?os.delete('key'):os.put(value,'key');
   tx.oncomplete=()=>{db.close();resolve(op.result)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
function showError(msg){error.textContent=msg}
async function lock(){
 if(busy||failure){alert('Сначала дождись сохранения или скачай архив.');return}
 localStorage.removeItem(savedKey);sessionStorage.removeItem(jump);await device('forget').catch(()=>{});
 document.documentElement.classList.add('mari-closed');location.replace('index.html?locked=1');
}
async function write(box){
 const apply=()=>{
  if(localStorage.getItem(vault)!==previous)throw Error('conflict');
  localStorage.setItem(vault,box);previous=box;
 };
 if(navigator.locks)await navigator.locks.request(vault,apply);else apply();
}
function update(k,value){
 const next={...cache,[k]:value};
 const text=JSON.stringify({books:JSON.parse(next[legacy]),customWorlds:JSON.parse(next[worlds])});
 cache=next;busy++;state.hidden=false;state.textContent='Сохраняю…';
 queue=queue.then(async()=>{
  try{
   await write(await seal(text,key,salt));failure=false;
  }catch(e){
   failure=true;
   state.textContent=e.message==='conflict'?'Библиотека изменилась в другой вкладке. Скачай копию перед перезагрузкой.':'Не удалось сохранить. Скачай копию перед выходом.';
   const rescue=document.createElement('button');rescue.textContent='Скачать копию';rescue.onclick=backup;state.append(rescue);
  }finally{busy--;state.hidden=!busy&&!failure}
 });
}
async function backup(){
 await queue;
 const text=JSON.stringify({books:JSON.parse(cache[legacy]),customWorlds:JSON.parse(cache[worlds])});
 saveFile(await seal(text,key,salt));
}
function requestArchivePassword(){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.style.cssText='max-width:90vw;background:#291e32;color:#ffe0bd;border:1px solid #bc9664;border-radius:20px;padding:22px';
  dialog.innerHTML='<form method="dialog"><label>Пароль от архива<input style="display:block;width:100%;margin:12px 0;padding:10px" type="password" required autocomplete="off"></label><button class="btn tonal small" value="open">Открыть архив</button> <button class="btn ghost small" formnovalidate value="cancel">Отмена</button></form>';
  dialog.onclose=()=>{resolve(dialog.returnValue==='open'?dialog.querySelector('input').value:null);dialog.remove()};
  document.body.append(dialog);dialog.showModal();
 });
}
async function restore(f){
 if(!f)return;
 try{
  const box=JSON.parse(await f.text());
  let obj;
  if(box.format==='mari-locked-1'){
   let importKey=key;
   if(box.salt!==salt){
    const secret=await requestArchivePassword();if(!secret)return;
    importKey=await aes(await derive(secret,decode(box.salt)));
   }
   obj=await open(box,importKey);
  }
  else throw Error();
  if(!confirm('Заменить текущую библиотеку архивом? В нём книг: '+obj.books.length+'. Сначала сохрани копию текущей библиотеки.'))return;
  await queue;
  await write(await seal(JSON.stringify({books:obj.books,customWorlds:obj.customWorlds||[]}),key,salt));
  location.reload();
 }catch{alert('Не удалось восстановить архив. Нужна копия этой библиотеки. Для переноса на новое устройство выбери архив при первом входе.')}
}
function start(data){
 cache={[legacy]:JSON.stringify(data.books),[worlds]:JSON.stringify(data.customWorlds)};
 window.mariStore={getItem:k=>cache[k]??null,setItem:update,backup,restore,lock};
 active=true;form.reset();gate.close();gate.remove();
 document.documentElement.classList.remove('mari-closed');
 document.dispatchEvent(new Event('mari-ready'));
 const btn=document.createElement('button');btn.id='md-lock';btn.textContent='Выйти';btn.onclick=lock;document.querySelector('#mn-panel')?.append(btn);
}
window.addEventListener('beforeunload',e=>{if(busy||failure){e.preventDefault();e.returnValue=true}});
window.addEventListener('pagehide',()=>document.documentElement.classList.add('mari-closed'));
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
window.addEventListener('storage',e=>{
 if(active&&e.key===savedKey&&!e.newValue&&!busy&&!failure)location.reload();
});
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');if(!active||!a||e.defaultPrevented||e.metaKey||e.ctrlKey)return;
 const url=new URL(a.href);
 if(url.origin!==location.origin||!url.pathname.endsWith('.html')||url.pathname===location.pathname)return;
 if(busy||failure){e.preventDefault();return}
 if(raw&&!localStorage.getItem(savedKey))sessionStorage.setItem(jump,JSON.stringify({key:encode(raw),until:Date.now()+10000}));
});
async function init(){
 gate.addEventListener('cancel',e=>e.preventDefault());gate.showModal();
 if(!crypto.subtle)throw Error();
 previous=localStorage.getItem(vault);
 const first=!previous;
 file.parentElement.hidden=!first;file.required=first;
 const legacyText=localStorage.getItem(legacy),oldWorlds=localStorage.getItem(worlds);
 function mode(archive){
  const creating=first&&!archive;
  again.parentElement.hidden=!creating;again.required=creating;pass.minLength=creating?12:1;
  pass.autocomplete=creating?'new-password':'current-password';
  form.querySelector('#md-prompt span').textContent=creating?'Придумай пароль от 12 символов':'Пароль';
  info.textContent=creating?'Для первого входа выбери Mari-key.json. Сохрани пароль и ключ отдельно.'+(legacyText?' Перенесём книги из этого браузера вместе с твоими правками.':''):'Введи пароль, чтобы продолжить чтение.';
  if(first&&!archive)info.textContent+=' Если есть свежий архив с другого устройства, выбери его вместо ключа.';
 }
 mode(false);
 file.onchange=async()=>{try{mode(JSON.parse(await file.files[0].text()).format==='mari-locked-1')}catch{mode(false)}};
 if(previous){
  const box=JSON.parse(previous);salt=box.salt;
  const single=JSON.parse(sessionStorage.getItem(jump)||'null');sessionStorage.removeItem(jump);
  if(localStorage.getItem(savedKey)||single?.until>Date.now()){
   try{
    if(localStorage.getItem(savedKey))key=await device('read');
    else{raw=decode(single.key);key=await aes(raw)}
    const data=await open(box,key);start(data);return
   }catch{localStorage.removeItem(savedKey)}
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true;showError('');
  try{
   let box=first?JSON.parse(await file.files[0].text()):JSON.parse(previous),data;
   if(first&&box.format==='mari-key-1'){
    if(pass.value.length<12||pass.value!==again.value){showError('Пароли должны совпадать. Минимум 12 символов.');return}
    const res=await fetch('data/catalog.json',{cache:'no-store'});
    if(!res.ok){showError('Не удалось загрузить каталог. Проверь интернет.');return}
    data=await open(await res.json(),await aes(decode(box.key)));
    if(legacyText||oldWorlds){
     const old=legacyText?JSON.parse(legacyText):data.books;
     const merged=merge(data,old,JSON.parse(oldWorlds||'[]'));
     if(legacyText&&merged.books.length<data.books.length&&!confirm('С учётом прежних правок получится '+merged.books.length+' книг вместо '+data.books.length+'. Сохранить именно этот локальный список?'))return;
     data=merged;
    }
    salt=encode(random(16));raw=await derive(pass.value,decode(salt));key=await aes(raw);
   }else if(box.format==='mari-locked-1'){
    salt=box.salt;raw=await derive(pass.value,decode(salt));key=await aes(raw);data=await open(box,key);
    if(first&&(legacyText||oldWorlds)){
     showError('В браузере есть прежние записи. Сначала перенеси их с файлом-ключом и скачай копию.');return;
    }
   }else throw Error();
   if(first){
    if(localStorage.getItem(legacy)!==legacyText||localStorage.getItem(worlds)!==oldWorlds){showError('Записи изменились. Обнови страницу перед переносом.');return}
    const text=await seal(JSON.stringify(data),key,salt);
    await open(JSON.parse(text),key);
    await write(text);
    if(localStorage.getItem(vault)!==text)throw Error();
    if(legacyText&&localStorage.getItem(legacy)===legacyText)localStorage.removeItem(legacy);
    if(oldWorlds&&localStorage.getItem(worlds)===oldWorlds)localStorage.removeItem(worlds);
   }
   if(remember.checked){
    try{await device('save',key);localStorage.setItem(savedKey,'yes')}
    catch{alert('Не удалось запомнить устройство. При следующем входе введи пароль.')}
   }else localStorage.removeItem(savedKey);
   start(data);
  }catch(e){
   showError(e.name==='QuotaExceededError'?'Недостаточно места в браузере. Старые данные не удалены.':first?'Проверь файл-ключ или пароль архива.':'Пароль не подошёл. Попробуй ещё раз.');
  }finally{submit.disabled=false}
 };
}
document.addEventListener('DOMContentLoaded',()=>init().catch(()=>showError('Не удалось открыть хранилище. Проверь настройки браузера и доступ по HTTPS.')));
})();