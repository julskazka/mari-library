// URL публичного веб-приложения Apps Script. Без URL отправка отключена.
function mariSheetSync({list,accept,store,sources}){
 const endpoint='https://script.google.com/macros/s/AKfycbzMxBUxvJUQSO1NYMDK-kJ8soNQRjMTJUnwjC9_upDMRZSjZQ6ReGtx7WIexuHyE6X2Pw/exec';
 const qkey='mari.outbox.1', vkey='mari.versions.1';
 const status=document.createElement('button');
 status.type='button';status.className='btn tonal small';
 document.querySelector('#safety .safety-actions').append(status);
 const say=t=>status.textContent=t;
 const versions=()=>JSON.parse(localStorage.getItem(vkey)||'{}');
 const tasks=()=>JSON.parse(localStorage.getItem(qkey)||'[]');
 const fields=['title','author','originalGenre','status','format','genre','source','favorite','textbook','color','added','readPeriod','cycleName','cycleVolume','cycleTotal','readingMinutes','readAt','startAt','readingLog'];
 function view(b){
  const o=Object.fromEntries(fields.filter(k=>b[k]!==undefined).map(k=>[k,b[k]]));
  o.sourceOriginal=b.sourceOriginal||sources[b.source]||'';
  return JSON.stringify(o);
 }
 const snapshot=()=>new Map(list().map(b=>[b.id,view(b)]));
 let before=snapshot(),busy=false;
 function reset(){before=snapshot()}
 function changed(){
  const next=snapshot(),q=tasks(),v=versions();
  for(const id of new Set([...before.keys(),...next.keys()])){
   if(before.get(id)===next.get(id))continue;
   const op=!next.has(id)?'delete':before.has(id)?'edit':'add';
   q.push({id,op,request:crypto.randomUUID(),version:v[id]||'',book:next.has(id)?JSON.parse(next.get(id)):undefined});
  }
  localStorage.setItem(qkey,JSON.stringify(q));before=next;
  if(!busy&&q.length)sync(false);
 }
 async function request(opts){
  const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(30000),...opts});
  if(!response.ok)throw Error('http');
  const result=await response.json();if(!result.ok)throw Error(result.error||'network');
  return result;
 }
 async function run(pull){
  const v=versions();
  while(tasks().length){
   const item=tasks()[0];say('Отправляю изменения…');
   let result;
   try{result=await request({method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(item)})}
   catch(e){
    if(e.message!=='conflict')throw e;
    const {rows}=await request({});
    const server=rows.find(x=>x.id===item.id);
    if(!server&&item.op==='edit'&&/^b[a-z0-9]{8,40}$/.test(item.id)){
     const pending=tasks();pending[0].op='add';localStorage.setItem(qkey,JSON.stringify(pending));continue;
    }
    if(!server&&item.op==='delete')result={version:''};
    else if(server&&!server.deleted&&item.op!=='add'&&confirm('Книга «'+server.book.title+'» изменена в таблице. Нажми ОК, чтобы применить свою правку поверх новой версии. Отмена оставит правку в очереди.')){
     const pending=tasks();pending[0].version=server.version;localStorage.setItem(qkey,JSON.stringify(pending));continue;
    }else if(server?.deleted&&confirm('Книга уже удалена из общего каталога. Убрать её из очереди и сохранить локальную копию в архиве браузера?')){
     localStorage.setItem('mari.conflict.'+item.id,JSON.stringify(list().find(b=>b.id===item.id)||item));
     localStorage.setItem(qkey,JSON.stringify(tasks().filter(x=>x.id!==item.id)));pull=true;continue;
    }else throw e;
   }
   const q=tasks();if(q[0]?.request!==item.request)throw Error('conflict');
   q.shift();
   const following=q.find(x=>x.id===item.id);if(following)following.version=result.version;
   v[item.id]=result.version;localStorage.setItem(vkey,JSON.stringify(v));localStorage.setItem(qkey,JSON.stringify(q));
  }
  if(pull){
   say('Проверяю каталог…');
   const {rows}=await request({});
   if(tasks().length)return run(true);
   if(!Array.isArray(rows)||!rows.length)throw Error('empty');
   if(document.querySelector('#modal-screen.open')){say('Закрой карточку и нажми для обновления');return}
   const byId=new Map(list().map(b=>[b.id,b]));
   for(const {id,version,deleted,book} of rows){
    if(!/^[a-zA-Z0-9_-]+$/.test(id))throw Error('invalid');
    const local=byId.get(id);
    if(deleted)byId.delete(id);
    else if(!local||version&&version!==v[id]){
     byId.set(id,{impressions:[],...local,...book,id});
    }
    v[id]=version;
   }
   const data=[...byId.values()];localStorage.setItem(store,JSON.stringify(data));
   localStorage.setItem(vkey,JSON.stringify(v));accept(data);reset();
  }
  say(pull?'Получено из таблицы · обновить':'Изменения записаны · обновить');
 }
 async function sync(pull=true){
  if(busy)return;
  if(!endpoint){say('Таблица не подключена · в очереди '+tasks().length);status.disabled=true;return}
  busy=true;
  try{
   if(navigator.locks)await navigator.locks.request(qkey,()=>run(pull));
   else await run(pull);
  }catch(e){say(e.message==='conflict'?'Конфликт версий · сохранено на устройстве':'Нет связи с таблицей · повторить')}
  finally{busy=false}
 }
 status.onclick=()=>sync();
 window.addEventListener('online',()=>sync());
 window.addEventListener('focus',()=>{if(endpoint&&!document.querySelector('#modal-screen.open'))sync()});
 sync();
 return {changed,reset};
}