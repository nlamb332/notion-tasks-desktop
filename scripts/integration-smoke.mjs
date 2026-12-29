import { _electron as electron, expect } from '@playwright/test';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd();
await mkdir(path.join(root,'.cache'),{recursive:true});
const data=await mkdtemp(path.join(root,'.cache','integration-'));
let app=await electron.launch({args:['.'],env:{...process.env,NOTION_TASKS_USER_DATA:data},timeout:30000});
try {
 const page=await app.firstWindow();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.waitForFunction(()=>!!window.desktop);
 await app.evaluate(()=>{
   const dbs=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
   const ids=['33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444'];
   const names=['Tasks','Work Tasks'];
   const g=globalThis;
   g.__fixture={offline:[],writes:[],pages:{},blockChildren:{},next:1,createRequests:0,failCreateNumber:0,failCreateMode:null,pauseCreateName:null,pendingCreateName:null};
   const f=g.__fixture;
   const schema=i=>({id:ids[i],parent:{database_id:dbs[i]},title:[{plain_text:names[i]}],properties:{
     [i?'Name':'Task']:{id:'title',name:i?'Name':'Task',type:'title',title:{}},
     [i?'Due':'Due Date']:{id:'due',name:i?'Due':'Due Date',type:'date',date:{}},
     ...(!i ? {Section:{id:'section',name:'Section',type:'select',select:{options:[{id:'home',name:'Chores'},{id:'people',name:'Relationship'}]}}} : {}),
     Notes:{id:'notes',name:'Notes',type:'rich_text',rich_text:{}},
     Status:{id:'status',name:'Status',type:'status',status:{options:[{id:'open',name:'Not started'},{id:'progress',name:'In progress'},{id:'wait',name:'Waiting for Response'},{id:'done',name:'Done'}],groups:[{id:'todo',name:'To-do',option_ids:['open']},{id:'working',name:'In progress',option_ids:['progress','wait']},{id:'complete',name:'Complete',option_ids:['done']}]}},
     ...(i?{'Status 1':{id:'unmapped',name:'Status 1',type:'select',select:{options:[{id:'blocked',name:'Blocked'}]}}}:{})
   }});
   const make=(id,i,name)=>({id,url:`https://www.notion.so/${id}`,parent:{data_source_id:ids[i]},last_edited_time:new Date().toISOString(),properties:{title:{id:'title',type:'title',title:[{plain_text:name}]},due:{id:'due',type:'date',date:{start:'2026-10-21',end:null}},status:{id:'status',type:'status',status:{id:'open',name:'Not started'}},unmapped:{id:'unmapped',type:'select',select:{id:'blocked',name:'Blocked'}}}});
   f.pages['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa']=make('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',0,'Plan the week');
   f.pages['bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb']=make('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',1,'Example assignment');
   f.pages['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'].properties.Section={id:'section',type:'select',select:{id:'home',name:'Chores'}};
   globalThis.fetch=async(input,init={})=>{
    const url=new URL(String(input));const method=init.method||'GET';const p=url.pathname.replace('/v1','');
    if(url.origin!=='https://api.notion.com')throw new Error('Unexpected network request');
    const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
    if(p==='/users/me')return reply({id:'fixture-user'});
    const dsIndex=ids.findIndex(id=>p.includes(id));
    if(dsIndex>=0&&f.offline.includes(ids[dsIndex]))return reply({message:'Source unavailable'},403);
    if(p.startsWith('/data_sources/')){
      if(dsIndex<0)return reply({message:'not found'},404);
      if(p.endsWith('/query'))return reply({results:Object.values(f.pages).filter(v=>v.parent.data_source_id===ids[dsIndex]),has_more:false});
      return reply(schema(dsIndex));
    }
    if(p.startsWith('/databases/')){const i=dbs.findIndex(id=>p.endsWith(id));return i<0?reply({},404):reply({id:dbs[i],data_sources:[{id:ids[i],name:names[i]}]});}
    if(p.startsWith('/blocks/')&&p.endsWith('/children')){const id=p.split('/').at(-2);return reply({results:f.blockChildren[id]||[],has_more:false});}
    if(p==='/pages'&&method==='POST'){
      f.createRequests++;
      const failure=f.createRequests===f.failCreateNumber?f.failCreateMode:null;
      if(failure==='known')return reply({message:'mocked create rejected'},403);
      const body=JSON.parse(init.body);const i=ids.indexOf(body.parent.data_source_id);const id=`cccccccc-cccc-cccc-cccc-${String(f.next++).padStart(12,'0')}`;
      const next=make(id,i,'');f.pages[id]=next;f.blockChildren[id]=body.children||[];
      const fields=body.properties;for(const [key,val]of Object.entries(fields)){if(key==='title')next.properties.title.title=val.title.map(x=>({plain_text:x.text.content}));else if(key==='due')next.properties.due.date=val.date;else if(key==='notes')next.properties.Notes={id:'notes',type:'rich_text',rich_text:val.rich_text};else if(key==='section')next.properties.Section={id:'section',type:'select',select:schema(i).properties.Section.select.options.find(o=>o.id===val.select.id)};else if(key==='status'){const s=schema(i).properties.Status.status.options.find(x=>x.id===val.status.id);next.properties.status.status=s;}}
      f.writes.push({method,body});const createdName=body.properties.title.title.map(x=>x.text.content).join('');if(createdName===f.pauseCreateName){f.pendingCreateName=createdName;await new Promise(resolve=>{f.releaseCreate=resolve;});f.pendingCreateName=null;}return failure==='ambiguous'?reply({message:'mocked gateway timeout after create'},500):reply({id});
    }
    if(p.startsWith('/pages/')){
      const id=p.split('/').at(-1),row=f.pages[id];if(!row)return reply({message:'not found'},404);
      if(method==='PATCH'){
        const body=JSON.parse(init.body);
        if(f.pauseStatus && body.properties.status) { f.pendingStatus = true; await new Promise(resolve=>{f.releaseStatus=resolve;}); }
        f.writes.push({method,body});for(const[key,val]of Object.entries(body.properties)){
         if(key==='title')row.properties.title.title=val.title.map(x=>({plain_text:x.text.content}));else if(key==='notes')row.properties.Notes={id:'notes',type:'rich_text',rich_text:val.rich_text};else if(key==='due')row.properties.due.date=val.date;else if(key==='status')row.properties.status.status=schema(0).properties.Status.status.options.find(x=>x.id===val.status.id);else throw new Error('Unmapped write');
        }row.last_edited_time=new Date().toISOString();
      }return reply(row);
    }
    throw new Error(`Unhandled fixture route ${method} ${p}`);
   };
 });
 await page.evaluate(()=>window.desktop.connect('fixture-token-only'));
 const sources=await page.evaluate(async()=>{
  const links=['https://app.notion.com/p/11111111111141118111111111111111?v=55555555555545558555555555555555','https://app.notion.com/p/22222222222242228222222222222222?v=66666666666646668666666666666666'];
  const found=[];for(const link of links){const [s]=await window.desktop.resolveSource(link);const cfg={...s,mapping:{title:'title',due:'due',status:'status',complete:'done',reopen:'open'}};await window.desktop.saveSource(cfg);found.push(cfg);}await window.desktop.refresh();return found;
 });
 let state=await page.evaluate(()=>window.desktop.getState());
 assert.equal(state.sources.length,2);assert.equal(state.tasks.length,2);
 await page.evaluate(id=>window.desktop.setSourceColor(id,'rose'),sources[0].id);
 state=await page.evaluate(()=>window.desktop.getState());
 assert.equal(state.sources.find(source=>source.id===sources[0].id).color,'rose');
 await page.evaluate(()=>window.desktop.setSettings({theme:'light'}));
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
 await page.evaluate(s=>window.desktop.saveSource(s),sources[0]);
 assert.equal((await page.evaluate(()=>window.desktop.getState())).sources.length,2);
 await page.locator('.section-item').filter({hasText:'Chores'}).click({timeout:5000});
 await page.getByRole('button',{name:'Kanban',exact:true}).click();
 const lane=name=>page.locator('.lane').filter({has:page.locator('h3',{hasText:name})});
 const card=page.locator('.lane article');
 await expect(card).toHaveCount(1);
 await expect(card).toContainText('Plan the week');
 await card.dragTo(lane('Waiting for Response'));
 await expect(lane('Waiting for Response').locator('article')).toHaveCount(1);
 await card.locator('select').selectOption('Done');
 await expect(lane('Done').locator('article')).toHaveCount(1);
 await card.locator('select').selectOption('Not started');
 await expect(lane('Not started').locator('article')).toHaveCount(1);
 await page.locator('.section-item').filter({hasText:'Relationship'}).click({timeout:5000});
 await expect(card).toHaveCount(0);
 await page.getByRole('button',{name:'All Tasks',exact:true}).click();
 await page.getByRole('button',{name:'List',exact:true}).click();
 const school=state.tasks.find(t=>t.sourceId===sources[1].id);
 const updated=await page.evaluate(async t=>window.desktop.updateTask(t.id,{name:'Example assignment revised',status:'In progress'},t),school);
 assert.equal(updated.task.status,'In progress');
 const complete=await page.evaluate(async t=>window.desktop.updateTask(t.id,{status:'Done'},t),updated.task);
 assert.equal(complete.task.completed,true);
 const reopened=await page.evaluate(async t=>window.desktop.updateTask(t.id,{status:'Not started'},t),complete.task);
 assert.equal(reopened.task.completed,false);
 const before=reopened.task;
 await app.evaluate(()=>{globalThis.__fixture.pages['bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'].properties.title.title=[{plain_text:'Changed in Notion'}];});
 const conflict=await page.evaluate(t=>window.desktop.updateTask(t.id,{name:'Stale edit'},t),before);
 assert.equal(conflict.conflict,true);assert.equal(conflict.task.name,'Changed in Notion');
 const bridgeCreated=await page.evaluate(s=>window.desktop.createTask(s.id,'Created through bridge',undefined,true,'Relationship'),sources[0]);
 const bridgeTask=bridgeCreated.tasks.find(t=>t.name==='Created through bridge');
 assert.ok(bridgeTask);assert.equal(bridgeTask.section,"Relationship");assert.ok(bridgeCreated.stars.includes(bridgeTask.id));
 const breakdownParent={provider:'notion',sourceId:sources[0].id,taskId:bridgeTask.id};
 const recoverySteps=[{name:'Recovery child one',estimateMinutes:20,order:0},{name:'Recovery child two',estimateMinutes:40,order:1}];
 const recoveryId='breakdown-restart-fixture';
 await app.evaluate(()=>{const f=globalThis.__fixture;f.failCreateNumber=f.createRequests+2;f.failCreateMode='known';});
 await assert.rejects(page.evaluate(({id,parent,steps})=>window.desktop.createBreakdown(id,parent,steps),{id:recoveryId,parent:breakdownParent,steps:recoverySteps}),/confirmed not created/i);
 let recoveryState=await page.evaluate(()=>window.desktop.getState());
 let recoveryOperation=recoveryState.planning.operations.find(o=>o.id===recoveryId);
 assert.equal(recoveryOperation.steps[0].status,'created');assert.equal(recoveryOperation.steps[1].status,'failed');
 let firstRecoveryChild=recoveryState.planning.tasks.find(x=>x.ref.taskId===recoveryOperation.steps[0].ref.taskId);
 assert.equal(firstRecoveryChild.estimateMinutes,20);assert.equal(firstRecoveryChild.parent.taskId,bridgeTask.id);
 await page.reload();await page.waitForFunction(()=>!!window.desktop);
 recoveryState=await page.evaluate(()=>window.desktop.getState());recoveryOperation=recoveryState.planning.operations.find(o=>o.id===recoveryId);
 assert.equal(recoveryOperation.steps[0].status,'created');assert.equal(recoveryState.planning.tasks.find(x=>x.ref.taskId===recoveryOperation.steps[0].ref.taskId).estimateMinutes,20);
 recoveryState=await page.evaluate(({id,parent,steps})=>window.desktop.createBreakdown(id,parent,steps),{id:recoveryId,parent:breakdownParent,steps:recoverySteps});
 recoveryOperation=recoveryState.planning.operations.find(o=>o.id===recoveryId);assert.equal(recoveryOperation.status,'complete');assert.equal(recoveryOperation.steps.filter(s=>s.status==='created').length,2);
 const uncertainId='breakdown-uncertain-fixture';const uncertainSteps=[{name:'Uncertain recovery child',estimateMinutes:15,order:0},{name:'Second uncertain recovery child',estimateMinutes:25,order:1}];
 await app.evaluate(()=>{const f=globalThis.__fixture;f.failCreateNumber=f.createRequests+1;f.failCreateMode='ambiguous';});
 await assert.rejects(page.evaluate(({id,parent,steps})=>window.desktop.createBreakdown(id,parent,steps),{id:uncertainId,parent:breakdownParent,steps:uncertainSteps}),/result .* uncertain/i);
 let uncertainState=await page.evaluate(()=>window.desktop.getState());let uncertainOperation=uncertainState.planning.operations.find(o=>o.id===uncertainId);
 assert.equal(uncertainOperation.steps[0].status,'recovery-needed');
 await page.reload();await page.waitForFunction(()=>!!window.desktop);uncertainState=await page.evaluate(()=>window.desktop.refresh());
 uncertainOperation=uncertainState.planning.operations.find(o=>o.id===uncertainId);assert.equal(uncertainOperation.steps[0].status,'recovery-needed');
 const discovered=uncertainState.tasks.find(t=>t.name==='Uncertain recovery child');assert.ok(discovered);
 const discoveredRef={provider:'notion',sourceId:sources[0].id,taskId:discovered.id};
 uncertainState=await page.evaluate(({id,ref})=>window.desktop.reconcileBreakdownStep(id,0,{kind:'existing-task',ref}),{id:uncertainId,ref:discoveredRef});
 assert.equal(uncertainState.planning.operations.find(o=>o.id===uncertainId).status,'in-progress');
 assert.equal(uncertainState.planning.tasks.find(x=>x.ref.taskId===discovered.id).estimateMinutes,15);
 await app.evaluate(()=>{const f=globalThis.__fixture;f.failCreateNumber=f.createRequests+1;f.failCreateMode='ambiguous';});
 await assert.rejects(page.evaluate(({id,parent,steps})=>window.desktop.createBreakdown(id,parent,steps),{id:uncertainId,parent:breakdownParent,steps:uncertainSteps}),/result .* uncertain/i);
 await assert.rejects(page.evaluate(({id,ref})=>window.desktop.reconcileBreakdownStep(id,1,{kind:'existing-task',ref}),{id:uncertainId,ref:discoveredRef}),/already assigned/i);
 uncertainState=await page.evaluate(()=>window.desktop.refresh());const secondDiscovered=uncertainState.tasks.find(t=>t.name==='Second uncertain recovery child');assert.ok(secondDiscovered);
 uncertainState=await page.evaluate(({id,ref})=>window.desktop.reconcileBreakdownStep(id,1,{kind:'existing-task',ref}),{id:uncertainId,ref:{provider:'notion',sourceId:sources[0].id,taskId:secondDiscovered.id}});
 assert.equal(uncertainState.planning.operations.find(o=>o.id===uncertainId).status,'complete');
 await page.evaluate(()=>window.desktop.setSettings({selectedList:'all'}));
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');await page.getByRole('button',{name:'Open Created through bridge',exact:true}).waitFor();
 assert.equal(await page.locator('.sync-banner').count(),0);
 assert.ok(await page.locator('.topbar .sync-status').count());
 await page.getByRole('button',{name:'Add a task',exact:true}).click();
 assert.equal(await page.locator('.draft-panel input[type="date"]').inputValue(),'');
 await page.getByRole('button',{name:'Close new task',exact:true}).click();
 await page.getByRole('button',{name:'Today',exact:true}).click();
 await app.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-1);globalThis.__fixture.pages['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'].properties.due.date.start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;});
 await page.evaluate(()=>window.desktop.refresh());
 await expect(page.getByRole('button',{name:'Open Plan the week',exact:true})).toHaveCount(0);
 await page.getByRole('switch',{name:'Show overdue',exact:true}).check();
 await expect(page.getByRole('button',{name:'Open Plan the week',exact:true})).toBeVisible();
 await page.screenshot({path:path.join(root,'.cache','today-overdue.png')});
 await page.reload();
 await expect(page.getByRole('switch',{name:'Show overdue',exact:true})).toBeChecked();
 await page.evaluate(()=>window.desktop.setSettings({compact:true}));
 await expect(page.getByRole('switch',{name:'Show overdue',exact:true})).toBeChecked();
 await page.screenshot({path:path.join(root,'.cache','today-overdue-compact.png')});
 await page.getByRole('switch',{name:'Show overdue',exact:true}).uncheck();
 await expect(page.getByRole('button',{name:'Open Plan the week',exact:true})).toHaveCount(0);
 await page.evaluate(()=>window.desktop.setSettings({compact:false}));
 await expect(page.getByRole('switch',{name:'Show overdue',exact:true})).not.toBeChecked();
 await page.getByRole('button',{name:'Add a task',exact:true}).click();
 const localToday=await page.evaluate(()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;});
 assert.equal(await page.locator('.draft-panel input[type="date"]').inputValue(),localToday);
 await page.getByRole('textbox',{name:'Task title',exact:true}).fill('Created through interface');
 const notesBox=page.getByLabel('Task notes',{exact:true});
 await notesBox.fill('First line\nSecond line');
 await page.locator('.draft-panel input[type="date"]').fill('2026-10-22');
 await page.getByRole('checkbox',{name:'Favorite this task',exact:true}).check();
 assert.equal((await page.evaluate(()=>window.desktop.getState())).tasks.length,7);
 await page.getByRole('button',{name:'Create task',exact:true}).click();
 await expect(page.locator('.draft-panel')).toHaveCount(0);
 await page.getByRole('button',{name:'All Tasks',exact:true}).click();
 await page.getByRole('button',{name:'Open Created through interface',exact:true}).waitFor();
 const interfaceState=await page.evaluate(()=>window.desktop.getState());
 const interfaceTask=interfaceState.tasks.find(t=>t.name==='Created through interface');
 assert.equal(interfaceTask.due.start,'2026-10-22');assert.ok(interfaceState.stars.includes(interfaceTask.id));
 assert.equal(interfaceTask.notes,'First line\nSecond line');
 await page.getByRole('button',{name:'Open Created through interface',exact:true}).click();
 await expect(notesBox).toHaveValue('First line\nSecond line');
 const saveNotes=page.getByRole('button',{name:'Save changes',exact:true});
 for (const note of ['Updated\nFollow up','']) {
   await notesBox.fill(note);
   await saveNotes.click();
   await expect(saveNotes).toBeDisabled();
   await expect.poll(async()=>page.evaluate(id=>window.desktop.getState().then(s=>s.tasks.find(t=>t.id===id)?.notes),interfaceTask.id)).toBe(note);
   await page.evaluate(()=>window.desktop.refresh());
   await expect(notesBox).toHaveValue(note);
 }
 await notesBox.fill('Local draft');
 await app.evaluate((_,id)=>{
   globalThis.__fixture.pages[id].properties.Notes.rich_text=[{type:'text',plain_text:'Remote edit'}];
 },interfaceTask.id);
 await saveNotes.click();
 await expect(page.locator('.remote-notes')).toContainText('Remote edit');
 await expect(notesBox).toHaveValue('Local draft');
 await page.getByRole('button',{name:'Reload current'}).click();
 await expect(notesBox).toHaveValue('Remote edit');
 await expect(saveNotes).toBeDisabled();


 await page.getByRole('button',{name:'Close task details',exact:true}).click();
 await page.screenshot({path:path.join(root,'.cache','tasks.png')});
 await page.getByRole('button',{name:'Open Plan the week',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.main-column,.detail-scroll')].every(el=>el.scrollWidth<=el.clientWidth+1));
 await page.screenshot({path:path.join(root,'.cache','details.png')});
 await page.getByRole('button',{name:'Close task details',exact:true}).click();
 const previousStatusWrites=await app.evaluate(()=>globalThis.__fixture.writes.filter(w=>w.body.properties.status).length);
 await app.evaluate(()=>{globalThis.__fixture.pauseStatus=true;});
 await page.getByRole('button',{name:'Complete Plan the week',exact:true}).click();
 await page.getByRole('button',{name:'Open Plan the week',exact:true}).waitFor({state:'hidden',timeout:1000});
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await page.getByRole('button',{name:'Open Plan the week',exact:true}).waitFor({timeout:1000});
 assert.equal(await app.evaluate(()=>globalThis.__fixture.pages['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'].properties.status.status.name),'Not started');
 await app.evaluate(()=>{const f=globalThis.__fixture;f.pauseStatus=false;f.releaseStatus?.();});
 await expect.poll(()=>app.evaluate(()=>globalThis.__fixture.writes.filter(w=>w.body.properties.status).length)).toBe(previousStatusWrites+2);
 await page.waitForFunction(async()=>{const s=await window.desktop.getState();return s.tasks.find(t=>t.name==='Plan the week')?.status==='Not started' && !s.sync.syncing;});
 await page.evaluate(()=>window.desktop.setSettings({compact:true}));
 await page.waitForFunction(()=>!!document.querySelector('.compact-shell'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:path.join(root,'.cache','compact.png')});
 await page.getByRole('combobox',{name:'Current list',exact:true}).selectOption('today');
 await page.getByRole('button',{name:'Add a task',exact:true}).click();
 await expect(page.locator('.draft-panel')).toBeVisible();
 assert.equal(await page.locator('.draft-panel input[type="date"]').inputValue(),localToday);
 await page.getByRole('button',{name:'Close new task',exact:true}).click();
 await page.evaluate(()=>window.desktop.setSettings({compact:false}));
 await app.evaluate((_electron,id)=>{globalThis.__fixture.offline=[id];},sources[1].id);
 state=await page.evaluate(()=>window.desktop.refresh());
 assert.equal(state.tasks.length,8);assert.equal(state.sync.onlineSources.length,1);assert.ok(state.sync.errors[sources[1].id]);
 await assert.rejects(page.evaluate(t=>window.desktop.updateTask(t.id,{name:'Offline edit'},t),conflict.task),/offline/i);
 await page.evaluate(t=>window.desktop.toggleStar(t.id),school);
 assert.ok((await page.evaluate(()=>window.desktop.getState())).stars.includes(school.id));
 const fixture=await app.evaluate(()=>globalThis.__fixture);
 assert.equal(fixture.pages[school.id].properties.unmapped.select.name,'Blocked');
 assert.deepEqual(fixture.writes.filter(w=>w.body.properties.section).map(w=>[w.method,w.body.properties.section]),[['POST',{select:{id:'people'}}]]);
 assert.ok(fixture.writes.every(w=>Object.keys(w.body.properties).every(k=>['title','due','status','section','notes'].includes(k))));
 const concurrentId='breakdown-concurrent-identity-fixture';const concurrentSteps=[{name:'Delayed breakdown child',estimateMinutes:30,order:0}];
 await app.evaluate(()=>{globalThis.__fixture.pauseCreateName='Delayed breakdown child';});
 const pendingBreakdown=page.evaluate(({id,parent,steps})=>window.desktop.createBreakdown(id,parent,steps),{id:concurrentId,parent:breakdownParent,steps:concurrentSteps});
 await expect.poll(()=>app.evaluate(()=>globalThis.__fixture.pendingCreateName)).toBe('Delayed breakdown child');
 const unrelatedCreated=await page.evaluate(sourceId=>window.desktop.createTask(sourceId,'Concurrent unrelated task'),sources[0].id);
 const unrelated=unrelatedCreated.tasks.find(t=>t.name==='Concurrent unrelated task');assert.ok(unrelated);
 await app.evaluate(()=>{const f=globalThis.__fixture;f.releaseCreate?.();f.pauseCreateName=null;});
 const concurrentState=await pendingBreakdown;const concurrentOperation=concurrentState.planning.operations.find(o=>o.id===concurrentId);
 const linkedConcurrentChild=concurrentState.tasks.find(t=>t.id===concurrentOperation.steps[0].ref.taskId&&t.sourceId===sources[0].id);
 assert.equal(linkedConcurrentChild.name,'Delayed breakdown child');assert.notEqual(linkedConcurrentChild.id,unrelated.id);
 const persisted=await readFile(path.join(data,'state.json'),'utf8');
 assert.ok(!persisted.includes('fixture-token-only'));
 const encrypted=await readFile(path.join(data,'notion-token.enc'));
 assert.ok(!encrypted.includes(Buffer.from('fixture-token-only')));
 assert.ok(JSON.parse(persisted).lastSync);
 await page.evaluate(()=>window.desktop.disconnect());
 await assert.rejects(readFile(path.join(data,'notion-token.enc')),/ENOENT/);
 const restartId='breakdown-process-restart-fixture';const restartSteps=[{name:'Restart recovery child',estimateMinutes:35,order:0}];
 await page.evaluate(()=>window.desktop.connect('fixture-token-only'));
 await app.evaluate(()=>{const f=globalThis.__fixture;f.failCreateNumber=f.createRequests+1;f.failCreateMode='ambiguous';});
 await assert.rejects(page.evaluate(({id,parent,steps})=>window.desktop.createBreakdown(id,parent,steps),{id:restartId,parent:breakdownParent,steps:restartSteps}),/result .* uncertain/i);
 const beforeRestart=await page.evaluate(()=>window.desktop.refresh());const restartChild=beforeRestart.tasks.find(t=>t.name==='Restart recovery child');assert.ok(restartChild);
 await page.evaluate(()=>window.desktop.disconnect());await app.close();
 app=await electron.launch({args:['.'],env:{...process.env,NOTION_TASKS_USER_DATA:data},timeout:30000});
 const restartedPage=await app.firstWindow();await restartedPage.waitForFunction(()=>!!window.desktop);
 let restartedState=await restartedPage.evaluate(()=>window.desktop.getState());
 assert.equal(restartedState.planning.operations.find(o=>o.id===restartId).steps[0].status,'recovery-needed');
 assert.ok(restartedState.tasks.some(t=>t.id===restartChild.id&&t.sourceId===restartChild.sourceId));
 restartedState=await restartedPage.evaluate(({id,ref})=>window.desktop.reconcileBreakdownStep(id,0,{kind:'existing-task',ref}),{id:restartId,ref:{provider:'notion',sourceId:sources[0].id,taskId:restartChild.id}});
 assert.equal(restartedState.planning.operations.find(o=>o.id===restartId).status,'complete');
 assert.equal(restartedState.planning.tasks.find(x=>x.ref.taskId===restartChild.id).estimateMinutes,35);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',checks:['create, edit, refresh and clear notes','remote note conflicts','section filtering and creation','Kanban drop, complete and reopen','synthetic database URLs','two sources','duplicate source','persisted source tag color','explicit appearance preference','edit correct source','complete and reopen','conflict','create','partial breakdown links and estimates','known failure and safe resume','ambiguous outcome and explicit reconciliation','restart recovery','duplicate child prevention','concurrent task creation keeps exact provider identity','offline writes blocked','offline local star','Status 1 untouched','renderer list and detail','encrypted credential storage','disconnect deletes credential','last successful sync persisted'],writes:fixture.writes.length,data,screenshots:['.cache/tasks.png','.cache/details.png','.cache/compact.png']},null,2));
}finally{await app.close();}
