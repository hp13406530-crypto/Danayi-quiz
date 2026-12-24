export function startApp(CONFIG){
let questionBankPromise=null;
function loadQuestionBank(){
  if(!questionBankPromise)questionBankPromise=import('./question-bank-balanced-v1.js').catch(error=>{questionBankPromise=null;throw error;});
  return questionBankPromise;
}
function warmQuestionBank(){loadQuestionBank().catch(()=>{});}


const $ = id => document.getElementById(id);
const screens = ['homeScreen','joinScreen','lobbyScreen','gameScreen','resultScreen'];
function show(id){screens.forEach(s=>$(s).classList.toggle('hidden',s!==id));try{if(id==='homeScreen')sessionStorage.removeItem('danayi_last_screen');else sessionStorage.setItem('danayi_last_screen',id);}catch(e){}}
function toast(msg){$('toast').textContent=msg;$('toast').classList.remove('hidden');setTimeout(()=>$('toast').classList.add('hidden'),2600)}
let client=null, channel=null, online=false, playerId=crypto.randomUUID(), playerName='', room='', isHost=false;
let players={}, scores={}, matchQuestions=[], qIndex=0, currentQ=null, answered=false, timerHandle=null, endAt=0, matchStarted=false, ageGroup='grade3_5', totalQuestions=20, questionCategory='all';
let requiredAnswerIds=[], questionAnswers=new Set(), questionAdvanceTriggered=false;
let presenceReady=false;
let deferredPrompt=null, pwaWasInstalled=false;
const appIsStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches||window.navigator.standalone===true;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(err=>console.warn('Service worker registration failed:',err));
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;const b=$('installBtn');if(b){b.disabled=false;b.dataset.installReady='true';b.textContent='📲 نصب برنامه و فعال‌سازی اعلان‌ها';}});
let installPushFlowPromise=null;
function activateNotificationsAfterInstall(button){
  if(!installPushFlowPromise)installPushFlowPromise=enableRoomNotifications(button).finally(()=>{if(Notification.permission!=='granted')installPushFlowPromise=null;});
  return installPushFlowPromise;
}
window.addEventListener('appinstalled',()=>{deferredPrompt=null;pwaWasInstalled=true;const b=$('installBtn');if(b)b.textContent='📲 نصب برنامه و فعال‌سازی اعلان‌ها';activateNotificationsAfterInstall(b);});
async function runInstallAndNotifications(button){
  if(!appIsStandalone()){
    if(deferredPrompt){
      try{const promptEvent=deferredPrompt;deferredPrompt=null;await promptEvent.prompt();const choice=await promptEvent.userChoice;
        if(choice.outcome==='accepted'){toast('نصب تأیید شد؛ اکنون اجازه اعلان‌ها را نیز تأیید کن.');await activateNotificationsAfterInstall(button);}
        else toast('نصب لغو شد؛ هر زمان خواستی دوباره تلاش کن.');
        return;
      }catch(error){console.warn('PWA install prompt failed:',error);}
    }
    if(typeof navigator.install==='function'){
      try{await navigator.install();toast('درخواست نصب به Chrome ارسال شد. پس از تأیید نصب، درخواست اجازه اعلان‌ها نمایش داده می‌شود.');return;}catch(error){console.warn('Navigator install failed:',error);}
    }
    toast('برای نصب، منوی سه‌نقطه Chrome را باز کن و «نصب برنامه» را انتخاب کن. پس از نصب، درخواست اجازه اعلان‌ها به‌صورت خودکار تلاش می‌شود.');
    return;
  }
  await activateNotificationsAfterInstall(button);
}
$('installBtn').onclick=()=>runInstallAndNotifications($('installBtn'));
function applyAgeTheme(group){document.body.classList.toggle('age-under7',group==='under7');document.body.classList.toggle('age-school',group!=='under7');const meta=document.querySelector('meta[name=theme-color]');if(meta)meta.setAttribute('content',group==='under7'?'#ff79b5':'#536dfe');}
applyAgeTheme('grade3_5');
const previouslyActive=(()=>{try{return sessionStorage.getItem('danayi_last_screen')}catch(e){return null}})();
if(appIsStandalone()||(previouslyActive&&previouslyActive!=='homeScreen')){
  const installButton=$('installBtn');if(installButton)installButton.hidden=true;
  const guide=document.querySelector('.install-guide');if(guide)guide.hidden=true;
  $('playNoInstall').textContent='▶ ورود به بازی';
  show('joinScreen');warmQuestionBank();
}
const CATEGORY_SETS={
  under7:[['شکل‌ها','🔷 شکل‌ها'],['حروف فارسی','🔤 حروف فارسی'],['عددها','🔢 عددها'],['رنگ‌ها','🎨 رنگ‌ها'],['حیوانات','🐾 حیوانات'],['طبیعت','🌿 طبیعت'],['وسایل','🧸 وسایل'],['پیش‌دبستانی','🧒 پیش‌دبستانی'],['الگوها','🔁 الگوها'],['اندازه‌ها','📏 اندازه‌ها'],['جهت‌ها','🧭 جهت‌ها'],['بهداشت','🧼 بهداشت'],['خوراکی‌ها','🍉 خوراکی‌ها'],['ایمنی','🦺 ایمنی'],['احساسات','💗 احساسات'],['زندگی روزمره','🏡 زندگی روزمره']],
  grade3_5:[['هوش و منطق','🧩 هوش و معما'],['ریاضی','➗ ریاضی'],['علوم','🔬 علوم'],['فارسی','📚 فارسی'],['دینی','🕌 دینی'],['مطالعات اجتماعی','🌍 مطالعات اجتماعی']],
  grade5_7:[['هوش و منطق','🧩 هوش و منطق'],['ریاضی','➗ ریاضی'],['علوم','🔬 علوم'],['فارسی','📚 فارسی'],['مطالعات اجتماعی','🌍 مطالعات اجتماعی'],['دینی','🕌 دینی'],['انگلیسی','🇬🇧 انگلیسی'],['عربی','📝 عربی'],['کار و فناوری','🛠️ کار و فناوری'],['تفکر و پژوهش','🔎 تفکر و پژوهش']]
};
function updateCategoryOptions(){
  const group=$('ageGroup').value;
  const select=$('questionCategory');
  const current=select.value;
  const items=CATEGORY_SETS[group]||CATEGORY_SETS.grade3_5;
  select.innerHTML='<option value="all">🌈 همه منابع</option>'+items.map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('');
  select.value=items.some(item=>item[0]===current)?current:'all';
}
updateCategoryOptions();
$('ageGroup').addEventListener('change',()=>{const group=$('ageGroup').value;updateCategoryOptions();applyAgeTheme(group);questionCategory=$('questionCategory').value||'all';$('ageHint').textContent=group==='under7'?'پرسش‌ها کوتاه، تصویری و مناسب آمادگی دبستان هستند.':group==='grade5_7'?'پرسش‌ها بر اساس موضوعات کتاب‌های پایه پنجم، ششم و هفتم تنظیم می‌شوند.':'پرسش‌ها بر اساس کتاب‌های پایه سوم تا پنجم ابتدایی تنظیم می‌شوند.';syncHostRoomSettings();});
$('questionCategory').addEventListener('change',()=>{questionCategory=$('questionCategory').value||'all';$('roomCategoryLabel').textContent=categoryDisplay(questionCategory);syncHostRoomSettings();});
$('totalQuestionCount').addEventListener('change',()=>{totalQuestions=Number($('totalQuestionCount').value)||20;syncHostRoomSettings();});
function syncHostRoomSettings(){
  if(!online||!isHost||!channel)return;
  channel.track({id:playerId,name:playerName,ageGroup,questionCategory,totalQuestions,joinedAt:Date.now()});
  channel.send({type:'broadcast',event:'room-settings',payload:{host:playerId,ageGroup,questionCategory,totalQuestions}});
  if(advertisedRoom&&directoryChannel){advertisedRoom={...advertisedRoom,ageGroup,questionCategory,totalQuestions};directoryChannel.track(advertisedRoom);}
}
$('playNoInstall').onclick=()=>{show('joinScreen');warmQuestionBank();ensureDirectory().then(renderDirectoryRooms);};
$('backHome').onclick=()=>show('homeScreen');
$('enableNotificationsBtn').onclick=()=>runInstallAndNotifications($('enableNotificationsBtn'));
$('joinBtn').onclick=()=>{warmQuestionBank();createRoom();};
$('practiceBtn').onclick=()=>{warmQuestionBank();joinRoom({practice:true});};
$('copyRoom').onclick=()=>navigator.clipboard?.writeText(room).then(()=>toast('کد اتاق کپی شد.'));
$('startBtn').onclick=startMatch;
$('leaveBtn').onclick=leaveRoom;
$('playAgain').onclick=()=>{show('lobbyScreen');if(online&&isHost)startMatch();else if(!online)startMatch();};
$('backLobby').onclick=()=>show('lobbyScreen');

