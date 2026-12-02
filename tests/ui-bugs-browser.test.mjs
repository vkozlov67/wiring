import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE_PATH ? pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href : 'playwright');
const root = new URL('../',import.meta.url);
const fixture = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/public/styles.css"></head><body><div id="app"><div id="feature"></div></div><script type="module">
const params=new URLSearchParams(location.search);
const screen=params.get('screen');
const mount=document.getElementById('feature');
document.documentElement.dataset.view=screen;
if(screen==='person' && params.has('tabs')){
  document.documentElement.setAttribute('data-tabs','');
  mount.id='person-feature-root';
  document.getElementById('app').insertAdjacentHTML('beforeend','<nav class="tabbar" aria-label="разделы"><a href="/likes">Лайки</a></nav>');
}
if(params.has('thread')){document.getElementById('feature').style.cssText='display:flex;flex:1;min-height:0;flex-direction:column';}
if(screen==='admin')document.getElementById('feature').innerHTML='<div data-admin-reply data-kind=\"ticket\" data-source=\"1\" data-action=\"/admin/replies/ticket/1\" data-csrf=\"fixture-csrf\" data-request-id=\"fixture-reply-request-1\" data-recipient=\"Заявителю: тестовый аккаунт\"></div>';
const mod=await import('/public/dist/'+(screen==='admin'?'server-header':screen)+'.js');
window.test={calls:[],actions:[],navigation:[],fail:false,delay:false,resolve:null};
const person={id:2,name:'Ада',age:29,job:params.has('nojob')?'':'Клинический психолог',photos:['data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#9988aa"/></svg>')],neuro:[],vibe:[],bio:'Описание '.repeat(80),prompts:[]};
const likes=[person,{id:3,name:'Лео',age:30},{hidden:true}];
const matches=[{id:2,name:'Ада',age:29,unread:2,last_message:'Привет',last_at:1720000000}];
if(params.has('stale'))localStorage.setItem('wiring-profile-draft-99',JSON.stringify({name:'',bio:'Старый черновик без имени'}));
const user={name_change_available_at:params.has('locked')?Math.floor(Date.now()/1000)+86400:0,id:99,name:'Тест',age:28,plus:true,neuro:[],vibe:[],photos:[],city:'Белград'};
if(params.has('traits')) Object.assign(user,{id:100,neuro:['adhd'],needs_special_consent:true,photo:person.photos[0]});
const host={user,person,personFrom:params.has('tabs')?'likes':'recommendations',mode:params.has('thread')?'chat':'matches',chatId:2,catalog:{neuro:[{id:'adhd',label:'СДВГ'}],report_reasons:[{id:'spam',label:'Спам'}],places:[{country:'Сербия',cities:['Белград']},{country:'Черногория',cities:['Подгорица']}]},likes,matches,filters:{neuro:[],vibe:[],intents:[],min_age:18,max_age:99,city:''},basePath:'',matchesCount:0,
hrefFor:v=>'/'+v,navigate:v=>window.test.navigation.push(v),toast:()=>{},onLogout:()=>{},onUserUpdated:()=>{},onThemeSelect:()=>{},onAction:id=>window.test.actions.push(id),loadLikes:async()=>({likes}),refreshUser:async()=>user,
api:async(path,init)=>{window.test.calls.push({path,body:init?.body});if(path.startsWith('/api/messages/'))return {peer:{id:2,name:'Ада'},messages:Array.from({length:2000},(_,i)=>({id:i+1,from_id:2,body:'Сообщение '+i,created_at:1720000000})),openers:[]};if(path==='/api/support/replies')return {replies:[{id:1,source_kind:'report',body:'Жалобу проверили. Спасибо за обращение.',created_at:1720000000}]};if(path==='/api/me'&&init?.method==='PATCH'){const data=JSON.parse(init.body);if(params.has('conflict')&&typeof data.name==='string'){const error=Error('Сменить имя можно позднее');error.payload={name_change_available_at:Math.floor(Date.now()/1000)+86400};throw error;}if(typeof data.name==='string'&&data.name!==user.name){user.name=data.name;user.name_change_available_at=Math.floor(Date.now()/1000)+14*86400;}return {user:{...user}};}if(path==='/api/swipe'){if(window.test.fail)throw Error('Локальная ошибка');if(window.test.delay)await new Promise(resolve=>window.test.resolve=resolve);return {matched:true}};return {matches,user}},swipe:async()=>{if(window.test.fail)throw Error('Скрытие не сохранилось');}};
window.test.unmount=screen==='admin'?()=>{}:mod[{likes:'mountLikes',person:'mountPerson',profile:'mountProfile',chat:'mountChat',support:'mountSupport'}[screen]](mount,host);
</script></body></html>`;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture);return;}
 if(!['/public/styles.css','/public/dist/likes.js','/public/dist/person.js','/public/dist/profile.js','/public/dist/chat.js','/public/dist/support.js','/public/dist/server-header.js'].includes(url.pathname)){res.writeHead(404);res.end();return;}
 try{res.setHeader('Content-Type',url.pathname.endsWith('.js')?'text/javascript':'text/css');res.end(await readFile(new URL(url.pathname.slice(1),root)));}catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const origin='http://127.0.0.1:'+server.address().port;
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const open=async(screen,extra='')=>{await page.goto(origin+'/?screen='+screen+extra);await page.waitForFunction(()=>Boolean(window.test?.unmount));};
 await page.setViewportSize({width:1100,height:900});
 await open('likes');
 const visibleCards = page.getByRole('link').filter({hasText:'Смотреть анкету'});
 assert.equal(await visibleCards.count(),2);
 const heights=await visibleCards.evaluateAll(cards=>cards.map(card=>card.getBoundingClientRect().height));
 assert.ok(Math.abs(heights[0]-heights[1])<1, 'cards in the same row fill their slots');
 await page.setViewportSize({width:390,height:844});
 await open('likes');
 assert.equal(await page.getByRole('button',{name:/^Лайк:/}).count(),2);
 await page.getByRole('button',{name:'Скрыть: Ада',exact:true}).click();
 await page.getByRole('button',{name:'Отмена',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/swipe').length),0);
 await page.getByRole('button',{name:'Скрыть: Ада',exact:true}).click();
 await page.getByRole('button',{name:'Исключить',exact:true}).click();
 await page.waitForFunction(()=>window.test.actions.length===1);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(window.test.calls.find(c=>c.path==='/api/swipe').body)),{target_id:2,direction:'pass'});
 assert.equal(await page.getByRole('button',{name:'Лайк: Ада',exact:true}).count(),0);
 await page.evaluate(()=>window.test.fail=true);
 await page.getByRole('button',{name:'Лайк: Лео',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Локальная ошибка'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Лайк: Лео',exact:true}).count(),1);
 await page.evaluate(()=>{window.test.fail=false;window.test.delay=true;});
 await page.getByRole('button',{name:'Лайк: Лео',exact:true}).click();
 await page.waitForFunction(()=>Boolean(window.test.resolve));
 assert.equal(await page.getByRole('button',{name:'Лайк: Лео',exact:true}).isDisabled(),true);
 await page.evaluate(()=>window.test.resolve());
 await page.waitForFunction(()=>window.test.actions.length===2);
 assert.equal(await page.getByRole('button',{name:/^Лайк:/}).count(),0);
 await open('likes');await page.evaluate(()=>window.test.delay=true);
 await page.getByRole('button',{name:'Лайк: Ада',exact:true}).click();
 await page.waitForFunction(()=>Boolean(window.test.resolve));
 await page.evaluate(()=>{window.test.unmount();window.test.resolve();});
 await page.waitForTimeout(100);assert.deepEqual(await page.evaluate(()=>window.test.actions),[]);
 await open('person');
 await page.evaluate(()=>window.test.fail=true);
 await page.getByRole('button',{name:'Скрыть — больше не показывать'}).click();
 const hide=page.getByRole('dialog',{name:'Больше не показывать?'});
 const exclude=hide.getByRole('button',{name:'Исключить'});
 await exclude.click();
 await hide.getByRole('alert').filter({hasText:'Скрытие не сохранилось'}).waitFor();
 assert.equal(await exclude.isEnabled(),true);
 await page.evaluate(()=>window.test.fail=false);
 await exclude.click();
 await hide.waitFor({state:'hidden'});
 await page.getByRole('button',{name:'пожаловаться',exact:true}).click();
 const report=page.getByRole('dialog',{name:'Пожаловаться'});
 await report.waitFor();
 const details=report.getByRole('textbox');
 assert.equal(await details.evaluate(field=>getComputedStyle(field).fontSize),'16px');
 await details.fill('Тестовая жалоба');
 await report.getByRole('button',{name:'отмена',exact:true}).click();
 assert.equal(await page.getByRole('heading',{name:'Ада, 29',exact:true}).locator('..').innerText().then(text=>text.includes('Клинический психолог')),false);
 await page.getByText('Клинический психолог',{exact:true}).waitFor();
 await page.getByText('Занятость',{exact:true}).waitFor();
 assert.equal(await page.getByText(/Клинический психолог/).count(),1);
 await page.screenshot({path:'/tmp/wiring-person-facts-mobile.png',fullPage:true});
 await page.setViewportSize({width:1280,height:900});
 await page.getByText('Клинический психолог',{exact:true}).waitFor();
 await page.screenshot({path:'/tmp/wiring-person-facts-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 const backs=page.getByRole('link',{name:'назад',exact:true});
 assert.equal(await backs.count(),2);await backs.last().click();
 assert.deepEqual(await page.evaluate(()=>window.test.navigation),['recommendations']);
 for (const width of [320, 390]) {
  await page.setViewportSize({width,height:720});
  await open('person','&tabs=1');
  const layout = await page.locator('#person-feature-root').evaluate(screen => ({
   bottom: screen.getBoundingClientRect().bottom,
   tabTop: document.querySelector('.tabbar').getBoundingClientRect().top,
   canScroll: screen.scrollHeight > screen.clientHeight,
  }));
  assert.ok(layout.canScroll && layout.bottom <= layout.tabTop, JSON.stringify(layout));
  await backs.last().click();
  assert.deepEqual(await page.evaluate(()=>window.test.navigation),['likes']);
 }
 await open('person','&nojob=1');
 assert.equal(await page.getByText('Занятость',{exact:true}).count(),0);
 for (const width of [320, 375]) {
  await page.setViewportSize({width,height:812});
  for (const screen of ['profile','support']) {
   await open(screen);
   const title = page.locator('header [aria-current="page"]');
   const language = page.getByRole('button',{name:'Язык / Language',exact:true});
   const titleBox = await title.boundingBox();
   const languageBox = await language.boundingBox();
   assert.ok(titleBox && languageBox && titleBox.y >= languageBox.y + languageBox.height,
    `${screen} title must sit below the controls at ${width}px`);
   assert.ok(await title.evaluate(element => element.scrollWidth <= element.clientWidth),
    `${screen} title must fit at ${width}px`);
  }
 }
 await page.setViewportSize({width:390,height:844});
 await open('profile');await page.getByRole('button',{name:'Страна',exact:true}).click();
 await page.getByRole('textbox',{name:'Найти страну',exact:true}).fill('черно');
 await page.waitForFunction(()=>document.querySelectorAll('[role=option]').length===1);
 assert.equal(await page.locator('[role=listbox] [role=option]').count(),1);
 await page.locator('[role=listbox] [role=option]').filter({hasText:'Черногория'}).click();
 await page.waitForFunction(()=>document.querySelector('#profile-country')?.textContent.includes('Черногория'));
 assert.match(await page.getByRole('button',{name:'Страна',exact:true}).innerText(),/Черногория/);
 await open('profile','&traits=1');
 const consent=page.getByRole('checkbox',{name:'Согласен(на) на обработку и показ выбранных особенностей'});
 assert.equal(await consent.isChecked(),false);
 await consent.check();
 await page.waitForFunction(()=>window.test.calls.some(c=>c.path==='/api/me'&&JSON.parse(c.body).draft===true));
 assert.equal(await page.evaluate(()=>window.test.calls.some(c=>c.path==='/api/me'&&JSON.parse(c.body).special_data_consent)),false);
 await page.getByRole('button',{name:'Опубликовать в ленте',exact:true}).click();
 await page.waitForFunction(()=>window.test.calls.some(c=>c.path==='/api/me'&&JSON.parse(c.body).draft===false&&JSON.parse(c.body).special_data_consent===true));
 await open('chat');
 const row=page.locator('.match');const badge=row.locator('span').filter({hasText:/^2$/});
 const geometry=await badge.evaluate(el=>{const b=el.getBoundingClientRect(),r=el.closest('a').getBoundingClientRect();const range=document.createRange();range.selectNodeContents(el);const t=range.getBoundingClientRect();return {b:{x:b.x,y:b.y,width:b.width,height:b.height},r:{x:r.x,y:r.y,width:r.width,height:r.height},textCenter:t.y+t.height/2};});
 assert.ok(Math.abs(geometry.b.y+geometry.b.height/2-(geometry.r.y+geometry.r.height/2))<2,JSON.stringify(geometry));
 assert.ok(Math.abs(geometry.textCenter-(geometry.b.y+geometry.b.height/2))<2,JSON.stringify(geometry));
 await open('chat','&thread=1');
 await page.locator('.thread [data-msg]').last().waitFor();
 const composer=page.getByPlaceholder('написать сообщение');
 await composer.fill('Первая строка'); await composer.press('Enter'); await composer.pressSequentially('Вторая строка');
 assert.equal(await composer.inputValue(),'Первая строка\nВторая строка');
 assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/messages').length),0);
 await page.getByRole('button',{name:'Отправить сообщение',exact:true}).click();
 await page.waitForFunction(()=>window.test.calls.some(c=>c.path==='/api/messages'));
 assert.equal(await page.evaluate(()=>JSON.parse(window.test.calls.find(c=>c.path==='/api/messages').body).body),'Первая строка\nВторая строка');
 const chatBefore=await page.locator('.thread').evaluate(el=>({gap:el.scrollHeight-el.clientHeight-el.scrollTop,top:el.scrollTop}));
 assert.ok(chatBefore.gap<3,JSON.stringify(chatBefore));
 await page.setViewportSize({width:390,height:500});await page.waitForTimeout(250);
 assert.ok(await page.locator('.thread').evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<3));
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(250);
 const header=await page.locator('.chat-topbar').boundingBox();assert.ok(header.y>=0&&header.y<40,JSON.stringify(header));
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ9kAAAAASUVORK5CYII=','base64');
 await page.locator('input[type=file]').setInputFiles([{name:'one.png',mimeType:'image/png',buffer:png},{name:'two.png',mimeType:'image/png',buffer:png}]);
 await page.getByRole('button',{name:'Отправить вместе',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/messages/photo').length),0);
 await page.getByRole('button',{name:'Отмена',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/messages/photo').length),0);
 await page.locator('input[type=file]').setInputFiles([{name:'one.png',mimeType:'image/png',buffer:png},{name:'two.png',mimeType:'image/png',buffer:png}]);
 await page.getByRole('button',{name:'Отправить вместе',exact:true}).click();
 await page.waitForFunction(()=>window.test.calls.filter(c=>c.path==='/api/messages/photo').length===1);
 await page.screenshot({path:'/tmp/wiring-chat-oct21.png'});
 await open('profile');
 const nameInput=page.getByRole('textbox',{name:'Имя',exact:true});
 await nameInput.fill('Новое имя');await page.waitForTimeout(1600);
 assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/me'&&JSON.parse(c.body).name==='Новое имя').length),0);
 await page.getByRole('button',{name:'Сменить имя',exact:true}).click();
 await page.getByRole('button',{name:'Отмена',exact:true}).click();
 await page.getByRole('button',{name:'Сменить имя',exact:true}).click();
 await page.getByRole('button',{name:'Подтвердить смену',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('input[name=name]')?.disabled);
 assert.equal(await nameInput.inputValue(),'Новое имя');
 assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/me'&&JSON.parse(c.body).name==='Новое имя').length),1);
 await page.screenshot({path:'/tmp/wiring-name-cooldown.jpg'});
 await open('profile','&conflict=1');await page.getByRole('textbox',{name:'Имя',exact:true}).fill('Не сохранять');await page.getByRole('button',{name:'Сменить имя',exact:true}).click();await page.getByRole('button',{name:'Подтвердить смену',exact:true}).click();await page.getByRole('alert').filter({hasText:'Сменить имя можно позднее'}).waitFor();assert.equal(await page.getByRole('textbox',{name:'Имя',exact:true}).inputValue(),'Тест');
 await open('profile','&locked=1');assert.equal(await page.getByRole('textbox',{name:'Имя',exact:true}).isDisabled(),true);
 await open('profile','&stale=1');await page.waitForTimeout(1700);assert.equal(await page.evaluate(()=>window.test.calls.filter(c=>c.path==='/api/me'&&Object.hasOwn(JSON.parse(c.body),'name')).length),0);
 await open('support');await page.getByText('Жалобу проверили. Спасибо за обращение.',{exact:true}).waitFor();
 await open('admin');await page.getByRole('textbox',{name:'Ответ заявителю',exact:true}).fill('Тестовый ответ; отправка перехватывается локально.');
 let submitted;
 await page.route(origin+'/admin/replies/ticket/1',async route=>{submitted=route.request().postData();await route.fulfill({contentType:'text/html; charset=utf-8',body:'<h1>Отправка перехвачена</h1>'});});
 await page.getByRole('button',{name:'Отправить ответ',exact:true}).click();
 await page.getByRole('heading',{name:'Отправка перехвачена',exact:true}).waitFor();
 const form=new URLSearchParams(submitted);assert.equal(form.get('csrf'),'fixture-csrf');assert.equal(form.get('request_id'),'fixture-reply-request-1');assert.match(form.get('body'),/Тестовый ответ/);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('UI bug regressions passed: likes/pass confirmation, errors, duplicate guard, cancellation, bottom back, country search, unread badge alignment, name confirmation/cooldown, support history and admin reply form');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