let supabaseModulePromise=null;
async function connectClient(){
  if(!CONFIG.supabaseUrl||!CONFIG.supabaseKey)return null;
  try{
    supabaseModulePromise ||= import('https://esm.sh/@supabase/supabase-js@2.119.0');
    const {createClient}=await supabaseModulePromise;
    return createClient(CONFIG.supabaseUrl,CONFIG.supabaseKey,{realtime:{params:{eventsPerSecond:10}}});
  }catch(e){console.warn('Supabase load failed:',e);return null;}
}
const VAPID_PUBLIC_KEY=CONFIG.vapidPublicKey||'';
function base64UrlToBytes(value){const padding='='.repeat((4-value.length%4)%4);const base64=(value+padding).replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(base64),c=>c.charCodeAt(0));}
async function ensurePushIdentity(){client=client||await connectClient();if(!client)throw new Error('Push service unavailable');let {data:{session}}=await client.auth.getSession();if(!session){const {data,error}=await client.auth.signInAnonymously();if(error)throw error;session=data.session;}if(!session?.access_token)throw new Error('No device session');return session;}
async function enableRoomNotifications(button){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){toast('این مرورگر از اعلان‌های فوری پشتیبانی نمی‌کند.');return;}
  if(!VAPID_PUBLIC_KEY){toast('تنظیمات اعلان در دسترس نیست؛ لطفاً بعداً تلاش کن.');return;}
  try{
    let permission=Notification.permission;
    if(permission==='default')permission=await Notification.requestPermission();
    if(permission==='denied'){toast('اجازه اعلان قبلاً رد شده است؛ از تنظیمات سایت در Chrome، اعلان‌ها را مجاز کن.');return;}
    if(permission!=='granted'){toast('برای دریافت اعلان اتاق‌های جدید، اجازه اعلان را تأیید کن.');return;}
    const session=await ensurePushIdentity();
    const registration=await navigator.serviceWorker.ready;
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64UrlToBytes(VAPID_PUBLIC_KEY)});
    const {error}=await client.functions.invoke('room-push',{body:{action:'register',subscription:subscription.toJSON()},headers:{Authorization:'Bearer '+session.access_token}});
    if(error)throw error;
    toast('نصب برنامه و فعال‌سازی اعلان‌ها با موفقیت انجام شد. 🔔');
    document.querySelectorAll('[data-install-push]').forEach(b=>{b.textContent='✅ اعلان‌ها فعال هستند';b.disabled=true;});
  }catch(error){console.error('Push subscription failed:',error);toast('فعال‌سازی اعلان انجام نشد؛ اتصال اینترنت و تنظیمات گوشی را بررسی کن.');}
}
async function sendRoomCreatedPush(info){try{const session=await ensurePushIdentity();const {error}=await client.functions.invoke('room-push',{body:{action:'room-created',roomToken:info.roomToken,roomCode:info.roomCode,hostName:info.hostName},headers:{Authorization:'Bearer '+session.access_token}});if(error)throw error;}catch(error){console.warn('Room push notification could not be sent:',error);}}
let directoryChannel=null, directoryReady=false, directoryPromise=null, roomToken=null, roomHostId=null, pendingRoomRequests={};
let advertisedRoom=null, approvedJoin=null;
async function ensureDirectory(){
  if(directoryChannel&&directoryReady)return true;
  if(directoryPromise)return directoryPromise;
  directoryPromise=(async()=>{
    client=client||await connectClient();
    if(!client)return false;
    if(directoryChannel){try{await client.removeChannel(directoryChannel);}catch(e){}directoryChannel=null;}
    directoryChannel=client.channel('quiz-room-directory-v1',{config:{presence:{key:playerId},broadcast:{ack:true}}});
    directoryChannel.on('presence',{event:'sync'},renderDirectoryRooms);
    directoryChannel.on('broadcast',{event:'room-join-request'},({payload})=>{
      if(!advertisedRoom||payload.hostId!==playerId||payload.roomToken!==roomToken)return;
      pendingRoomRequests[payload.requestId]={...payload,receivedAt:Date.now()};
      renderDirectoryRooms();
    });
    directoryChannel.on('broadcast',{event:'room-join-decision'},async({payload})=>{
      const pending=approvedJoin;
      if(!pending||payload.requestId!==pending.requestId||payload.guestId!==playerId||payload.roomToken!==pending.roomToken)return;
      if(!payload.approved){approvedJoin=null;renderDirectoryRooms();toast('میزبان درخواست ورودت را نپذیرفت.');return;}
      const info=pending.room;
      roomHostId=info.hostId||null;
      $('ageGroup').value=info.ageGroup;updateCategoryOptions();$('questionCategory').value=info.questionCategory;
      $('totalQuestionCount').value=String(info.totalQuestions);$('roomCode').value=info.roomCode;
      approvedJoin=null;
      await joinRoom({approved:true,room:info});
    });
    const ok=await new Promise(resolve=>{
      const timeout=setTimeout(()=>resolve(false),9000);
      directoryChannel.subscribe(status=>{
        if(status==='SUBSCRIBED'){clearTimeout(timeout);directoryReady=true;renderDirectoryRooms();resolve(true);}
        else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){clearTimeout(timeout);resolve(false);}
      });
    });
    if(!ok){try{await client.removeChannel(directoryChannel);}catch(e){}directoryChannel=null;directoryReady=false;}
    return ok;
  })();
  const result=await directoryPromise;
  directoryPromise=null;
  return result;
}
function directoryAllRooms(){
  if(!directoryChannel)return [];
  const all=Object.values(directoryChannel.presenceState()).flat().filter(p=>p&&p.kind==='room'&&p.roomCode&&p.hostId);
  const unique=new Map();
  all.forEach(p=>{const key=p.scope+'|'+p.roomCode;if(!unique.has(key))unique.set(key,p);});
  return [...unique.values()].sort((a,b)=>(Number(b.createdAt)||0)-(Number(a.createdAt)||0));
}
function directoryRooms(){return directoryAllRooms().filter(p=>p.status==='waiting');}
function renderDirectoryRooms(){
  const root=$('roomDirectory');if(!root)return;
  const rooms=directoryRooms();root.innerHTML='';
  if(!rooms.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='هنوز اتاقی برای پیوستن ساخته نشده است. می‌توانی اولین اتاق را بسازی.';root.append(empty);}
  rooms.forEach(info=>{
    const card=document.createElement('div');card.className='room-card';
    const title=document.createElement('strong');title.textContent='اتاق '+info.roomCode+' • میزبان: '+info.hostName;
    const details=document.createElement('p');details.textContent=(info.ageGroup==='under7'?'پیش‌دبستانی':info.ageGroup==='grade5_7'?'پایه پنجم تا هفتم':'پایه سوم تا پنجم')+' | منبع: '+categoryDisplay(info.questionCategory)+' | '+info.totalQuestions+' سؤال';
    const status=document.createElement('span');status.className='status';status.textContent='در انتظار بازیکنان';
    card.append(title,details,status);
    if(info.hostId===playerId&&advertisedRoom&&info.roomToken===roomToken){
      const requests=Object.values(pendingRoomRequests).filter(r=>r.hostId===playerId&&r.roomToken===roomToken);
      requests.forEach(req=>{
        const row=document.createElement('div');row.className='request-row';
        const who=document.createElement('span');who.textContent='درخواست ورود از '+req.guestName;
        const accept=document.createElement('button');accept.className='primary';accept.textContent='تأیید ورود';
        accept.onclick=()=>decideRoomRequest(req,true);
        const reject=document.createElement('button');reject.className='soft';reject.textContent='رد';
        reject.onclick=()=>decideRoomRequest(req,false);
        row.append(who,accept,reject);card.append(row);
      });
      const enter=document.createElement('button');enter.className='secondary';enter.textContent='رفتن به اتاق و شروع بازی';
      enter.onclick=()=>show('lobbyScreen');card.append(enter);
    }else{
      const inviteRow=document.createElement('div');inviteRow.className='request-row';
      const guestName=document.createElement('input');
      guestName.type='text';guestName.maxLength=18;guestName.autocomplete='nickname';
      guestName.placeholder='نام بازیکن';guestName.setAttribute('aria-label','نام بازیکن برای ورود به اتاق '+info.roomCode);
      guestName.style.cssText='flex:1;min-width:130px;width:100%;padding:11px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);font:inherit';
      const join=document.createElement('button');join.className='primary';join.textContent='قبول دعوت';
      join.disabled=!!approvedJoin;
      join.onclick=()=>requestRoomEntry(info,guestName);
      inviteRow.append(guestName,join);card.append(inviteRow);
    }
    root.append(card);
  });
}
async function requestRoomEntry(info, nameField){
  const name=String(nameField?.value||'').trim().slice(0,18);
  if(!name){toast('نام بازیکن را در همین قسمت وارد کن.');nameField?.focus();return;}
  if(!await ensureDirectory()){toast('اتصال به فهرست اتاق‌ها برقرار نشد؛ دوباره تلاش کن.');return;}
  const requestId=crypto.randomUUID();
  approvedJoin={requestId,roomToken:info.roomToken,room:info};
  const result=await directoryChannel.send({type:'broadcast',event:'room-join-request',payload:{requestId,roomToken:info.roomToken,roomCode:info.roomCode,scope:info.scope,hostId:info.hostId,guestId:playerId,guestName:name}});
  if(result!=='ok'){approvedJoin=null;toast('ارسال درخواست انجام نشد؛ اتصال اینترنت را بررسی کن.');return;}
  toast('درخواستت برای میزبان ارسال شد؛ منتظر تأیید بمان.');
  renderDirectoryRooms();
}
async function decideRoomRequest(req,approved){
  if(!directoryChannel||!advertisedRoom||req.hostId!==playerId||req.roomToken!==roomToken)return;
  const result=await directoryChannel.send({type:'broadcast',event:'room-join-decision',payload:{requestId:req.requestId,roomToken,guestId:req.guestId,approved}});
  if(result==='ok'){delete pendingRoomRequests[req.requestId];renderDirectoryRooms();toast(approved?'درخواست بازیکن تأیید شد.':'درخواست رد شد.');}
  else toast('ارسال پاسخ به بازیکن انجام نشد.');
}
async function createRoom(){
  const name=$('playerName').value.trim().slice(0,18);
  if(channel){toast('ابتدا از اتاق فعلی خارج شو.');return;}
  if(!name){toast('لطفاً ابتدا نام بازیکن را وارد کن.');$('playerName').focus();return;}
  const code=$('roomCode').value.trim().replace(/\s/g,'').slice(0,8);
  if(!code){toast('برای ساخت اتاق یک کد دلخواه وارد کن.');$('roomCode').focus();return;}
  if(code==='تمرینی'){toast('برای ساخت اتاق آنلاین، کدی غیر از «تمرینی» انتخاب کن.');return;}
  if(!await ensureDirectory()){toast('اتصال به فهرست مشترک اتاق‌ها برقرار نشد؛ ساخت اتاق ممکن نیست.');return;}
  const age=$('ageGroup').value,scope=age==='under7'?'preschool':age==='grade5_7'?'grade5_7':'grade3_5';
  if(directoryAllRooms().some(p=>p.scope===scope&&p.roomCode===code)){toast('این کد اتاق در حال حاضر استفاده می‌شود؛ کد دیگری انتخاب کن.');return;}
  roomToken=crypto.randomUUID();
  roomHostId=playerId;
  await joinRoom({host:true});
  if(!online||!isHost){toast('اتاق آنلاین ساخته نشد؛ وضعیت اتصال را بررسی کن.');return;}
  advertisedRoom={kind:'room',roomCode:room,scope,hostId:playerId,hostName:playerName,ageGroup,questionCategory,totalQuestions,createdAt:Date.now(),roomToken,status:'waiting'};
  const result=await directoryChannel.track(advertisedRoom);
  if(result!=='ok'){advertisedRoom=null;await leaveRoom();toast('اتاق ساخته شد اما در فهرست عمومی ثبت نشد؛ لطفاً دوباره تلاش کن.');return;}
  $('ageGroup').disabled=true;$('roomCode').disabled=true;
  renderDirectoryRooms();show('joinScreen');toast('اتاق ساخته شد؛ اکنون منتظر درخواست بازیکنان باش.');
  sendRoomCreatedPush(advertisedRoom);
}
async function joinRoom(options={}){
  roomHostId=options.host?playerId:(options.room?.hostId||roomHostId||null);
  ageGroup=options.room?.ageGroup||$('ageGroup').value;
  totalQuestions=Number(options.room?.totalQuestions||$('totalQuestionCount').value)||20;
  applyAgeTheme(ageGroup);
  playerName=$('playerName').value.trim().slice(0,18);
  if(!playerName){toast('لطفاً نام بازیکن را وارد کن.');return;}
  room=options.practice?'تمرینی':(options.room?.roomCode||$('roomCode').value.trim().replace(/\s/g,'').slice(0,8));
  if(!room){toast('برای ساخت اتاق، کد اتاق را وارد کن.');return;}
  questionCategory=options.room?.questionCategory||$('questionCategory').value||'all';
  $('ageGroup').value=ageGroup;updateCategoryOptions();$('questionCategory').value=questionCategory;$('totalQuestionCount').value=String(totalQuestions);
  players={};scores={};online=false;isHost=false;presenceReady=false;
  $('roomCodeLabel').textContent=room+' • '+(ageGroup==='under7'?'پیش‌دبستانی':ageGroup==='grade5_7'?'پایه پنجم تا هفتم':'پایه سوم تا پنجم');
  $('roomCategoryLabel').textContent=categoryDisplay(questionCategory);
  if(room!=='تمرینی')client=client||await connectClient();
  if(client&&room!=='تمرینی'){
    try{
      const roomScope=ageGroup==='under7'?'preschool':ageGroup==='grade5_7'?'grade5_7':'grade3_5';
      channel=client.channel('quiz-room-'+roomScope+'-'+room,{config:{presence:{key:playerId},broadcast:{ack:true}}});
      channel.on('presence',{event:'sync'},()=>refreshRoomPresence());
      channel.on('broadcast',{event:'room-settings'},({payload})=>{if(payload.host!==playerId){ageGroup=payload.ageGroup||ageGroup;$('ageGroup').value=ageGroup;updateCategoryOptions();applyAgeTheme(ageGroup);questionCategory=payload.questionCategory||'all';$('questionCategory').value=questionCategory;totalQuestions=Number(payload.totalQuestions)||totalQuestions;$('totalQuestionCount').value=String(totalQuestions);$('roomCategoryLabel').textContent=categoryDisplay(questionCategory);}});
      channel.on('broadcast',{event:'game-start'},({payload})=>{roomHostId=payload.host||roomHostId;if(payload.host!==playerId){isHost=false;matchStarted=true;ageGroup=payload.ageGroup||ageGroup;questionCategory=payload.questionCategory||'all';matchQuestions=payload.questions;totalQuestions=payload.totalQuestions||matchQuestions.length||20;qIndex=payload.index||0;showQuestion(payload.question,payload.endAt,payload.participantIds||[]);show('gameScreen');}});
      channel.on('broadcast',{event:'question'},({payload})=>{if(payload.host!==playerId){ageGroup=payload.ageGroup||ageGroup;qIndex=payload.index;showQuestion(payload.question,payload.endAt,payload.participantIds||[]);}});
      channel.on('broadcast',{event:'score'},({payload})=>{scores[payload.id]=payload.score;if(players[payload.id])players[payload.id].score=payload.score;renderScores();renderPlayers();});
      channel.on('broadcast',{event:'answered'},({payload})=>{if(isAuthoritativeHost()&&matchStarted&&payload.index===qIndex){questionAnswers.add(payload.id);checkAllPlayersAnswered();}});
      channel.on('broadcast',{event:'timer-expired'},({payload})=>{if(!matchStarted||payload.index!==qIndex)return;if(isHost)triggerDeadlineAdvance();else startTransitionCountdown(3,false);});
      channel.on('broadcast',{event:'transition'},({payload})=>{if(payload.host!==playerId&&matchStarted&&!$('timerLabel').textContent.includes('سؤال بعدی تا'))startTransitionCountdown(3,false);});
      channel.on('broadcast',{event:'finish'},({payload})=>{if(payload.host!==playerId)finishMatch(payload.scores);});
      channel.on('broadcast',{event:'state-request'},({payload})=>{if(isHost&&matchStarted)channel.send({type:'broadcast',event:'state-response',payload:{to:payload.id,host:playerId,ageGroup,questionCategory,index:qIndex,question:currentQ,endAt,questions:matchQuestions,totalQuestions:matchQuestions.length,scores,participantIds:requiredAnswerIds}});});
      channel.on('broadcast',{event:'state-response'},({payload})=>{if(payload.to===playerId&&payload.question){roomHostId=payload.host||roomHostId;isHost=false;ageGroup=payload.ageGroup||ageGroup;questionCategory=payload.questionCategory||'all';matchQuestions=payload.questions;totalQuestions=payload.totalQuestions||matchQuestions.length||20;qIndex=payload.index;scores=payload.scores||{};showQuestion(payload.question,payload.endAt,payload.participantIds||[]);show('gameScreen');}});
      await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('timeout')),9000);channel.subscribe(async status=>{if(status==='SUBSCRIBED'){clearTimeout(timeout);online=true;await channel.track({id:playerId,name:playerName,ageGroup,questionCategory,totalQuestions,joinedAt:Date.now()});await new Promise(resolve=>{let attempts=0;const check=()=>{refreshRoomPresence();if(presenceReady||attempts++>=25){resolve();return;}setTimeout(check,100);};check();});if(!presenceReady)throw new Error('room presence sync timeout');resolve();}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){clearTimeout(timeout);reject(new Error(status));}});});
      $('connectionPill').textContent='اتصال گروهی آنلاین';$('roomStatus').textContent='آنلاین • همگام‌سازی فعال';$('roomStatus').className='status';
      await channel.send({type:'broadcast',event:'state-request',payload:{id:playerId}});
    }catch(e){online=false;isHost=!!options.practice;if(channel){try{await client.removeChannel(channel);}catch(ignore){}channel=null;}toast(options.practice?'اتصال آنلاین برقرار نشد؛ حالت تمرینی فعال شد.':'اتصال اتاق آنلاین برقرار نشد؛ لطفاً دوباره تلاش کن.');}
  }else if(room!=='تمرینی'&&!client){toast('اتصال سرور برقرار نشد؛ ساخت یا ورود آنلاین ممکن نیست.');return;}
  if(!online){
    if(!options.practice)return;
    isHost=true;players[playerId]={id:playerId,name:playerName,score:0,ageGroup};scores[playerId]=0;
    $('connectionPill').textContent='حالت تمرینی';$('roomStatus').textContent='تمرینی / محلی';$('roomStatus').className='status off';
  }
  renderPlayers();
  if(options.host){show('joinScreen');}
  else show('lobbyScreen');
}
function refreshRoomPresence(){
  if(!channel)return;
  const members=Object.values(channel.presenceState()).flat().filter(p=>p&&p.id);
  if(!members.length)return;
  members.sort((a,b)=>(Number(a.joinedAt)||0)-(Number(b.joinedAt)||0)||String(a.id).localeCompare(String(b.id)));
  players={};
  members.forEach(p=>{players[p.id]={id:p.id,name:p.name,score:scores[p.id]||0,ageGroup:p.ageGroup||'grade3_5'};});
  const presenceLeaderId=members[0].id;
  if(!roomHostId)roomHostId=presenceLeaderId;
  isHost=roomHostId===playerId;
  const hostMember=members.find(p=>p.id===roomHostId)||members[0];
  if(hostMember.ageGroup&&hostMember.ageGroup!==ageGroup){ageGroup=hostMember.ageGroup;$('ageGroup').value=ageGroup;updateCategoryOptions();applyAgeTheme(ageGroup);}
  $('ageGroup').disabled=!!advertisedRoom||!isHost;
  if(hostMember.questionCategory){questionCategory=hostMember.questionCategory;$('questionCategory').value=questionCategory;}
  if(Number(hostMember.totalQuestions)>0){totalQuestions=Number(hostMember.totalQuestions);$('totalQuestionCount').value=String(totalQuestions);}
  $('questionCategory').disabled=!isHost;
  $('roomCategoryLabel').textContent=categoryDisplay(questionCategory);
  presenceReady=true;
  renderPlayers();
}
function categoryDisplay(value){
  const labels={'all':'همه منابع','هوش و منطق':'هوش و منطق','ریاضی':'ریاضی','علوم':'علوم','فارسی':'فارسی','دینی':'دینی','مطالعات اجتماعی':'مطالعات اجتماعی','انگلیسی':'انگلیسی','عربی':'عربی','کار و فناوری':'کار و فناوری','تفکر و پژوهش':'تفکر و پژوهش','خوراکی‌ها':'خوراکی‌ها','ایمنی':'ایمنی','احساسات':'احساسات','زندگی روزمره':'زندگی روزمره'};
  return labels[value]||value||'همه منابع';
}
function renderPlayers(){
  const list=$('playerList');list.innerHTML='';
  Object.values(players).forEach(p=>{const el=document.createElement('div');el.className='player'+(p.id===playerId?' me':'');el.textContent=(p.id===playerId?'⭐ ':'🙂 ')+p.name;list.append(el);});
}
function renderScores(){
  const all=Object.values(players).map(p=>({name:p.name,score:scores[p.id]||p.score||0,id:p.id})).sort((a,b)=>b.score-a.score);
  $('liveScores').innerHTML='';all.forEach((p,i)=>{const row=document.createElement('div');row.className='leader';row.innerHTML=`<div>${i+1}. ${escapeHtml(p.name)}</div><div class="rank">${p.score} امتیاز</div>`;$('liveScores').append(row);});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
// Uniform Fisher–Yates shuffle: unbiased and linear-time.
function shuffle(a){const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
// زمان‌بندی متناسب با سختی سؤال: آسان ۱۵، متوسط ۳۰ و دشوار ۵۰ ثانیه.
function getQuestionTiming(q){
  const category=q[0]||'', t=q[2]||'';
  let level=q[5];
  if(!['easy','medium','hard'].includes(level)){
    const hardPattern=/چند مرحله|اگر .* و .* سپس|در یک صف|نسبت|درصد|زاویه|مساحت|کسر|سه.?چهارم|نزدیک.?ترین|استدلال|کدام جمله حتماً/;
    const mediumPattern=/الگو|محیط|ضرب|تقسیم|چند روز|چند دقیقه|هم.?خانواده|مفهوم ضرب.?المثل|تبدیل|چرخه/;
    level=hardPattern.test(t)?'hard':mediumPattern.test(t)||category==='ریاضی'||category==='هوش و منطق'&&t.length>38?'medium':'easy';
  }
  const seconds={easy:15,medium:30,hard:50}[level];
  const labels={easy:'آسان',medium:'متوسط',hard:'دشوار'};
  return {seconds,label:labels[level],level};
}

async function startMatch(){
  let bankModule;try{bankModule=await loadQuestionBank();}catch(e){toast('بارگذاری سؤال‌ها انجام نشد؛ اتصال اینترنت را بررسی کن.');return;}
  if(online&&!presenceReady){toast('در حال هماهنگ‌سازی بازیکنان؛ چند لحظه صبر کن.');return;}if(online&&!isHost){toast('منتظر شروع مسابقه توسط سازنده اتاق بمان.');return;}
  if(online&&isHost&&advertisedRoom&&directoryChannel){advertisedRoom={...advertisedRoom,status:'playing'};await directoryChannel.track(advertisedRoom);renderDirectoryRooms();}
  const bank=ageGroup==='under7'?bankModule.PRESCHOOL_QUESTIONS:ageGroup==='grade5_7'?bankModule.GRADE_5_7_QUESTIONS:bankModule.QUESTIONS;
  const historyKey='danayi_recent_'+ageGroup;
  const keyOf=q=>String(q[2]||'').replace(/\s+/g,' ').trim();
  const sourceBank=questionCategory==='all'?bank:bank.filter(q=>(q[0]||'')===questionCategory);
  if(!sourceBank.length){toast('برای این رده سنی در منبع انتخاب‌شده سؤالی وجود ندارد. منبع دیگری انتخاب کن.');return;}
  // Deduplicate by question text, not category, so a prompt cannot recur under another label.
  const uniqueBank=[...new Map(sourceBank.map(q=>[keyOf(q),q])).values()];
  let played=[];try{played=JSON.parse(localStorage.getItem(historyKey)||'[]');if(!Array.isArray(played))played=[];}catch(e){played=[];}
  // Migrate the previous format: category|question text.
  played=[...new Set(played.map(k=>String(k).includes('|')?String(k).slice(String(k).indexOf('|')+1):String(k)).map(k=>k.replace(/\s+/g,' ').trim()))];
  const answerPositionKey='danayi_last_answer_positions_'+ageGroup;
  let previousAnswerPositions={};
  try{previousAnswerPositions=JSON.parse(localStorage.getItem(answerPositionKey)||'{}');if(!previousAnswerPositions||typeof previousAnswerPositions!=='object'||Array.isArray(previousAnswerPositions))previousAnswerPositions={};}catch(e){previousAnswerPositions={};}
  let fresh=uniqueBank.filter(q=>!played.includes(keyOf(q)));
  // Never repeat early just to reach the requested round length. Start a new
  // cycle only after every unique question in this selected source was used.
  if(fresh.length===0){played=[];fresh=[...uniqueBank];}
  if(questionCategory!=='all'||ageGroup==='under7'){
    matchQuestions=shuffle(fresh).slice(0,totalQuestions);
  }else{
    const selected=[];
    const selectedKeys=new Set();
    const addFromCategory=(category,count)=>{
      if(count<=0)return;
      const pool=shuffle(fresh.filter(q=>(q[0]||'')===category&&!selectedKeys.has(keyOf(q))));
      pool.slice(0,count).forEach(q=>{selected.push(q);selectedKeys.add(keyOf(q));});
    };
    if(ageGroup==='grade5_7'){
      const subjects=['ریاضی','فارسی','علوم','مطالعات اجتماعی','دینی','انگلیسی','عربی','کار و فناوری','تفکر و پژوهش'];
      const quota=Math.floor(totalQuestions/10);
      subjects.forEach(category=>addFromCategory(category,quota));
      addFromCategory('هوش و منطق',totalQuestions-(quota*subjects.length));
    }else{
      const subjects=['ریاضی','فارسی','علوم','دینی','مطالعات اجتماعی'];
      const quota=Math.floor(totalQuestions*3/20);
      subjects.forEach(category=>addFromCategory(category,quota));
      addFromCategory('هوش و منطق',totalQuestions-(quota*subjects.length));
    }
    // If a category has too few unused questions, fill only with other unused
    // questions. The same question can never appear twice in one round.
    const remaining=shuffle(fresh.filter(q=>!selectedKeys.has(keyOf(q))));
    remaining.slice(0,Math.max(0,totalQuestions-selected.length)).forEach(q=>{selected.push(q);selectedKeys.add(keyOf(q));});
    matchQuestions=selected;
  }
  // Mix categories throughout the round instead of presenting subject blocks.
  matchQuestions=shuffle(matchQuestions);
  // Shuffle all answer choices on every round. If a question is repeated,
  // its correct answer is guaranteed to move to a different position.
  matchQuestions=matchQuestions.map(q=>{
    const key=keyOf(q),original=q[3]||[];
    if(original.length!==4)return q;
    const previousIndex=Object.prototype.hasOwnProperty.call(previousAnswerPositions,key)?Number(previousAnswerPositions[key]):-1;
    const order=shuffle([0,1,2,3]);
    let newCorrectIndex=order.indexOf(Number(q[4]));
    if(previousIndex>=0&&newCorrectIndex===previousIndex){
      const swapWith=(newCorrectIndex+1+Math.floor(Math.random()*3))%4;
      [order[newCorrectIndex],order[swapWith]]=[order[swapWith],order[newCorrectIndex]];
      newCorrectIndex=order.indexOf(Number(q[4]));
    }
    const next=[...q];next[3]=order.map(index=>original[index]);next[4]=newCorrectIndex;return next;
  });
  totalQuestions=matchQuestions.length;
  if(matchQuestions.length<Number($('totalQuestionCount').value||20))toast('برای جلوگیری از تکرار، این منبع فعلاً '+matchQuestions.length+' سؤال تازه دارد؛ مسابقه با همین تعداد آغاز می‌شود.');
  const nextAnswerPositions={};
  matchQuestions.forEach(q=>{nextAnswerPositions[keyOf(q)]=Number(q[4]);});
  try{
    localStorage.setItem(historyKey,JSON.stringify([...played,...matchQuestions.map(keyOf)]));
    localStorage.setItem(answerPositionKey,JSON.stringify(nextAnswerPositions));
  }catch(e){}
  qIndex=0;scores={};Object.keys(players).forEach(id=>scores[id]=0);matchStarted=true;
  const firstDuration=getQuestionTiming(matchQuestions[0]).seconds;const firstEnd=Date.now()+firstDuration*1000;
  if(online){channel.send({type:'broadcast',event:'game-start',payload:{host:playerId,ageGroup,questionCategory,questions:matchQuestions,totalQuestions:matchQuestions.length,index:0,question:matchQuestions[0],endAt:firstEnd,participantIds:Object.keys(players)}});}
  showQuestion(matchQuestions[0],firstEnd,Object.keys(players));show('gameScreen');if(online)renderScores();
}
function showQuestion(q,end,participantIds){
  if(!q)return;currentQ=q;answered=false;questionAdvanceTriggered=false;questionAnswers=new Set();
  if(!online){
    // Practice mode has exactly one required responder: the local player.
    requiredAnswerIds=[playerId];
  }else if(Array.isArray(participantIds)){
    requiredAnswerIds=[...new Set(participantIds.filter(Boolean))];
    if(!requiredAnswerIds.includes(playerId))requiredAnswerIds.push(playerId);
  }else if(isHost){
    requiredAnswerIds=[...new Set([...Object.keys(players),playerId])];
  }
  endAt=end||Date.now()+getQuestionTiming(q).seconds*1000;
  $('questionCounter').textContent=`سؤال ${qIndex+1} از ${matchQuestions.length||totalQuestions}`;
  $('categoryLabel').textContent=q[1]+' '+q[0];$('questionText').textContent=q[2];
  const preschool=ageGroup==='under7';
  $('questionText').classList.remove('hidden');
  $('visualPrompt').classList.toggle('hidden',!preschool);
  $('visualPrompt').textContent=preschool?(q[6]||q[1]):'';
  const timing=getQuestionTiming(q);$('timerLabel').textContent='⏳ '+timing.seconds+' ثانیه • '+timing.label;
  $('progressBar').style.width=((qIndex+1)/(matchQuestions.length||totalQuestions)*100)+'%';$('feedback').textContent='';
  $('gameHint').textContent=preschool?'به تصویر و جمله کوتاه نگاه کن؛ سپس گزینه درست را انتخاب کن. پاسخ درست: ۱۰ امتیاز':'امتیاز برای پاسخ درست: ۱۰';
  $('answerButtons').innerHTML='';
  q[3].forEach((a,i)=>{const b=document.createElement('button');b.className='answer';b.textContent=preschool?a:['الف','ب','ج','د'][i]+' ـ '+a;if(preschool)b.style.cssText='font-size:clamp(26px,7vw,42px);text-align:center;min-height:84px';b.onclick=()=>chooseAnswer(i,b);$('answerButtons').append(b);});
  if(timerHandle)clearInterval(timerHandle);
  timerHandle=setInterval(()=>{const left=Math.max(0,Math.ceil((endAt-Date.now())/1000));$('timerLabel').textContent='⏳ '+left+' ثانیه';if(left<=0){clearInterval(timerHandle);timerHandle=null;answered=true;disableAnswers();$('feedback').textContent='';if(isHost)triggerDeadlineAdvance();else if(online)startTransitionCountdown(3,false);else triggerDeadlineAdvance();}} ,200);
}
function isAuthoritativeHost(){return isHost;}
function triggerDeadlineAdvance(){
  if(!matchStarted||!isAuthoritativeHost()||questionAdvanceTriggered)return;
  requiredAnswerIds.forEach(id=>questionAnswers.add(id));
  questionAdvanceTriggered=true;
  if(online&&channel)channel.send({type:'broadcast',event:'transition',payload:{host:playerId,seconds:3,index:qIndex}});
  startTransitionCountdown(3,true);
}
function disableAnswers(){[...$('answerButtons').children].forEach(b=>b.disabled=true);}
function chooseAnswer(i,button){
  if(answered)return;
  if(Date.now()>=endAt){
    answered=true;disableAnswers();
    $('feedback').textContent='';
    if(isHost)triggerDeadlineAdvance();
    else if(online)startTransitionCountdown(3,false);
    return;
  }
  answered=true;disableAnswers();
  const correct=i===currentQ[4];
  if(correct){scores[playerId]=(scores[playerId]||0)+10;$('feedback').textContent='آفرین! پاسخ درست بود ⭐';button.classList.add('correct');}
  else{$('feedback').textContent='اشکالی ندارد؛ برای سؤال بعدی آماده شو!';button.classList.add('wrong');$('answerButtons').children[currentQ[4]].classList.add('correct');}
  if(!online){players[playerId].score=scores[playerId];renderScores();questionAnswers.add(playerId);checkAllPlayersAnswered();return;}
  channel.send({type:'broadcast',event:'score',payload:{id:playerId,score:scores[playerId]||0}});
  channel.send({type:'broadcast',event:'answered',payload:{id:playerId,index:qIndex}});
  if(isHost){players[playerId].score=scores[playerId]||0;renderScores();questionAnswers.add(playerId);checkAllPlayersAnswered();}
}
function startTransitionCountdown(seconds=3,advanceAfter=false){
  if(timerHandle)clearInterval(timerHandle);
  let remaining=seconds;
  $('timerLabel').textContent='⏳ سؤال بعدی تا '+remaining+' ثانیه';
  timerHandle=setInterval(()=>{
    remaining--;
    if(remaining>0){$('timerLabel').textContent='⏳ سؤال بعدی تا '+remaining+' ثانیه';return;}
    clearInterval(timerHandle);timerHandle=null;
    $('timerLabel').textContent='⏳ آماده‌ای؟';
    if(advanceAfter){advanceQuestion(true);}
  },1000);
}
function checkAllPlayersAnswered(){
  if(!isAuthoritativeHost()||!matchStarted||questionAdvanceTriggered)return;
  // In local practice, never wait for remote participant IDs.
  const required=online?(requiredAnswerIds.length?requiredAnswerIds:[playerId]):[playerId];
  if(required.every(id=>questionAnswers.has(id))){
    questionAdvanceTriggered=true;
    if(online)channel.send({type:'broadcast',event:'transition',payload:{host:playerId,seconds:3,index:qIndex}});
    startTransitionCountdown(3,true);
  }
}
function advanceQuestion(fromTimer=false){
  if(!isAuthoritativeHost()||!matchStarted||(!fromTimer&&questionAdvanceTriggered))return;
  questionAdvanceTriggered=true;
  if(timerHandle)clearInterval(timerHandle);
  if(qIndex>=matchQuestions.length-1){finishMatch(scores);if(online)channel.send({type:'broadcast',event:'finish',payload:{host:playerId,scores}});return;}
  qIndex++;const next=matchQuestions[qIndex],end=Date.now()+getQuestionTiming(next).seconds*1000;
  const participantIds=requiredAnswerIds.slice();
  if(online)channel.send({type:'broadcast',event:'question',payload:{host:playerId,ageGroup,index:qIndex,question:next,endAt:end,participantIds}});
  showQuestion(next,end,participantIds);
}
function launchWinnerCelebration(){
  const oldLayer=document.getElementById('celebrationLayer');if(oldLayer)oldLayer.remove();
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const layer=document.createElement('div');layer.id='celebrationLayer';layer.className='celebration-layer';layer.setAttribute('aria-hidden','true');
  const colors=['#ff5d8f','#ffd43b','#39bde8','#8b79f7','#55d6a5','#ff9f43'];
  for(let i=0;i<95;i++){
    const bit=document.createElement('i');bit.className='confetti-piece';bit.style.left=(Math.random()*100)+'vw';
    bit.style.backgroundColor=colors[i%colors.length];bit.style.setProperty('--fall-time',(2.8+Math.random()*2.2)+'s');
    bit.style.setProperty('--drift',((Math.random()-.5)*220)+'px');bit.style.setProperty('--twist',(Math.random()*360)+'deg');
    bit.style.animationDelay=(Math.random()*.9)+'s';layer.append(bit);
  }
  document.body.append(layer);setTimeout(()=>layer.remove(),6500);
}
function finishMatch(finalScores){
  matchStarted=false;if(timerHandle)clearInterval(timerHandle);
  const rows=Object.values(players).map(p=>({name:p.name,score:Number(finalScores?.[p.id]??scores[p.id]??p.score??0),id:p.id}))
    .sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'fa'));
  const highScore=rows.length?rows[0].score:0;
  const winners=rows.filter(p=>p.score===highScore);
  const others=rows.filter(p=>p.score!==highScore);
  const mine=rows.find(p=>p.id===playerId);
  $('myFinalScore').textContent='امتیاز تو: '+(mine?.score??0);
  $('resultMessage').textContent=winners.length>1?'مسابقه با تساوی به پایان رسید؛ آفرین به قهرمانان!':'آفرین به همه بازیکنان؛ قهرمان مسابقه مشخص شد!';
  $('winnerNames').textContent=winners.length?winners.map(p=>p.name).join(' و '):'قهرمان مسابقه';
  $('winnerCaption').textContent=winners.length>1?'قهرمانان مشترک • '+highScore+' امتیاز':'بیشترین امتیاز • '+highScore+' امتیاز';
  const stage=$('winnerStage');stage.querySelectorAll('.orbit-player').forEach(el=>el.remove());
  const radius=window.innerWidth<600?118:145;
  others.forEach((p,i)=>{
    const angle=(Math.PI*2*i/Math.max(others.length,1))-(Math.PI/2);
    const node=document.createElement('div');node.className='orbit-player';node.textContent=p.name;node.title=p.name;
    node.style.marginLeft='-55px';node.style.marginTop='-17px';
    node.style.transform='translate('+Math.cos(angle)*radius+'px,'+Math.sin(angle)*radius+'px)';
    stage.append(node);
  });
  $('finalScores').innerHTML='';
  rows.forEach((p,i)=>{const r=document.createElement('div');r.className='leader';const name=document.createElement('div');name.textContent=(winners.some(w=>w.id===p.id)?'👑 ':(['🥇','🥈','🥉'][i]||'⭐ '))+p.name;const score=document.createElement('div');score.className='rank';score.textContent=p.score+' امتیاز';r.append(name,score);$('finalScores').append(r);});
  show('resultScreen');launchWinnerCelebration();
}
async function leaveRoom(){
  if(timerHandle)clearInterval(timerHandle);
  if(channel){try{await channel.untrack();await client.removeChannel(channel);}catch(e){}}
  channel=null;online=false;matchStarted=false;presenceReady=false;
  if(advertisedRoom&&directoryChannel){try{await directoryChannel.untrack();}catch(e){}}
  advertisedRoom=null;roomToken=null;roomHostId=null;pendingRoomRequests={};isHost=false;
  $('ageGroup').disabled=false;$('questionCategory').disabled=false;$('roomCode').disabled=false;
  show('homeScreen');
}
$('playerName').addEventListener('focus',()=>{ensureDirectory().then(renderDirectoryRooms);},{once:true});
if(!$('joinScreen').classList.contains('hidden'))ensureDirectory().then(renderDirectoryRooms);
$('playerName').addEventListener('keydown',e=>{if(e.key==='Enter')createRoom();});
}
