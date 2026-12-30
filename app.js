
// ── Firebase ──
const FIREBASE_CONFIG={
  apiKey:"AIzaSyCL37JohDOJ0fbCVrhGHys_7jEEO8zfE2U",
  authDomain:"fire-safety-6ba08.firebaseapp.com",
  databaseURL:"https://fire-safety-6ba08-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:"fire-safety-6ba08",
  storageBucket:"fire-safety-6ba08.firebasestorage.app",
  messagingSenderId:"585109331074",
  appId:"1:585109331074:web:b1a5764ca868196684689b"
};

// ── 기본값 ──
const DEFAULT_USER_PW  = 'fire1234';   // 일반 비밀번호
const DEFAULT_ADMIN_PW = 'admin9999';  // 관리자 비밀번호

const BLD_CONFIG = {
  jongham: {
    name:'종합관', icon:'🏢',
    schedules:[
      {month:2, type:'종합', label:'상반기 종합점검'},
      {month:8, type:'작동', label:'하반기 작동점검'}
    ]
  },
  seomigam: {
    name:'서미감관', icon:'🏛️',
    schedules:[
      {month:5, type:'작동', label:'상반기 작동점검'},
      {month:11, type:'종합', label:'하반기 종합점검'}
    ]
  }
};

function getFYLabel(fy){ return `${fy}년도 (${fy}.03.01 ~ ${fy+1}.02.28)`; }
function getCurrentFY(){
  const now = new Date();
  return now.getMonth() >= 2 ? now.getFullYear() : now.getFullYear()-1;
}
function getFYRange(fy){ return {start:`${fy}-03-01`, end:`${fy+1}-02-28`}; }
function getItemFY(dateStr){
  if(!dateStr) return getCurrentFY();
  const d = new Date(dateStr);
  return d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear()-1;
}
const ALL_TABS = [
  {id:'home',label:'🏠 메인보드'},
  {id:'inv',label:'📦 재고'},
  {id:'journal',label:'📝 업무일지'},
  {id:'schedule',label:'📅 일정'},
  {id:'memo',label:'🗒️ 메모'},
  {id:'selfcheck',label:'🔍 자체점검'},
  {id:'jongham',label:'🏢 종합관'},
  {id:'seomigam',label:'🏛️ 서미감관'},
  {id:'extinguisher',label:'🧯 소화기'},
  {id:'todo',label:'☑️ 할일'},
  {id:'facility',label:'🗺️ 시설위치'},
  {id:'firefighter',label:'🚒 자위소방대'},
  {id:'txnHistory',label:'💰 사용내역'},
  {id:'settings',label:'⚙️ 설정'}
];

// ── 상태 ──
let curPage='home',curJF='전체',curMemoF='전체',curJrnType='hospital';
let calYear,calMonth,selDate;
let openCats={};
let db={
  items:[],txns:[],journals:[],schedules:[],memos:[],members:[],
  categories:['소화기류','호스·관창','감지기','밸브류','기타'],
  hospitals:['원주세브란스병원','원주기독병원'],
  univs:['연세대학교 미래캠퍼스','상지대학교'],
  inspections:[],
  remedies:[],
  userPw:DEFAULT_USER_PW,
  adminPw:DEFAULT_ADMIN_PW,
  units:['EA','개','본','롤','박스','세트','kg','L'],
  locations:['신관 지하 전기실','응급센터 지하 하론실','외래센터 2층 PIT실'],
  firefighters:[],
  txnHistory:{
    docTypes:['공사사유서','단순작업의뢰서','물품청구','내부결재'],
    budgets:{},
    records:[]
  }
};
let userName='',isAdmin=false,myTabs=[],isDark=false,firebaseRef=null,firebaseLoaded=false;
let mbrTabState={};

const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const tod=()=>{var d=new Date();d.setHours(d.getHours()+9);return d.toISOString().slice(0,10);};
const getW=()=>userName||'익명';
const catEmoji={'소화기류':'🧯','호스·관창':'🚿','감지기':'📡','밸브류':'🔧','기타':'📦'};

// ── 로그인 ──
function doLogin(){
  const name=document.getElementById('loginName').value.trim();
  const pw=document.getElementById('loginPw').value;
  const err=document.getElementById('loginError');
  if(!name){err.textContent='이름을 입력해 주세요';err.style.display='block';return;}

  const btn=document.querySelector('#loginScreen .btn-primary');
  btn.textContent='확인 중...';btn.disabled=true;

  function checkLogin(d){
    btn.textContent='입장하기';btn.disabled=false;
    const userPw=(d&&d.userPw)||DEFAULT_USER_PW;
    const adminPw=(d&&d.adminPw)||DEFAULT_ADMIN_PW;
    if(d) db=Object.assign(db,d);

    if(pw===adminPw){
      isAdmin=true;userName=name;
      myTabs=ALL_TABS.map(function(t){return t.id;});
      localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
      enterApp();
    } else if(pw===userPw){
      isAdmin=false;userName=name;
      const members=d&&d.members ? (Array.isArray(d.members)?d.members:Object.values(d.members)) : (db.members||[]);
      const member=members.find(function(m){return m.name===name;});
      if(!member){
        // 팀원 목록에 없으면 기본 탭만
        myTabs=['home'];
        localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
      } else {
        myTabs=member.tabs||['home'];
        localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
      }
      enterApp();
    } else {
      err.textContent='비밀번호가 올바르지 않습니다';err.style.display='block';
      document.getElementById('loginPw').value='';
    }
  }

  // Firebase에서 최신 데이터 받아온 뒤 로그인
  if(typeof firebase!=='undefined'&&firebase.apps&&firebase.apps.length){
    firebase.database().ref('sobangtm').once('value').then(function(snap){
      checkLogin(snap.val());
    }).catch(function(){
      checkLogin(null);
    });
  } else {
    // Firebase 미준비 - 로컬 데이터로 확인
    checkLogin(db);
  }
}

function enterApp(){
  localStorage.setItem('fb_user',userName);
  localStorage.setItem('fb_isAdmin',isAdmin?'1':'0');
  localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
  localStorage.setItem('fb_pwVersion',String(db.pwVersion||0));
  document.getElementById('loginScreen').style.display='none';
  document.getElementById('appWrap').classList.add('visible');
  document.getElementById('userBadge').innerHTML=(isAdmin?'👑 ':'👤 ')+userName;
  document.getElementById('adminPanel').style.display=isAdmin?'block':'none';
  // Firebase 상태 초기화
  const fsEl=document.getElementById('firebaseStatus');
  if(fsEl){fsEl.className='firebase-status disconnected';fsEl.textContent='🔄 Firebase 연결 중...';}
  buildNav();
  renderAll();
  initFirebase(FIREBASE_CONFIG);
}
function confirmLogout(){
  if(confirm(userName+'님, 로그아웃 하시겠습니까?')){
    doLogout();
  }
}
function doLogout(){
  if(!confirm('로그아웃 하시겠습니까?'))return;
  localStorage.removeItem('fb_user');localStorage.removeItem('fb_isAdmin');localStorage.removeItem('fb_myTabs');
  location.reload();
}
function tryAutoLogin(){
  const n=localStorage.getItem('fb_user');
  const a=localStorage.getItem('fb_isAdmin')==='1';
  if(!n) return false;

  // 로딩 화면 표시
  document.getElementById('loginScreen').style.display='flex';
  userName=n; isAdmin=a;

  // Firebase에서 최신 데이터 확인 후 입장
  function doEnterWithFirebase(){
    if(typeof firebase==='undefined'||!firebase.apps||!firebase.apps.length){
      // Firebase 미준비 - 로컬 데이터로 입장
      const t=localStorage.getItem('fb_myTabs');
      if(t) myTabs=JSON.parse(t);
      else myTabs=ALL_TABS.map(function(x){return x.id;});
      enterApp();
      return;
    }
    firebase.database().ref('sobangtm').once('value').then(function(snap){
      const d=snap.val();
      if(d) db=Object.assign(db,d);

      // 최신 팀원 권한 가져오기
      if(!isAdmin){
        const members=db.members||[];
        const member=members.find(function(m){return m.name===n;});
        if(member){
          myTabs=member.tabs||[];
          localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
        } else {
          // 팀원 목록에 없으면 로그아웃
          localStorage.removeItem('fb_user');
          localStorage.removeItem('fb_isAdmin');
          localStorage.removeItem('fb_myTabs');
          document.getElementById('loginScreen').style.display='flex';
          return;
        }
      } else {
        myTabs=ALL_TABS.map(function(x){return x.id;});
      }
      enterApp();
    }).catch(function(){
      // 오류 시 로컬 데이터로 입장
      const t=localStorage.getItem('fb_myTabs');
      if(t) myTabs=JSON.parse(t);
      else myTabs=ALL_TABS.map(function(x){return x.id;});
      enterApp();
    });
  }

  // Firebase SDK 로드 대기
  if(typeof firebase==='undefined'){
    let n2=0;
    ['https://www.gstatic.com/firebasejs/9.22.2/firebase-app-compat.js',
     'https://www.gstatic.com/firebasejs/9.22.2/firebase-database-compat.js'].forEach(function(src){
      const s=document.createElement('script');s.src=src;
      s.onload=function(){
        if(++n2===2){
          try{ if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG); }catch(e){}
          doEnterWithFirebase();
        }
      };
      document.head.appendChild(s);
    });
  } else {
    doEnterWithFirebase();
  }
  return true;
}

// ── 네비 빌드 ──
function buildNav(){
  // myTabs 순서대로 탭 나열 (관리자도 동일)
  var orderedIds = (myTabs&&myTabs.length>0) ? myTabs : ALL_TABS.map(function(t){return t.id;});
  var tabs = orderedIds.map(function(id){return ALL_TABS.find(function(t){return t.id===id;});}).filter(Boolean);
  // myTabs에 없는 탭도 뒤에 추가 (관리자)
  if(isAdmin){
    ALL_TABS.forEach(function(t){if(!orderedIds.includes(t.id))tabs.push(t);});
  }
  document.getElementById('bottomNav').innerHTML=tabs.map(function(t){
    var parts=t.label.split(' ');
    return '<button class="nav-item'+(t.id===curPage?' active':'')+'" data-page="'+t.id+'" onclick="switchPage(\''+t.id+'\')">'+
      '<span class="nav-icon">'+parts[0]+'</span>'+parts.slice(1).join(' ')+
      '</button>';
  }).join('');
  // 현재 페이지가 접근 불가면 첫 탭으로
  if(!isAdmin&&!myTabs.includes(curPage)){
    curPage=myTabs[0]||'inv';
  }
}

// ── 다크모드 ──
function toggleDark(){
  isDark=!isDark;document.body.classList.toggle('dark',isDark);
  localStorage.setItem('fb_dark',isDark?'1':'0');updateDarkUI();
}
function updateDarkUI(){
  document.getElementById('darkBtn').textContent=isDark?'☀️':'🌙';
  const sb=document.getElementById('darkSettingsBtn');
  if(sb)sb.textContent=isDark?'☀️ 라이트 켜기':'🌙 다크 켜기';
}

// ── Firebase ──
function initFirebase(cfg){
  if(typeof firebase==='undefined'){
    let n=0;
    ['https://www.gstatic.com/firebasejs/9.22.2/firebase-app-compat.js',
     'https://www.gstatic.com/firebasejs/9.22.2/firebase-database-compat.js'].forEach(src=>{
      const s=document.createElement('script');s.src=src;
      s.onload=()=>{if(++n===2)setupFB(cfg);};document.head.appendChild(s);
    });
  }else setupFB(cfg);
}
function setupFB(cfg){
  try{
    if(!firebase.apps.length)firebase.initializeApp(cfg);
    firebaseRef=firebase.database().ref('sobangtm');
    var fbFirstLoad = true;
    firebaseRef.on('value',snap=>{
      const d=snap.val();
      if(d){
        db=Object.assign(db,d);
        localStorage.setItem('fb_db',JSON.stringify(db));
        checkKicked();
        if(fbFirstLoad){
          fbFirstLoad = false;
          firebaseLoaded = true; // Firebase 데이터 수신 완료
          // 첫 로드 시 myTabs 최신화
          if(!isAdmin){
            const members=db.members||[];
            const member=members.find(function(m){return m.name===userName;});
            if(member){
              myTabs=member.tabs||[];
              localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
              buildNav(); // 네비도 갱신
            }
          }
          renderAll();
          renderHome();
        } else {
          renderAll();
          renderHome();
        }
      }
      setSyncStatus('ok');
      const el=document.getElementById('firebaseStatus');
      if(el){el.className='firebase-status connected';el.textContent='🟢 실시간 동기화 중';}
    });
  }catch(e){
    setSyncStatus('error');
    const el=document.getElementById('firebaseStatus');
    if(el){el.className='firebase-status disconnected';el.textContent='🔴 연결 오류 — 재시도 중...';}
    // 3초 후 재시도
    setTimeout(()=>setupFB(cfg), 3000);
  }
}
function saveLocal(){
  localStorage.setItem('fb_db',JSON.stringify(db));
  if(firebaseRef){setSyncStatus('syncing');firebaseRef.set(db).then(()=>setSyncStatus('ok')).catch(()=>setSyncStatus('error'));}
}
function saveFirebase(){ saveLocal(); }
function setSyncStatus(s){document.getElementById('syncDot').className='sync-dot'+(s==='syncing'?' syncing':s==='error'?' error':'');}

// ── 페이지 ──
function checkKicked(){
  if(isAdmin) return;
  // 비밀번호 버전 체크 - 변경됐으면 자동 로그아웃
  const savedVersion=parseInt(localStorage.getItem('fb_pwVersion')||'0');
  const currentVersion=db.pwVersion||0;
  if(currentVersion>savedVersion){
    localStorage.removeItem('fb_user');
    localStorage.removeItem('fb_isAdmin');
    localStorage.removeItem('fb_myTabs');
    localStorage.removeItem('fb_pwVersion');
    alert('비밀번호가 변경됐습니다. 다시 로그인해 주세요.');
    location.reload();
    return;
  }
  // 최신 권한으로 업데이트
  const members=db.members||[];
  const member=members.find(function(m){return m.name===userName;});
  if(!member) return;
  if(JSON.stringify(myTabs)!==JSON.stringify(member.tabs)){
    myTabs=member.tabs||[];
    localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
    buildNav();
    renderHome();
  }
}
function switchPage(p){
  if(p==='txnHistory'){curPage=p;document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+p));renderTxnHistory();return;}
  if(!isAdmin&&!myTabs.includes(p)){toast('접근 권한이 없습니다','error');return;}
  curPage=p;
  document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+p));
  document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.page===p));

  renderCurrent();
}
function renderAll(){
  renderInv();renderJournal();renderCalendar();renderMonthSchedule();renderMemo();renderSettings();
  if(document.getElementById('selfcheckContent'))renderSelfCheck();
  if(document.getElementById('extinguisherContent'))renderExtinguisher();
  if(document.getElementById('todoContent'))renderTodo();
  if(document.getElementById('facilityContent'))renderFacility();
  if(document.getElementById('firefighterContent'))renderFirefighter();
  if(document.getElementById('jonghamContent'))renderBuilding('jongham');
  if(document.getElementById('seomigamContent'))renderBuilding('seomigam');
  renderHome(); // 항상 마지막에 - tabs 확정 후
}
function renderCurrent(){
  if(curPage==='inv')renderInv();
  if(curPage==='journal')renderJournal();
  if(curPage==='schedule'){renderCalendar();renderScheduleList();}
  if(curPage==='home') renderHome();
  if(curPage==='selfcheck')renderSelfCheck();
  if(curPage==='extinguisher')renderExtinguisher();
  if(curPage==='todo')renderTodo();
  if(curPage==='facility')renderFacility();
  if(curPage==='firefighter')renderFirefighter();
  if(curPage==='jongham')renderBuilding('jongham');
  if(curPage==='seomigam')renderBuilding('seomigam');
  if(curPage==='memo')renderMemo();
  if(curPage==='settings')renderSettings();
  if(curPage==='txnHistory'){renderTxnHistory();}
}
// FAB 제거됨 - 각 탭 상단 버튼으로 통일

// ── 팀원 관리 ──
function renderMemberList(){
  const el=document.getElementById('memberList');if(!el)return;
  if(!db.members||!db.members.length){el.innerHTML='<div style="font-size:13px;color:var(--text3);text-align:center;padding:12px">등록된 팀원이 없어요</div>';return;}
  el.innerHTML=db.members.map(m=>`
    <div class="member-item">
      <div style="flex:1;min-width:0">
        <div class="member-name">👤 ${m.name}</div>
        <div class="tab-toggle-group" style="margin-top:6px">
          ${ALL_TABS.filter(t=>t.id!=='settings').map(t=>`
            <span class="tab-toggle${(m.tabs||[]).includes(t.id)?' on':''}" onclick="toggleMemberTab('${m.id}','${t.id}')">${t.label}</span>
          `).join('')}
        </div>
      </div>
      <button class="btn btn-xs btn-outline-red" onclick="deleteMember('${m.id}')">삭제</button>
    </div>`).join('');
}
function toggleMemberTab(memberId,tabId){
  const m=db.members.find(x=>x.id===memberId);if(!m)return;
  m.tabs=m.tabs||[];
  if(m.tabs.includes(tabId))m.tabs=m.tabs.filter(t=>t!==tabId);
  else m.tabs.push(tabId);
  saveLocal();renderMemberList();toast('권한 변경됐습니다','success');
}
function openAddMember(){
  document.getElementById('mbr_id').value='';
  document.getElementById('mbr_name').value='';
  mbrTabState={inv:true,journal:true,schedule:true,memo:true};
  openModal('addMember');
  setTimeout(renderMbrTabToggles, 100);
}

function renderMbrTabToggles(){
  const el=document.getElementById('mbrTabToggles');
  if(!el)return;
  el.innerHTML=ALL_TABS.filter(t=>t.id!=='settings').map(t=>{
    const on=mbrTabState[t.id];
    return `<button onclick="toggleMbrTab('${t.id}')" style="padding:8px 14px;border-radius:20px;border:2px solid ${on?'var(--primary)':'var(--border2)'};background:${on?'var(--primary)':'var(--surface)'};color:${on?'#fff':'var(--text2)'};font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;margin:3px">${t.label}</button>`;
  }).join('');
}
function toggleMbrTab(tabId){
  mbrTabState[tabId]=!mbrTabState[tabId];renderMbrTabToggles();
}
function saveMember(){
  const name=document.getElementById('mbr_name').value.trim();
  if(!name){toast('이름을 입력해 주세요','error');return;}
  const tabs=Object.entries(mbrTabState).filter(([,v])=>v).map(([k])=>k);
  db.members=db.members||[];
  db.members.push({id:uid(),name,tabs});
  saveLocal();closeModal('addMember');renderMemberList();toast(name+'님 추가됐습니다','success');
}
function deleteMember(id){
  if(!confirm('팀원을 삭제하시겠습니까?'))return;
  db.members=db.members.filter(x=>x.id!==id);
  saveLocal();renderMemberList();toast('삭제됐습니다');
}
function savePwSettings(){
  const newU=document.getElementById('newUserPw').value.trim();
  const newA=document.getElementById('newAdminPw').value.trim();
  if(!newU&&!newA){toast('변경할 비밀번호를 입력해 주세요','error');return;}
  if(newU){
    db.userPw=newU;
    // 일반 비밀번호 변경 시 버전 업데이트 → 모든 팀원 자동 로그아웃
    db.pwVersion=(db.pwVersion||0)+1;
  }
  if(newA) db.adminPw=newA;
  saveLocal();
  document.getElementById('newUserPw').value='';document.getElementById('newAdminPw').value='';
  toast('비밀번호가 변경됐습니다. 팀원들이 자동 로그아웃됩니다.','success');
}

// ── 재고 (계층) ──
function renderInv(){
  renderLowStockBanner();
  const q=document.getElementById('invSearch').value.trim().toLowerCase();
  const total=db.items.length,low=db.items.filter(it=>it.min>0&&it.qty<=it.min).length;
  document.getElementById('invSummary').innerHTML=`
    <div class="inv-stat"><div class="inv-stat-num" style="color:var(--primary)">${total}</div><div class="inv-stat-label">전체 품목</div></div>
    <div class="inv-stat"><div class="inv-stat-num" style="color:var(--red)">${low}</div><div class="inv-stat-label">부족 품목</div></div>
    <div class="inv-stat"><div class="inv-stat-num" style="color:var(--green)">${total-low}</div><div class="inv-stat-label">정상 품목</div></div>`;
  if(q){
    const filtered=db.items.filter(it=>it.name.toLowerCase().includes(q)||(it.cat&&it.cat.toLowerCase().includes(q))||(it.memo&&it.memo.toLowerCase().includes(q)));
    document.getElementById('invList').innerHTML=filtered.length?filtered.map(it=>itemCardHTML(it)).join(''):'<div class="empty"><div class="empty-icon">🔍</div><div>검색 결과가 없어요</div></div>';
    return;
  }
  const cats=db.categories;
  document.getElementById('invList').innerHTML=cats.map(cat=>{
    const items=db.items.filter(it=>it.cat===cat);
    const lowCnt=items.filter(it=>it.min>0&&it.qty<=it.min).length;
    const isOpen=openCats[cat]||false;
    const totalQty=items.reduce((s,it)=>s+it.qty,0);
    const unit=items[0]?.unit||'개';
    return `<div class="cat-group">
      <div class="cat-group-head${isOpen?' open':''}" onclick="toggleCat('${cat}')">
        <div class="cat-group-left">
          <div class="cat-group-icon">${catEmoji[cat]||'📦'}</div>
          <div>
            <div class="cat-group-name">${cat}</div>
            <div class="cat-group-count">품목 ${items.length}개 · 총 ${totalQty}${unit}${lowCnt>0?` · <span style="color:var(--red)">⚠ 부족 ${lowCnt}개</span>`:''}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          ${lowCnt>0?`<span class="badge b-red">부족</span>`:''}
          <span class="cat-arrow${isOpen?' open':''}">▶</span>
        </div>
      </div>
      <div class="cat-group-body${isOpen?' open':''}" id="catbody-${cat.replace(/[^a-zA-Z0-9가-힣]/g,'_')}">
        ${items.length?items.map(it=>itemCardHTML(it)).join(''):`<div style="padding:16px;text-align:center;color:var(--text3);font-size:13px">등록된 품목이 없어요</div>`}
      </div>
    </div>`;
  }).join('');
}
function toggleCat(cat){openCats[cat]=!openCats[cat];renderInv();}
function itemCardHTML(it){
  const isLow=it.min>0&&it.qty<=it.min;
  const logs=(db.txns||[]).filter(t=>t.itemId===it.id).slice(-3).reverse();
  return `<div class="item-card ${isLow?'low':'ok'}">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
      <div style="flex:1;min-width:0">
        <div class="item-name">${it.name}</div>
        <div class="item-sub">${it.cat||''}${it.loc?' 📍'+it.loc:''}${it.memo?' · '+it.memo:''}</div>
      </div>
      <div style="display:flex;gap:4px;flex-shrink:0">
        <button class="btn btn-xs btn-outline-primary" onclick="openTxn('${it.id}')">입출고</button>
        <button class="btn btn-xs" onclick="openEditItem('${it.id}')">수정</button>
        <button class="btn btn-xs btn-outline-red" onclick="deleteItem('${it.id}')">삭제</button>
      </div>
    </div>
    <div class="item-qty-wrap">
      <button class="qty-btn" onclick="quickQty('${it.id}',-1)" style="color:var(--red)">−</button>
      <div style="text-align:center">
        <input type="number" min="0" value="${it.qty}"
          style="width:64px;font-size:20px;font-weight:700;font-family:monospace;text-align:center;border:1.5px solid var(--border2);border-radius:var(--radius-sm);padding:4px 2px;background:var(--surface);color:${isLow?'var(--red)':'var(--text)'};outline:none"
          onchange="setQtyDirect('${it.id}',this.value)"
          onfocus="this.select()">
        <div class="qty-unit">${it.unit||'개'}</div>
      </div>
      <button class="qty-btn" onclick="quickQty('${it.id}',1)" style="color:var(--green)">＋</button>
      ${it.min>0?`<span class="badge ${isLow?'b-red':'b-green'}">${isLow?'⚠ 부족':'✓ 충분'}</span>`:''}
    </div>
    ${it.min>0?`<div style="font-size:11px;color:var(--text3);margin-top:4px">최소 기준: ${it.min} ${it.unit||'개'}</div>`:''}
    ${logs.length?`<button class="btn btn-xs" style="margin-top:8px;color:var(--text3);border:none;background:none;padding:4px 0" onclick="toggleLog('${it.id}')">📋 최근 입출고 내역</button>
      <div class="log-list" id="log-${it.id}">
        ${logs.map(t=>`<div class="log-row">
          <span class="badge ${t.type==='in'?'b-green':'b-red'}">${t.type==='in'?'입고':'출고'}</span>
          <span style="font-weight:600">${t.type==='in'?'+':'-'}${t.qty}${it.unit||'개'}</span>
          <span style="color:var(--text3);flex:1">${t.memo||''}</span>
          <span style="color:var(--text3)">${t.date||''}</span>
        </div>`).join('')}
      </div>`:''}
  </div>`;
}
function toggleLog(id){const el=document.getElementById('log-'+id);if(el)el.classList.toggle('open');}
function openAddItem(){
  document.getElementById('item_id').value='';document.getElementById('addItemTitle').textContent='품목 추가';
  ['item_name','item_qty','item_min','item_memo'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('item_unit').value='EA';
  document.getElementById('item_unit_btn').textContent='EA ▾';
  document.getElementById('item_loc').value='';
  document.getElementById('item_loc_btn').textContent='선택 안함 ▾';
  renderItemCatSel();openModal('addItem');
}
function openEditItem(id){
  const it=db.items.find(x=>x.id===id);if(!it)return;
  document.getElementById('item_id').value=id;document.getElementById('addItemTitle').textContent='품목 수정';
  document.getElementById('item_name').value=it.name;document.getElementById('item_qty').value=it.qty;
  document.getElementById('item_min').value=it.min||'';
  document.getElementById('item_unit').value=it.unit||'EA';
  document.getElementById('item_unit_btn').textContent=(it.unit||'EA')+' ▾';
  document.getElementById('item_loc').value=it.loc||'';
  document.getElementById('item_loc_btn').textContent=(it.loc||'선택 안함')+' ▾';
  document.getElementById('item_memo').value=it.memo||'';renderItemCatSel(it.cat);openModal('addItem');
}
function renderItemCatSel(cur){document.getElementById('item_cat').innerHTML=db.categories.map(c=>`<option value="${c}"${c===cur?' selected':''}>${c}</option>`).join('');}
function saveItem(){
  const id=document.getElementById('item_id').value,name=document.getElementById('item_name').value.trim();
  const qty=parseInt(document.getElementById('item_qty').value)||0,min=parseInt(document.getElementById('item_min').value)||0;
  const unit=document.getElementById('item_unit').value.trim()||'개',memo=document.getElementById('item_memo').value.trim();
  const cat=document.getElementById('item_cat').value;
  const loc=document.getElementById('item_loc').value;
  if(!name){toast('품목명을 입력해 주세요','error');return;}
  if(id){const it=db.items.find(x=>x.id===id);if(it)Object.assign(it,{name,qty,min,unit,memo,cat,loc});}
  else{db.items.push({id:uid(),name,qty,min,unit,memo,cat,loc,createdAt:tod(),by:getW()});openCats[cat]=true;}
  saveLocal();closeModal('addItem');renderInv();toast(id?'수정됐습니다':'추가됐습니다','success');
}
function deleteItem(id){if(!confirm('삭제하시겠습니까?'))return;db.items=db.items.filter(x=>x.id!==id);db.txns=(db.txns||[]).filter(x=>x.itemId!==id);saveLocal();renderInv();toast('삭제됐습니다');}
function quickQty(id,d){
  const it=db.items.find(x=>x.id===id);if(!it)return;
  it.qty=Math.max(0,it.qty+d);
  db.txns=db.txns||[];db.txns.push({id:uid(),itemId:id,type:d>0?'in':'out',qty:Math.abs(d),memo:'빠른조정',date:tod(),by:getW()});
  saveLocal();renderInv();
}
function setQtyDirect(id, val){
  const it=db.items.find(x=>x.id===id);if(!it)return;
  const newQty=Math.max(0,parseInt(val)||0);
  const diff=newQty-it.qty;
  if(diff===0)return;
  it.qty=newQty;
  db.txns=db.txns||[];
  db.txns.push({id:uid(),itemId:id,type:diff>0?'in':'out',qty:Math.abs(diff),memo:'직접입력',date:tod(),by:getW()});
  saveLocal();renderInv();
}
function openTxn(id){
  const it=db.items.find(x=>x.id===id);if(!it)return;
  document.getElementById('txn_itemId').value=id;document.getElementById('txnTitle').textContent=it.name+' 입출고';
  document.getElementById('txn_qty').value='';document.getElementById('txn_memo').value='';document.getElementById('txn_type').value='';
  document.getElementById('txnInBtn').style.fontWeight='400';document.getElementById('txnOutBtn').style.fontWeight='400';
  openModal('txn');
}
function setTxnType(t){document.getElementById('txn_type').value=t;document.getElementById('txnInBtn').style.fontWeight=t==='in'?'700':'400';document.getElementById('txnOutBtn').style.fontWeight=t==='out'?'700':'400';}
function saveTxn(){
  const id=document.getElementById('txn_itemId').value,type=document.getElementById('txn_type').value;
  const qty=parseInt(document.getElementById('txn_qty').value)||0,memo=document.getElementById('txn_memo').value.trim();
  if(!type){toast('입고/출고를 선택해 주세요','error');return;}
  if(!qty||qty<1){toast('수량을 입력해 주세요','error');return;}
  const it=db.items.find(x=>x.id===id);if(!it)return;
  if(type==='out'&&it.qty<qty){toast('재고 부족 (현재: '+it.qty+')','error');return;}
  it.qty=type==='in'?it.qty+qty:it.qty-qty;
  db.txns=db.txns||[];db.txns.push({id:uid(),itemId:id,type,qty,memo,date:tod(),by:getW()});
  saveLocal();closeModal('txn');renderInv();toast((type==='in'?'입고 ':'출고 ')+qty+(it.unit||'개')+' 처리됐습니다','success');
}

// ── 업무일지 ──
function setJrnType(t){
  curJrnType=t;
  document.getElementById('jrnTypeHosp').style.background=t==='hospital'?'var(--red-light)':'';
  document.getElementById('jrnTypeHosp').style.color=t==='hospital'?'var(--red)':'';
  document.getElementById('jrnTypeHosp').style.fontWeight=t==='hospital'?'700':'400';
  document.getElementById('jrnTypeUniv').style.background=t==='univ'?'var(--teal-light)':'';
  document.getElementById('jrnTypeUniv').style.color=t==='univ'?'var(--teal)':'';
  document.getElementById('jrnTypeUniv').style.fontWeight=t==='univ'?'700':'400';
  const places=t==='hospital'?db.hospitals:db.univs;
  document.getElementById('jrn_place').innerHTML=places.map(p=>`<option value="${p}">${p}</option>`).join('');
  document.getElementById('jrn_type').value=t;
}
function openAddJournal(editId){
  const j=editId?db.journals.find(x=>x.id===editId):null;
  document.getElementById('jrn_id').value=j?j.id:'';document.getElementById('addJrnTitle').textContent=j?'업무일지 수정':'업무일지 작성';
  document.getElementById('jrn_date').value=j?j.date:tod();document.getElementById('jrn_content').value=j?j.content:'';
  setJrnType(j?j.placeType||'hospital':'hospital');if(j)document.getElementById('jrn_place').value=j.place;
  openModal('addJournal');
}
function saveJournal(){
  const id=document.getElementById('jrn_id').value,date=document.getElementById('jrn_date').value;
  const place=document.getElementById('jrn_place').value,placeType=document.getElementById('jrn_type').value||'hospital';
  const content=document.getElementById('jrn_content').value.trim();
  if(!date||!place||!content){toast('날짜, 장소, 내용은 필수입니다','error');return;}
  if(id){const j=db.journals.find(x=>x.id===id);if(j)Object.assign(j,{date,place,placeType,content});}
  else db.journals.push({id:uid(),date,place,placeType,content,createdAt:new Date().toISOString(),by:getW()});
  saveLocal();closeModal('addJournal');renderJournal();toast('저장됐습니다','success');
}
function deleteJournal(id){if(!confirm('삭제하시겠습니까?'))return;db.journals=db.journals.filter(x=>x.id!==id);saveLocal();renderJournal();toast('삭제됐습니다');}
function renderJournal(){
  const filters=['전체',...db.hospitals.map(h=>({l:h,t:'hosp'})),...db.univs.map(u=>({l:u,t:'univ'}))];
  document.getElementById('placeTabs').innerHTML=filters.map((f,i)=>{
    const label=i===0?'전체':f.l,type=i===0?'':f.t,isA=curJF===label;
    return `<div class="filter-chip${isA?' active':''} ${type}" onclick="setJF('${label}')">${label}</div>`;
  }).join('');
  let list=[...db.journals].sort((a,b)=>b.date.localeCompare(a.date));
  if(curJF!=='전체')list=list.filter(j=>j.place===curJF);
  if(!list.length){document.getElementById('journalList').innerHTML='<div class="empty"><div class="empty-icon">📝</div><div>업무일지가 없어요<br>+ 버튼으로 오늘 업무를 기록해 보세요</div></div>';return;}
  const grouped={};list.forEach(j=>{(grouped[j.date]=grouped[j.date]||[]).push(j);});
  document.getElementById('journalList').innerHTML=Object.entries(grouped).map(([date,items])=>`
    <div class="journal-date-group">${date}</div>
    ${items.map(j=>`<div class="journal-card">
      <div class="journal-card-head">
        <span class="journal-place ${j.placeType||'hospital'}">${j.place}</span>
        <div style="display:flex;align-items:center;gap:6px">
          <span style="font-size:11px;color:var(--text3)">${j.by||''}</span>
          <button class="btn btn-xs" onclick="openAddJournal('${j.id}')">수정</button>
          <button class="btn btn-xs btn-outline-red" onclick="deleteJournal('${j.id}')">삭제</button>
        </div>
      </div>
      <div class="journal-content">${j.content}</div>
    </div>`).join('')}`).join('');
}
function setJF(f){curJF=f;renderJournal();}

// ── 일정 ──
const catColor={점검:'var(--red)',교육:'var(--primary)',회의:'var(--green)',공사:'var(--amber)',기타:'var(--purple)'};
function renderCalendar(){
  renderDdayBanner();
  renderMonthSchedule();
  document.getElementById('calMonth').textContent=`${calYear}년 ${calMonth+1}월`;
  const first=new Date(calYear,calMonth,1).getDay(),last=new Date(calYear,calMonth+1,0).getDate();
  const schMap={};db.schedules.forEach(s=>{(schMap[s.date]=schMap[s.date]||[]).push(s);});
  const dows=['일','월','화','수','목','금','토'];
  let h=dows.map(d=>`<div class="cal-dow">${d}</div>`).join('');
  const pl=new Date(calYear,calMonth,0).getDate();
  for(let i=first-1;i>=0;i--)h+=`<div class="cal-day other-month"><span class="cal-num">${pl-i}</span></div>`;
  for(let d=1;d<=last;d++){
    const ds=`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isT=ds===tod(),isSel=ds===selDate,dow=(first+d-1)%7,dots=schMap[ds]||[];
    h+=`<div class="cal-day${isT?' today':''}${isSel?' selected':''} ${dow===0?'sun':dow===6?'sat':''}" onclick="selectDate('${ds}')">
      <span class="cal-num">${d}</span>
      <div class="cal-dots">${dots.slice(0,3).map(s=>`<div class="cal-dot" style="background:${catColor[s.cat]||'var(--gray)'}"></div>`).join('')}</div>
    </div>`;
  }
  const rem=(7-(first+last)%7)%7;for(let i=1;i<=rem;i++)h+=`<div class="cal-day other-month"><span class="cal-num">${i}</span></div>`;
  document.getElementById('calGrid').innerHTML=h;
}
function selectDate(d){selDate=d;renderCalendar();renderScheduleList();}
function moveMonth(d){calMonth+=d;if(calMonth<0){calMonth=11;calYear--;}if(calMonth>11){calMonth=0;calYear++;}renderCalendar();renderMonthSchedule();}
function renderScheduleList(){
  renderDdayBanner();
  document.getElementById('selectedDateLabel').textContent=selDate?`${selDate} 일정`:'일정';
  const list=db.schedules.filter(s=>!selDate||s.date===selDate).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
  if(!list.length){document.getElementById('scheduleList').innerHTML='<div class="empty" style="padding:24px"><div>이 날 일정이 없어요</div></div>';return;}
  document.getElementById('scheduleList').innerHTML=list.map(s=>`
    <div class="sch-item" style="border-left-color:${catColor[s.cat]||'var(--primary)'}">
      <div class="sch-dot" style="background:${catColor[s.cat]||'var(--primary)'}"></div>
      <div style="flex:1;min-width:0">
        <div class="sch-title">${s.title}</div>
        <div class="sch-meta"><span>${s.time||'종일'}</span><span class="badge b-gray">${s.cat||'기타'}</span>${s.memo?`<span>${s.memo}</span>`:''}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:3px">${s.by||''}</div>
      </div>
      <div style="display:flex;gap:4px;flex-direction:column">
        <button class="btn btn-xs" onclick="editSchedule('${s.id}')">수정</button>
        <button class="btn btn-xs btn-outline-red" onclick="deleteSchedule('${s.id}')">삭제</button>
      </div>
    </div>`).join('');
}
function openAddSchedule(){
  document.getElementById('sch_id').value='';document.getElementById('addSchTitle').textContent='일정 추가';
  document.getElementById('sch_title').value='';document.getElementById('sch_date').value=selDate||tod();
  document.getElementById('sch_time').value='';document.getElementById('sch_cat').value='점검';document.getElementById('sch_memo').value='';
  openModal('addSchedule');
}
function editSchedule(id){
  const s=db.schedules.find(x=>x.id===id);if(!s)return;
  document.getElementById('sch_id').value=id;document.getElementById('addSchTitle').textContent='일정 수정';
  document.getElementById('sch_title').value=s.title;document.getElementById('sch_date').value=s.date;
  document.getElementById('sch_time').value=s.time||'';document.getElementById('sch_cat').value=s.cat||'점검';document.getElementById('sch_memo').value=s.memo||'';
  openModal('addSchedule');
}
function saveSchedule(){
  const id=document.getElementById('sch_id').value,title=document.getElementById('sch_title').value.trim();
  const date=document.getElementById('sch_date').value,time=document.getElementById('sch_time').value;
  const cat=document.getElementById('sch_cat').value,memo=document.getElementById('sch_memo').value.trim();
  if(!title||!date){toast('제목과 날짜는 필수입니다','error');return;}
  if(id){const s=db.schedules.find(x=>x.id===id);if(s)Object.assign(s,{title,date,time,cat,memo});}
  else db.schedules.push({id:uid(),title,date,time,cat,memo,by:getW()});
  selDate=date;saveLocal();closeModal('addSchedule');renderCalendar();renderScheduleList();toast('저장됐습니다','success');
}
function deleteSchedule(id){if(!confirm('삭제하시겠습니까?'))return;db.schedules=db.schedules.filter(x=>x.id!==id);saveLocal();renderCalendar();renderScheduleList();toast('삭제됐습니다');}

// ── 설정 ──
function moveTabOrder(tabId, dir){
  if(!isAdmin) return;
  const tabs = myTabs.filter(function(t){return t!=='settings';});
  const idx = tabs.indexOf(tabId);
  if(idx===-1) return;
  const newIdx = idx+dir;
  if(newIdx<0||newIdx>=tabs.length) return;
  tabs.splice(idx,1);
  tabs.splice(newIdx,0,tabId);
  myTabs=[...tabs,'settings'];
  // 팀원 탭에도 적용
  const member=db.members.find(function(m){return m.name===userName;});
  if(member) member.tabs=myTabs;
  localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
  saveLocal();
  buildNav();
  renderSettings();
}
function renderSettings(){
  renderMemberList();
  // 탭 순서 변경 UI
  var tabOrderEl = document.getElementById('tabOrderList');
  if(tabOrderEl && isAdmin){
    var orderedTabs = ALL_TABS.filter(function(t){return t.id!=='settings';});
    // myTabs 순서대로 정렬
    var myOrder = (myTabs||[]).filter(function(id){return id!=='settings';});
    var sorted = myOrder.map(function(id){ return orderedTabs.find(function(t){return t.id===id;}); }).filter(Boolean);
    // myTabs에 없는 탭도 추가
    orderedTabs.forEach(function(t){ if(!myOrder.includes(t.id)) sorted.push(t); });
    var oh='';
    sorted.forEach(function(t, i){
      oh+='<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--surface2);border-radius:var(--radius-sm)">';
      oh+='<span style="font-size:15px">'+t.label.split(' ')[0]+'</span>';
      oh+='<span style="flex:1;font-size:13px;color:var(--text)">'+t.label.split(' ').slice(1).join(' ')+'</span>';
      oh+='<div style="display:flex;gap:4px">';
      var tid=t.id;
      if(i>0) oh+='<button class="btn btn-xs" onclick="moveTabOrder(\'' + tid + '\',-1)">↑</button>';
      if(i<sorted.length-1) oh+='<button class="btn btn-xs" onclick="moveTabOrder(\'' + tid + '\',1)">↓</button>';
      oh+='</div></div>';
    });
    tabOrderEl.innerHTML=oh;
  }
  // 단위 관리
  const unitEl=document.getElementById('unitManageList');
  if(unitEl){
    const units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
    unitEl.innerHTML=units.map(u=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-primary">${u}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removeUnit('${u}')">×</button></div>`).join('');
  }
  // 위치 관리
  const locEl=document.getElementById('locManageList');
  if(locEl){
    const locs=db.locations||[];
    locEl.innerHTML=locs.map(l=>`<div style="display:flex;align-items:center;gap:4px;margin-bottom:4px"><span class="badge b-teal">📍 ${l}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removeLoc('${l.replace(/'/g,"\'")}')">×</button></div>`).join('');
  }
  const hospitalEl=document.getElementById('hospitalList');
  const univEl=document.getElementById('univList');
  const catEl=document.getElementById('catManageList');
  if(hospitalEl)hospitalEl.innerHTML=db.hospitals.map(h=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-red">${h}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removePlace('hospital','${h}')">×</button></div>`).join('');
  if(univEl)univEl.innerHTML=db.univs.map(u=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-teal">${u}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removePlace('univ','${u}')">×</button></div>`).join('');
  if(catEl)catEl.innerHTML=db.categories.map(c=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-gray">${catEmoji[c]||'📦'} ${c}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removeCat('${c}')">×</button></div>`).join('');
  updateDarkUI();
}
function addPlace(type){
  const inp=document.getElementById(type==='hospital'?'newHospital':'newUniv');
  const val=inp.value.trim();if(!val)return;
  if(type==='hospital'){if(!db.hospitals.includes(val))db.hospitals.push(val);}
  else{if(!db.univs.includes(val))db.univs.push(val);}
  inp.value='';saveLocal();renderSettings();renderJournal();toast('추가됐습니다','success');
}
function removePlace(type,val){
  if(type==='hospital')db.hospitals=db.hospitals.filter(x=>x!==val);
  else db.univs=db.univs.filter(x=>x!==val);
  saveLocal();renderSettings();renderJournal();
}
function addCategory(){
  const val=document.getElementById('newCat').value.trim();if(!val)return;
  if(!db.categories.includes(val))db.categories.push(val);
  document.getElementById('newCat').value='';saveLocal();renderSettings();renderInv();toast('추가됐습니다','success');
}
function removeCat(val){db.categories=db.categories.filter(x=>x!==val);saveLocal();renderSettings();renderInv();}

// ── 모달 ──
function openModal(name){document.getElementById('modal-'+name).classList.add('open');}
function closeModal(name){document.getElementById('modal-'+name).classList.remove('open');}
// 모달 바깥 클릭으로 닫히지 않도록 고정

// ── 데이터 ──
function exportData(){
  const a=document.createElement('a');
  a.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(db,null,2));
  a.download='소방업무공유_백업_'+tod()+'.json';a.click();
}
function importClick(){document.getElementById('importFile').click();}
function doImport(e){
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=ev=>{try{db=Object.assign(db,JSON.parse(ev.target.result));saveLocal();renderAll();toast('복원됐습니다','success');}catch{toast('파일 형식이 올바르지 않습니다','error');}};
  r.readAsText(f);
}


// ── 단위 팝업 ──
function openUnitPicker(){
  const units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
  const cur=document.getElementById('item_unit').value||'EA';
  document.getElementById('unitPickerList').innerHTML=units.map(u=>`
    <button onclick="selectUnit('${u}')" style="padding:10px 18px;border-radius:20px;border:2px solid ${u===cur?'var(--primary)':'var(--border2)'};background:${u===cur?'var(--primary)':'var(--surface)'};color:${u===cur?'#fff':'var(--text2)'};font-size:14px;font-weight:600;cursor:pointer;font-family:inherit">${u}</button>
  `).join('');
  document.getElementById('newUnitInput').value='';
  openModal('unitPicker');
}
function selectUnit(u){
  document.getElementById('item_unit').value=u;
  document.getElementById('item_unit_btn').textContent=u+' ▾';
  closeModal('unitPicker');
}
function addUnitAndSelect(){
  const val=document.getElementById('newUnitInput').value.trim();
  if(!val){toast('단위를 입력해 주세요','error');return;}
  db.units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
  if(!db.units.includes(val))db.units.push(val);
  saveLocal();selectUnit(val);
}

// ── 보관위치 팝업 ──
function openLocPicker(){
  const locs=db.locations||[];
  const cur=document.getElementById('item_loc').value||'';
  document.getElementById('locPickerList').innerHTML=`
    <button onclick="selectLoc('')" style="width:100%;padding:12px;border-radius:var(--radius-sm);border:2px solid ${cur===''?'var(--primary)':'var(--border2)'};background:${cur===''?'var(--primary)':'var(--surface)'};color:${cur===''?'#fff':'var(--text2)'};font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:6px">선택 안함</button>
    ${locs.map(l=>`<button onclick="selectLoc('${l.replace(/'/g,"\'")}')" style="width:100%;padding:12px;border-radius:var(--radius-sm);border:2px solid ${l===cur?'var(--primary)':'var(--border2)'};background:${l===cur?'var(--primary)':'var(--surface)'};color:${l===cur?'#fff':'var(--text2)'};font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:6px">📍 ${l}</button>`).join('')}`;
  openModal('locPicker');
}
function selectLoc(l){
  document.getElementById('item_loc').value=l;
  document.getElementById('item_loc_btn').textContent=(l||'선택 안함')+' ▾';
  closeModal('locPicker');
}

// ── 단위/위치 설정 관리 ──
function addUnitSetting(){
  const val=document.getElementById('newUnitSetting').value.trim();if(!val)return;
  db.units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
  if(!db.units.includes(val))db.units.push(val);
  document.getElementById('newUnitSetting').value='';saveLocal();renderSettings();toast('추가됐습니다','success');
}
function removeUnit(val){
  db.units=(db.units||[]).filter(x=>x!==val);saveLocal();renderSettings();
}
function addLocSetting(){
  const val=document.getElementById('newLocSetting').value.trim();if(!val)return;
  db.locations=db.locations||[];
  if(!db.locations.includes(val))db.locations.push(val);
  document.getElementById('newLocSetting').value='';saveLocal();renderSettings();toast('추가됐습니다','success');
}
function removeLoc(val){
  db.locations=(db.locations||[]).filter(x=>x!==val);saveLocal();renderSettings();
}


// ── 일괄 입고 ──
let bulkInSelected = {}; // {itemId: qty}

function openBulkIn(){
  bulkInSelected = {};
  document.getElementById('bulkInDate').value = tod();
  document.getElementById('bulkInMemo').value = '';
  document.getElementById('bulkInSearch').value = '';
  document.getElementById('bulkInSearchResult').style.display = 'none';
  document.getElementById('bulkInSearchResult').innerHTML = '';
  renderBulkInSelected();
  openModal('bulkIn');
}

function filterBulkInList(){
  const q = document.getElementById('bulkInSearch').value.trim();
  const resultEl = document.getElementById('bulkInSearchResult');
  if(!q){ resultEl.style.display='none'; resultEl.innerHTML=''; return; }
  const items = db.items.filter(it =>
    it.name.toLowerCase().includes(q.toLowerCase()) ||
    (it.cat||'').toLowerCase().includes(q.toLowerCase())
  );
  if(!items.length){
    resultEl.style.display='block';
    resultEl.innerHTML='<div style="padding:12px;text-align:center;color:var(--text3);font-size:13px">검색 결과가 없어요</div>';
    return;
  }
  resultEl.style.display='block';
  resultEl.innerHTML = items.map(it => {
    const already = bulkInSelected[it.id] !== undefined;
    return `<div onclick="addBulkInItem('${it.id}')" style="padding:10px 14px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);background:${already?'var(--green-light)':'var(--surface)'};transition:background .1s">
      <div>
        <div style="font-size:13px;font-weight:700;color:var(--text)">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">${it.cat||''} · 현재 ${it.qty}${it.unit||'개'}</div>
      </div>
      <span style="font-size:12px;color:${already?'var(--green)':'var(--primary)'};font-weight:600">${already?'✓ 추가됨':'+ 추가'}</span>
    </div>`;
  }).join('');
}

function addBulkInItem(id){
  if(bulkInSelected[id] !== undefined){ toast('이미 추가된 품목이에요'); return; }
  bulkInSelected[id] = 1;
  document.getElementById('bulkInSearch').value = '';
  document.getElementById('bulkInSearchResult').style.display = 'none';
  document.getElementById('bulkInSearchResult').innerHTML = '';
  renderBulkInSelected();
}

function renderBulkInSelected(){
  const wrap = document.getElementById('bulkInSelectedWrap');
  const list = document.getElementById('bulkInSelectedList');
  const cnt = document.getElementById('bulkInSelectedCount');
  const entries = Object.entries(bulkInSelected);
  if(!entries.length){ wrap.style.display='none'; return; }
  wrap.style.display='block';
  cnt.textContent = `(${entries.length}개)`;
  list.innerHTML = entries.map(([id, qty])=>{
    const it = db.items.find(x=>x.id===id); if(!it) return '';
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface2);border-radius:var(--radius-sm);margin-bottom:6px">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:var(--text)">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">현재 ${it.qty}${it.unit||'개'} → 입고 후 <span id="bulkInAfter_${it.id}" style="color:var(--green);font-weight:700">${it.qty + qty}${it.unit||'개'}</span></div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
        <button onclick="changeBulkInQty('${it.id}',-1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--red)">−</button>
        <input type="number" min="1" value="${qty}" id="bulkInQty_${it.id}"
          style="width:56px;padding:5px 4px;border:1.5px solid var(--border2);border-radius:var(--radius-sm);font-size:14px;font-weight:700;text-align:center;background:var(--surface);color:var(--text);font-family:monospace"
          oninput="bulkInSelected['${it.id}']=Math.max(1,parseInt(this.value)||1);updateBulkInAfter('${it.id}',${it.qty})">
        <button onclick="changeBulkInQty('${it.id}',1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--green)">＋</button>
        <span style="font-size:12px;color:var(--text3)">${it.unit||'개'}</span>
        <button onclick="removeBulkInItem('${it.id}')" style="width:26px;height:26px;border-radius:50%;border:none;background:var(--red-light);color:var(--red);font-size:14px;cursor:pointer">×</button>
      </div>
    </div>`;
  }).join('');
}

function changeBulkInQty(id, d){
  const it = db.items.find(x=>x.id===id); if(!it) return;
  const cur = bulkInSelected[id]||1;
  const next = Math.max(1, cur+d);
  bulkInSelected[id] = next;
  const input = document.getElementById('bulkInQty_'+id);
  if(input) input.value = next;
  updateBulkInAfter(id, it.qty);
}
function updateBulkInAfter(id, curQty){
  const qty = bulkInSelected[id]||1;
  const el = document.getElementById('bulkInAfter_'+id);
  if(el){ const it=db.items.find(x=>x.id===id); el.textContent=(curQty+qty)+(it?it.unit||'개':'개'); }
}
function removeBulkInItem(id){
  delete bulkInSelected[id];
  renderBulkInSelected();
}

function saveBulkIn(){
  const date = document.getElementById('bulkInDate').value;
  const memo = document.getElementById('bulkInMemo').value.trim();
  if(!date){ toast('입고일을 선택해 주세요','error'); return; }
  const entries = Object.entries(bulkInSelected).filter(([,qty])=>qty>0);
  if(!entries.length){ toast('품목을 검색해서 추가해 주세요','error'); return; }
  entries.forEach(([id,qty])=>{
    const it=db.items.find(x=>x.id===id); if(!it) return;
    it.qty += qty;
    db.txns=db.txns||[];
    db.txns.push({id:uid(),itemId:id,type:'in',qty,memo:memo||'입고등록',date,by:getW()});
  });
  saveLocal(); closeModal('bulkIn'); renderInv();
  toast(`${entries.length}개 품목 입고 등록됐습니다`,'success');
  bulkInSelected={};
}

// ── 일괄 사용 (출고) ──
let bulkUseSelected = {}; // {itemId: qty}

function openBulkUse(){
  bulkUseSelected = {};
  document.getElementById('bulkUseDate').value = tod();
  document.getElementById('bulkUseMemo').value = '';
  document.getElementById('bulkUseSearch').value = '';
  document.getElementById('bulkUseSearchResult').style.display = 'none';
  document.getElementById('bulkUseSearchResult').innerHTML = '';
  renderBulkUseSelected();
  openModal('bulkUse');
}

function filterBulkUseList(){
  const q = document.getElementById('bulkUseSearch').value.trim();
  const resultEl = document.getElementById('bulkUseSearchResult');
  if(!q){ resultEl.style.display='none'; resultEl.innerHTML=''; return; }
  const items = db.items.filter(it =>
    it.name.toLowerCase().includes(q.toLowerCase()) ||
    (it.cat||'').toLowerCase().includes(q.toLowerCase())
  );
  if(!items.length){
    resultEl.style.display='block';
    resultEl.innerHTML='<div style="padding:12px;text-align:center;color:var(--text3);font-size:13px">검색 결과가 없어요</div>';
    return;
  }
  resultEl.style.display='block';
  resultEl.innerHTML = items.map(it => {
    const already = bulkUseSelected[it.id] !== undefined;
    const noStock = it.qty <= 0;
    return `<div onclick="${noStock?'toast("재고가 없어요","error")':('addBulkUseItem("'+it.id+'")')}" style="padding:10px 14px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);background:${already?'var(--primary-light)':noStock?'var(--red-light)':'var(--surface)'};transition:background .1s">
      <div>
        <div style="font-size:13px;font-weight:700;color:${noStock?'var(--red)':'var(--text)'}">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">${it.cat||''} · 재고 ${it.qty}${it.unit||'개'}${noStock?' ⚠ 재고없음':''}</div>
      </div>
      <span style="font-size:12px;color:${already?'var(--primary)':noStock?'var(--red)':'var(--primary)'};font-weight:600">${already?'✓ 추가됨':noStock?'재고없음':'+ 추가'}</span>
    </div>`;
  }).join('');
}

function addBulkUseItem(id){
  if(bulkUseSelected[id] !== undefined){ toast('이미 추가된 품목이에요'); return; }
  bulkUseSelected[id] = 1;
  document.getElementById('bulkUseSearch').value = '';
  document.getElementById('bulkUseSearchResult').style.display = 'none';
  document.getElementById('bulkUseSearchResult').innerHTML = '';
  renderBulkUseSelected();
}

function renderBulkUseSelected(){
  const wrap = document.getElementById('bulkUseSelectedWrap');
  const list = document.getElementById('bulkUseSelectedList');
  const cnt = document.getElementById('bulkUseSelectedCount');
  const entries = Object.entries(bulkUseSelected);
  if(!entries.length){ wrap.style.display='none'; return; }
  wrap.style.display='block';
  cnt.textContent = `(${entries.length}개)`;
  list.innerHTML = entries.map(([id,qty])=>{
    const it = db.items.find(x=>x.id===id); if(!it) return '';
    const after = it.qty - qty;
    const isShort = after < 0;
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface2);border-radius:var(--radius-sm);margin-bottom:6px;border:1.5px solid ${isShort?'var(--red)':'transparent'}">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:var(--text)">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">재고 ${it.qty}${it.unit||'개'} → 사용 후 <span id="bulkUseAfter_${it.id}" style="color:${isShort?'var(--red)':'var(--primary)'};font-weight:700">${after}${it.unit||'개'}${isShort?' ⚠부족':''}</span></div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
        <button onclick="changeBulkUseQty('${it.id}',-1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--red)">−</button>
        <input type="number" min="1" value="${qty}" id="bulkUseQty_${it.id}"
          style="width:56px;padding:5px 4px;border:1.5px solid var(--border2);border-radius:var(--radius-sm);font-size:14px;font-weight:700;text-align:center;background:var(--surface);color:var(--text);font-family:monospace"
          oninput="bulkUseSelected['${it.id}']=Math.max(1,parseInt(this.value)||1);updateBulkUseAfter('${it.id}',${it.qty})">
        <button onclick="changeBulkUseQty('${it.id}',1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--green)">＋</button>
        <span style="font-size:12px;color:var(--text3)">${it.unit||'개'}</span>
        <button onclick="removeBulkUseItem('${it.id}')" style="width:26px;height:26px;border-radius:50%;border:none;background:var(--red-light);color:var(--red);font-size:14px;cursor:pointer">×</button>
      </div>
    </div>`;
  }).join('');
}

function changeBulkUseQty(id, d){
  const it = db.items.find(x=>x.id===id); if(!it) return;
  const cur = bulkUseSelected[id]||1;
  const next = Math.max(1, cur+d);
  bulkUseSelected[id] = next;
  const input = document.getElementById('bulkUseQty_'+id);
  if(input) input.value = next;
  updateBulkUseAfter(id, it.qty);
}
function updateBulkUseAfter(id, curQty){
  const qty = bulkUseSelected[id]||1;
  const el = document.getElementById('bulkUseAfter_'+id);
  if(el){
    const it=db.items.find(x=>x.id===id);
    const after=curQty-qty;
    el.textContent=after+(it?it.unit||'개':'개')+(after<0?' ⚠부족':'');
    el.style.color=after<0?'var(--red)':'var(--primary)';
  }
}
function removeBulkUseItem(id){
  delete bulkUseSelected[id];
  renderBulkUseSelected();
}

function saveBulkUse(){
  const date = document.getElementById('bulkUseDate').value;
  const memo = document.getElementById('bulkUseMemo').value.trim();
  if(!date){ toast('사용일을 선택해 주세요','error'); return; }
  const entries = Object.entries(bulkUseSelected).filter(([,qty])=>qty>0);
  if(!entries.length){ toast('품목을 검색해서 추가해 주세요','error'); return; }
  // 재고 부족 체크
  for(const [id,qty] of entries){
    const it=db.items.find(x=>x.id===id); if(!it) continue;
    if(it.qty<qty){ toast(`${it.name} 재고 부족 (현재: ${it.qty}${it.unit||'개'})`,'error'); return; }
  }
  entries.forEach(([id,qty])=>{
    const it=db.items.find(x=>x.id===id); if(!it) return;
    it.qty -= qty;
    db.txns=db.txns||[];
    db.txns.push({id:uid(),itemId:id,type:'out',qty,memo:memo||'사용등록',date,by:getW()});
  });
  saveLocal(); closeModal('bulkUse'); renderInv();
  toast(`${entries.length}개 품목 사용 등록됐습니다`,'success');
  bulkUseSelected={};
}

// ── 재고 부족 배너 ──
function renderLowStockBanner(){
  const el = document.getElementById('lowStockBanner');
  if(!el) return;
  const lowItems = db.items.filter(it => it.min > 0 && it.qty <= it.min);
  if(!lowItems.length){ el.innerHTML=''; return; }
  el.innerHTML = `
    <div style="background:var(--red-light);border:1.5px solid var(--red-border);border-radius:var(--radius-sm);padding:12px 14px;margin-bottom:12px">
      <div style="font-size:13px;font-weight:700;color:var(--red);margin-bottom:8px">⚠️ 재고 부족 품목 ${lowItems.length}개</div>
      ${lowItems.map(it=>`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--red-border);font-size:12px">
          <span style="color:var(--text2);font-weight:600">${it.name}</span>
          <span style="color:var(--red);font-weight:700">${it.qty}${it.unit||'개'} / 최소 ${it.min}${it.unit||'개'}</span>
        </div>`).join('')}
    </div>`;
}

// ── D-day 배너 ──
function renderDdayBanner(){
  const el = document.getElementById('ddayBanner');
  if(!el) return;
  const todStr = tod();
  const upcoming = db.schedules
    .filter(s => s.date >= todStr)
    .sort((a,b) => a.date.localeCompare(b.date));
  const ongoing = upcoming.find(s => s.date === todStr);
  const next = upcoming.find(s => s.date > todStr);
  const target = ongoing || next;
  if(!target){ el.innerHTML=''; return; }
  const diff = Math.ceil((new Date(target.date) - new Date(todStr)) / 86400000);
  const isToday = diff === 0;
  const isUrgent = diff <= 7;
  const bg = isToday ? 'var(--red-light)' : isUrgent ? 'var(--amber-light)' : 'var(--primary-light)';
  const border = isToday ? 'var(--red-border)' : isUrgent ? 'var(--amber-border)' : 'var(--primary-border)';
  const color = isToday ? 'var(--red)' : isUrgent ? 'var(--amber)' : 'var(--primary)';
  const label = isToday ? '📅 오늘 일정' : `📅 D-${diff}`;
  el.innerHTML = `
    <div style="background:${bg};border:1.5px solid ${border};border-radius:var(--radius-sm);padding:12px 16px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;cursor:pointer" onclick="selectDate('${target.date}')">
      <div>
        <div style="font-size:12px;font-weight:700;color:${color};margin-bottom:3px">${label}</div>
        <div style="font-size:14px;font-weight:700;color:var(--text)">${target.title}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:2px">${target.date} ${target.time||''} · ${target.cat||'기타'}</div>
      </div>
      <div style="font-size:26px;font-weight:800;font-family:monospace;color:${color}">${isToday?'TODAY':'D-'+diff}</div>
    </div>`;
}

// ── 입출고 이력 ──
function getFYOptions(){
  // 회계연도: 3/1 ~ 다음해 2/28. 현재 회계연도 계산
  const now = new Date();
  const curFY = now.getMonth() >= 2 ? now.getFullYear() : now.getFullYear()-1;
  const options = [];
  for(let y=curFY; y>=curFY-3; y--){
    options.push({label:`${y}년도 (${y}.03.01 ~ ${y+1}.02.28)`, start:`${y}-03-01`, end:`${y+1}-02-28`});
  }
  return options;
}
function renderTxnHistory(){
  // 회계연도 셀렉트 초기화
  const fyEl = document.getElementById('histFilterFY');
  if(fyEl && fyEl.options.length <= 1){
    getFYOptions().forEach((fy,i)=>{
      const opt = document.createElement('option');
      opt.value = JSON.stringify({start:fy.start,end:fy.end});
      opt.textContent = fy.label;
      if(i===0) opt.selected=true;
      fyEl.appendChild(opt);
    });
  }

  const typeF = document.getElementById('histFilterType')?.value||'';
  const itemF = document.getElementById('histFilterItem')?.value||'';
  const dateF = document.getElementById('histFilterDate')?.value||'';
  const fyVal = document.getElementById('histFilterFY')?.value||'';

  // 품목 필터 옵션 채우기
  const sel = document.getElementById('histFilterItem');
  if(sel && sel.options.length <= 1){
    db.items.forEach(it=>{
      const opt = document.createElement('option');
      opt.value = it.id; opt.textContent = it.name;
      sel.appendChild(opt);
    });
  }

  let txns = [...(db.txns||[])];

  // 회계연도 필터
  if(fyVal){
    try{
      const {start,end} = JSON.parse(fyVal);
      txns = txns.filter(t=>t.date>=start && t.date<=end);
    }catch{}
  }

  if(typeF) txns = txns.filter(t=>t.type===typeF);
  if(itemF) txns = txns.filter(t=>t.itemId===itemF);
  if(dateF) txns = txns.filter(t=>t.date===dateF);
  txns.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||b.id.localeCompare(a.id));

  const el = document.getElementById('txnHistoryList');
  if(!el) return;
  if(!txns.length){
    el.innerHTML='<div class="empty"><div class="empty-icon">🗂️</div><div>이력이 없어요</div></div>';
    return;
  }

  // 날짜별 그룹
  const grouped = {};
  txns.forEach(t=>{ (grouped[t.date||'날짜없음']=grouped[t.date||'날짜없음']||[]).push(t); });

  // 회계연도 요약
  const inTotal = txns.filter(t=>t.type==='in').reduce((s,t)=>s+t.qty,0);
  const outTotal = txns.filter(t=>t.type==='out').reduce((s,t)=>s+t.qty,0);
  const summaryEl = document.getElementById('txnHistorySummary');
  if(summaryEl && txns.length){
    summaryEl.innerHTML=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
      <div style="background:var(--green-light);border:1px solid var(--green-border);border-radius:var(--radius-sm);padding:10px;text-align:center">
        <div style="font-size:11px;color:var(--green);font-weight:600">📥 총 입고</div>
        <div style="font-size:20px;font-weight:700;color:var(--green);font-family:monospace">${inTotal}건</div>
      </div>
      <div style="background:var(--red-light);border:1px solid var(--red-border);border-radius:var(--radius-sm);padding:10px;text-align:center">
        <div style="font-size:11px;color:var(--red);font-weight:600">📤 총 사용</div>
        <div style="font-size:20px;font-weight:700;color:var(--red);font-family:monospace">${outTotal}건</div>
      </div>
    </div>`;
  } else if(summaryEl){ summaryEl.innerHTML=''; }

  el.innerHTML = Object.entries(grouped).map(([date, list])=>`
    <div style="font-size:12px;font-weight:700;color:var(--text3);padding:8px 0 4px;border-bottom:1px solid var(--border);margin-bottom:8px">${date}</div>
    ${list.map(t=>{
      const it = db.items.find(x=>x.id===t.itemId);
      const isIn = t.type==='in';
      return `<div style="background:var(--surface);border-radius:var(--radius-sm);box-shadow:var(--shadow);padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-left:3px solid ${isIn?'var(--green)':'var(--red)'}">
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:700;color:var(--text)">${it?it.name:'삭제된 품목'}</div>
          <div style="font-size:11px;color:var(--text3);margin-top:3px">${t.memo||''} ${t.by?'· '+t.by:''}</div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div style="font-size:16px;font-weight:700;color:${isIn?'var(--green)':'var(--red)'};font-family:monospace">${isIn?'+':'-'}${t.qty}${it?it.unit||'개':'개'}</div>
          <div class="badge ${isIn?'b-green':'b-red'}" style="margin-top:3px">${isIn?'📥 입고':'📤 사용'}</div>
        </div>
      </div>`;
    }).join('')}
  `).join('');
}


// ── 메인보드 ──

// ── 일정 탭 전환 (선택일 / 이번달 전체) ──
let curSchTab = 'day';
function switchSchTab(tab){
  curSchTab = tab;
  const dayBtn = document.getElementById('schTabDay');
  const monthBtn = document.getElementById('schTabMonth');
  const dayView = document.getElementById('schViewDay');
  const monthView = document.getElementById('schViewMonth');
  if(tab==='day'){
    dayBtn.style.background='var(--primary)';dayBtn.style.color='#fff';
    monthBtn.style.background='var(--surface)';monthBtn.style.color='var(--text2)';
    dayView.style.display='block';monthView.style.display='none';
  } else {
    monthBtn.style.background='var(--primary)';monthBtn.style.color='#fff';
    dayBtn.style.background='var(--surface)';dayBtn.style.color='var(--text2)';
    dayView.style.display='none';monthView.style.display='block';
    updateCalMonthLabel();
    renderMonthSchedule();
  }
}
function updateCalMonthLabel(){
  const el = document.getElementById('calMonthMonth');
  if(el) el.textContent = `${calYear}년 ${calMonth+1}월`;
}
function moveMonthAndRefresh(d){
  moveMonth(d);
  updateCalMonthLabel();
  renderMonthSchedule();
}
function renderMonthSchedule(){
  const el = document.getElementById('monthScheduleList'); if(!el) return;
  const titleEl = document.getElementById('schMonthTitle');
  if(titleEl) titleEl.textContent = calYear+'년 '+(calMonth+1)+'월 일정';
  const ym = String(calMonth+1).padStart(2,'0');
  const start = calYear+'-'+ym+'-01';
  const end   = calYear+'-'+ym+'-31';
  const list = db.schedules.filter(function(s){return s.date>=start&&s.date<=end;})
    .sort(function(a,b){return a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'');});
  if(!list.length){
    el.innerHTML='<div class="empty" style="padding:40px"><div class="empty-icon">📅</div><div>이번 달 일정이 없어요</div></div>';
    return;
  }
  var grouped={};
  list.forEach(function(s){if(!grouped[s.date])grouped[s.date]=[];grouped[s.date].push(s);});
  var html='';
  Object.entries(grouped).forEach(function(entry){
    var date=entry[0], items=entry[1];
    var diff=Math.ceil((new Date(date)-new Date(tod()))/86400000);
    var isPast=diff<0, isToday=diff===0, isSel=date===selDate;
    var borderColor=isSel?'var(--primary)':isToday?'var(--amber)':'transparent';
    var headBg=isToday?'var(--amber-light)':isSel?'var(--primary-light)':'var(--surface2)';
    var headColor=isToday?'var(--amber)':isSel?'var(--primary)':isPast?'var(--text3)':'var(--text2)';
    html+='<div id="schDay_'+date+'" style="margin-bottom:12px;border-radius:var(--radius-sm);overflow:hidden;border:2px solid '+borderColor+'">';
    html+='<div style="font-size:12px;font-weight:700;padding:7px 10px;background:'+headBg+';color:'+headColor+';display:flex;align-items:center;gap:8px;cursor:pointer" onclick="selectDate(\''+date+'\')">';
    html+=date;
    if(isToday) html+='<span style="background:var(--amber);color:#fff;font-size:10px;padding:1px 6px;border-radius:10px">오늘</span>';
    if(isSel&&!isToday) html+='<span style="background:var(--primary);color:#fff;font-size:10px;padding:1px 6px;border-radius:10px">선택</span>';
    if(!isPast&&!isToday) html+='<span style="color:var(--primary);font-size:11px;font-weight:800;margin-left:auto">D-'+diff+'</span>';
    if(isPast) html+='<span style="color:var(--text3);font-size:10px;margin-left:auto">지남</span>';
    html+='</div>';
    html+='<div style="padding:4px 6px 6px;background:var(--surface);opacity:'+(isPast?'0.7':'1')+'">';
    items.forEach(function(s){
      var bc=catColor[s.cat]||'var(--primary)';
      html+='<div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:var(--radius-xs);margin-top:4px;border-left:3px solid '+bc+'">';
      html+='<div style="flex:1;min-width:0">';
      html+='<div style="font-size:13px;font-weight:600;color:var(--text)">'+s.title+'</div>';
      html+='<div style="font-size:11px;color:var(--text3);margin-top:2px;display:flex;gap:6px;flex-wrap:wrap">';
      html+='<span>'+(s.time||'종일')+'</span>';
      html+='<span class="badge b-gray" style="font-size:10px">'+(s.cat||'기타')+'</span>';
      if(s.memo) html+='<span>'+s.memo+'</span>';
      html+='</div></div>';
      html+='<div style="display:flex;gap:4px;flex-shrink:0">';
      html+='<button class="btn btn-xs" onclick="editSchedule(\''+s.id+'\')">수정</button>';
      html+='<button class="btn btn-xs btn-outline-red" onclick="deleteSchedule(\''+s.id+'\');renderMonthSchedule()">삭제</button>';
      html+='</div></div>';
    });
    html+='</div></div>';
  });
  el.innerHTML=html;
}

function renderScheduleList(){
  renderDdayBanner();
  document.getElementById('selectedDateLabel').textContent=selDate?`${selDate} 일정`:'일정';
  const list=db.schedules.filter(s=>!selDate||s.date===selDate).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
  if(!list.length){document.getElementById('scheduleList').innerHTML='<div class="empty" style="padding:24px"><div>이 날 일정이 없어요</div></div>';return;}
  document.getElementById('scheduleList').innerHTML=list.map(s=>`
    <div class="sch-item" style="border-left-color:${catColor[s.cat]||'var(--primary)'}">
      <div class="sch-dot" style="background:${catColor[s.cat]||'var(--primary)'}"></div>
      <div style="flex:1;min-width:0">
        <div class="sch-title">${s.title}</div>
        <div class="sch-meta"><span>${s.time||'종일'}</span><span class="badge b-gray">${s.cat||'기타'}</span>${s.memo?`<span>${s.memo}</span>`:''}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:3px">${s.by||''}</div>
      </div>
      <div style="display:flex;gap:4px;flex-direction:column">
        <button class="btn btn-xs" onclick="editSchedule('${s.id}')">수정</button>
        <button class="btn btn-xs btn-outline-red" onclick="deleteSchedule('${s.id}')">삭제</button>
      </div>
    </div>`).join('');
}
function openAddSchedule(){
  document.getElementById('sch_id').value='';document.getElementById('addSchTitle').textContent='일정 추가';
  document.getElementById('sch_title').value='';document.getElementById('sch_date').value=selDate||tod();
  document.getElementById('sch_time').value='';document.getElementById('sch_cat').value='점검';document.getElementById('sch_memo').value='';
  openModal('addSchedule');
}
function editSchedule(id){
  const s=db.schedules.find(x=>x.id===id);if(!s)return;
  document.getElementById('sch_id').value=id;document.getElementById('addSchTitle').textContent='일정 수정';
  document.getElementById('sch_title').value=s.title;document.getElementById('sch_date').value=s.date;
  document.getElementById('sch_time').value=s.time||'';document.getElementById('sch_cat').value=s.cat||'점검';document.getElementById('sch_memo').value=s.memo||'';
  openModal('addSchedule');
}
function saveSchedule(){
  const id=document.getElementById('sch_id').value,title=document.getElementById('sch_title').value.trim();
  const date=document.getElementById('sch_date').value,time=document.getElementById('sch_time').value;
  const cat=document.getElementById('sch_cat').value,memo=document.getElementById('sch_memo').value.trim();
  if(!title||!date){toast('제목과 날짜는 필수입니다','error');return;}
  if(id){const s=db.schedules.find(x=>x.id===id);if(s)Object.assign(s,{title,date,time,cat,memo});}
  else db.schedules.push({id:uid(),title,date,time,cat,memo,by:getW()});
  selDate=date;saveLocal();closeModal('addSchedule');renderCalendar();renderScheduleList();toast('저장됐습니다','success');
}
function deleteSchedule(id){if(!confirm('삭제하시겠습니까?'))return;db.schedules=db.schedules.filter(x=>x.id!==id);saveLocal();renderCalendar();renderScheduleList();toast('삭제됐습니다');}

// ── 메모 ──
const memoCatColor={일반:'var(--amber)',중요:'var(--red)',업무:'var(--primary)',점검:'var(--green)'};
const memoBadge={일반:'b-amber',중요:'b-red',업무:'b-primary',점검:'b-green'};
function setMemoType(v){
  document.getElementById('memo_type').value=v;
  var isNormal=(v==='normal');
  document.getElementById('memo_content_wrap').style.display=isNormal?'':'none';
  document.getElementById('memo_checklist_wrap').style.display=isNormal?'none':'';
  document.getElementById('memo_type_normal_btn').style.background=isNormal?'var(--primary)':'';
  document.getElementById('memo_type_normal_btn').style.color=isNormal?'#fff':'';
  document.getElementById('memo_type_check_btn').style.background=isNormal?'':'var(--green)';
  document.getElementById('memo_type_check_btn').style.color=isNormal?'':'#fff';
}
function openAddMemo(editId){
  const m=editId?db.memos.find(function(x){return x.id===editId;}):null;
  document.getElementById('memo_id').value=m?m.id:'';
  document.getElementById('addMemoTitle').textContent=m?'메모 수정':'메모 추가';
  document.getElementById('memo_title').value=m?m.title:'';
  document.getElementById('memo_cat').value=m?m.cat||'일반':'일반';
  var mtype=m?m.memoType||'normal':'normal';
  setMemoType(mtype);
  if(mtype==='checklist' && m && m.items){
    document.getElementById('memo_checklist_input').value=m.items.map(function(it){return it.text;}).join('\n');
    document.getElementById('memo_content').value='';
  } else {
    document.getElementById('memo_content').value=m?m.content||'':'';
    document.getElementById('memo_checklist_input').value='';
  }
  openModal('addMemo');
}
function saveMemo(){
  const id=document.getElementById('memo_id').value;
  const title=document.getElementById('memo_title').value.trim();
  const cat=document.getElementById('memo_cat').value;
  const memoType=document.getElementById('memo_type').value;
  if(!title){toast('제목은 필수입니다','error');return;}
  var memoData={title:title,cat:cat,memoType:memoType,updatedAt:tod()};
  if(memoType==='checklist'){
    const raw=document.getElementById('memo_checklist_input').value.trim();
    if(!raw){toast('항목을 하나 이상 입력해 주세요','error');return;}
    var newLines=raw.split('\n').map(function(s){return s.trim();}).filter(Boolean);
    if(id){
      const existing=db.memos.find(function(x){return x.id===id;});
      var oldItems=(existing&&existing.items)||[];
      memoData.items=newLines.map(function(text){
        var found=oldItems.find(function(o){return o.text===text;});
        return found||{text:text,done:false};
      });
    } else {
      memoData.items=newLines.map(function(text){return {text:text,done:false};});
    }
    memoData.content='';
  } else {
    const content=document.getElementById('memo_content').value.trim();
    if(!content){toast('내용은 필수입니다','error');return;}
    memoData.content=content;
    memoData.items=[];
  }
  if(id){const m=db.memos.find(function(x){return x.id===id;});if(m)Object.assign(m,memoData);}
  else db.memos.push(Object.assign({id:uid(),createdAt:tod(),by:getW()},memoData));
  saveLocal();saveFirebase();closeModal('addMemo');renderMemo();toast('저장됐습니다','success');
}
function toggleMemoItem(memoId,idx,val){
  const m=db.memos.find(function(x){return x.id===memoId;});
  if(!m||!m.items) return;
  m.items[idx].done=val;
  m.allDone=m.items.every(function(it){return it.done;});
  m.updatedAt=tod();
  saveLocal();saveFirebase();renderMemo();
}
function deleteMemo(id){if(!confirm('삭제하시겠습니까?'))return;db.memos=db.memos.filter(function(x){return x.id!==id;});saveLocal();saveFirebase();renderMemo();toast('삭제됐습니다');}
function renderMemo(){
  const cats=['전체','일반','중요','업무','점검'];
  document.getElementById('memoFilter').innerHTML=cats.map(function(c){return '<div class="filter-chip'+(c===curMemoF?' active':'')+'" onclick="setMemoF(\''+c+'\')">'+c+'</div>';}).join('');
  var list=[...db.memos];if(curMemoF!=='전체')list=list.filter(function(m){return m.cat===curMemoF;});
  list.sort(function(a,b){return b.createdAt.localeCompare(a.createdAt);});
  list=pinSort(list);
  if(!list.length){document.getElementById('memoList').innerHTML='<div class="empty"><div class="empty-icon">🗒️</div><div>메모가 없어요<br>+ 버튼으로 추가해 보세요</div></div>';return;}
  var html='';
  list.forEach(function(m){
    var isCheck=(m.memoType==='checklist');
    var allDone=!!m.allDone;
    var borderColor=allDone?'var(--green)':(memoCatColor[m.cat]||'var(--amber)');
    html+='<div class="memo-card" style="border-left-color:'+borderColor+';opacity:'+(allDone?0.7:1)+';'+pinTint(m.pinned)+'">';
    html+='<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px">';
    html+='<div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">';
    html+='<div style="font-size:14px;font-weight:700;'+(allDone?'text-decoration:line-through;color:var(--text3)':'color:var(--text)')+'">'+m.title+'</div>';
    html+='<span class="badge '+(memoBadge[m.cat]||'b-amber')+'">'+(m.cat||'일반')+'</span>';
    if(isCheck){
      var doneCount=(m.items||[]).filter(function(it){return it.done;}).length;
      var total=(m.items||[]).length;
      html+='<span style="font-size:11px;background:'+(allDone?'var(--green)':'var(--surface2)')+';color:'+(allDone?'#fff':'var(--text2)')+';padding:2px 7px;border-radius:10px">'+(allDone?'✅ 완료':doneCount+'/'+total)+'</span>';
    }
    html+='</div></div>';
    html+='<div style="display:flex;gap:4px;flex-shrink:0">';
    html+=pinBtn('memos',m.id,m.pinned);
    html+='<button class="btn btn-xs" onclick="openAddMemo(\''+m.id+'\')">수정</button>';
    html+='<button class="btn btn-xs btn-outline-red" onclick="deleteMemo(\''+m.id+'\')">삭제</button>';
    html+='</div></div>';
    if(isCheck && m.items && m.items.length){
      var pct=Math.round((m.items.filter(function(it){return it.done;}).length/m.items.length)*100);
      html+='<div style="height:5px;background:var(--border2);border-radius:4px;margin-bottom:10px">';
      html+='<div style="height:5px;background:var(--green);border-radius:4px;width:'+pct+'%;transition:width .3s"></div></div>';
      html+='<div style="display:flex;flex-direction:column;gap:5px">';
      m.items.forEach(function(it,i){
        html+='<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;padding:4px 2px">';
        html+='<input type="checkbox"'+(it.done?' checked':'')+' onchange="toggleMemoItem(\''+m.id+'\','+i+',this.checked)" style="width:16px;height:16px;accent-color:var(--green);cursor:pointer;flex-shrink:0">';
        html+='<span style="'+(it.done?'text-decoration:line-through;color:var(--text3)':'color:var(--text)')+'">'+it.text+'</span>';
        html+='</label>';
      });
      html+='</div>';
    } else if(!isCheck){
      html+='<div style="font-size:13px;color:var(--text2);line-height:1.7;white-space:pre-line">'+m.content+'</div>';
    }
    html+='<div style="font-size:11px;color:var(--text3);margin-top:6px">'+(m.by||'')+' · '+(m.updatedAt?'수정 '+m.updatedAt:m.createdAt)+'</div>';
    html+='</div>';
  });
  document.getElementById('memoList').innerHTML=html;
}
function setMemoF(f){curMemoF=f;renderMemo();}

// ── 설정 ──
function moveTabOrder(tabId, dir){
  if(!isAdmin) return;
  const tabs = myTabs.filter(function(t){return t!=='settings';});
  const idx = tabs.indexOf(tabId);
  if(idx===-1) return;
  const newIdx = idx+dir;
  if(newIdx<0||newIdx>=tabs.length) return;
  tabs.splice(idx,1);
  tabs.splice(newIdx,0,tabId);
  myTabs=[...tabs,'settings'];
  // 팀원 탭에도 적용
  const member=db.members.find(function(m){return m.name===userName;});
  if(member) member.tabs=myTabs;
  localStorage.setItem('fb_myTabs',JSON.stringify(myTabs));
  saveLocal();
  buildNav();
  renderSettings();
}
function renderSettings(){
  renderMemberList();
  // 탭 순서 변경 UI
  var tabOrderEl = document.getElementById('tabOrderList');
  if(tabOrderEl && isAdmin){
    var orderedTabs = ALL_TABS.filter(function(t){return t.id!=='settings';});
    // myTabs 순서대로 정렬
    var myOrder = (myTabs||[]).filter(function(id){return id!=='settings';});
    var sorted = myOrder.map(function(id){ return orderedTabs.find(function(t){return t.id===id;}); }).filter(Boolean);
    // myTabs에 없는 탭도 추가
    orderedTabs.forEach(function(t){ if(!myOrder.includes(t.id)) sorted.push(t); });
    var oh='';
    sorted.forEach(function(t, i){
      oh+='<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--surface2);border-radius:var(--radius-sm)">';
      oh+='<span style="font-size:15px">'+t.label.split(' ')[0]+'</span>';
      oh+='<span style="flex:1;font-size:13px;color:var(--text)">'+t.label.split(' ').slice(1).join(' ')+'</span>';
      oh+='<div style="display:flex;gap:4px">';
      var tid=t.id;
      if(i>0) oh+='<button class="btn btn-xs" onclick="moveTabOrder(\'' + tid + '\',-1)">↑</button>';
      if(i<sorted.length-1) oh+='<button class="btn btn-xs" onclick="moveTabOrder(\'' + tid + '\',1)">↓</button>';
      oh+='</div></div>';
    });
    tabOrderEl.innerHTML=oh;
  }
  // 단위 관리
  const unitEl=document.getElementById('unitManageList');
  if(unitEl){
    const units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
    unitEl.innerHTML=units.map(u=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-primary">${u}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removeUnit('${u}')">×</button></div>`).join('');
  }
  // 위치 관리
  const locEl=document.getElementById('locManageList');
  if(locEl){
    const locs=db.locations||[];
    locEl.innerHTML=locs.map(l=>`<div style="display:flex;align-items:center;gap:4px;margin-bottom:4px"><span class="badge b-teal">📍 ${l}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removeLoc('${l.replace(/'/g,"\'")}')">×</button></div>`).join('');
  }
  const hospitalEl=document.getElementById('hospitalList');
  const univEl=document.getElementById('univList');
  const catEl=document.getElementById('catManageList');
  if(hospitalEl)hospitalEl.innerHTML=db.hospitals.map(h=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-red">${h}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removePlace('hospital','${h}')">×</button></div>`).join('');
  if(univEl)univEl.innerHTML=db.univs.map(u=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-teal">${u}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removePlace('univ','${u}')">×</button></div>`).join('');
  if(catEl)catEl.innerHTML=db.categories.map(c=>`<div style="display:flex;align-items:center;gap:4px"><span class="badge b-gray">${catEmoji[c]||'📦'} ${c}</span><button class="btn btn-xs" style="padding:1px 5px;color:var(--text3);border:none;background:none" onclick="removeCat('${c}')">×</button></div>`).join('');
  renderTxnDocTypeManager();
  updateDarkUI();
}
function addPlace(type){
  const inp=document.getElementById(type==='hospital'?'newHospital':'newUniv');
  const val=inp.value.trim();if(!val)return;
  if(type==='hospital'){if(!db.hospitals.includes(val))db.hospitals.push(val);}
  else{if(!db.univs.includes(val))db.univs.push(val);}
  inp.value='';saveLocal();renderSettings();renderJournal();toast('추가됐습니다','success');
}
function removePlace(type,val){
  if(type==='hospital')db.hospitals=db.hospitals.filter(x=>x!==val);
  else db.univs=db.univs.filter(x=>x!==val);
  saveLocal();renderSettings();renderJournal();
}
function addCategory(){
  const val=document.getElementById('newCat').value.trim();if(!val)return;
  if(!db.categories.includes(val))db.categories.push(val);
  document.getElementById('newCat').value='';saveLocal();renderSettings();renderInv();toast('추가됐습니다','success');
}
function removeCat(val){db.categories=db.categories.filter(x=>x!==val);saveLocal();renderSettings();renderInv();}

// ── 모달 ──
function openModal(name){document.getElementById('modal-'+name).classList.add('open');}
function closeModal(name){document.getElementById('modal-'+name).classList.remove('open');}
// 모달 바깥 클릭으로 닫히지 않도록 고정

// ── 데이터 ──
function exportData(){
  const a=document.createElement('a');
  a.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(db,null,2));
  a.download='소방업무공유_백업_'+tod()+'.json';a.click();
}
function importClick(){document.getElementById('importFile').click();}
function doImport(e){
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=ev=>{try{db=Object.assign(db,JSON.parse(ev.target.result));saveLocal();renderAll();toast('복원됐습니다','success');}catch{toast('파일 형식이 올바르지 않습니다','error');}};
  r.readAsText(f);
}


// ── 단위 팝업 ──
function openUnitPicker(){
  const units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
  const cur=document.getElementById('item_unit').value||'EA';
  document.getElementById('unitPickerList').innerHTML=units.map(u=>`
    <button onclick="selectUnit('${u}')" style="padding:10px 18px;border-radius:20px;border:2px solid ${u===cur?'var(--primary)':'var(--border2)'};background:${u===cur?'var(--primary)':'var(--surface)'};color:${u===cur?'#fff':'var(--text2)'};font-size:14px;font-weight:600;cursor:pointer;font-family:inherit">${u}</button>
  `).join('');
  document.getElementById('newUnitInput').value='';
  openModal('unitPicker');
}
function selectUnit(u){
  document.getElementById('item_unit').value=u;
  document.getElementById('item_unit_btn').textContent=u+' ▾';
  closeModal('unitPicker');
}
function addUnitAndSelect(){
  const val=document.getElementById('newUnitInput').value.trim();
  if(!val){toast('단위를 입력해 주세요','error');return;}
  db.units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
  if(!db.units.includes(val))db.units.push(val);
  saveLocal();selectUnit(val);
}

// ── 보관위치 팝업 ──
function openLocPicker(){
  const locs=db.locations||[];
  const cur=document.getElementById('item_loc').value||'';
  document.getElementById('locPickerList').innerHTML=`
    <button onclick="selectLoc('')" style="width:100%;padding:12px;border-radius:var(--radius-sm);border:2px solid ${cur===''?'var(--primary)':'var(--border2)'};background:${cur===''?'var(--primary)':'var(--surface)'};color:${cur===''?'#fff':'var(--text2)'};font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:6px">선택 안함</button>
    ${locs.map(l=>`<button onclick="selectLoc('${l.replace(/'/g,"\'")}')" style="width:100%;padding:12px;border-radius:var(--radius-sm);border:2px solid ${l===cur?'var(--primary)':'var(--border2)'};background:${l===cur?'var(--primary)':'var(--surface)'};color:${l===cur?'#fff':'var(--text2)'};font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:6px">📍 ${l}</button>`).join('')}`;
  openModal('locPicker');
}
function selectLoc(l){
  document.getElementById('item_loc').value=l;
  document.getElementById('item_loc_btn').textContent=(l||'선택 안함')+' ▾';
  closeModal('locPicker');
}

// ── 단위/위치 설정 관리 ──
function addUnitSetting(){
  const val=document.getElementById('newUnitSetting').value.trim();if(!val)return;
  db.units=db.units||['EA','개','본','롤','박스','세트','kg','L'];
  if(!db.units.includes(val))db.units.push(val);
  document.getElementById('newUnitSetting').value='';saveLocal();renderSettings();toast('추가됐습니다','success');
}
function removeUnit(val){
  db.units=(db.units||[]).filter(x=>x!==val);saveLocal();renderSettings();
}
function addLocSetting(){
  const val=document.getElementById('newLocSetting').value.trim();if(!val)return;
  db.locations=db.locations||[];
  if(!db.locations.includes(val))db.locations.push(val);
  document.getElementById('newLocSetting').value='';saveLocal();renderSettings();toast('추가됐습니다','success');
}
function removeLoc(val){
  db.locations=(db.locations||[]).filter(x=>x!==val);saveLocal();renderSettings();
}


// ── 일괄 입고 ──

function openBulkIn(){
  bulkInSelected = {};
  document.getElementById('bulkInDate').value = tod();
  document.getElementById('bulkInMemo').value = '';
  document.getElementById('bulkInSearch').value = '';
  document.getElementById('bulkInSearchResult').style.display = 'none';
  document.getElementById('bulkInSearchResult').innerHTML = '';
  renderBulkInSelected();
  openModal('bulkIn');
}

function filterBulkInList(){
  const q = document.getElementById('bulkInSearch').value.trim();
  const resultEl = document.getElementById('bulkInSearchResult');
  if(!q){ resultEl.style.display='none'; resultEl.innerHTML=''; return; }
  const items = db.items.filter(it =>
    it.name.toLowerCase().includes(q.toLowerCase()) ||
    (it.cat||'').toLowerCase().includes(q.toLowerCase())
  );
  if(!items.length){
    resultEl.style.display='block';
    resultEl.innerHTML='<div style="padding:12px;text-align:center;color:var(--text3);font-size:13px">검색 결과가 없어요</div>';
    return;
  }
  resultEl.style.display='block';
  resultEl.innerHTML = items.map(it => {
    const already = bulkInSelected[it.id] !== undefined;
    return `<div onclick="addBulkInItem('${it.id}')" style="padding:10px 14px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);background:${already?'var(--green-light)':'var(--surface)'};transition:background .1s">
      <div>
        <div style="font-size:13px;font-weight:700;color:var(--text)">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">${it.cat||''} · 현재 ${it.qty}${it.unit||'개'}</div>
      </div>
      <span style="font-size:12px;color:${already?'var(--green)':'var(--primary)'};font-weight:600">${already?'✓ 추가됨':'+ 추가'}</span>
    </div>`;
  }).join('');
}

function addBulkInItem(id){
  if(bulkInSelected[id] !== undefined){ toast('이미 추가된 품목이에요'); return; }
  bulkInSelected[id] = 1;
  document.getElementById('bulkInSearch').value = '';
  document.getElementById('bulkInSearchResult').style.display = 'none';
  document.getElementById('bulkInSearchResult').innerHTML = '';
  renderBulkInSelected();
}

function renderBulkInSelected(){
  const wrap = document.getElementById('bulkInSelectedWrap');
  const list = document.getElementById('bulkInSelectedList');
  const cnt = document.getElementById('bulkInSelectedCount');
  const entries = Object.entries(bulkInSelected);
  if(!entries.length){ wrap.style.display='none'; return; }
  wrap.style.display='block';
  cnt.textContent = `(${entries.length}개)`;
  list.innerHTML = entries.map(([id, qty])=>{
    const it = db.items.find(x=>x.id===id); if(!it) return '';
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface2);border-radius:var(--radius-sm);margin-bottom:6px">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:var(--text)">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">현재 ${it.qty}${it.unit||'개'} → 입고 후 <span id="bulkInAfter_${it.id}" style="color:var(--green);font-weight:700">${it.qty + qty}${it.unit||'개'}</span></div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
        <button onclick="changeBulkInQty('${it.id}',-1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--red)">−</button>
        <input type="number" min="1" value="${qty}" id="bulkInQty_${it.id}"
          style="width:56px;padding:5px 4px;border:1.5px solid var(--border2);border-radius:var(--radius-sm);font-size:14px;font-weight:700;text-align:center;background:var(--surface);color:var(--text);font-family:monospace"
          oninput="bulkInSelected['${it.id}']=Math.max(1,parseInt(this.value)||1);updateBulkInAfter('${it.id}',${it.qty})">
        <button onclick="changeBulkInQty('${it.id}',1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--green)">＋</button>
        <span style="font-size:12px;color:var(--text3)">${it.unit||'개'}</span>
        <button onclick="removeBulkInItem('${it.id}')" style="width:26px;height:26px;border-radius:50%;border:none;background:var(--red-light);color:var(--red);font-size:14px;cursor:pointer">×</button>
      </div>
    </div>`;
  }).join('');
}

function changeBulkInQty(id, d){
  const it = db.items.find(x=>x.id===id); if(!it) return;
  const cur = bulkInSelected[id]||1;
  const next = Math.max(1, cur+d);
  bulkInSelected[id] = next;
  const input = document.getElementById('bulkInQty_'+id);
  if(input) input.value = next;
  updateBulkInAfter(id, it.qty);
}
function updateBulkInAfter(id, curQty){
  const qty = bulkInSelected[id]||1;
  const el = document.getElementById('bulkInAfter_'+id);
  if(el){ const it=db.items.find(x=>x.id===id); el.textContent=(curQty+qty)+(it?it.unit||'개':'개'); }
}
function removeBulkInItem(id){
  delete bulkInSelected[id];
  renderBulkInSelected();
}

function saveBulkIn(){
  const date = document.getElementById('bulkInDate').value;
  const memo = document.getElementById('bulkInMemo').value.trim();
  if(!date){ toast('입고일을 선택해 주세요','error'); return; }
  const entries = Object.entries(bulkInSelected).filter(([,qty])=>qty>0);
  if(!entries.length){ toast('품목을 검색해서 추가해 주세요','error'); return; }
  entries.forEach(([id,qty])=>{
    const it=db.items.find(x=>x.id===id); if(!it) return;
    it.qty += qty;
    db.txns=db.txns||[];
    db.txns.push({id:uid(),itemId:id,type:'in',qty,memo:memo||'입고등록',date,by:getW()});
  });
  saveLocal(); closeModal('bulkIn'); renderInv();
  toast(`${entries.length}개 품목 입고 등록됐습니다`,'success');
  bulkInSelected={};
}

// ── 일괄 사용 (출고) ──

function openBulkUse(){
  bulkUseSelected = {};
  document.getElementById('bulkUseDate').value = tod();
  document.getElementById('bulkUseMemo').value = '';
  document.getElementById('bulkUseSearch').value = '';
  document.getElementById('bulkUseSearchResult').style.display = 'none';
  document.getElementById('bulkUseSearchResult').innerHTML = '';
  renderBulkUseSelected();
  openModal('bulkUse');
}

function filterBulkUseList(){
  const q = document.getElementById('bulkUseSearch').value.trim();
  const resultEl = document.getElementById('bulkUseSearchResult');
  if(!q){ resultEl.style.display='none'; resultEl.innerHTML=''; return; }
  const items = db.items.filter(it =>
    it.name.toLowerCase().includes(q.toLowerCase()) ||
    (it.cat||'').toLowerCase().includes(q.toLowerCase())
  );
  if(!items.length){
    resultEl.style.display='block';
    resultEl.innerHTML='<div style="padding:12px;text-align:center;color:var(--text3);font-size:13px">검색 결과가 없어요</div>';
    return;
  }
  resultEl.style.display='block';
  resultEl.innerHTML = items.map(it => {
    const already = bulkUseSelected[it.id] !== undefined;
    const noStock = it.qty <= 0;
    return `<div onclick="${noStock?'toast("재고가 없어요","error")':('addBulkUseItem("'+it.id+'")')}" style="padding:10px 14px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);background:${already?'var(--primary-light)':noStock?'var(--red-light)':'var(--surface)'};transition:background .1s">
      <div>
        <div style="font-size:13px;font-weight:700;color:${noStock?'var(--red)':'var(--text)'}">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">${it.cat||''} · 재고 ${it.qty}${it.unit||'개'}${noStock?' ⚠ 재고없음':''}</div>
      </div>
      <span style="font-size:12px;color:${already?'var(--primary)':noStock?'var(--red)':'var(--primary)'};font-weight:600">${already?'✓ 추가됨':noStock?'재고없음':'+ 추가'}</span>
    </div>`;
  }).join('');
}

function addBulkUseItem(id){
  if(bulkUseSelected[id] !== undefined){ toast('이미 추가된 품목이에요'); return; }
  bulkUseSelected[id] = 1;
  document.getElementById('bulkUseSearch').value = '';
  document.getElementById('bulkUseSearchResult').style.display = 'none';
  document.getElementById('bulkUseSearchResult').innerHTML = '';
  renderBulkUseSelected();
}

function renderBulkUseSelected(){
  const wrap = document.getElementById('bulkUseSelectedWrap');
  const list = document.getElementById('bulkUseSelectedList');
  const cnt = document.getElementById('bulkUseSelectedCount');
  const entries = Object.entries(bulkUseSelected);
  if(!entries.length){ wrap.style.display='none'; return; }
  wrap.style.display='block';
  cnt.textContent = `(${entries.length}개)`;
  list.innerHTML = entries.map(([id,qty])=>{
    const it = db.items.find(x=>x.id===id); if(!it) return '';
    const after = it.qty - qty;
    const isShort = after < 0;
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface2);border-radius:var(--radius-sm);margin-bottom:6px;border:1.5px solid ${isShort?'var(--red)':'transparent'}">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:var(--text)">${it.name}</div>
        <div style="font-size:11px;color:var(--text3)">재고 ${it.qty}${it.unit||'개'} → 사용 후 <span id="bulkUseAfter_${it.id}" style="color:${isShort?'var(--red)':'var(--primary)'};font-weight:700">${after}${it.unit||'개'}${isShort?' ⚠부족':''}</span></div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
        <button onclick="changeBulkUseQty('${it.id}',-1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--red)">−</button>
        <input type="number" min="1" value="${qty}" id="bulkUseQty_${it.id}"
          style="width:56px;padding:5px 4px;border:1.5px solid var(--border2);border-radius:var(--radius-sm);font-size:14px;font-weight:700;text-align:center;background:var(--surface);color:var(--text);font-family:monospace"
          oninput="bulkUseSelected['${it.id}']=Math.max(1,parseInt(this.value)||1);updateBulkUseAfter('${it.id}',${it.qty})">
        <button onclick="changeBulkUseQty('${it.id}',1)" style="width:28px;height:28px;border-radius:50%;border:1.5px solid var(--border2);background:var(--surface);font-size:16px;cursor:pointer;color:var(--green)">＋</button>
        <span style="font-size:12px;color:var(--text3)">${it.unit||'개'}</span>
        <button onclick="removeBulkUseItem('${it.id}')" style="width:26px;height:26px;border-radius:50%;border:none;background:var(--red-light);color:var(--red);font-size:14px;cursor:pointer">×</button>
      </div>
    </div>`;
  }).join('');
}

function changeBulkUseQty(id, d){
  const it = db.items.find(x=>x.id===id); if(!it) return;
  const cur = bulkUseSelected[id]||1;
  const next = Math.max(1, cur+d);
  bulkUseSelected[id] = next;
  const input = document.getElementById('bulkUseQty_'+id);
  if(input) input.value = next;
  updateBulkUseAfter(id, it.qty);
}
function updateBulkUseAfter(id, curQty){
  const qty = bulkUseSelected[id]||1;
  const el = document.getElementById('bulkUseAfter_'+id);
  if(el){
    const it=db.items.find(x=>x.id===id);
    const after=curQty-qty;
    el.textContent=after+(it?it.unit||'개':'개')+(after<0?' ⚠부족':'');
    el.style.color=after<0?'var(--red)':'var(--primary)';
  }
}
function removeBulkUseItem(id){
  delete bulkUseSelected[id];
  renderBulkUseSelected();
}

function saveBulkUse(){
  const date = document.getElementById('bulkUseDate').value;
  const memo = document.getElementById('bulkUseMemo').value.trim();
  if(!date){ toast('사용일을 선택해 주세요','error'); return; }
  const entries = Object.entries(bulkUseSelected).filter(([,qty])=>qty>0);
  if(!entries.length){ toast('품목을 검색해서 추가해 주세요','error'); return; }
  // 재고 부족 체크
  for(const [id,qty] of entries){
    const it=db.items.find(x=>x.id===id); if(!it) continue;
    if(it.qty<qty){ toast(`${it.name} 재고 부족 (현재: ${it.qty}${it.unit||'개'})`,'error'); return; }
  }
  entries.forEach(([id,qty])=>{
    const it=db.items.find(x=>x.id===id); if(!it) return;
    it.qty -= qty;
    db.txns=db.txns||[];
    db.txns.push({id:uid(),itemId:id,type:'out',qty,memo:memo||'사용등록',date,by:getW()});
  });
  saveLocal(); closeModal('bulkUse'); renderInv();
  toast(`${entries.length}개 품목 사용 등록됐습니다`,'success');
  bulkUseSelected={};
}

// ── 재고 부족 배너 ──
function renderLowStockBanner(){
  const el = document.getElementById('lowStockBanner');
  if(!el) return;
  const lowItems = db.items.filter(it => it.min > 0 && it.qty <= it.min);
  if(!lowItems.length){ el.innerHTML=''; return; }
  el.innerHTML = `
    <div style="background:var(--red-light);border:1.5px solid var(--red-border);border-radius:var(--radius-sm);padding:12px 14px;margin-bottom:12px">
      <div style="font-size:13px;font-weight:700;color:var(--red);margin-bottom:8px">⚠️ 재고 부족 품목 ${lowItems.length}개</div>
      ${lowItems.map(it=>`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--red-border);font-size:12px">
          <span style="color:var(--text2);font-weight:600">${it.name}</span>
          <span style="color:var(--red);font-weight:700">${it.qty}${it.unit||'개'} / 최소 ${it.min}${it.unit||'개'}</span>
        </div>`).join('')}
    </div>`;
}

// ── D-day 배너 ──
function renderDdayBanner(){
  const el = document.getElementById('ddayBanner');
  if(!el) return;
  const todStr = tod();
  const upcoming = db.schedules
    .filter(s => s.date >= todStr)
    .sort((a,b) => a.date.localeCompare(b.date));
  const ongoing = upcoming.find(s => s.date === todStr);
  const next = upcoming.find(s => s.date > todStr);
  const target = ongoing || next;
  if(!target){ el.innerHTML=''; return; }
  const diff = Math.ceil((new Date(target.date) - new Date(todStr)) / 86400000);
  const isToday = diff === 0;
  const isUrgent = diff <= 7;
  const bg = isToday ? 'var(--red-light)' : isUrgent ? 'var(--amber-light)' : 'var(--primary-light)';
  const border = isToday ? 'var(--red-border)' : isUrgent ? 'var(--amber-border)' : 'var(--primary-border)';
  const color = isToday ? 'var(--red)' : isUrgent ? 'var(--amber)' : 'var(--primary)';
  const label = isToday ? '📅 오늘 일정' : `📅 D-${diff}`;
  el.innerHTML = `
    <div style="background:${bg};border:1.5px solid ${border};border-radius:var(--radius-sm);padding:12px 16px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;cursor:pointer" onclick="selectDate('${target.date}')">
      <div>
        <div style="font-size:12px;font-weight:700;color:${color};margin-bottom:3px">${label}</div>
        <div style="font-size:14px;font-weight:700;color:var(--text)">${target.title}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:2px">${target.date} ${target.time||''} · ${target.cat||'기타'}</div>
      </div>
      <div style="font-size:26px;font-weight:800;font-family:monospace;color:${color}">${isToday?'TODAY':'D-'+diff}</div>
    </div>`;
}

// ── 입출고 이력 ──
function getFYOptions(){
  // 회계연도: 3/1 ~ 다음해 2/28. 현재 회계연도 계산
  const now = new Date();
  const curFY = now.getMonth() >= 2 ? now.getFullYear() : now.getFullYear()-1;
  const options = [];
  for(let y=curFY; y>=curFY-3; y--){
    options.push({label:`${y}년도 (${y}.03.01 ~ ${y+1}.02.28)`, start:`${y}-03-01`, end:`${y+1}-02-28`});
  }
  return options;
}
function renderTxnHistory(){
  // 회계연도 셀렉트 초기화
  const fyEl = document.getElementById('histFilterFY');
  if(fyEl && fyEl.options.length <= 1){
    getFYOptions().forEach((fy,i)=>{
      const opt = document.createElement('option');
      opt.value = JSON.stringify({start:fy.start,end:fy.end});
      opt.textContent = fy.label;
      if(i===0) opt.selected=true;
      fyEl.appendChild(opt);
    });
  }

  const typeF = document.getElementById('histFilterType')?.value||'';
  const itemF = document.getElementById('histFilterItem')?.value||'';
  const dateF = document.getElementById('histFilterDate')?.value||'';
  const fyVal = document.getElementById('histFilterFY')?.value||'';

  // 품목 필터 옵션 채우기
  const sel = document.getElementById('histFilterItem');
  if(sel && sel.options.length <= 1){
    db.items.forEach(it=>{
      const opt = document.createElement('option');
      opt.value = it.id; opt.textContent = it.name;
      sel.appendChild(opt);
    });
  }

  let txns = [...(db.txns||[])];

  // 회계연도 필터
  if(fyVal){
    try{
      const {start,end} = JSON.parse(fyVal);
      txns = txns.filter(t=>t.date>=start && t.date<=end);
    }catch{}
  }

  if(typeF) txns = txns.filter(t=>t.type===typeF);
  if(itemF) txns = txns.filter(t=>t.itemId===itemF);
  if(dateF) txns = txns.filter(t=>t.date===dateF);
  txns.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||b.id.localeCompare(a.id));

  const el = document.getElementById('txnHistoryList');
  if(!el) return;
  if(!txns.length){
    el.innerHTML='<div class="empty"><div class="empty-icon">🗂️</div><div>이력이 없어요</div></div>';
    return;
  }

  // 날짜별 그룹
  const grouped = {};
  txns.forEach(t=>{ (grouped[t.date||'날짜없음']=grouped[t.date||'날짜없음']||[]).push(t); });

  // 회계연도 요약
  const inTotal = txns.filter(t=>t.type==='in').reduce((s,t)=>s+t.qty,0);
  const outTotal = txns.filter(t=>t.type==='out').reduce((s,t)=>s+t.qty,0);
  const summaryEl = document.getElementById('txnHistorySummary');
  if(summaryEl && txns.length){
    summaryEl.innerHTML=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
      <div style="background:var(--green-light);border:1px solid var(--green-border);border-radius:var(--radius-sm);padding:10px;text-align:center">
        <div style="font-size:11px;color:var(--green);font-weight:600">📥 총 입고</div>
        <div style="font-size:20px;font-weight:700;color:var(--green);font-family:monospace">${inTotal}건</div>
      </div>
      <div style="background:var(--red-light);border:1px solid var(--red-border);border-radius:var(--radius-sm);padding:10px;text-align:center">
        <div style="font-size:11px;color:var(--red);font-weight:600">📤 총 사용</div>
        <div style="font-size:20px;font-weight:700;color:var(--red);font-family:monospace">${outTotal}건</div>
      </div>
    </div>`;
  } else if(summaryEl){ summaryEl.innerHTML=''; }

  el.innerHTML = Object.entries(grouped).map(([date, list])=>`
    <div style="font-size:12px;font-weight:700;color:var(--text3);padding:8px 0 4px;border-bottom:1px solid var(--border);margin-bottom:8px">${date}</div>
    ${list.map(t=>{
      const it = db.items.find(x=>x.id===t.itemId);
      const isIn = t.type==='in';
      return `<div style="background:var(--surface);border-radius:var(--radius-sm);box-shadow:var(--shadow);padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-left:3px solid ${isIn?'var(--green)':'var(--red)'}">
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:700;color:var(--text)">${it?it.name:'삭제된 품목'}</div>
          <div style="font-size:11px;color:var(--text3);margin-top:3px">${t.memo||''} ${t.by?'· '+t.by:''}</div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div style="font-size:16px;font-weight:700;color:${isIn?'var(--green)':'var(--red)'};font-family:monospace">${isIn?'+':'-'}${t.qty}${it?it.unit||'개':'개'}</div>
          <div class="badge ${isIn?'b-green':'b-red'}" style="margin-top:3px">${isIn?'📥 입고':'📤 사용'}</div>
        </div>
      </div>`;
    }).join('')}
  `).join('');
}


// ── 메인보드 ──
function renderHome(){
  const todStr = tod();
  const hour = new Date().getHours();
  const greet = hour<12?'좋은 아침이에요 ☀️':hour<18?'안녕하세요 😊':'수고하셨어요 🌙';
  const greetEl = document.getElementById('homeGreeting');
  if(greetEl) greetEl.innerHTML=`
    <div style="background:var(--primary);border-radius:var(--radius);padding:14px 20px;color:#fff;display:flex;align-items:center;justify-content:space-between">
      <div>
        <div style="font-size:12px;opacity:.85;margin-bottom:3px">${greet}</div>
        <div style="font-size:17px;font-weight:700">${userName||'팀원'}님 👋</div>
      </div>
      <div style="font-size:13px;opacity:.75;text-align:right">
        <div>${todStr}</div>
        <div style="margin-top:3px;font-size:11px">소방업무공유</div>
      </div>
    </div>`;

  // 부족 품목
  const lowEl = document.getElementById('homeLowStock');
  if(lowEl){
    const lows = db.items.filter(it=>it.min>0&&it.qty<=it.min);
    if(!lows.length){
      lowEl.innerHTML='<div style="text-align:center;padding:12px;color:var(--green);font-size:13px">✓ 모든 품목 재고 정상</div>';
    } else {
      lowEl.innerHTML = lows.map(it=>`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 4px;border-bottom:1px solid var(--border)">
          <span style="font-size:13px;color:var(--text);font-weight:600">${it.name}</span>
          <span style="font-size:12px;color:var(--red);font-weight:700">${it.qty}${it.unit||'개'} / 최소 ${it.min}${it.unit||'개'}</span>
        </div>`).join('');
    }
  }

  // 오늘 + D-7 이내 일정
  const schEl = document.getElementById('homeSchedule');
  if(schEl){
    const upcoming = db.schedules
      .filter(s=>s.date>=todStr)
      .sort((a,b)=>a.date.localeCompare(b.date))
      .slice(0,5);
    if(!upcoming.length){
      schEl.innerHTML='<div style="text-align:center;padding:12px;color:var(--text3);font-size:13px">예정된 일정이 없어요</div>';
    } else {
      schEl.innerHTML = upcoming.map(s=>{
        const diff = Math.ceil((new Date(s.date)-new Date(todStr))/86400000);
        const isToday = diff===0;
        const color = isToday?'var(--red)':diff<=3?'var(--amber)':'var(--primary)';
        return `<div style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer" onclick="switchPage('schedule')">
          <div style="min-width:44px;text-align:center;font-size:12px;font-weight:800;color:${color};font-family:monospace">${isToday?'TODAY':'D-'+diff}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:700;color:var(--text)">${s.title}</div>
            <div style="font-size:11px;color:var(--text3)">${s.date} ${s.time||''} · ${s.cat||'기타'}</div>
          </div>
        </div>`;
      }).join('');
    }
  }

  // 점검 현황 요약
  const inspEl = document.getElementById('homeInspection');
  if(inspEl){
    const curFY = getCurrentFY();
    const blds = ['jongham','seomigam'];
    inspEl.innerHTML = blds.map(bldKey=>{
      const cfg = BLD_CONFIG[bldKey];
      const insps = (db.inspections||[]).filter(x=>x.bld===bldKey&&x.fy===curFY);
      const reportColors={'업체작성중':'var(--amber)','자료검토중':'var(--primary)','소방서제출완료':'var(--green)'};
      const repairColors={'자체점검':'var(--primary)','업체보수':'var(--amber)','완료':'var(--green)'};
      return `<div style="padding:8px 4px;border-bottom:1px solid var(--border)">
        <div style="font-size:12px;font-weight:700;color:var(--text);margin-bottom:6px">${cfg.icon} ${cfg.name}</div>
        ${insps.length?insps.map(insp=>`
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
            <span class="badge b-gray">${insp.type}점검</span>
            <span style="font-size:11px;color:var(--text3)">${insp.start}~${insp.end}</span>
            ${insp.report?`<span style="font-size:11px;font-weight:600;color:${reportColors[insp.report]||'var(--text3)'}">📋 ${insp.report}</span>`:''}
            ${insp.repair?`<span style="font-size:11px;font-weight:600;color:${repairColors[insp.repair]||'var(--text3)'}">🔧 ${insp.repair}</span>`:''}
          </div>`).join(''):
          `<div style="font-size:12px;color:var(--text3)">등록된 점검 없음</div>`}
      </div>`;
    }).join('');
  }

  // 최근 업무일지 3개
  const jrnEl = document.getElementById('homeJournal');
  if(jrnEl){
    const recent = [...db.journals].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,3);
    if(!recent.length){
      jrnEl.innerHTML='<div style="text-align:center;padding:12px;color:var(--text3);font-size:13px">최근 업무일지가 없어요</div>';
    } else {
      jrnEl.innerHTML = recent.map(j=>`
        <div style="padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer" onclick="switchPage('journal')">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            <span class="journal-place ${j.placeType||'hospital'}" style="font-size:11px;padding:2px 8px">${j.place}</span>
            <span style="font-size:11px;color:var(--text3)">${j.date} · ${j.by||''}</span>
          </div>
          <div style="font-size:13px;color:var(--text);line-height:1.5;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${j.content}</div>
        </div>`).join('');
    }
  }
}

// ── 일정 탭 전환 (선택일 / 이번달 전체) ──
function switchSchTab(tab){
  curSchTab = tab;
  const dayBtn = document.getElementById('schTabDay');
  const monthBtn = document.getElementById('schTabMonth');
  const dayView = document.getElementById('schViewDay');
  const monthView = document.getElementById('schViewMonth');
  if(tab==='day'){
    dayBtn.style.background='var(--primary)';dayBtn.style.color='#fff';
    monthBtn.style.background='var(--surface)';monthBtn.style.color='var(--text2)';
    dayView.style.display='block';monthView.style.display='none';
  } else {
    monthBtn.style.background='var(--primary)';monthBtn.style.color='#fff';
    dayBtn.style.background='var(--surface)';dayBtn.style.color='var(--text2)';
    dayView.style.display='none';monthView.style.display='block';
    updateCalMonthLabel();
    renderMonthSchedule();
  }
}
function updateCalMonthLabel(){
  const el = document.getElementById('calMonthMonth');
  if(el) el.textContent = `${calYear}년 ${calMonth+1}월`;
}
function moveMonthAndRefresh(d){
  moveMonth(d);
  updateCalMonthLabel();
  renderMonthSchedule();
}
function renderMonthSchedule(){
  const el = document.getElementById('monthScheduleList'); if(!el) return;
  // 월 타이틀 업데이트
  const titleEl = document.getElementById('schMonthTitle');
  if(titleEl) titleEl.textContent = `${calYear}년 ${calMonth+1}월 일정`;
  const start = `${calYear}-${String(calMonth+1).padStart(2,'0')}-01`;
  const end   = `${calYear}-${String(calMonth+1).padStart(2,'0')}-31`;
  const list  = db.schedules.filter(s=>s.date>=start&&s.date<=end).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
  if(!list.length){
    el.innerHTML='<div class="empty" style="padding:40px"><div class="empty-icon">📅</div><div>이번 달 일정이 없어요</div></div>';
    return;
  }
  const grouped={};
  list.forEach(s=>{(grouped[s.date]=grouped[s.date]||[]).push(s);});
  el.innerHTML = Object.entries(grouped).map(([date,items])=>{
    const diff = Math.ceil((new Date(date)-new Date(tod()))/86400000);
    const isPast = diff<0, isToday=diff===0, isSel=date===selDate;
    return `
      <div id="schDay_${date}" style="margin-bottom:12px;border-radius:var(--radius-sm);overflow:hidden;border:2px solid ${isSel?'var(--primary)':isToday?'var(--amber)':'transparent'}">
        <div style="font-size:12px;font-weight:700;padding:7px 10px;background:${isToday?'var(--amber-light)':isSel?'var(--primary-light)':'var(--surface2)'};color:${isToday?'var(--amber)':isSel?'var(--primary)':isPast?'var(--text3)':'var(--text2)'};display:flex;align-items:center;gap:8px;cursor:pointer" onclick="selectDate('${date}')">
          ${date}
          ${isToday?'<span style="background:var(--amber);color:#fff;font-size:10px;padding:1px 6px;border-radius:10px">오늘</span>':''}
          ${isSel&&!isToday?'<span style="background:var(--primary);color:#fff;font-size:10px;padding:1px 6px;border-radius:10px">선택</span>':''}
          ${!isPast&&!isToday?`<span style="color:var(--primary);font-size:11px;font-weight:800;margin-left:auto">D-${diff}</span>`:''}
          ${isPast?'<span style="color:var(--text3);font-size:10px;margin-left:auto">지남</span>':''}
        </div>
        <div style="padding:4px 6px 6px;background:var(--surface);opacity:${isPast?.7:1}">
          ${items.map(s=>`
            <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:var(--radius-xs);margin-top:4px;border-left:3px solid ${catColor[s.cat]||'var(--primary)'}">
              <div style="flex:1;min-width:0">
                <div style="font-size:13px;font-weight:600;color:var(--text)">${s.title}</div>
                <div style="font-size:11px;color:var(--text3);margin-top:2px;display:flex;gap:6px;flex-wrap:wrap">
                  <span>${s.time||'종일'}</span>
                  <span class="badge b-gray" style="font-size:10px">${s.cat||'기타'}</span>
                  ${s.memo?`<span>${s.memo}</span>`:''}
                </div>
              </div>
              <div style="display:flex;gap:4px;flex-shrink:0">
                <button class="btn btn-xs" onclick="editSchedule('${s.id}')">수정</button>
                <button class="btn btn-xs btn-outline-red" onclick="deleteSchedule('${s.id}');renderMonthSchedule()">삭제</button>
              </div>
            </div>`).join('')}
        </div>
      </div>`;
  }).join('');
}


// ── 종합관/서미감관 ──

function renderBuilding(bldKey){
  const cfg = BLD_CONFIG[bldKey];
  const el = document.getElementById(bldKey+'Content');
  if(!el) return;

  const insps = (db.inspections||[]).filter(x=>x.bld===bldKey);
  const fySet = new Set(insps.map(x=>x.fy));
  const curFY = getCurrentFY();
  fySet.add(curFY);
  const fys = [...fySet].sort((a,b)=>b-a);

  const reportColors = {'업체작성중':'b-amber','자료검토중':'b-primary','소방서제출완료':'b-green'};
  const typeColors = {'종합':'b-primary','작동':'b-teal'};

  let html = '';

  // 헤더
  html += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">';
  html += '<div style="font-size:16px;font-weight:700;color:var(--text)">' + cfg.icon + ' ' + cfg.name + '</div>';
  html += '<button class="btn btn-primary btn-sm" onclick="openAddInspection(\'' + bldKey + '\')">+ 점검 등록</button>';
  html += '</div>';

  // 정기 점검 안내
  html += '<div style="background:var(--primary-light);border:1px solid var(--primary-border);border-radius:var(--radius-sm);padding:10px 14px;margin-bottom:16px">';
  html += '<div style="font-size:12px;font-weight:600;color:var(--primary);margin-bottom:6px">📅 정기 점검 일정</div>';
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap">';
  cfg.schedules.forEach(function(s){
    html += '<span class="badge ' + (typeColors[s.type]||'b-gray') + '">' + s.month + '월 ' + s.type + '점검 (' + s.label + ')</span>';
  });
  html += '</div></div>';

  // 회계연도별 이력
  fys.forEach(function(fy){
    const fyInsps = insps.filter(x=>x.fy===fy).sort((a,b)=>a.start.localeCompare(b.start));
    const isCur = fy === curFY;

    html += '<div style="background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow);margin-bottom:12px;overflow:hidden;' + (isCur?'border:2px solid var(--primary)':'') + '">';

    // 연도 헤더
    html += '<div style="padding:12px 16px;background:' + (isCur?'var(--primary-light)':'var(--surface2)') + ';border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">';
    html += '<div style="font-size:13px;font-weight:700;color:' + (isCur?'var(--primary)':'var(--text2)') + '">' + (isCur?'📌 ':'') + getFYLabel(fy) + '</div>';
    if(isCur) html += '<span class="badge b-primary">현재</span>';
    html += '</div>';

    html += '<div style="padding:10px">';

    if(fyInsps.length){
      fyInsps.forEach(function(insp){
        const borderColor = insp.type==='종합' ? 'var(--primary)' : 'var(--teal)';
        html += '<div style="background:var(--surface2);border-radius:var(--radius-sm);padding:12px 14px;margin-bottom:8px;border-left:3px solid ' + borderColor + '">';

        // 점검 헤더
        html += '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px">';
        html += '<div style="flex:1">';
        html += '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap">';
        html += '<span class="badge ' + (typeColors[insp.type]||'b-gray') + '">' + insp.type + '점검</span>';
        html += '<span style="font-size:13px;font-weight:700;color:var(--text)">' + insp.start + ' ~ ' + insp.end + '</span>';
        html += '</div>';
        if(insp.company) html += '<div style="font-size:12px;color:var(--text3)">업체: ' + insp.company + '</div>';
        html += '</div>';
        html += '<div style="display:flex;gap:4px;flex-shrink:0">';
        html += '<button class="btn btn-xs" onclick="openEditInspection(\'' + insp.id + '\')">수정</button>';
        html += '<button class="btn btn-xs btn-outline-red" onclick="deleteInspection(\'' + insp.id + '\',\'' + bldKey + '\')">삭제</button>';
        html += '</div></div>';

        // 보고서 현황
        if(insp.report){
          html += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">';
          html += '<span style="font-size:11px;color:var(--text3)">보고서</span>';
          html += '<span class="badge ' + (reportColors[insp.report]||'b-gray') + '">' + insp.report + '</span>';
          html += '</div>';
        }

        // 메모
        if(insp.memo){
          html += '<div style="font-size:12px;color:var(--text2);background:var(--surface);padding:8px;border-radius:var(--radius-xs);white-space:pre-line;margin-top:4px">' + insp.memo + '</div>';
        }

        // 보완사항
        html += '<div style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px">';
        html += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">';
        html += '<div style="font-size:12px;font-weight:700;color:var(--text2)">📋 보완사항</div>';
        html += '<button class="btn btn-xs btn-outline-primary" onclick="openAddRemedy(\'' + insp.id + '\',\'' + bldKey + '\')">+ 추가</button>';
        html += '</div>';
        html += '<div id="remedyList_' + insp.id + '">' + renderRemedyList(insp.id) + '</div>';
        html += '</div>';

        html += '</div>'; // insp card
      });
    } else {
      html += '<div style="text-align:center;padding:20px;color:var(--text3);font-size:13px">등록된 점검 이력이 없어요<br>상단 + 점검 등록 버튼을 눌러주세요</div>';
    }

    html += '</div></div>'; // padding + card
  });

  html += renderPageNotes(bldKey);
  el.innerHTML = html;
}

function selectInspType(t){
  document.getElementById('insp_type').value=t;
  ['종합','작동'].forEach(x=>{
    const btn=document.getElementById('insp_t_'+x);
    btn.style.background=x===t?'var(--primary)':'';
    btn.style.color=x===t?'#fff':'';
    btn.style.fontWeight=x===t?'700':'400';
    btn.style.borderColor=x===t?'var(--primary)':'var(--border2)';
  });
}
function populateInspFY(){
  const sel=document.getElementById('insp_fy');
  const curFY=getCurrentFY();
  sel.innerHTML=[curFY,curFY-1,curFY-2,curFY+1].sort((a,b)=>b-a).map(fy=>
    `<option value="${fy}"${fy===curFY?' selected':''}>${getFYLabel(fy)}</option>`
  ).join('');
}
function openAddInspection(bldKey){
  document.getElementById('insp_id').value='';
  document.getElementById('insp_bld').value=bldKey;
  document.getElementById('inspModalTitle').textContent=BLD_CONFIG[bldKey]?.name+' 점검 등록';
  document.getElementById('insp_type').value='';
  document.getElementById('insp_start').value='';
  document.getElementById('insp_end').value='';
  document.getElementById('insp_company').value='';
  document.getElementById('insp_report').value='';
  document.getElementById('insp_memo').value='';
  ['종합','작동'].forEach(x=>{
    const btn=document.getElementById('insp_t_'+x);
    btn.style.background='';btn.style.color='';btn.style.fontWeight='400';btn.style.borderColor='var(--border2)';
  });
  populateInspFY();
  // 자체점검이 아니면 scTarget 숨기기
  var wrap=document.getElementById('insp_scTarget_wrap');
  if(wrap) wrap.style.display='none';
  openModal('addInspection');
}
function openEditInspection(id){
  const insp=(db.inspections||[]).find(x=>x.id===id);if(!insp)return;
  document.getElementById('insp_id').value=id;
  document.getElementById('insp_bld').value=insp.bld;
  document.getElementById('inspModalTitle').textContent=BLD_CONFIG[insp.bld]?.name+' 점검 수정';
  document.getElementById('insp_start').value=insp.start||'';
  document.getElementById('insp_end').value=insp.end||'';
  document.getElementById('insp_company').value=insp.company||'';
  document.getElementById('insp_report').value=insp.report||'';
  document.getElementById('insp_memo').value=insp.memo||'';
  populateInspFY();
  document.getElementById('insp_fy').value=insp.fy||getCurrentFY();
  selectInspType(insp.type||'종합');
  openModal('addInspection');
}
function saveInspection(){
  const id=document.getElementById('insp_id').value;
  const bld=document.getElementById('insp_bld').value;
  const fy=parseInt(document.getElementById('insp_fy').value);
  const type=document.getElementById('insp_type').value;
  const start=document.getElementById('insp_start').value;
  const end=document.getElementById('insp_end').value;
  const company=document.getElementById('insp_company').value.trim();
  const report=document.getElementById('insp_report').value;
  const memo=document.getElementById('insp_memo').value.trim();
  if(!type||!start||!end){toast('점검종류, 시작일, 종료일은 필수입니다','error');return;}
  db.inspections=db.inspections||[];
  if(id){
    const insp=db.inspections.find(x=>x.id===id);
    if(insp)Object.assign(insp,{fy,type,start,end,company,report,memo,updatedAt:tod(),by:getW()});
  } else {
    db.inspections.push({id:uid(),bld,fy,type,start,end,company,report,memo,createdAt:tod(),by:getW()});
  }
  saveLocal();closeModal('addInspection');
  if(bld==='selfcheck') renderSelfCheck(); else renderBuilding(bld);
  toast(id?'수정됐습니다':'등록됐습니다','success');
}
function deleteInspection(id,bldKey){
  if(!confirm('삭제하시겠습니까?'))return;
  db.inspections=(db.inspections||[]).filter(x=>x.id!==id);
  saveLocal();if(bldKey==='selfcheck') renderSelfCheck(); else renderBuilding(bldKey);toast('삭제됐습니다');
}


// ── 보완사항 ──
const REMEDY_STATUS = {
  '자체보수': {color:'var(--primary)', badge:'b-primary', icon:'🔧'},
  '업체보수': {color:'var(--amber)',   badge:'b-amber',   icon:'🏗️'},
  '완료':     {color:'var(--green)',   badge:'b-green',   icon:'✅'}
};

function renderRemedyList(inspId){
  var rems = (db.remedies||[]).filter(function(r){return r.inspId===inspId;});
  if(!rems.length) return '<div style="font-size:12px;color:var(--text3);padding:4px 0">등록된 보완사항이 없어요</div>';
  var total = rems.length;
  var done  = rems.filter(function(r){return r.status==='완료';}).length;
  var html = '';
  html += '<div style="font-size:11px;color:var(--text3);margin-bottom:6px">전체 '+total+'건 · 완료 '+done+'건 · 미완료 '+(total-done)+'건</div>';
  rems.forEach(function(r){
    var st = REMEDY_STATUS[r.status]||{color:'var(--gray)',badge:'b-gray',icon:'📌'};
    html += '<div style="display:flex;align-items:flex-start;gap:8px;padding:7px 8px;background:var(--surface);border-radius:var(--radius-xs);margin-bottom:5px;border-left:3px solid '+st.color+'">';
    html += '<div style="flex:1;min-width:0">';
    html += '<div style="font-size:12px;color:var(--text);line-height:1.5">'+r.content+'</div>';
    if(r.memo) html += '<div style="font-size:11px;color:var(--text3);margin-top:2px">'+r.memo+'</div>';
    html += '</div>';
    html += '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0">';
    html += '<span class="badge '+st.badge+'" style="font-size:10px">'+st.icon+' '+(r.status||'미처리')+'</span>';
    html += '<div style="display:flex;gap:3px;flex-wrap:wrap;justify-content:flex-end">';
    if(r.status !== '완료'){
      html += '<button class="btn btn-xs btn-outline-green" onclick="quickCompleteRemedy(\''+r.id+'\',\''+inspId+'\')" style="font-size:10px;padding:2px 6px">✅ 완료</button>';
    }
    html += '<button class="btn btn-xs" onclick="openEditRemedy(\''+r.id+'\')" style="font-size:10px;padding:2px 6px">수정</button>';
    html += '<button class="btn btn-xs btn-outline-red" onclick="deleteRemedy(\''+r.id+'\',\''+inspId+'\')" style="font-size:10px;padding:2px 6px">삭제</button>';
    html += '</div></div></div>';
  });
  return html;
}

function selectRemedyStatus(s){
  document.getElementById('rem_status').value=s;
  ['자체보수','업체보수','완료'].forEach(x=>{
    const btn=document.getElementById('rem_s_'+x);
    const st=REMEDY_STATUS[x];
    btn.style.background=x===s?st.color:'';
    btn.style.color=x===s?'#fff':'';
    btn.style.fontWeight=x===s?'700':'400';
    btn.style.borderColor=x===s?st.color:'var(--border2)';
  });
}

function openAddRemedy(inspId, bldKey){
  document.getElementById('rem_id').value='';
  document.getElementById('rem_inspId').value=inspId;
  document.getElementById('rem_bld').value=bldKey;
  document.getElementById('remedyModalTitle').textContent='보완사항 등록';
  document.getElementById('rem_content').value='';
  document.getElementById('rem_memo').value='';
  document.getElementById('rem_status').value='';
  ['자체보수','업체보수','완료'].forEach(x=>{
    const btn=document.getElementById('rem_s_'+x);
    btn.style.background='';btn.style.color='';btn.style.fontWeight='400';btn.style.borderColor='var(--border2)';
  });
  openModal('addRemedy');
}

function openEditRemedy(id){
  const r=(db.remedies||[]).find(x=>x.id===id);if(!r)return;
  document.getElementById('rem_id').value=id;
  document.getElementById('rem_inspId').value=r.inspId;
  document.getElementById('rem_bld').value=r.bld;
  document.getElementById('remedyModalTitle').textContent='보완사항 수정';
  document.getElementById('rem_content').value=r.content||'';
  document.getElementById('rem_memo').value=r.memo||'';
  selectRemedyStatus(r.status||'자체보수');
  openModal('addRemedy');
}

function saveRemedy(){
  const id=document.getElementById('rem_id').value;
  const inspId=document.getElementById('rem_inspId').value;
  const bld=document.getElementById('rem_bld').value;
  const content=document.getElementById('rem_content').value.trim();
  const status=document.getElementById('rem_status').value;
  const memo=document.getElementById('rem_memo').value.trim();
  if(!content){toast('보완 내용을 입력해 주세요','error');return;}
  if(!status){toast('처리 방법을 선택해 주세요','error');return;}
  db.remedies=db.remedies||[];
  if(id){
    const r=db.remedies.find(x=>x.id===id);
    if(r)Object.assign(r,{content,status,memo,updatedAt:tod(),by:getW()});
  } else {
    db.remedies.push({id:uid(),inspId,bld,content,status,memo,createdAt:tod(),by:getW()});
  }
  saveLocal();closeModal('addRemedy');
  // 해당 점검의 보완사항 목록만 업데이트
  const listEl=document.getElementById('remedyList_'+inspId);
  if(listEl)listEl.innerHTML=renderRemedyList(inspId);
  toast(id?'수정됐습니다':'등록됐습니다','success');
}

function quickCompleteRemedy(id, inspId){
  var r=(db.remedies||[]).find(function(x){return x.id===id;});
  if(!r) return;
  r.status='완료';
  r.updatedAt=tod();
  saveLocal();
  var listEl=document.getElementById('remedyList_'+inspId);
  if(listEl) listEl.innerHTML=renderRemedyList(inspId);
  toast('완료 처리됐습니다','success');
}
function deleteRemedy(id, inspId){
  if(!confirm('삭제하시겠습니까?'))return;
  db.remedies=(db.remedies||[]).filter(x=>x.id!==id);
  saveLocal();
  const listEl=document.getElementById('remedyList_'+inspId);
  if(listEl)listEl.innerHTML=renderRemedyList(inspId);
  toast('삭제됐습니다');
}


// ── 자체점검 ──
const SELFCHECK_ITEMS = [
  {id:'hospital', name:'병원', icon:'🏥'},
  {id:'univ',     name:'대학', icon:'🎓'},
  {id:'wonui',    name:'원의학사', icon:'🏫'}
];

function renderSelfCheck(){
  var el = document.getElementById('selfcheckContent');
  if(!el) return;

  var insps = (db.inspections||[]).filter(function(x){return x.bld==='selfcheck';});
  var fySet = new Set(insps.map(function(x){return x.fy;}));
  var curFY = getCurrentFY();
  fySet.add(curFY);
  var fys = [...fySet].sort(function(a,b){return b-a;});

  var reportColors = {'업체작성중':'b-amber','자료검토중':'b-primary','소방서제출완료':'b-green'};
  var typeColors = {'종합':'b-primary','작동':'b-teal'};

  var html = '';

  // 헤더
  html += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">';
  html += '<div style="font-size:16px;font-weight:700;color:var(--text)">🔍 자체점검</div>';
  html += '<button class="btn btn-primary btn-sm" onclick="openAddSelfCheck()">+ 점검 등록</button>';
  html += '</div>';

  // 항목 안내
  html += '<div style="background:var(--primary-light);border:1px solid var(--primary-border);border-radius:var(--radius-sm);padding:10px 14px;margin-bottom:16px">';
  html += '<div style="font-size:12px;font-weight:600;color:var(--primary);margin-bottom:6px">📍 점검 대상</div>';
  html += '<div style="display:flex;gap:8px;flex-wrap:wrap">';
  SELFCHECK_ITEMS.forEach(function(item){
    html += '<span class="badge b-primary">'+item.icon+' '+item.name+'</span>';
  });
  html += '</div></div>';

  // 회계연도별 이력
  fys.forEach(function(fy){
    var fyInsps = insps.filter(function(x){return x.fy===fy;}).sort(function(a,b){return a.start.localeCompare(b.start);});
    var isCur = fy === curFY;

    html += '<div style="background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow);margin-bottom:12px;overflow:hidden;'+(isCur?'border:2px solid var(--primary)':'')+'">';
    html += '<div style="padding:12px 16px;background:'+(isCur?'var(--primary-light)':'var(--surface2)')+';border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">';
    html += '<div style="font-size:13px;font-weight:700;color:'+(isCur?'var(--primary)':'var(--text2)')+'">'+(isCur?'📌 ':'')+getFYLabel(fy)+'</div>';
    if(isCur) html += '<span class="badge b-primary">현재</span>';
    html += '</div>';
    html += '<div style="padding:10px">';

    if(fyInsps.length){
      fyInsps.forEach(function(insp){
        var itemCfg = SELFCHECK_ITEMS.find(function(x){return x.id===insp.scTarget;}) || {name:insp.scTarget||'', icon:'📋'};
        html += '<div style="background:var(--surface2);border-radius:var(--radius-sm);padding:12px 14px;margin-bottom:8px;border-left:3px solid var(--primary)">';
        html += '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:8px">';
        html += '<div style="flex:1">';
        html += '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap">';
        html += '<span class="badge b-primary">'+itemCfg.icon+' '+itemCfg.name+'</span>';
        html += '<span class="badge '+(typeColors[insp.type]||'b-gray')+'">'+insp.type+'점검</span>';
        html += '<span style="font-size:13px;font-weight:700;color:var(--text)">'+insp.start+' ~ '+insp.end+'</span>';
        html += '</div>';
        if(insp.company) html += '<div style="font-size:12px;color:var(--text3)">업체: '+insp.company+'</div>';
        html += '</div>';
        html += '<div style="display:flex;gap:4px;flex-shrink:0">';
        html += '<button class="btn btn-xs" onclick="openEditInspection(\''+insp.id+'\')">수정</button>';
        html += '<button class="btn btn-xs btn-outline-red" onclick="deleteSelfCheck(\''+insp.id+'\')">삭제</button>';
        html += '</div></div>';

        // 보고서 현황 + 마감일 D-day
        html += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">';
        if(insp.report){
          html += '<span style="font-size:11px;color:var(--text3)">보고서</span>';
          html += '<span class="badge '+(reportColors[insp.report]||'b-gray')+'">'+insp.report+'</span>';
        }
        if(insp.deadline){
          var todStr2=tod();
          var diff2=Math.ceil((new Date(insp.deadline)-new Date(todStr2))/86400000);
          var isPast2=diff2<0;
          var isToday2=diff2===0;
          var dColor=isPast2?'var(--red)':isToday2?'var(--red)':diff2<=7?'var(--amber)':'var(--primary)';
          var dLabel=isPast2?'D+'+Math.abs(diff2)+' 초과':isToday2?'오늘 마감':'D-'+diff2;
          html += '<span style="font-size:11px;font-weight:700;color:'+dColor+';background:var(--surface);border:1px solid '+dColor+';border-radius:10px;padding:1px 8px">📅 마감 '+dLabel+'</span>';
          html += '<span style="font-size:10px;color:var(--text3)">'+insp.deadline+'</span>';
        }
        html += '<button class="btn btn-xs" onclick="openAddDeadline(\''+insp.id+'\',\'selfcheck\')" style="font-size:10px;padding:2px 6px;margin-left:auto">'+(insp.deadline?'마감일 수정':'📅 마감일 등록')+'</button>';
        html += '</div>';
        if(insp.memo){
          html += '<div style="font-size:12px;color:var(--text2);background:var(--surface);padding:8px;border-radius:var(--radius-xs);white-space:pre-line;margin-top:4px">'+insp.memo+'</div>';
        }
        // 보완사항
        html += '<div style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px">';
        html += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">';
        html += '<div style="font-size:12px;font-weight:700;color:var(--text2)">📋 보완사항</div>';
        html += '<button class="btn btn-xs btn-outline-primary" onclick="openAddRemedy(\''+insp.id+'\',\'selfcheck\')">+ 추가</button>';
        html += '</div>';
        html += '<div id="remedyList_'+insp.id+'">'+renderRemedyList(insp.id)+'</div>';
        html += '</div>';
        html += '</div>';
      });
    } else {
      html += '<div style="text-align:center;padding:20px;color:var(--text3);font-size:13px">등록된 점검 이력이 없어요<br>상단 + 점검 등록 버튼을 눌러주세요</div>';
    }
    html += '</div></div>';
  });

  html += renderPageNotes('selfcheck');
  el.innerHTML = html;
}

function openAddSelfCheck(){
  // 자체점검 전용 등록 - scTarget 선택 추가
  document.getElementById('insp_id').value='';
  document.getElementById('insp_bld').value='selfcheck';
  document.getElementById('inspModalTitle').textContent='자체점검 등록';
  document.getElementById('insp_type').value='';
  document.getElementById('insp_start').value='';
  document.getElementById('insp_end').value='';
  document.getElementById('insp_company').value='';
  document.getElementById('insp_report').value='';
  document.getElementById('insp_memo').value='';
  ['종합','작동'].forEach(function(x){
    var btn=document.getElementById('insp_t_'+x);
    btn.style.background='';btn.style.color='';btn.style.fontWeight='400';btn.style.borderColor='var(--border2)';
  });
  populateInspFY();
  // scTarget 셀렉트 업데이트
  var sel = document.getElementById('insp_scTarget');
  if(sel) sel.style.display='block';
  var wrap = document.getElementById('insp_scTarget_wrap');
  if(wrap) wrap.style.display='block';
  openModal('addInspection');
}

function deleteSelfCheck(id){
  if(!confirm('삭제하시겠습니까?')) return;
  db.inspections=(db.inspections||[]).filter(function(x){return x.id!==id;});
  saveLocal(); renderSelfCheck(); toast('삭제됐습니다');
}


// ── 소화기 관리 ──
const EXT_BUILDINGS = ["신관", "응급센터", "외상센터", "외래센터", "후생관", "정문주차장(후생관)", "종합관", "의학관", "별관", "진리관", "영빈관", "루가홀", "원의1학사", "원의2학사", "원의3학사", "장례식장", "장례식장 철골주차장", "부설주차장 및 재활용창고", "가설사무실", "YWCA 건물"];
const EXT_DEFAULT_DATA = {"신관": [{"no": 1, "floor": "PH2", "room": "전기실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 2, "floor": "PH2", "room": "전기실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 3, "floor": "PH2", "room": "전기실-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 4, "floor": "PH2", "room": "물탱크실", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}, {"no": 5, "floor": "PH2", "room": "물탱크실", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}, {"no": 6, "floor": "PH1", "room": "E/L기계실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 7, "floor": "PH1", "room": "E/L기계실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 8, "floor": "PH1", "room": "공조실A-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 9, "floor": "PH1", "room": "공조실A-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 10, "floor": "PH1", "room": "공조실B-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 11, "floor": "PH1", "room": "공조실B-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 12, "floor": "PH1", "room": "공조실C-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 13, "floor": "PH1", "room": "공조실C-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 14, "floor": "111W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 15, "floor": "111W", "room": "6호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 16, "floor": "111W", "room": "15호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 17, "floor": "111W", "room": "비상계단 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 18, "floor": "111W", "room": "조혈모 세포이식센터 전실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 19, "floor": "112W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 20, "floor": "112W", "room": " 16호실앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 21, "floor": "112W", "room": "18호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 22, "floor": "101W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 23, "floor": "101W", "room": "의사당직실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 24, "floor": "101W", "room": "9호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 25, "floor": "101W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 26, "floor": "101W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 27, "floor": "101W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 28, "floor": "101W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 29, "floor": "101W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 30, "floor": "101W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 31, "floor": "101W", "room": "10호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 32, "floor": "102W", "room": "간호사실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 33, "floor": "102W", "room": "8호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 34, "floor": "102W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 35, "floor": "102W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 36, "floor": "102W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 37, "floor": "102W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 38, "floor": "102W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 39, "floor": "102W", "room": "7호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 40, "floor": "102W", "room": "8호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 41, "floor": "91W", "room": "간호사실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 42, "floor": "91W", "room": "의사당직실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 43, "floor": "91W", "room": "8호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 44, "floor": "91W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 45, "floor": "91W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 46, "floor": "91W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 47, "floor": "91W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 48, "floor": "91W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 49, "floor": "91W", "room": "8호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 50, "floor": "91W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 51, "floor": "92W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 52, "floor": "92W", "room": "8호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 53, "floor": "92W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 54, "floor": "92W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 55, "floor": "92W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 56, "floor": "92W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 57, "floor": "92W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 58, "floor": "92W", "room": "7호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 59, "floor": "92W", "room": "8호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 60, "floor": "92W", "room": "물리치료실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 61, "floor": "81W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 62, "floor": "81W", "room": "8호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 63, "floor": "81W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 64, "floor": "81W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 65, "floor": "81W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 66, "floor": "81W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 67, "floor": "81W", "room": "8호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 68, "floor": "81W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 69, "floor": "82W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 70, "floor": "82W", "room": "8호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 71, "floor": "82W", "room": "허혈성 집중치료실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 72, "floor": "82W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 73, "floor": "82W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 74, "floor": "82W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 75, "floor": "82W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 76, "floor": "82W", "room": "7호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 77, "floor": "82W", "room": "8호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 78, "floor": "82W", "room": "병실촬영실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 79, "floor": "82W", "room": "병실촬영실 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 80, "floor": "71W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 81, "floor": "71W", "room": "당직실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 82, "floor": "71W", "room": "  9호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 83, "floor": "71W", "room": "심혈관 관찰실 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 84, "floor": "71W", "room": "심혈관 관찰실 2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 85, "floor": "71W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 86, "floor": "71W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 87, "floor": "71W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 88, "floor": "71W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 89, "floor": "71W", "room": "10호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 90, "floor": "72W", "room": "1호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 91, "floor": "72W", "room": "10호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 92, "floor": "72W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 93, "floor": "72W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "태양소방산업"}, {"no": 94, "floor": "72W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "태양소방산업"}, {"no": 95, "floor": "72W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 96, "floor": "72W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 97, "floor": "61W", "room": "2호실 앞 복도 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 98, "floor": "61W", "room": "9호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 99, "floor": "61W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 100, "floor": "61W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 101, "floor": "61W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 102, "floor": "61W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 103, "floor": "61W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 104, "floor": "61W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 105, "floor": "61W", "room": "10호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 106, "floor": "61W", "room": "준비실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 107, "floor": "6", "room": "MICU 간호사실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 108, "floor": "6", "room": "MICU 간호사실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 109, "floor": "6", "room": "MICU 간호사실 -3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 110, "floor": "6", "room": "NSICU 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 111, "floor": "6", "room": "중환자실 대기실 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 112, "floor": "6", "room": "NSICU -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 113, "floor": "6", "room": "NSICU -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 114, "floor": "6", "room": "NSICU -3 (소화전 앞)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 115, "floor": "6", "room": "통신실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 116, "floor": "6", "room": "통신실-2", "mgmt": "", "kind": "Halon", "size": "3", "year": 1989, "maker": "협동"}, {"no": 117, "floor": "6", "room": "린넨실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 118, "floor": "6", "room": "린넨실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 119, "floor": "6", "room": "린넨실-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 120, "floor": "6", "room": "린넨실-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 121, "floor": "6", "room": "조립식 건물 입구 측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 122, "floor": "6", "room": "간호국 탈의실(남) -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 123, "floor": "6", "room": "학생탈의실(여)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 124, "floor": "6", "room": "진료예약센터", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 125, "floor": "6", "room": "진료예약센터(안쪽)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 126, "floor": "6", "room": "공조실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 127, "floor": "6", "room": "공조실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 128, "floor": "6", "room": "NSICU.MICU 탈의실 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 129, "floor": "6", "room": "NSICU.MICU 탈의실 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 130, "floor": "51W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 131, "floor": "51W", "room": "9호실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 132, "floor": "51W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 133, "floor": "51W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 134, "floor": "51W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 135, "floor": "51W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 136, "floor": "51W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 137, "floor": "51W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 138, "floor": "51W", "room": "10호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 139, "floor": "51W", "room": "공조실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국사회적\n협동조합"}, {"no": 140, "floor": "51W", "room": "공조실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 141, "floor": "51W", "room": "의사회의실 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 142, "floor": "51W", "room": "의사회의실 앞 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 143, "floor": "52W", "room": "1호실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 144, "floor": "52W", "room": "좌욕실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 145, "floor": "52W", "room": "MS-실습실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 146, "floor": "52W", "room": "1호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 147, "floor": "52W", "room": "2호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 148, "floor": "52W", "room": "3호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 149, "floor": "52W", "room": "5호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 150, "floor": "52W", "room": "6호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 151, "floor": "52W", "room": "7호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 152, "floor": "52W", "room": "8호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 153, "floor": "52W", "room": "9호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 154, "floor": "53W", "room": "간호사실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 155, "floor": "53W", "room": "간호사실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 156, "floor": "53W", "room": "처치실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 157, "floor": "53W", "room": "처치실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 158, "floor": "53W", "room": "낮병동-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 159, "floor": "53W", "room": "낮병동-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 160, "floor": "53W", "room": "생명사랑 위기대응센터", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 161, "floor": "53W", "room": "비상계단측", "mgmt": "", "kind": "기타", "size": "600mL", "year": 2014, "maker": ""}, {"no": 162, "floor": "5", "room": "인공신장실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 163, "floor": "5", "room": "인공신장실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 164, "floor": "5", "room": "인공신장실-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "미래안전"}, {"no": 165, "floor": "5", "room": "인공신장실-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "미래안전"}, {"no": 166, "floor": "3", "room": "간호사스테이션 -1", "mgmt": "", "kind": "Halon", "size": "3", "year": 2009, "maker": "한창"}, {"no": 167, "floor": "3", "room": "간호사스테이션 -2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2009, "maker": "한창"}, {"no": 168, "floor": "3", "room": "회복실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 169, "floor": "3", "room": "회복실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 170, "floor": "3", "room": "수술실 2번방 앞", "mgmt": "", "kind": "Halon", "size": "3", "year": 2003, "maker": "FIC"}, {"no": 171, "floor": "3", "room": "수술실 3번방 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2002, "maker": "티파니상사"}, {"no": 172, "floor": "3", "room": "수술실 6번방 앞 ", "mgmt": "", "kind": "Halon", "size": "3", "year": 2002, "maker": "FIC"}, {"no": 173, "floor": "3", "room": "수술실 9번방 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 174, "floor": "3", "room": "수술실 10번방 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 175, "floor": "3", "room": "멸균물품보관실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 176, "floor": "3", "room": "수술실 12번방 앞", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "FIC"}, {"no": 177, "floor": "3", "room": "수술실 15번방 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 178, "floor": "3", "room": "마취과 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 179, "floor": "3", "room": "전공의탈의실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 180, "floor": "3", "room": "전공의탈의실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 181, "floor": "3", "room": "교수탈의실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 182, "floor": "3", "room": "교수탈의실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 183, "floor": "3", "room": "간호사탈의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 184, "floor": "3", "room": "SICU-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 185, "floor": "3", "room": "SICU-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 186, "floor": "3", "room": "SICU-3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 187, "floor": "3", "room": "SICU-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 188, "floor": "3", "room": "E/L 홀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 189, "floor": "3", "room": "교수탈의실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 190, "floor": "3", "room": "병실약국", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 191, "floor": "3", "room": "병실약국", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 192, "floor": "3", "room": "약품관리파트", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 193, "floor": "3", "room": "약물창고", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 194, "floor": "3", "room": "무균조제실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2019, "maker": "포트텍"}, {"no": 195, "floor": "3", "room": "병리과 끝 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 196, "floor": "3", "room": "병리과 중앙 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 197, "floor": "3", "room": "병리과(육안표본검사실) -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 198, "floor": "3", "room": "병리과(육안표본검사실) -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 199, "floor": "3", "room": "병리과(조직병리검사실) -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 200, "floor": "3", "room": "병리과(조직병리검사실) -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 201, "floor": "2", "room": "산부인과 대기실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 202, "floor": "2", "room": "산부인과 대기실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 203, "floor": "2", "room": "산부인과 초음파실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 204, "floor": "2", "room": "산부인과 처치실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 205, "floor": "2", "room": "산부인과 진료실8 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 206, "floor": "2", "room": "분만실  입구(복도측) -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 207, "floor": "2", "room": "분만실  입구(복도측) -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 208, "floor": "2", "room": "가족분만실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 209, "floor": "2", "room": "분만실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 210, "floor": "2", "room": "분만실 2103호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 211, "floor": "2", "room": "분만실 2105호실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 212, "floor": "2", "room": "27병동 앞 복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 213, "floor": "2", "room": "27병동 앞 복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 214, "floor": "2", "room": "27병동 앞 복도 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 215, "floor": "2", "room": "주사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 216, "floor": "2", "room": "영상의학과 판독실 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 217, "floor": "2", "room": "영상의학과 판독실 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 218, "floor": "2", "room": "영상의학과 초음파실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 219, "floor": "2", "room": "영상의학과 초음파실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 220, "floor": "22W", "room": "병동 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 221, "floor": "22W", "room": "2201호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 222, "floor": "22W", "room": "2202호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 223, "floor": "22W", "room": "2203호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 224, "floor": "22W", "room": "2205호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 225, "floor": "22W", "room": "2205호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 226, "floor": "22W", "room": "2210호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 227, "floor": "22W", "room": "22병동 내부 EPS실 -1", "mgmt": "", "kind": "기타", "size": "", "year": null, "maker": ""}, {"no": 228, "floor": "22W", "room": "22병동 내부 EPS실 -2", "mgmt": "", "kind": "기타", "size": "", "year": null, "maker": ""}, {"no": 229, "floor": "22W", "room": "분만실 당직실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 230, "floor": "27W", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 231, "floor": "27W", "room": "2701호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 232, "floor": "27W", "room": "2702호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 233, "floor": "27W", "room": "2703호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 234, "floor": "27W", "room": "2707호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 235, "floor": "27W", "room": "2708호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 236, "floor": "27W", "room": "2709호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 237, "floor": "27W", "room": "2710호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 238, "floor": "27W", "room": "2711호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 239, "floor": "27W", "room": "복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 240, "floor": "27W", "room": "복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 241, "floor": "27W", "room": "복도 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 242, "floor": "27W", "room": "복도 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 243, "floor": "1", "room": "헬스체크업 소화기내시경", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 244, "floor": "1", "room": "헬스체크업 입구 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 245, "floor": "1", "room": "헬스체크업 내부 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 246, "floor": "1", "room": "헬스체크업 내부 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 247, "floor": "1", "room": "헬스체크업 내부 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 248, "floor": "1", "room": "헬스체크업 내부 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 249, "floor": "1", "room": "헬스체크업 결과정리실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 250, "floor": "1", "room": "헬스체크업 결과정리실 내 장비실", "mgmt": "", "kind": "기타", "size": "15.9", "year": 2025, "maker": "FIC"}, {"no": 251, "floor": "1", "room": "외래 화장실 앞 복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 252, "floor": "1", "room": "외래 화장실 앞 복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 253, "floor": "1", "room": "외래약국", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 254, "floor": "1", "room": "소화전 6번회로 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 255, "floor": "1", "room": "소화전 6번회로 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 256, "floor": "1", "room": "신생아실 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 257, "floor": "1", "room": "신생아실 NICU -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 258, "floor": "1", "room": "신생아실 NICU -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 259, "floor": "1", "room": "신생아실 NICU -3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 260, "floor": "1", "room": "신생아실 내부 EPS실 -1", "mgmt": "", "kind": "기타", "size": "", "year": 2025, "maker": "FIC"}, {"no": 261, "floor": "1", "room": "신생아실 내부 EPS실 -2", "mgmt": "", "kind": "기타", "size": "", "year": null, "maker": ""}, {"no": 262, "floor": "1", "room": "MRI실 입구 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 263, "floor": "1", "room": "MRI실 입구 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 264, "floor": "1", "room": "MRI 조정실 -1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2014, "maker": "핌코리아"}, {"no": 265, "floor": "1", "room": "MRI 조정실 -2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2007, "maker": "티파니상사"}, {"no": 266, "floor": "1", "room": "CT촬영실1 조정실", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 267, "floor": "1", "room": "CT촬영실2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2007, "maker": "티파니상사"}, {"no": 268, "floor": "1", "room": "CT촬영실3", "mgmt": "", "kind": "Halon", "size": "3", "year": 2021, "maker": "㈜HTC"}, {"no": 269, "floor": "1", "room": "CT촬영실5", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 270, "floor": "1", "room": "중재시술센터", "mgmt": "", "kind": "가스계", "size": "3", "year": 2021, "maker": "동아화이어테크"}, {"no": 271, "floor": "1", "room": "E/L 홀 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 272, "floor": "1", "room": "E/L 홀 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 273, "floor": "1", "room": "영상의학과 투시촬영실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 274, "floor": "1", "room": "영상의학과 투시촬영실 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 275, "floor": "1", "room": "영상의학과 흉부촬영실 앞 복도 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 276, "floor": "1", "room": "영상의학과 혈관촬영실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 277, "floor": "1", "room": "영상의학과 혈관촬영실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 278, "floor": "1", "room": "영상의학과 혈관촬영실 -3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2015, "maker": "케이텔"}, {"no": 279, "floor": "1", "room": "영상의학과 혈관촬영실 -4", "mgmt": "", "kind": "가스계", "size": "3", "year": 2015, "maker": "케이텔"}, {"no": 280, "floor": "1", "room": "판독실 안쪽 EPS실 -1", "mgmt": "", "kind": "기타", "size": "30.1", "year": 2015, "maker": "DK파이어"}, {"no": 281, "floor": "1", "room": "판독실 안쪽 EPS실 -2", "mgmt": "", "kind": "기타", "size": "30.1", "year": 2015, "maker": "DK파이어"}, {"no": 282, "floor": "1", "room": "판독실 옆 TPS실", "mgmt": "", "kind": "기타", "size": "", "year": null, "maker": ""}, {"no": 283, "floor": "1", "room": "통합조정실-1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 284, "floor": "1", "room": "통합조정실-2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 285, "floor": "1", "room": "외래원무팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 286, "floor": "B1", "room": "영양팀 배선실 입구 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 287, "floor": "B1", "room": "영양팀 배선실 입구 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 288, "floor": "B1", "room": "영양팀 배선실", "mgmt": "", "kind": "강화액", "size": "3.0L", "year": 2020, "maker": "한울"}, {"no": 289, "floor": "B1", "room": "영양팀 검수실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 290, "floor": "B1", "room": "영양팀 사무실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 291, "floor": "B1", "room": "영양팀 부식창고 앞", "mgmt": "", "kind": "CO2", "size": "3", "year": 2020, "maker": "한울방재"}, {"no": 292, "floor": "B1", "room": "영양팀 유동실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2015, "maker": "조경산업"}, {"no": 293, "floor": "B1", "room": "영양팀 국조리 -1", "mgmt": "", "kind": "강화액", "size": "3.0L", "year": 2020, "maker": "한울"}, {"no": 294, "floor": "B1", "room": "영양팀 국조리 -2", "mgmt": "", "kind": "강화액", "size": "4.0L", "year": 2020, "maker": "KISEN"}, {"no": 295, "floor": "B1", "room": "영양팀 국조리 -3", "mgmt": "", "kind": "강화액", "size": "4.0L", "year": 2018, "maker": "동아화이어테크"}, {"no": 296, "floor": "B1", "room": "영양팀 치료식 -1", "mgmt": "", "kind": "자동확산", "size": "3", "year": 2018, "maker": "삼우산기"}, {"no": 297, "floor": "B1", "room": "영양팀 치료식 -2", "mgmt": "", "kind": "자동확산", "size": "3", "year": 2018, "maker": "삼우산기"}, {"no": 298, "floor": "B1", "room": "영양팀 치료식 -3", "mgmt": "", "kind": "자동확산", "size": "3", "year": 2018, "maker": "삼우산기"}, {"no": 299, "floor": "B1", "room": "진단검사의학과 입구 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 300, "floor": "B1", "room": "진단검사의학과 입구 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 301, "floor": "B1", "room": "진단검사의학과 내부 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 302, "floor": "B1", "room": "진단검사의학과 내부 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트택"}, {"no": 303, "floor": "B1", "room": "진단검사의학과 내부 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 304, "floor": "B1", "room": "중앙부 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 305, "floor": "B1", "room": "중앙부 멸균물품보관실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 306, "floor": "B1", "room": "중앙부 소독실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2019, "maker": "포트택"}, {"no": 307, "floor": "B1", "room": "중앙부 옆 공조실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 308, "floor": "B1", "room": "중앙부 옆 공조실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 309, "floor": "B1", "room": "가스보관실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 310, "floor": "B1", "room": "가스보관실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 311, "floor": "B1", "room": "가스보관실 -3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 312, "floor": "B1", "room": "재활치료실 앞 복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 313, "floor": "B1", "room": "재활치료실 앞 복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 314, "floor": "B1", "room": "재활치료실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 315, "floor": "B1", "room": "재활치료실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 316, "floor": "B1", "room": "재활치료실 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 317, "floor": "B1", "room": "재활치료실 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 318, "floor": "B1", "room": "약제과 창고", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2016, "maker": "한울방재"}, {"no": 319, "floor": "B1", "room": "의무기록 사무실 입구", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 320, "floor": "B1", "room": "의무기록 보관실 앞문 -1", "mgmt": "", "kind": "Halon", "size": "3", "year": 2006, "maker": "티파니상사"}, {"no": 321, "floor": "B1", "room": "의무기록 보관실 앞문 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 322, "floor": "B1", "room": "의무기록 보관실 중문 -1", "mgmt": "", "kind": "CO2", "size": "3", "year": 2005, "maker": "동아화이어테크"}, {"no": 323, "floor": "B1", "room": "의무기록 보관실 중문 -2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2004, "maker": "티파니상사"}, {"no": 324, "floor": "B1", "room": "의무기록 보관실 중문 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 325, "floor": "B1", "room": "의무기록 보관실 후문 -1", "mgmt": "", "kind": "Halon", "size": "3", "year": null, "maker": ""}, {"no": 326, "floor": "B1", "room": "의무기록 보관실 후문 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 327, "floor": "B1", "room": "의무기록 보관실 복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 328, "floor": "B1", "room": "의무기록 보관실 복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 329, "floor": "B1", "room": "의료장비파트 사무실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 330, "floor": "B1", "room": "의료장비파트 창고", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 331, "floor": "B1", "room": "영양팀 탈의실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 332, "floor": "B1", "room": "영양팀 탈의실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 333, "floor": "B1", "room": "하론가스실 앞 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 334, "floor": "B1", "room": "전기실 사무실", "mgmt": "", "kind": "Halon", "size": "", "year": 2015, "maker": "조경산업"}, {"no": 335, "floor": "B1", "room": "변전실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 336, "floor": "B1", "room": "변전실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 337, "floor": "B1", "room": "변전실 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 338, "floor": "B1", "room": "변전실 -4", "mgmt": "", "kind": "CO2", "size": "6.8", "year": 1993, "maker": "협동"}, {"no": 339, "floor": "B1", "room": "변전실 -5", "mgmt": "", "kind": "CO2", "size": "6.8", "year": 1992, "maker": "남양산업"}, {"no": 340, "floor": "B1", "room": "변전실 -6", "mgmt": "", "kind": "CO2", "size": "23", "year": 1994, "maker": "남양산업"}, {"no": 341, "floor": "B1", "room": "기관실 배전반 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 342, "floor": "B1", "room": "기관실 10톤 보일러 상부 -1", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}, {"no": 343, "floor": "B1", "room": "기관실 10톤 보일러 상부 -2", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}, {"no": 344, "floor": "B1", "room": "보일러실", "mgmt": "", "kind": "CO2", "size": "23", "year": 1993, "maker": "협동"}, {"no": 345, "floor": "B1", "room": "빙축열 냉동기 측 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 346, "floor": "B1", "room": "빙축열 냉동기 측 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 347, "floor": "외곽", "room": "27병동 외각 흡연부스", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "일명"}, {"no": 348, "floor": "옥상", "room": "흡연실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "에프씨아이"}], "응급센터": [{"no": 1, "floor": "PH", "room": "헬기장 포소화전 내부", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 2, "floor": "PH", "room": "헬기장 포소화전 앞 비탈", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "DRY CHEMICAL"}, {"no": 3, "floor": "PH", "room": "E/L 기계실 (E/L 1대 측)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 4, "floor": "PH", "room": "E/L 기계실 (E/L 2대 측)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 5, "floor": "PH", "room": "헬기장 유류탱크 앞-1", "mgmt": "", "kind": "분말", "size": "20", "year": 2017, "maker": "DF"}, {"no": 6, "floor": "PH", "room": "헬기장 유류탱크 앞-2", "mgmt": "", "kind": "가스계", "size": "4.5", "year": 2016, "maker": "동아화이어테크"}, {"no": 7, "floor": "PH", "room": "E/L 3호기 앞 전실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 8, "floor": "PH", "room": "E/L 3호기 앞 전실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 9, "floor": "7", "room": "공조실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 10, "floor": "7", "room": "공조실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 11, "floor": "7", "room": "E/L 2대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 12, "floor": "7", "room": "응급의학과 사무실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 13, "floor": "7", "room": "7301호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 14, "floor": "7", "room": "7302호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 15, "floor": "7", "room": "7303호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 16, "floor": "7", "room": "7303호 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 17, "floor": "7", "room": "E/L 1대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 18, "floor": "7", "room": "수면검사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 19, "floor": "7", "room": "7308호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 20, "floor": "7", "room": "7309호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 21, "floor": "7", "room": "7310호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 22, "floor": "7", "room": "집중관찰실1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 23, "floor": "7", "room": "집중관찰실2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 24, "floor": "6", "room": "의료장비파트 사무실", "mgmt": "", "kind": "분말", "size": "3.3", "year": null, "maker": ""}, {"no": 25, "floor": "6", "room": "교수연구실 앞 비서실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 26, "floor": "6", "room": "심혈관조영실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 27, "floor": "6", "room": "심혈관조영실 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 28, "floor": "6", "room": "심혈관조영실 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 29, "floor": "6", "room": "심혐관조영실 -4", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 30, "floor": "6", "room": "E/L 1대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 31, "floor": "6", "room": "E/L 2대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 32, "floor": "6", "room": "복도 (자동문 앞) ", "mgmt": "", "kind": "분말", "size": "3.3", "year": null, "maker": ""}, {"no": 33, "floor": "6", "room": "심장초음파실 검사실1 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 34, "floor": "6", "room": "심장초음파실 검사실5 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 35, "floor": "5", "room": "항공운항팀-1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 36, "floor": "5", "room": "항공운항팀-2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 37, "floor": "5", "room": "5601호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 38, "floor": "5", "room": "5602호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 39, "floor": "5", "room": "5603호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 40, "floor": "5", "room": "5605호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 41, "floor": "5", "room": "5606호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 42, "floor": "5", "room": "5607호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 43, "floor": "5", "room": "5608호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 44, "floor": "5", "room": "5609호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 45, "floor": "5", "room": "5610호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 46, "floor": "5", "room": "격리실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 47, "floor": "5", "room": "격리실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 48, "floor": "5", "room": "격리실 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 49, "floor": "5", "room": "격리실 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 50, "floor": "5", "room": "간호사탈의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 51, "floor": "5", "room": "처치실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 52, "floor": "5", "room": "복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 53, "floor": "5", "room": "복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 54, "floor": "5", "room": "복도 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 55, "floor": "5", "room": "복도 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 56, "floor": "5", "room": "E/L 1대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 57, "floor": "5", "room": "E/L 2대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 58, "floor": "3", "room": "통원수술실II", "mgmt": "", "kind": "Halon", "size": "3", "year": 2002, "maker": "티파니상사"}, {"no": 59, "floor": "3", "room": "통원대수술실", "mgmt": "", "kind": "Halon", "size": "3", "year": 2002, "maker": "티파니상사"}, {"no": 60, "floor": "3", "room": "통원수술회복실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 61, "floor": "3", "room": "응급교육장", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 62, "floor": "3", "room": "소화기병센터 입구 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 63, "floor": "3", "room": "소화기병센터 세척실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 64, "floor": "3", "room": "소화기병센터 내시경 회복실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 65, "floor": "3", "room": "소화기병센터 초음파실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 66, "floor": "3", "room": "E/L 2대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 67, "floor": "3", "room": "E/L 2대 뒤쪽 대기실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 68, "floor": "3", "room": "E/L 1대 앞 소화전 옆", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 69, "floor": "2", "room": "도서실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 70, "floor": "2", "room": "고압산소치료실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 71, "floor": "2", "room": "신관 연결복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 72, "floor": "2", "room": "E/L 1대 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 73, "floor": "2", "room": "E-ICU-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 74, "floor": "2", "room": "E-ICU-2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "삼우산기"}, {"no": 75, "floor": "2", "room": "E-ICU-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 76, "floor": "2", "room": "E-ICU-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 77, "floor": "2", "room": "고압산소치료실 1인실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 78, "floor": "2", "room": "원무팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2015, "maker": "태양산업"}, {"no": 79, "floor": "1", "room": "응급센터 입구(외부측)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 80, "floor": "1", "room": "응급 원무팀 앞 보호자대기실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "삼우산기"}, {"no": 81, "floor": "1", "room": "응급센터 입구 옆 격리실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 82, "floor": "1", "room": "응급실 내부-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 83, "floor": "1", "room": "응급실 내부-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 84, "floor": "1", "room": "응급실 내부-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 85, "floor": "1", "room": "응급실 내부-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 86, "floor": "1", "room": "소아진료실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 87, "floor": "1", "room": "경증관찰실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 88, "floor": "1", "room": "응급실 중증관찰실1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 89, "floor": "1", "room": "응급실 중증관찰실2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "태양소방산업"}, {"no": 90, "floor": "1", "room": "응급실 소생실 3,4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 91, "floor": "1", "room": "응급의학과 동계스포츠센터", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "태양소방산업"}, {"no": 92, "floor": "1", "room": "MRI #24 기계실 내 PS실 -1", "mgmt": "", "kind": "기타", "size": "", "year": 2022, "maker": "대명하이테크"}, {"no": 93, "floor": "1", "room": "MRI #24 기계실 내 PS실 -2", "mgmt": "", "kind": "기타", "size": "", "year": 2022, "maker": "대명하이테크"}, {"no": 94, "floor": "1", "room": "외곽 흡연실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 95, "floor": "1", "room": "외곽 흡연실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 96, "floor": "1", "room": "액화산소저장소 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 97, "floor": "1", "room": "액화산소저장소 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 98, "floor": "1", "room": "항공유 주입구 앞", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "동양기산"}, {"no": 99, "floor": "B1", "room": "감마나이프센터", "mgmt": "", "kind": "가스계", "size": "3", "year": 2019, "maker": "포트텍"}, {"no": 100, "floor": "B1", "room": "감마나이프센터 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 101, "floor": "B1", "room": "감마나이프센터 앞 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 102, "floor": "B1", "room": "응급센터 기계실-1", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 103, "floor": "B1", "room": "응급센터 기계실-2", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 104, "floor": "B1", "room": "응급센터 기계실 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 105, "floor": "B1", "room": "응급센터 기계실 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 106, "floor": "B1", "room": "응급센터 전기실-1", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 107, "floor": "B1", "room": "응급센터 전기실-2", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 108, "floor": "B1", "room": "응급센터 전기실-3", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 109, "floor": "B1", "room": "응급센터 전기실-4", "mgmt": "", "kind": "CO2", "size": "23", "year": 1996, "maker": "NKFIRE"}, {"no": 110, "floor": "B1", "room": "응급센터 전기실-5", "mgmt": "", "kind": "CO2", "size": "23", "year": 1996, "maker": "NKFIRE"}, {"no": 111, "floor": "B1", "room": "응급센터 발전기실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 112, "floor": "B1", "room": "응급센터 발전기실-2", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 113, "floor": "B1", "room": "응급센터 발전기실-3", "mgmt": "", "kind": "CO2", "size": "4.6", "year": 2001, "maker": "신광산업"}, {"no": 114, "floor": "B1", "room": "E/L 1대 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 115, "floor": "B1", "room": "E/L 1대 앞 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 116, "floor": "B1", "room": "진단검사의학과 중앙-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 117, "floor": "B1", "room": "진단검사의학과 중앙-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 118, "floor": "B1", "room": "진단검사의학과 중앙-3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 119, "floor": "B1", "room": "진단검사의학과 창고 앞-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 120, "floor": "B1", "room": "진단검사의학과 창고 앞-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 121, "floor": "B1", "room": "진단검사의학과 창고 앞-3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 122, "floor": "B1", "room": "진단검사의학과 센터체혈실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 123, "floor": "B1", "room": "진단검사의학과 센터체혈실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}], "외상센터": [{"no": 1, "floor": "PH", "room": "E/L 기계실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜일명"}, {"no": 2, "floor": "PH", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 3, "floor": "3", "room": "수술실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 4, "floor": "3", "room": "수술실-1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2014, "maker": "동아화이어테크"}, {"no": 5, "floor": "3", "room": "혈관조영실 및 수술실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 6, "floor": "3", "room": "혈관조영실 및 수술실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2014, "maker": "동아화이어테크"}, {"no": 7, "floor": "3", "room": "혈관조영실 및 수술실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2014, "maker": "동아화이어테크"}, {"no": 8, "floor": "3", "room": "수술실-1 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 9, "floor": "3", "room": "수술실-2 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 10, "floor": "3", "room": "회복실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 11, "floor": "3", "room": "중환자실 입구 (E/L 옆 복도)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 12, "floor": "3", "room": "중환자실 입구 (자동문 내부)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 13, "floor": "3", "room": "중환자실 내부-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 14, "floor": "3", "room": "중환자실 내부-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 15, "floor": "3", "room": "중환자실 내부-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 16, "floor": "3", "room": "중환자실 내부-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 17, "floor": "3", "room": "중환자실 내부-5", "mgmt": "", "kind": "가스계", "size": "3", "year": 2019, "maker": "포트텍"}, {"no": 18, "floor": "2", "room": "2608호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 19, "floor": "2", "room": "2608호 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 20, "floor": "2", "room": "2608호 앞 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 21, "floor": "2", "room": "2607호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 22, "floor": "2", "room": "2607호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 23, "floor": "2", "room": "2606호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 24, "floor": "2", "room": "2606호 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 25, "floor": "2", "room": "2606호 앞 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 26, "floor": "2", "room": "2605호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 27, "floor": "2", "room": "2605호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 28, "floor": "2", "room": "2603호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 29, "floor": "2", "room": "2603호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 30, "floor": "2", "room": "2602호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 31, "floor": "2", "room": "2602호 앞 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 32, "floor": "2", "room": "2602호 앞 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 33, "floor": "2", "room": "2601호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 34, "floor": "2", "room": "2601호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 35, "floor": "2", "room": "당직실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 36, "floor": "2", "room": "교수실-1 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한울방재"}, {"no": 37, "floor": "2", "room": "컨퍼런스룸", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 38, "floor": "2", "room": "컨퍼런스룸 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 39, "floor": "2", "room": "26병동 외부 복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 40, "floor": "2", "room": "26병동 외부 복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 41, "floor": "2", "room": "26병동 외부 복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 42, "floor": "2", "room": "고압산소치료실 다인실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2018, "maker": "포트텍"}, {"no": 43, "floor": "2", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 44, "floor": "2", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 45, "floor": "1", "room": "관찰구역-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 46, "floor": "1", "room": "관찰구역-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 47, "floor": "1", "room": "관찰구역-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 48, "floor": "1", "room": "관찰구역-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 49, "floor": "1", "room": "응급촬영실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 50, "floor": "1", "room": "응급촬영실-2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2007, "maker": "티파니상사"}, {"no": 51, "floor": "1", "room": "CT 조정실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 52, "floor": "1", "room": "간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 53, "floor": "1", "room": "수술실 중증처치실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 54, "floor": "1", "room": "수술실 중증처치실-2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2014, "maker": "동아화이어테크"}, {"no": 55, "floor": "1", "room": "수술실 중증처치실 앞-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "태양소방산업"}, {"no": 56, "floor": "1", "room": "수술실 중증처치실 앞-2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2014, "maker": "동아화이어테크"}, {"no": 57, "floor": "1", "room": "응급실 소생실 1,2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 58, "floor": "1", "room": "격리실실 앞 전실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 59, "floor": "1", "room": "외상센터 출입구 외부", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 60, "floor": "1", "room": "외래센터 측 연결복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 61, "floor": "1", "room": "쥬디관 측 연결복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 62, "floor": "1", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 63, "floor": "1", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 64, "floor": "B1", "room": "알람밸브실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 65, "floor": "B1", "room": "E/L홀 옆 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 66, "floor": "B1", "room": "약제팀 창고", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 67, "floor": "B1", "room": "폐수처리장-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 68, "floor": "B1", "room": "폐수처리장-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 69, "floor": "B1", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 70, "floor": "B1", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}], "외래센터": [{"no": 1, "floor": "7", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 2, "floor": "7", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 3, "floor": "7", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 4, "floor": "7", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 5, "floor": "7", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 6, "floor": "7", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 7, "floor": "7", "room": "정신건강의학과 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 8, "floor": "7", "room": "정신건강의학과 안쪽", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 9, "floor": "7", "room": "심장내과 접수", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 10, "floor": "7", "room": "심장내과 연구간호사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 11, "floor": "7", "room": "심장내과 회의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 12, "floor": "7", "room": "전산 서버실-1", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2015, "maker": "동아화이어테크"}, {"no": 13, "floor": "7", "room": "전산 서버실-2", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2015, "maker": "동아화이어테크"}, {"no": 14, "floor": "7", "room": "전산 서버실-3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2021, "maker": "에이치티씨"}, {"no": 15, "floor": "7", "room": "전산 서버실-4", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2017, "maker": "포트텍"}, {"no": 16, "floor": "7", "room": "전산정보팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 17, "floor": "7", "room": "대회의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 18, "floor": "7", "room": "교수회의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 19, "floor": "7", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 20, "floor": "7", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 21, "floor": "6", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 22, "floor": "6", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 23, "floor": "6", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 24, "floor": "6", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 25, "floor": "6", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 26, "floor": "6", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 27, "floor": "6", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 28, "floor": "6", "room": "공용복도-7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 29, "floor": "6", "room": "이비인/비뇨기 접수-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 30, "floor": "6", "room": "이비인/비뇨기 접수-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 31, "floor": "6", "room": "이비인후과 진료복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 32, "floor": "6", "room": "이비인후과 진료복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 33, "floor": "6", "room": "비뇨기과 진료복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 34, "floor": "6", "room": "비뇨기과 배뇨기능검사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 35, "floor": "6", "room": "피부/성형/흉부/안과 접수-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 36, "floor": "6", "room": "피부/성형/흉부/안과 접수-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 37, "floor": "6", "room": "피부과 진료복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 38, "floor": "6", "room": "안과 진료복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 39, "floor": "6", "room": "안과 진료복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 40, "floor": "6", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 41, "floor": "6", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 42, "floor": "5", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 43, "floor": "5", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 44, "floor": "5", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 45, "floor": "5", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 46, "floor": "5", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 47, "floor": "5", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 48, "floor": "5", "room": "당뇨 및 내분비검사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 49, "floor": "5", "room": "내분비내과 진료복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 50, "floor": "5", "room": "내분비내과 진료복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 51, "floor": "5", "room": "신장내과 진료접수", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 52, "floor": "5", "room": "신장내과 진료복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 53, "floor": "5", "room": "외과 진료접수", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 54, "floor": "5", "room": "외과 진료복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 55, "floor": "5", "room": "외과 진료복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 56, "floor": "5", "room": "항암 낮병동", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 57, "floor": "5", "room": "항암주사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 58, "floor": "5", "room": "항암주사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 59, "floor": "5", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 60, "floor": "5", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 61, "floor": "3", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 62, "floor": "3", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 63, "floor": "3", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 64, "floor": "3", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 65, "floor": "3", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 66, "floor": "3", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 67, "floor": "3", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 68, "floor": "3", "room": "공용복도-7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 69, "floor": "3", "room": "공용복도-8", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 70, "floor": "3", "room": "호흡기/신경통증 접수-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 71, "floor": "3", "room": "호흡기/신경통증 접수-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 72, "floor": "3", "room": "호흡기내과 기관지내시경", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 73, "floor": "3", "room": "호흡기내과 폐기능검사", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 74, "floor": "3", "room": "호흡기내과 센터회의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 75, "floor": "3", "room": "신경통증과 시술실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 76, "floor": "3", "room": "신경/재활/정형 접수-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 77, "floor": "3", "room": "신경/재활/정형 접수-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 78, "floor": "3", "room": "신경/재활/정형 접수-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 79, "floor": "3", "room": "신경과 진료복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 80, "floor": "3", "room": "정형외과 진료복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 81, "floor": "3", "room": "정형외과 진료복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 82, "floor": "", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 83, "floor": "", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 84, "floor": "", "room": "EPS실 -3", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 85, "floor": "2", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 86, "floor": "2", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 87, "floor": "2", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 88, "floor": "2", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 89, "floor": "2", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 90, "floor": "2", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 91, "floor": "2", "room": "채혈실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 92, "floor": "2", "room": "채혈실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 93, "floor": "2", "room": "심전도실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 94, "floor": "2", "room": "소아청소년 접수", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 95, "floor": "2", "room": "소아청소년 진료복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 96, "floor": "2", "room": "소아청소년 진료복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 97, "floor": "2", "room": "소아청소년 진료복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 98, "floor": "2", "room": "미화휴게실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 99, "floor": "2", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2025, "maker": "FIC"}, {"no": 100, "floor": "2", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 101, "floor": "1", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 102, "floor": "1", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 103, "floor": "1", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 104, "floor": "1", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 105, "floor": "1", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 106, "floor": "1", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 107, "floor": "1", "room": "공용복도-7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 108, "floor": "1", "room": "공용복도-8", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 109, "floor": "1", "room": "공용복도-9", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 110, "floor": "1", "room": "공용복도-10", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 111, "floor": "1", "room": "공용복도-11", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 112, "floor": "1", "room": "공용복도-12", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 113, "floor": "1", "room": "EPS실 -1", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 114, "floor": "1", "room": "EPS실 -2", "mgmt": "", "kind": "가스계", "size": "20", "year": 2015, "maker": ""}, {"no": 115, "floor": "B1", "room": "기계실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "㈜일명"}, {"no": 116, "floor": "B1", "room": "기계실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 117, "floor": "B1", "room": "기계실-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 118, "floor": "B1", "room": "기계실-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 119, "floor": "B1", "room": "기계실-6", "mgmt": "", "kind": "CO2", "size": "23", "year": 1995, "maker": "한국하론"}, {"no": 120, "floor": "B1", "room": "변전실-1", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2017, "maker": "포트텍"}, {"no": 121, "floor": "B1", "room": "변전실-2", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2017, "maker": "포트텍"}, {"no": 122, "floor": "B1", "room": "변전실-3", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2017, "maker": "포트텍"}, {"no": 123, "floor": "B1", "room": "변전실-4", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2017, "maker": "포트텍"}, {"no": 124, "floor": "B1", "room": "변전실-5", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2017, "maker": "포트텍"}, {"no": 125, "floor": "B1", "room": "변전실-6", "mgmt": "", "kind": "가스계", "size": "2.5", "year": 2015, "maker": "동아화이어테크"}, {"no": 126, "floor": "B1", "room": "변전실-7", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 127, "floor": "B1", "room": "변전실-8", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 128, "floor": "B1", "room": "변전실-9", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 129, "floor": "B1", "room": "변전실-10", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}], "후생관": [{"no": 1, "floor": "1", "room": "후생관 정문 출입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 2, "floor": "1", "room": "Point medical", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 3, "floor": "1", "room": "신협", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "DF"}, {"no": 4, "floor": "1", "room": "CU 편의점 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2024, "maker": "㈜에이치티씨"}, {"no": 5, "floor": "1", "room": "CU 편의점 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "㈜진도"}, {"no": 6, "floor": "1", "room": "퀴즈노스 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 7, "floor": "1", "room": "퀴즈노스 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "DH"}, {"no": 8, "floor": "1", "room": "던킨도넛", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "한울"}, {"no": 9, "floor": "1", "room": "오공김밥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "CW"}, {"no": 10, "floor": "1", "room": "샐러드다", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 11, "floor": "1", "room": "파리바게트", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "DH"}, {"no": 12, "floor": "1", "room": "파리바게트", "mgmt": "", "kind": "강화액", "size": "3", "year": 2025, "maker": "한국소방기구제작소"}, {"no": 13, "floor": "1", "room": "죽이야기", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "DF"}, {"no": 14, "floor": "1", "room": "생과일카페", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "DF"}, {"no": 15, "floor": "1", "room": "안경점", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "DH"}, {"no": 16, "floor": "1", "room": "안경점 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW"}, {"no": 17, "floor": "1", "room": "어린이집 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "SW"}, {"no": 18, "floor": "1", "room": "어린이집(내부 출입구)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 19, "floor": "1", "room": "어린이집(원장실)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 20, "floor": "1", "room": "어린이집(새싹반 입구)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 21, "floor": "1", "room": "어린이집(하늘반)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 22, "floor": "1", "room": "어린이집(열매반)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 23, "floor": "1", "room": "어린이집(교사실)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 24, "floor": "1", "room": "어린이집(조리실 입구)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 25, "floor": "1", "room": "어린이집(조리실)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 26, "floor": "1", "room": "죽이야기 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "SW"}, {"no": 27, "floor": "1", "room": "푸트코트 입구 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 28, "floor": "1", "room": "에스컬레이터 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 29, "floor": "1", "room": "미화휴게실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "SW"}, {"no": 30, "floor": "1", "room": "주방 뒤 복도(소화전 앞)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 31, "floor": "1", "room": "주방 뒤 복도(여자탈의실 앞)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 32, "floor": "1", "room": "직원식당 주방 -1", "mgmt": "", "kind": "강화액", "size": "4", "year": 2015, "maker": "하얀산업㈜"}, {"no": 33, "floor": "1", "room": "직원식당 주방 -2", "mgmt": "", "kind": "강화액", "size": "4", "year": 2000, "maker": "HWS산업㈜"}, {"no": 34, "floor": "1", "room": "직원식당 주방 -3", "mgmt": "", "kind": "가스계", "size": "3", "year": null, "maker": "케이텔"}, {"no": 35, "floor": "1", "room": "직원식당 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 36, "floor": "1", "room": "직원식당 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 37, "floor": "1", "room": "직원식당 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 38, "floor": "1", "room": "푸드코트 주방 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 39, "floor": "1", "room": "푸드코트 주방 -2", "mgmt": "", "kind": "강화액", "size": "4", "year": 2015, "maker": "하얀산업㈜"}, {"no": 40, "floor": "1", "room": "푸드코트 주방 -3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2015, "maker": "케이텔"}, {"no": 41, "floor": "1", "room": "푸트코트 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 42, "floor": "1", "room": "푸트코트 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 43, "floor": "1", "room": "푸트코트 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 44, "floor": "1", "room": "푸트코트 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 45, "floor": "1", "room": "푸트코트 사무실 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 46, "floor": "1", "room": "푸트코트 키오스크 옆", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 47, "floor": "1", "room": "어린이집 교사실 입구 옆 -1", "mgmt": "", "kind": "기타", "size": "600mL", "year": 2017, "maker": "우성아이엔디"}, {"no": 48, "floor": "1", "room": "어린이집 교사실 입구 옆 -2", "mgmt": "", "kind": "기타", "size": "600mL", "year": 2017, "maker": "우성아이엔디"}, {"no": 49, "floor": "1", "room": "어린이집 교사실 입구 옆 -3", "mgmt": "", "kind": "기타", "size": "600mL", "year": 2017, "maker": "우성아이엔디"}, {"no": 50, "floor": "1", "room": "어린이집 교사실 입구 옆 -4", "mgmt": "", "kind": "기타", "size": "600mL", "year": 2017, "maker": "우성아이엔디"}, {"no": 51, "floor": "B1", "room": "소방펌프실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 52, "floor": "B1", "room": "7번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "태양소방산업"}, {"no": 53, "floor": "B1", "room": "알람밸브실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 54, "floor": "B1", "room": "17번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 55, "floor": "B1", "room": "14번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "㈜일명"}, {"no": 56, "floor": "B1", "room": "11번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 57, "floor": "B1", "room": "4번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "㈜일명"}, {"no": 58, "floor": "B1", "room": "운수사무실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 59, "floor": "B1", "room": "주차사무실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}], "정문주차장(후생관)": [{"no": 1, "floor": "1", "room": "정문 수위실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 2, "floor": "1", "room": "정문 수위실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 4, "floor": "1", "room": "B2F 주차장 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 9, "floor": "1", "room": "B2F 주차장 -7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "에프아이씨"}, {"no": 1, "floor": "1", "room": "B2F 주차장 -7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "2", "room": "B1F 주차장 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "2", "room": "B1F 주차장 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "2", "room": "B1F 주차장 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "2", "room": "B1F 주차장 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "2", "room": "B1F 주차장 -5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "2", "room": "B1F 주차장 -6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 1, "floor": "옥상", "room": "흡연실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}], "종합관": [{"no": 1, "floor": "B4", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 2, "floor": "B4", "room": "전기실-1", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}, {"no": 3, "floor": "B4", "room": "전기실-2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}, {"no": 4, "floor": "B4", "room": "발전기실-1", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}, {"no": 5, "floor": "B4", "room": "발전기실-2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}, {"no": 6, "floor": "B4", "room": "펌프실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 7, "floor": "B4", "room": "펌프실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 8, "floor": "B3", "room": "주차장-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 9, "floor": "B3", "room": "주차장-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 10, "floor": "B2", "room": "주차장-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 11, "floor": "B2", "room": "주차장-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 12, "floor": "B1", "room": "주차장-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 13, "floor": "B1", "room": "주차장-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 14, "floor": "B1", "room": "의무기록보관실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 15, "floor": "B1", "room": "MDF실", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}, {"no": 16, "floor": "B1", "room": "E/V홀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 17, "floor": "B1", "room": "창고", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 18, "floor": "B1", "room": "경비실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 19, "floor": "B1", "room": "방재실", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}, {"no": 20, "floor": "1", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 21, "floor": "1", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 22, "floor": "1", "room": "의과학연구처", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 23, "floor": "1", "room": "적정진료관리실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 24, "floor": "1", "room": "의무기록팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 25, "floor": "1", "room": "근린생활시설-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 26, "floor": "2", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 27, "floor": "2", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 28, "floor": "2", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 29, "floor": "2", "room": "총무팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 30, "floor": "2", "room": "인사팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 31, "floor": "2", "room": "구매관재팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 32, "floor": "2", "room": "대외협력실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 33, "floor": "2", "room": "종합관회의실-A", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 34, "floor": "2", "room": "재무회계팀-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 35, "floor": "2", "room": "재무회계팀-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 36, "floor": "3", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 37, "floor": "3", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 38, "floor": "3", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 39, "floor": "3", "room": "기획조정실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 40, "floor": "3", "room": "기획조정실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 41, "floor": "3", "room": "보험심사팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 42, "floor": "3", "room": "회의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 43, "floor": "3", "room": "비서실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 44, "floor": "3", "room": "의료원장실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 45, "floor": "3", "room": "교육수련부", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 46, "floor": "3", "room": "종합관회의실-B", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 47, "floor": "3", "room": "종합관회의실-C", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 48, "floor": "4", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 49, "floor": "4", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 50, "floor": "4", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 51, "floor": "4", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 52, "floor": "4", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 53, "floor": "4", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 54, "floor": "5", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 55, "floor": "5", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 56, "floor": "5", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 57, "floor": "5", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 58, "floor": "5", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 59, "floor": "5", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 60, "floor": "6", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 61, "floor": "6", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 62, "floor": "6", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 63, "floor": "6", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 64, "floor": "6", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 65, "floor": "6", "room": "공용복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 66, "floor": "7", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 67, "floor": "7", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 68, "floor": "7", "room": "공용복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 69, "floor": "7", "room": "공용복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 70, "floor": "7", "room": "공용복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 71, "floor": "옥탑", "room": "공용복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 72, "floor": "옥탑", "room": "공용복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "㈜일명"}, {"no": 73, "floor": "옥탑", "room": "기계실", "mgmt": "", "kind": "Halon", "size": "3", "year": 2020, "maker": "포트텍"}], "의학관": [{"no": 1, "floor": "PH", "room": "옥상 (우)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "PH", "room": "옥상 (좌)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "5", "room": "응급실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 4, "floor": "5", "room": "응급실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 5, "floor": "5", "room": "중환자실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 6, "floor": "5", "room": "입원실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 7, "floor": "5", "room": "디프리빙실 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "FIC"}, {"no": 8, "floor": "5", "room": "디프리빙실 2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 9, "floor": "5", "room": "디프리빙실 3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 10, "floor": "5", "room": "팀학습 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 11, "floor": "5", "room": "교육혁신팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 12, "floor": "5", "room": "교육혁신팀 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 13, "floor": "5", "room": "물품보관실 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 14, "floor": "5", "room": "멀티미디어 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 15, "floor": "5", "room": "임상슬기 실습실 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 16, "floor": "5", "room": "임상슬기 실습실 2-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 17, "floor": "5", "room": "임상슬기 실습실 2-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 18, "floor": "5", "room": "임상슬기 실습실 2-2 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 19, "floor": "5", "room": "물품보관실 2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 20, "floor": "5", "room": "세미나실 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 21, "floor": "5", "room": "세미나실 1 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 22, "floor": "5", "room": "CPX 조정실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 23, "floor": "5", "room": "CPX 조정실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 24, "floor": "5", "room": "7번 6번방 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2020, "maker": "한울방재"}, {"no": 25, "floor": "5", "room": "모아병실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 26, "floor": "4", "room": "401-1호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 27, "floor": "4", "room": "401-2호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 28, "floor": "4", "room": "401-2호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 29, "floor": "4", "room": "403-1호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 30, "floor": "4", "room": "403-3호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 31, "floor": "4", "room": "403-13호 앞 복도", "mgmt": "", "kind": "가스계", "size": "3", "year": 2023, "maker": "포트텍"}, {"no": 32, "floor": "4", "room": "403-13호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 33, "floor": "4", "room": "403-8호 앞 복도", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 34, "floor": "4", "room": "403-8호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 35, "floor": "4", "room": "401호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 36, "floor": "4", "room": "406호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 37, "floor": "4", "room": "생화학실험실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 38, "floor": "4", "room": "생화학실험실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 39, "floor": "4", "room": "화장실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 40, "floor": "4", "room": "407호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 41, "floor": "4", "room": "407-3호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 42, "floor": "4", "room": "407-2호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 43, "floor": "4", "room": "411호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 44, "floor": "4", "room": "413호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 45, "floor": "4", "room": "413호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 46, "floor": "4", "room": "413-1호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 47, "floor": "4", "room": "432호 앞 복도 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 48, "floor": "4", "room": "417호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 49, "floor": "4", "room": "417-2호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 50, "floor": "4", "room": "417-2호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 51, "floor": "4", "room": "공동연구지원실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 52, "floor": "4", "room": "공동연구지원실-1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 53, "floor": "4", "room": "공동연구지원실-1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 54, "floor": "4", "room": "공동연구지원실-3 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 55, "floor": "4", "room": "공동연구지원실-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 56, "floor": "4", "room": "공동연구지원실-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 57, "floor": "4", "room": "공동연구지원실-5", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 58, "floor": "4", "room": "공동연구지원실-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 59, "floor": "3", "room": "301호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 60, "floor": "3", "room": "303호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 61, "floor": "3", "room": "303호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 62, "floor": "3", "room": "303호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 63, "floor": "3", "room": "305호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 64, "floor": "3", "room": "305호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 65, "floor": "3", "room": "312호", "mgmt": "", "kind": "Halon", "size": "3", "year": 2007, "maker": "티파니상사"}, {"no": 66, "floor": "3", "room": "312호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 67, "floor": "3", "room": "307호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 68, "floor": "3", "room": "316호", "mgmt": "", "kind": "Halon", "size": "3", "year": 2007, "maker": "티파니상사"}, {"no": 69, "floor": "3", "room": "309-1호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 70, "floor": "3", "room": "309-1호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 71, "floor": "3", "room": "309-1호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 72, "floor": "3", "room": "309-2호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 73, "floor": "3", "room": "해부학준비실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 74, "floor": "3", "room": "해부학준비실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 75, "floor": "3", "room": "해부학준비실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 76, "floor": "3", "room": "해부학준비실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 77, "floor": "3", "room": "해부학준비실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 78, "floor": "3", "room": "해부학실습실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 79, "floor": "3", "room": "해부학실습실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 80, "floor": "3", "room": "해부학실습실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 81, "floor": "2", "room": "201호 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 82, "floor": "2", "room": "201호 중앙", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 83, "floor": "2", "room": "201호 중앙", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 84, "floor": "2", "room": "201호 안쪽 벽", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 85, "floor": "2", "room": "201호 안쪽 벽", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "삼우산기"}, {"no": 86, "floor": "2", "room": "201호 오른쪽 실험실 입구", "mgmt": "", "kind": "가스계", "size": "3", "year": 2023, "maker": "포트텍"}, {"no": 87, "floor": "2", "room": "202호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 88, "floor": "2", "room": "201호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 89, "floor": "2", "room": "203호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 90, "floor": "2", "room": "203호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 91, "floor": "2", "room": "205호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 92, "floor": "2", "room": "205호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 93, "floor": "2", "room": "216호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2023, "maker": "포트텍"}, {"no": 94, "floor": "2", "room": "216호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 95, "floor": "2", "room": "207호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 96, "floor": "2", "room": "207호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 97, "floor": "2", "room": "209호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 98, "floor": "2", "room": "209호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 99, "floor": "2", "room": "209호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 100, "floor": "2", "room": "209호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 101, "floor": "2", "room": "226호", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 102, "floor": "2", "room": "226호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 103, "floor": "1", "room": "사무팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 104, "floor": "1", "room": "사무팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 105, "floor": "1", "room": "비서실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 106, "floor": "1", "room": "비서실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 107, "floor": "1", "room": "비서실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 108, "floor": "1", "room": "형태지원연구실 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 109, "floor": "1", "room": "형태지원연구실 입구", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 110, "floor": "1", "room": "형태지원연구실 우측 실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2022, "maker": "포트텍"}, {"no": 111, "floor": "1", "room": "형태지원연구실 좌측 실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 112, "floor": "1", "room": "형태지원연구실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 113, "floor": "1", "room": "형태지원연구실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 114, "floor": "1", "room": "교육혁신처", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "일명"}, {"no": 115, "floor": "1", "room": "인체세포 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 116, "floor": "1", "room": "인체세포 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 117, "floor": "1", "room": "인체세포(작은복도)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 118, "floor": "1", "room": "인체세포(재생의학사무실)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 119, "floor": "1", "room": "인체세포(문서보관함)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 120, "floor": "1", "room": "인체세포(주복도)", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "에이치티씨"}, {"no": 121, "floor": "1", "room": "병원경영실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 122, "floor": "B1", "room": "B109-1호 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "일명"}, {"no": 123, "floor": "B1", "room": "B109-1호 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 124, "floor": "B1", "room": "B101,102호 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 125, "floor": "B1", "room": "B101,102호 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 126, "floor": "B1", "room": "초저온냉동고 통합실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 127, "floor": "B1", "room": "초저온냉동고 통합실 -2", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2002, "maker": "신광산업"}, {"no": 128, "floor": "B1", "room": "초저온냉동고 통합실 -3", "mgmt": "", "kind": "CO2", "size": "2.3", "year": null, "maker": ""}, {"no": 129, "floor": "외곽", "room": "가스보관실 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한울방재"}, {"no": 130, "floor": "외곽", "room": "가스보관실 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한울방재"}], "별관": [{"no": 1, "floor": "PH", "room": "소화용수실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 2, "floor": "PH", "room": "E/V 기계실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 3, "floor": "PH", "room": "옥상 전실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 4, "floor": "5", "room": "청상관리파트", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 5, "floor": "5", "room": "청상관리파트 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 6, "floor": "5", "room": "간호국 사무실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 7, "floor": "5", "room": "간호국 사무실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 8, "floor": "5", "room": "손덕수홀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 9, "floor": "5", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 10, "floor": "5", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 11, "floor": "5", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 12, "floor": "5", "room": "체크업 교수실#1 앞 복도 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 13, "floor": "5", "room": "계단실#3 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 14, "floor": "5", "room": "계단실#3 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 15, "floor": "5", "room": "핵산증폭후 검사실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 16, "floor": "5", "room": "핵산증폭후 검사실 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2015, "maker": "조경산업주식회사"}, {"no": 17, "floor": "5", "room": "분자유전자 검사실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 18, "floor": "5", "room": "임상미생물파트 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 19, "floor": "5", "room": "임상미생물파트 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2017, "maker": "포트텍"}, {"no": 20, "floor": "5", "room": "임상미생물파트 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 21, "floor": "4", "room": "치과 파트장실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 22, "floor": "4", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 23, "floor": "4", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 24, "floor": "4", "room": "공조실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 25, "floor": "4", "room": "공조실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 26, "floor": "4", "room": "치과교정과 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 27, "floor": "4", "room": "계단실#3 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 28, "floor": "4", "room": "계단실#3 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 29, "floor": "4", "room": "CAD/CAM", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 30, "floor": "4", "room": "구강외과 진료실 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 31, "floor": "4", "room": "치과보철과 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 32, "floor": "3", "room": "간호국 CL5 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 33, "floor": "3", "room": "DR실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 34, "floor": "3", "room": "DR실 -1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 35, "floor": "3", "room": "DR실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 36, "floor": "3", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 37, "floor": "3", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 38, "floor": "3", "room": "공조실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 39, "floor": "3", "room": "공조실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 40, "floor": "3", "room": "핵의학과 탈의실(여) 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 41, "floor": "3", "room": "계단실#3 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 42, "floor": "3", "room": "계단실#3 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 43, "floor": "3", "room": "감마카메라실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 44, "floor": "3", "room": "SPET-CT", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 45, "floor": "3", "room": "옥상 출입문 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 46, "floor": "3", "room": "PET-CT", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 47, "floor": "2", "room": "직업환경의학과 입구 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 48, "floor": "2", "room": "직업환경의학과 입구 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 49, "floor": "2", "room": "폐기능 검사실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 50, "floor": "2", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 51, "floor": "2", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 52, "floor": "2", "room": "방사선종양학과 치료계획실 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 53, "floor": "2", "room": "원무/수납 로비", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 54, "floor": "2", "room": "방사선종양학과 진료실#3 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 55, "floor": "2", "room": "계단실#3 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 56, "floor": "2", "room": "계단실#3 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 57, "floor": "2", "room": "근접치료실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 58, "floor": "2", "room": "방사선치료실#1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 59, "floor": "2", "room": "방사선치료실#2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 60, "floor": "2", "room": "방사선치료실#3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 61, "floor": "2", "room": "이미징실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 62, "floor": "2", "room": "CT SIMULATION", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "㈜에이치티씨"}, {"no": 63, "floor": "1", "room": "계단실#3 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 64, "floor": "1", "room": "계단실#3 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 65, "floor": "1", "room": "통합사무실 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 66, "floor": "1", "room": "생화학분석실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 67, "floor": "1", "room": "일반 실험실#1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 68, "floor": "1", "room": "고압의학 실험실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 69, "floor": "1", "room": "대사분석실", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 70, "floor": "1", "room": "대사분석실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 71, "floor": "1", "room": "부검실 앞 복도 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 72, "floor": "1", "room": "멸균실 입구 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 73, "floor": "1", "room": "휴게실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 74, "floor": "1", "room": "B/C실 앞 입구 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 75, "floor": "1", "room": "세척실(외부세척)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 76, "floor": "1", "room": "회복실 앞 복도 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 77, "floor": "1", "room": "중동물수술실#1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "㈜에이치티씨"}, {"no": 78, "floor": "1", "room": "중동물수술실#2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2025, "maker": "㈜에이치티씨"}, {"no": 79, "floor": "1", "room": "계단실#2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 80, "floor": "B1", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 81, "floor": "B1", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 82, "floor": "B1", "room": "TPS실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 83, "floor": "B1", "room": "9번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 84, "floor": "B1", "room": "공조실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 85, "floor": "B1", "room": "계단실#2 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 86, "floor": "B1", "room": "계단실#2 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 87, "floor": "B1", "room": "15번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 88, "floor": "B1", "room": "1번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 89, "floor": "B1", "room": "3번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 90, "floor": "B2", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 91, "floor": "B2", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 92, "floor": "B2", "room": "TPS실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 93, "floor": "B2", "room": "용원실 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 94, "floor": "B2", "room": "용원실 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 95, "floor": "B2", "room": "계단실#2번 앞 소화전-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 96, "floor": "B2", "room": "계단실#2번 앞 소화전-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 97, "floor": "B2", "room": "15번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 98, "floor": "B2", "room": "1번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 99, "floor": "B2", "room": "3번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 100, "floor": "B3", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 101, "floor": "B3", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 102, "floor": "B3", "room": "TPS실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 103, "floor": "B3", "room": "의료가스실 앞 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 104, "floor": "B3", "room": "의료가스실 앞 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 105, "floor": "B3", "room": "계단실#2번 앞 소화전-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 106, "floor": "B3", "room": "계단실#2번 앞 소화전-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 107, "floor": "B3", "room": "15번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 108, "floor": "B3", "room": "1번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 109, "floor": "B3", "room": "3번기둥", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 110, "floor": "B4", "room": "E/V 홀 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 111, "floor": "B4", "room": "E/V 홀 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 112, "floor": "B4", "room": "폐수조관리층", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 113, "floor": "B4", "room": "폐수조관리층 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 114, "floor": "B4", "room": "RI조", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 115, "floor": "B4", "room": "기계실 소화전 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 116, "floor": "B4", "room": "기계실 소화전 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 117, "floor": "B4", "room": "장비반입구 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 118, "floor": "B4", "room": "장비반입구 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 119, "floor": "B4", "room": "발전기실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "한울방재"}, {"no": 120, "floor": "B4", "room": "발전기실 -2", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "한울방재"}, {"no": 121, "floor": "B4", "room": "발전기실 -3", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "한울방재"}, {"no": 122, "floor": "B4", "room": "발전기실 -4", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 123, "floor": "B4", "room": "발전기실 -5", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 124, "floor": "B4", "room": "발전기실 -6", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 125, "floor": "B4", "room": "발전기실 -7", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 126, "floor": "B4", "room": "발전기실 앞 복도", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "한울방재"}, {"no": 127, "floor": "B4", "room": "UPS 배터리실(의료) -1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 128, "floor": "B4", "room": "UPS 배터리실(의료) -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 129, "floor": "B4", "room": "소화가스실", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "한울방재"}, {"no": 130, "floor": "B4", "room": "계단실#2번 앞 소화전-1", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "한울방재"}, {"no": 131, "floor": "B4", "room": "계단실#2번 앞 소화전-2", "mgmt": "", "kind": "분말", "size": "20", "year": 2025, "maker": "한울방재"}, {"no": 132, "floor": "B4", "room": "전기실 -1", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 133, "floor": "B4", "room": "전기실 -2", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 134, "floor": "B4", "room": "전기실 -3", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 135, "floor": "B4", "room": "전기실 -4", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 136, "floor": "B4", "room": "전기실 -5", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 137, "floor": "B4", "room": "전기실 -6", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}, {"no": 138, "floor": "B4", "room": "전기실 -7", "mgmt": "", "kind": "가스계", "size": "3", "year": 2024, "maker": "포트텍"}], "진리관": [{"no": 1, "floor": "5", "room": "PBL실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "5", "room": "진료역량개발센터 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "5", "room": "진료역량개발센터 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 4, "floor": "5", "room": "중앙셔터 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 5, "floor": "5", "room": "교수실 앞 복도 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 6, "floor": "4", "room": "401호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 7, "floor": "4", "room": "교수실 앞 복도 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 8, "floor": "4", "room": "402호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 9, "floor": "4", "room": "402호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 10, "floor": "4", "room": "중앙계단 입구 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 11, "floor": "4", "room": "중앙계단 입구 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 12, "floor": "4", "room": "421호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 13, "floor": "4", "room": "자유열람실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 14, "floor": "3", "room": "301호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 15, "floor": "3", "room": "301호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 16, "floor": "3", "room": "302호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 17, "floor": "3", "room": "304호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 18, "floor": "3", "room": "304호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 19, "floor": "3", "room": "중앙계단 입구 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 20, "floor": "3", "room": "중앙계단 입구 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 21, "floor": "3", "room": "자유열람실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 22, "floor": "3", "room": "자유열람실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 23, "floor": "2", "room": "의학도서관 좌측", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 24, "floor": "2", "room": "의학도서관 우측 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 25, "floor": "2", "room": "의학도서관 중앙", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 26, "floor": "2", "room": "의학도서관 Media lounge", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 27, "floor": "2", "room": "의학도서관 세미나실2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 28, "floor": "2", "room": "E/L 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 29, "floor": "2", "room": "201호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 30, "floor": "2", "room": "202호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 31, "floor": "2", "room": "대외협력실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 32, "floor": "1", "room": "의학도서관 좌측", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 33, "floor": "1", "room": "의학도서관 우측 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 34, "floor": "1", "room": "의학도서관 중앙 출입문", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 35, "floor": "1", "room": "101호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 36, "floor": "1", "room": "101호 강의실 앞 소화전", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 37, "floor": "1", "room": "102호 강의실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 38, "floor": "1", "room": "정문 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 39, "floor": "1", "room": "주차장 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 40, "floor": "1", "room": "주차장 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 41, "floor": "B1", "room": "전기실 -1", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2002, "maker": "신광산업"}, {"no": 42, "floor": "B1", "room": "전기실 -2", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2002, "maker": "신광산업"}, {"no": 43, "floor": "B1", "room": "전기실 -3", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2002, "maker": "신광산업"}, {"no": 44, "floor": "B1", "room": "전기실 -4", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2002, "maker": "신광산업"}, {"no": 45, "floor": "B1", "room": "발전기실", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2002, "maker": "신광산업"}, {"no": 46, "floor": "B1", "room": "사무실 앞 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 47, "floor": "B1", "room": "사무실 앞 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 48, "floor": "B1", "room": "기계실 소화전 옆 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 49, "floor": "B1", "room": "기계실 소화전 옆 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 50, "floor": "B1", "room": "기계실 -1", "mgmt": "", "kind": "CO2", "size": "23", "year": 1994, "maker": "NKFIRE"}, {"no": 51, "floor": "B1", "room": "기계실 -2", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}, {"no": 52, "floor": "B1", "room": "기계실 -3", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}], "영빈관": [{"no": 1, "floor": "다락방", "room": "영빈관", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "2", "room": "영빈관", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "1", "room": "영빈관", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 4, "floor": "B1", "room": "영빈관 보일러실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 5, "floor": "B1", "room": "영빈관 보일러실", "mgmt": "", "kind": "자동확산", "size": "3", "year": 2018, "maker": "삼우산기"}, {"no": 6, "floor": "B1", "room": "영빈관 보일러실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "일명"}], "루가홀": [{"no": 1, "floor": "1", "room": "루가홀 강당 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "1", "room": "루가홀 강당 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "1", "room": "루가홀 강당 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 4, "floor": "1", "room": "루가홀 강당 -4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 5, "floor": "1", "room": "루가홀 로비", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}], "원의1학사": [{"no": 1, "floor": "4", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "4", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "4", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 4, "floor": "4", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 5, "floor": "4", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 6, "floor": "4", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 7, "floor": "4", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 8, "floor": "4", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 9, "floor": "3", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 10, "floor": "3", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 11, "floor": "3", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 12, "floor": "3", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 13, "floor": "3", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 14, "floor": "3", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 15, "floor": "3", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 16, "floor": "3", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 17, "floor": "2", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 18, "floor": "2", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 19, "floor": "2", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 20, "floor": "2", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 21, "floor": "2", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 22, "floor": "2", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 23, "floor": "2", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 24, "floor": "2", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 25, "floor": "1", "room": "로비 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 26, "floor": "1", "room": "로비 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 27, "floor": "1", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 28, "floor": "1", "room": "A동 좌측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 29, "floor": "1", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 30, "floor": "1", "room": "A동 우측 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 31, "floor": "1", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 32, "floor": "1", "room": "B동 좌측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 33, "floor": "1", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 34, "floor": "1", "room": "B동 우측복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 35, "floor": "B1", "room": "B105 강의실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 36, "floor": "B1", "room": "B105 강의실 앞", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 37, "floor": "B1", "room": "편의점 앞 연결복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 38, "floor": "B1", "room": "편의점 앞 연결복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 39, "floor": "B1", "room": "B107 기숙사생 자율학습실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 40, "floor": "B1", "room": "기계실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 41, "floor": "B1", "room": "기계실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 42, "floor": "B1", "room": "기계실 -3", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}, {"no": 43, "floor": "B1", "room": "기계실 -4", "mgmt": "", "kind": "자동확산", "size": "3", "year": null, "maker": ""}], "원의2학사": [{"no": 1, "floor": "5", "room": "2501호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "5", "room": "2507호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "5", "room": "세면장 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 4, "floor": "5", "room": "2514호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 5, "floor": "4", "room": "2401호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 6, "floor": "4", "room": "2407호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 7, "floor": "4", "room": "세면장 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 8, "floor": "4", "room": "2414호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 9, "floor": "3", "room": "2301호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 10, "floor": "3", "room": "2307호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 11, "floor": "3", "room": "세면장 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 12, "floor": "3", "room": "2314호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 13, "floor": "2", "room": "2217호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 14, "floor": "2", "room": "2223호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 15, "floor": "2", "room": "세면장 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 16, "floor": "2", "room": "2205호 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2021, "maker": "삼우산기"}, {"no": 17, "floor": "1", "room": "식당 입구 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 18, "floor": "1", "room": "식당 입구 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 19, "floor": "1", "room": "식당 주방 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 20, "floor": "1", "room": "식당 주방 -2", "mgmt": "", "kind": "자동확산", "size": "3", "year": 2016, "maker": "삼우산기"}, {"no": 21, "floor": "1", "room": "식당 주방 -3", "mgmt": "", "kind": "자동확산", "size": "3", "year": 2016, "maker": "삼우산기"}, {"no": 22, "floor": "1", "room": "헬스장", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 23, "floor": "1", "room": "건물 뒷편 흡연실 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}], "원의3학사": [{"no": 1, "floor": "옥탑", "room": "계단 전실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 2, "floor": "8층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 3, "floor": "8층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 4, "floor": "8층", "room": "3802호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 5, "floor": "8층", "room": "3804호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 6, "floor": "8층", "room": "3806호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 7, "floor": "8층", "room": "3808호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 8, "floor": "8층", "room": "3809호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 9, "floor": "7층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 10, "floor": "7층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 11, "floor": "7층", "room": "3702호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 12, "floor": "7층", "room": "3704호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 13, "floor": "7층", "room": "3706호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 14, "floor": "7층", "room": "3708호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 15, "floor": "7층", "room": "3709호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 16, "floor": "6층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 17, "floor": "6층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 18, "floor": "6층", "room": "3602호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 19, "floor": "6층", "room": "3604호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 20, "floor": "6층", "room": "3606호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 21, "floor": "6층", "room": "3608호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 22, "floor": "6층", "room": "3609호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 23, "floor": "5층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 24, "floor": "5층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 25, "floor": "5층", "room": "3502호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 26, "floor": "5층", "room": "3504호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 27, "floor": "5층", "room": "3506호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 28, "floor": "5층", "room": "3508호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 29, "floor": "5층", "room": "3509호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 30, "floor": "4층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 31, "floor": "4층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 32, "floor": "4층", "room": "복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 33, "floor": "4층", "room": "복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 34, "floor": "4층", "room": "복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 35, "floor": "4층", "room": "RC ROOM", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 36, "floor": "4층", "room": "3401호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 37, "floor": "4층", "room": "3403호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 38, "floor": "4층", "room": "3405호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 39, "floor": "4층", "room": "3407호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 40, "floor": "4층", "room": "3409호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 41, "floor": "4층", "room": "3411호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 42, "floor": "4층", "room": "3415호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 43, "floor": "4층", "room": "3417호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 44, "floor": "4층", "room": "3418호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 45, "floor": "4층", "room": "3420호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 46, "floor": "4층", "room": "3423호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 47, "floor": "4층", "room": "3425호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 48, "floor": "4층", "room": "3427호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 49, "floor": "4층", "room": "3429호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "SW"}, {"no": 50, "floor": "4층", "room": "3430호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 51, "floor": "3층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 52, "floor": "3층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 53, "floor": "3층", "room": "복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 54, "floor": "3층", "room": "복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 55, "floor": "3층", "room": "복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 56, "floor": "3층", "room": "RC ROOM", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 57, "floor": "3층", "room": "3301호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 58, "floor": "3층", "room": "3303호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 59, "floor": "3층", "room": "3305호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 60, "floor": "3층", "room": "3307호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 61, "floor": "3층", "room": "3309호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 62, "floor": "3층", "room": "3311호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 63, "floor": "3층", "room": "3315호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 64, "floor": "3층", "room": "3317호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 65, "floor": "3층", "room": "3318호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 66, "floor": "3층", "room": "3320호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 67, "floor": "3층", "room": "3323호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 68, "floor": "3층", "room": "3325호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 69, "floor": "3층", "room": "3327호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 70, "floor": "3층", "room": "3329호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 71, "floor": "3층", "room": "3330호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 72, "floor": "2층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 73, "floor": "2층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 74, "floor": "2층", "room": "복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 75, "floor": "2층", "room": "복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 76, "floor": "2층", "room": "복도-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 77, "floor": "2층", "room": "복도-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 78, "floor": "2층", "room": "RC ROOM", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 79, "floor": "2층", "room": "경비실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 80, "floor": "2층", "room": "TPS", "mgmt": "", "kind": "CO2", "size": "2.3", "year": 2018, "maker": "오일금속"}, {"no": 81, "floor": "2층", "room": "3201호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 82, "floor": "2층", "room": "3203호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 83, "floor": "2층", "room": "3205호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 84, "floor": "2층", "room": "3207호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 85, "floor": "2층", "room": "3209호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 86, "floor": "2층", "room": "3211호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 87, "floor": "2층", "room": "3214호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 88, "floor": "2층", "room": "3216호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 89, "floor": "2층", "room": "3217호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 90, "floor": "2층", "room": "3219호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 91, "floor": "2층", "room": "3222호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 92, "floor": "2층", "room": "3224호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 93, "floor": "2층", "room": "3226호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 94, "floor": "1층", "room": "복도-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 95, "floor": "1층", "room": "복도-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 96, "floor": "1층", "room": "복도-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 97, "floor": "1층", "room": "복도-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 98, "floor": "1층", "room": "RC ROOM", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 99, "floor": "1층", "room": "3101호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 100, "floor": "1층", "room": "3103호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 101, "floor": "1층", "room": "3105호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 102, "floor": "1층", "room": "3107호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 103, "floor": "1층", "room": "3109호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 104, "floor": "1층", "room": "3111호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 105, "floor": "1층", "room": "3115호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 106, "floor": "1층", "room": "3117호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 107, "floor": "1층", "room": "3118호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 108, "floor": "1층", "room": "3120호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 109, "floor": "1층", "room": "기계실-1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "파라텍"}, {"no": 110, "floor": "1층", "room": "기계실-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2019, "maker": "파라텍"}, {"no": 111, "floor": "1층", "room": "기계실-3", "mgmt": "", "kind": "CO2", "size": "2.5", "year": 2019, "maker": "포트텍"}, {"no": 112, "floor": "1층", "room": "전기실-1", "mgmt": "", "kind": "Halon", "size": "3", "year": 2007, "maker": "파이어클린"}, {"no": 113, "floor": "1층", "room": "전기실-2", "mgmt": "", "kind": "Halon", "size": "3", "year": 2003, "maker": "Chong Qing\nCORP"}], "장례식장": [{"no": 1, "floor": "PH", "room": "E/L 기계실 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 2, "floor": "PH", "room": "E/L 기계실 ", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 3, "floor": "6", "room": "ROOM 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 4, "floor": "6", "room": "ROOM 2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 5, "floor": "6", "room": "ROOM 3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 6, "floor": "6", "room": "ROOM 4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 25, "floor": "5", "room": "ROOM 1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 26, "floor": "5", "room": "ROOM 2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 27, "floor": "5", "room": "ROOM 3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 28, "floor": "5", "room": "ROOM 4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 29, "floor": "5", "room": "ROOM 5", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 30, "floor": "5", "room": "ROOM 6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 31, "floor": "5", "room": "ROOM 7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 32, "floor": "5", "room": "ROOM 8", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 46, "floor": "4", "room": "임상시험센터-2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한국소방안전\n사회적협동조합"}, {"no": 47, "floor": "4", "room": "임상시험센터-3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한국소방안전\n사회적협동조합"}, {"no": 48, "floor": "4", "room": "임상시험센터-4", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한국소방안전\n사회적협동조합"}, {"no": 49, "floor": "4", "room": "임상시험센터-5", "mgmt": "", "kind": "분말", "size": "3.3", "year": null, "maker": ""}, {"no": 50, "floor": "4", "room": "임상시험센터-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한국소방안전\n사회적협동조합"}, {"no": 51, "floor": "4", "room": "임상시험센터-6", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한국소방안전\n사회적협동조합"}, {"no": 52, "floor": "4", "room": "임상시험센터-7", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2014, "maker": "한국소방안전\n사회적협동조합"}, {"no": 53, "floor": "4", "room": "임상시험센터-9", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "한국소방안전\n사회적협동조합"}, {"no": 54, "floor": "4", "room": "임상시험센터-11", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "한국소방안전\n사회적협동조합"}, {"no": 65, "floor": "3", "room": "출입구 안쪽", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 66, "floor": "3", "room": "빈소 6호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 67, "floor": "3", "room": "접객실 6호", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 72, "floor": "3", "room": "주방 입구", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2012, "maker": "국제"}, {"no": 73, "floor": "3", "room": "주방 입구", "mgmt": "", "kind": "강화액", "size": "4L", "year": 2019, "maker": "포트택"}, {"no": 74, "floor": "3", "room": "주방 뒤", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "대동소방"}, {"no": 75, "floor": "3", "room": "화장실 앞 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 84, "floor": "1", "room": "장례용품 안", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 85, "floor": "1", "room": "입관실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 87, "floor": "1", "room": "참관실 앞 복도 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2005, "maker": "JD산업"}, {"no": 88, "floor": "1", "room": "참관실 앞 복도 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2017, "maker": "㈜일명"}, {"no": 92, "floor": "1", "room": "전기실", "mgmt": "", "kind": "Halon", "size": "3", "year": 2005, "maker": "홍익F&C"}, {"no": 93, "floor": "1", "room": "전기실", "mgmt": "", "kind": "Halon", "size": "3", "year": 2005, "maker": "홍익F&C"}], "장례식장 철골주차장": [{"no": 1, "floor": "3", "room": "장례식장 철골 3F -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 2, "floor": "3", "room": "장례식장 철골 3F -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 3, "floor": "3", "room": "장례식장 철골 3F -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 4, "floor": "2", "room": "장례식장 철골 2F -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 5, "floor": "2", "room": "장례식장 철골 2F -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 6, "floor": "2", "room": "장례식장 철골 2F -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 7, "floor": "1", "room": "장례식장 철골 1F -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 8, "floor": "1", "room": "장례식장 철골 1F -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 9, "floor": "1", "room": "장례식장 철골 1F -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}], "부설주차장 및 재활용창고": [{"no": 1, "floor": "1", "room": "부설주차장", "mgmt": "", "kind": "ELEP-119", "size": "2.5L", "year": null, "maker": "한국방염기술"}, {"no": 2, "floor": "1", "room": "재활용창고 (창고 입구)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "썬브라이트"}, {"no": 3, "floor": "1", "room": "재활용창고 (창고 내부)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2024, "maker": "㈜한울방재"}, {"no": 4, "floor": "1", "room": "재활용창고 (휴게실)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "㈜삼우산기"}], "가설사무실": [{"no": 1, "floor": "1", "room": "C동 안전보건팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 2, "floor": "1", "room": "C동 미화팀", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 3, "floor": "1", "room": "C동 직원휴게실(남)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 4, "floor": "1", "room": "C동 직원휴게실(여)", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 5, "floor": "2", "room": "C동 시설팀 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2022, "maker": "CW소방"}, {"no": 6, "floor": "2", "room": "C동 시설팀 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "일명"}, {"no": 7, "floor": "1", "room": "B동 기공실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 8, "floor": "1", "room": "B동 목공실", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2018, "maker": "삼우산기"}, {"no": 9, "floor": "2", "room": "B동 복도", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2023, "maker": "삼우산기"}, {"no": 10, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 11, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 12, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 13, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 14, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 15, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 16, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 17, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 18, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}, {"no": 19, "floor": "", "room": "", "mgmt": "", "kind": "", "size": "", "year": null, "maker": ""}], "YWCA 건물": [{"no": 1, "floor": "2", "room": "의과학연구처 사무실 -1", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 2, "floor": "2", "room": "의과학연구처 사무실 -2", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}, {"no": 3, "floor": "2", "room": "의과학연구처 사무실 -3", "mgmt": "", "kind": "분말", "size": "3.3", "year": 2025, "maker": "FIC"}]}

let curExtBuilding = EXT_BUILDINGS[0]||'신관';

function isExtReplace(it, curYear){
  // 분말 소화기만 10년 교체 대상
  if(!it.year) return false;
  if(it.kind !== '분말') return false;
  return (curYear - it.year) >= 10;
}
function isExtWarn(it, curYear){
  if(!it.year) return false;
  if(it.kind !== '분말') return false;
  return (curYear - it.year) === 9;
}
function initExtData(){
  if(!db.extinguishers){
    db.extinguishers = JSON.parse(JSON.stringify(EXT_DEFAULT_DATA));
  }
}

function renderExtinguisher(){
  initExtData();
  const el=document.getElementById('extinguisherContent');
  if(!el) return;
  const curYear=new Date().getFullYear();
  const bldData=db.extinguishers[curExtBuilding]||[];
  const total=bldData.length;
  const replace=bldData.filter(function(it){return isExtReplace(it,curYear);}).length;
  const warn=bldData.filter(function(it){return isExtWarn(it,curYear);}).length;

  // 건물 탭 버튼
  let bldTabs='<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">';
  EXT_BUILDINGS.forEach(function(b){
    const isActive=b===curExtBuilding;
    const bData=db.extinguishers[b]||[];
    const bReplace=bData.filter(function(it){return isExtReplace(it,curYear);}).length;
    bldTabs+='<button onclick="switchExtBuilding(\''+b+'\')" style="padding:6px 12px;border-radius:20px;border:1.5px solid '+(isActive?'var(--primary)':'var(--border2)')+';background:'+(isActive?'var(--primary)':'var(--surface)')+';color:'+(isActive?'#fff':'var(--text2)')+';font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit;flex-shrink:0">'+b+(bReplace?'<span style="background:var(--red);color:#fff;border-radius:10px;font-size:10px;padding:1px 5px;margin-left:4px">'+bReplace+'</span>':'')+'</button>';
  });
  bldTabs+='</div>';

  // 요약
  let summary='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px">';
  summary+='<div style="background:var(--surface);border-radius:var(--radius-sm);padding:12px;text-align:center;box-shadow:var(--shadow)"><div style="font-size:22px;font-weight:700;color:var(--primary)">'+total+'</div><div style="font-size:11px;color:var(--text3)">전체</div></div>';
  summary+='<div style="background:var(--surface);border-radius:var(--radius-sm);padding:12px;text-align:center;box-shadow:var(--shadow)"><div style="font-size:22px;font-weight:700;color:var(--red)">'+replace+'</div><div style="font-size:11px;color:var(--text3)">교체대상(10년↑)</div></div>';
  summary+='<div style="background:var(--surface);border-radius:var(--radius-sm);padding:12px;text-align:center;box-shadow:var(--shadow)"><div style="font-size:22px;font-weight:700;color:var(--amber)">'+warn+'</div><div style="font-size:11px;color:var(--text3)">교체임박(9년)</div></div>';
  summary+='</div>';

  // 검색+필터+추가 버튼
  let toolbar='<div style="display:flex;gap:8px;margin-bottom:8px;align-items:center;flex-wrap:wrap">';
  toolbar+='<input type="text" id="extSearch" placeholder="🔍 층·실명 검색..." oninput="renderExtList()" style="flex:1;min-width:150px">';
  toolbar+='<button id="extFilterBtn" class="btn btn-sm" onclick="toggleExtFilter()" style="white-space:nowrap">⚠️ 교체대상만</button>';
  toolbar+='<button class="btn btn-primary btn-sm" onclick="openAddExt()">+ 추가</button>';
  toolbar+='</div>';

  el.innerHTML=bldTabs+summary+toolbar+'<div id="extList"></div>';
  renderExtList();
}

function switchExtBuilding(b){
  curExtBuilding=b;
  extFilterOnly=false;
  renderExtinguisher();
}

let extFilterOnly=false;
function toggleExtFilter(){
  extFilterOnly=!extFilterOnly;
  const btn=document.getElementById('extFilterBtn');
  if(btn){
    btn.style.background=extFilterOnly?'var(--red)':'';
    btn.style.color=extFilterOnly?'#fff':'';
    btn.style.borderColor=extFilterOnly?'var(--red)':'';
  }
  renderExtList();
}
function renderExtList(){
  const el=document.getElementById('extList'); if(!el) return;
  initExtData();
  const curYear=new Date().getFullYear();
  const q=(document.getElementById('extSearch')||{}).value||'';
  let items=(db.extinguishers[curExtBuilding]||[]).filter(function(it){
    if(extFilterOnly && !isExtReplace(it,curYear)) return false;
    if(!q) return true;
    return (it.floor+it.room+it.mgmt+it.kind).toLowerCase().includes(q.toLowerCase());
  }).sort(function(a,b){
    // 층별 정렬 - 숫자 추출해서 비교
    var getNum=function(s){var m=(s||'').match(/\d+/);return m?parseInt(m[0]):999;};
    var af=getNum(a.floor), bf=getNum(b.floor);
    if(af!==bf) return af-bf;
    return (a.floor||'').localeCompare(b.floor||'');
  });

  if(!items.length){el.innerHTML='<div class="empty"><div class="empty-icon">🧯</div><div>소화기가 없어요</div></div>';return;}

  let html='<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px">';
  html+='<thead><tr style="background:var(--surface2);border-bottom:2px solid var(--border)">';
  ['NO','층','실명','관리번호','종류','규격','제조년','제조회사','상태',''].forEach(function(h){
    html+='<th style="padding:8px 6px;text-align:left;font-weight:600;color:var(--text2);white-space:nowrap">'+h+'</th>';
  });
  html+='</tr></thead><tbody>';

  items.forEach(function(it, idx){
    const age=it.year?(curYear-it.year):null;
    const isReplace=isExtReplace(it,curYear);
    const isWarn=isExtWarn(it,curYear);
    const isPowder=it.kind==='분말';
    const rowBg=isReplace?'rgba(220,38,38,0.08)':isWarn?'rgba(217,119,6,0.08)':'';
    const statusBadge=isReplace?'<span class="badge b-red">⚠ 교체대상</span>':
      isWarn?'<span class="badge b-amber">교체임박</span>':
      isPowder?'<span class="badge b-green">정상</span>':
      '<span class="badge b-gray">해당없음</span>';
    const yearColor=isReplace?'color:var(--red);font-weight:700':isWarn?'color:var(--amber);font-weight:700':'color:var(--text)';
    html+='<tr style="border-bottom:1px solid var(--border);background:'+rowBg+'">';
    html+='<td style="padding:7px 6px;color:var(--text3)">'+(idx+1)+'</td>';
    html+='<td style="padding:7px 6px;color:var(--text)">'+it.floor+'</td>';
    html+='<td style="padding:7px 6px;color:var(--text)">'+it.room+'</td>';
    html+='<td style="padding:7px 6px;color:var(--text3)">'+it.mgmt+'</td>';
    html+='<td style="padding:7px 6px;color:var(--text)">'+it.kind+'</td>';
    html+='<td style="padding:7px 6px;color:var(--text)">'+it.size+'kg</td>';
    html+='<td style="padding:7px 6px;'+yearColor+'">'+(it.year||'-')+'</td>';
    html+='<td style="padding:7px 6px;color:var(--text2)">'+it.maker+'</td>';
    html+='<td style="padding:7px 6px">'+statusBadge+'</td>';
    html+='<td style="padding:7px 6px"><div style="display:flex;gap:4px">';
    html+='<button class="btn btn-xs" onclick="openEditExt(\''+curExtBuilding+'\','+it.no+')">수정</button>';
    html+='<button class="btn btn-xs btn-outline-red" onclick="deleteExt(\''+curExtBuilding+'\','+it.no+')">삭제</button>';
    html+='</div></td>';
    html+='</tr>';
  });
  html+='</tbody></table></div>';
  el.innerHTML=html;
}

function openAddExt(){
  document.getElementById('ext_id').value='';
  document.getElementById('ext_bld').value=curExtBuilding;
  document.getElementById('extModalTitle').textContent=curExtBuilding+' 소화기 추가';
  ['ext_floor','ext_room','ext_mgmt','ext_kind','ext_size','ext_year','ext_maker','ext_memo'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.value='';
  });
  openModal('addExt');
}

function openEditExt(bld, no){
  initExtData();
  const it=(db.extinguishers[bld]||[]).find(function(x){return x.no===no;});
  if(!it) return;
  document.getElementById('ext_id').value=no;
  document.getElementById('ext_bld').value=bld;
  document.getElementById('extModalTitle').textContent='소화기 수정';
  document.getElementById('ext_floor').value=it.floor||'';
  document.getElementById('ext_room').value=it.room||'';
  document.getElementById('ext_mgmt').value=it.mgmt||'';
  document.getElementById('ext_kind').value=it.kind||'';
  document.getElementById('ext_size').value=it.size||'';
  document.getElementById('ext_year').value=it.year||'';
  document.getElementById('ext_maker').value=it.maker||'';
  document.getElementById('ext_memo').value=it.memo||'';
  openModal('addExt');
}

function saveExt(){
  initExtData();
  const no_val=document.getElementById('ext_id').value;
  const bld=document.getElementById('ext_bld').value;
  const floor=document.getElementById('ext_floor').value.trim();
  const room=document.getElementById('ext_room').value.trim();
  const mgmt=document.getElementById('ext_mgmt').value.trim();
  const kind=document.getElementById('ext_kind').value.trim();
  const size=document.getElementById('ext_size').value.trim();
  const year=parseInt(document.getElementById('ext_year').value)||null;
  const maker=document.getElementById('ext_maker').value.trim();
  const memo=document.getElementById('ext_memo').value.trim();
  if(!floor&&!room){toast('층 또는 실명을 입력해 주세요','error');return;}
  if(!db.extinguishers[bld]) db.extinguishers[bld]=[];
  const list=db.extinguishers[bld];
  if(no_val){
    const it=list.find(function(x){return x.no===parseInt(no_val);});
    if(it) Object.assign(it,{floor,room,mgmt,kind,size,year,maker,memo});
  } else {
    const maxNo=list.reduce(function(m,x){return Math.max(m,x.no);},0);
    list.push({no:maxNo+1,floor,room,mgmt,kind,size,year,maker,memo});
  }
  saveLocal();closeModal('addExt');renderExtinguisher();
  toast(no_val?'수정됐습니다':'추가됐습니다','success');
}

function deleteExt(bld, no){
  if(!confirm('삭제하시겠습니까?')) return;
  initExtData();
  db.extinguishers[bld]=(db.extinguishers[bld]||[]).filter(function(x){return x.no!==no;});
  saveLocal();renderExtinguisher();toast('삭제됐습니다');
}


// ── 보고서 마감일 ──
function openAddDeadline(inspId, bldKey){
  document.getElementById('dl_inspId').value=inspId;
  document.getElementById('deadlineModalTitle').textContent='보고서 마감일 등록';
  var insp=(db.inspections||[]).find(function(x){return x.id===inspId;});
  document.getElementById('dl_date').value=insp&&insp.deadline?insp.deadline:'';
  document.getElementById('dl_memo').value=insp&&insp.deadlineMemo?insp.deadlineMemo:'';
  openModal('addDeadline');
}
function saveDeadline(){
  var inspId=document.getElementById('dl_inspId').value;
  var date=document.getElementById('dl_date').value;
  var memo=document.getElementById('dl_memo').value.trim();
  if(!date){toast('마감일을 선택해 주세요','error');return;}
  var insp=(db.inspections||[]).find(function(x){return x.id===inspId;});
  if(!insp){toast('점검을 찾을 수 없어요','error');return;}
  insp.deadline=date;
  insp.deadlineMemo=memo;
  saveLocal();
  closeModal('addDeadline');
  // 해당 건물 탭 새로고침
  if(insp.bld==='jongham') renderBuilding('jongham');
  else if(insp.bld==='seomigam') renderBuilding('seomigam');
  else if(insp.bld==='selfcheck') renderSelfCheck();
  toast('마감일이 등록됐습니다','success');
}


// ── 할일 체크리스트 ──
let curTodoDate = '';
let curTodoView = 'today'; // 'today' | 'history'

function renderTodo(){
  const el = document.getElementById('todoContent');
  if(!el) return;
  if(!curTodoDate) curTodoDate = tod();
  if(curTodoView==='done'){ el.innerHTML = renderTodoDoneView(); return; }
  const curYear = new Date().getFullYear();
  const fy = getCurrentFY();

  // 오늘 날짜의 할일 (개인 + 팀공유) - 기간 할일 포함
  const todos = (db.todos||[]).filter(function(t){
    if(curTodoView==='today'){
      // 하루짜리: date가 일치
      // 기간짜리: dateStart <= curTodoDate <= dateEnd
      if(t.dateStart && t.dateEnd){
        return curTodoDate>=t.dateStart && curTodoDate<=t.dateEnd;
      }
      return (t.date||t.dateStart)===curTodoDate;
    }
    // 회계연도 전체
    const r = getFYRange(fy);
    var d = t.dateStart||t.date||'';
    return d>=r.start && d<=r.end;
  });
  const myTodos = todos.filter(function(t){ return t.share==='private'&&t.by===userName; });
  const sharedTodos = todos.filter(function(t){ return t.share==='shared'; });

  const done = todos.filter(function(t){return t.done;}).length;
  const total = todos.length;

  let html = '';

  // 상단 날짜 + 뷰 전환
  html += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px">';
  html += '<div style="display:flex;align-items:center;gap:8px">';
  html += '<button class="btn btn-sm" onclick="moveTodoDate(-1)">‹</button>';
  html += '<input type="date" value="'+curTodoDate+'" onchange="curTodoDate=this.value;renderTodo()" style="border:1.5px solid var(--border2);border-radius:var(--radius-sm);padding:6px 10px;font-size:13px;font-family:inherit;background:var(--surface);color:var(--text)">';
  html += '<button class="btn btn-sm" onclick="moveTodoDate(1)">›</button>';
  html += '<button class="btn btn-sm" onclick="curTodoDate=tod();renderTodo()" style="font-size:11px">오늘</button>';
  html += '</div>';
  html += todoViewTabs();
  html += '</div>';

  // 진행률
  if(total>0){
    const pct = Math.round(done/total*100);
    html += '<div style="background:var(--surface);border-radius:var(--radius-sm);padding:12px 14px;margin-bottom:12px;box-shadow:var(--shadow)">';
    html += '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px"><span style="color:var(--text2)">오늘 진행률</span><span style="font-weight:700;color:var(--primary)">'+done+'/'+total+' ('+pct+'%)</span></div>';
    html += '<div style="background:var(--border);border-radius:4px;height:8px"><div style="background:var(--primary);border-radius:4px;height:8px;width:'+pct+'%;transition:width .3s"></div></div>';
    html += '</div>';
  }

  // 추가 버튼
  html += '<button class="btn btn-primary btn-sm" onclick="openAddTodo()" style="width:100%;justify-content:center;margin-bottom:14px">+ 할일 추가</button>';

  // 개인 할일
  if(myTodos.length || curTodoView==='today'){
    html += '<div style="font-size:12px;font-weight:700;color:var(--text2);margin-bottom:8px">🔒 개인 할일</div>';
    if(!myTodos.length){
      html += '<div style="text-align:center;padding:16px;color:var(--text3);font-size:13px;background:var(--surface);border-radius:var(--radius-sm);margin-bottom:12px">등록된 할일이 없어요</div>';
    } else {
      html += renderTodoList(myTodos);
    }
  }

  // 팀 공유 할일
  html += '<div style="font-size:12px;font-weight:700;color:var(--text2);margin:12px 0 8px">👥 팀 공유 할일</div>';
  if(!sharedTodos.length){
    html += '<div style="text-align:center;padding:16px;color:var(--text3);font-size:13px;background:var(--surface);border-radius:var(--radius-sm)">등록된 팀 할일이 없어요</div>';
  } else {
    html += renderTodoList(sharedTodos);
  }

  el.innerHTML = html;
}

function todoViewTabs(){
  var h = '<div style="display:flex;gap:6px;flex-wrap:wrap">';
  h += '<button class="btn btn-sm'+(curTodoView==='today'?' btn-primary':'')+'" onclick="curTodoView=\'today\';renderTodo()">📅 날짜별</button>';
  h += '<button class="btn btn-sm'+(curTodoView==='history'?' btn-primary':'')+'" onclick="curTodoView=\'history\';renderTodo()">📋 전체이력</button>';
  h += '<button class="btn btn-sm'+(curTodoView==='done'?' btn-primary':'')+'" onclick="curTodoView=\'done\';renderTodo()">✅ 완료내역</button>';
  h += '</div>';
  return h;
}

var curDoneMonth = '';
var curDoneDate = '';
function shiftDoneMonth(d){
  var y = parseInt(curDoneMonth.slice(0,4),10), m = parseInt(curDoneMonth.slice(5,7),10)-1+d;
  var dt = new Date(y, m, 1);
  curDoneMonth = dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0');
  curDoneDate = '';
  renderTodo();
}
function setDoneMonth(v){ if(!v) return; curDoneMonth = v; curDoneDate = ''; renderTodo(); }
function setDoneDate(v){ curDoneDate = v||''; if(v) curDoneMonth = v.slice(0,7); renderTodo(); }

// 완료된 할일/줄 항목을 모아서 월별·날짜별로 보여줌
function collectDoneEntries(){
  var out = [];
  (db.todos||[]).forEach(function(t){
    if(!(t.share==='shared' || t.by===userName)) return; // 개인 할일은 본인만
    if(t.items && t.items.length>1){
      t.items.forEach(function(it){
        if(it.done) out.push({date: it.doneAt || t.doneAt || t.dateEnd || t.date || '', text: it.text, by: it.doneBy || t.by, share: t.share});
      });
    } else if(t.done){
      out.push({date: t.doneAt || t.dateEnd || t.date || '', text: t.content, by: t.doneBy || t.by, share: t.share});
    }
  });
  return out;
}

function renderTodoDoneView(){
  if(!curDoneMonth) curDoneMonth = tod().slice(0,7);
  var all = collectDoneEntries();
  var inMonth = all.filter(function(e){ return (e.date||'').slice(0,7)===curDoneMonth; });
  var shown = curDoneDate ? inMonth.filter(function(e){ return e.date===curDoneDate; }) : inMonth;
  var h = '';
  h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px">';
  h += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">';
  h += '<button class="btn btn-sm" onclick="shiftDoneMonth(-1)">‹</button>';
  h += '<input type="month" value="'+curDoneMonth+'" onchange="setDoneMonth(this.value)" style="border:1.5px solid var(--border2);border-radius:var(--radius-sm);padding:6px 10px;font-size:13px;font-family:inherit;background:var(--surface);color:var(--text)">';
  h += '<button class="btn btn-sm" onclick="shiftDoneMonth(1)">›</button>';
  h += '<input type="date" value="'+curDoneDate+'" onchange="setDoneDate(this.value)" title="날짜별 조회" style="border:1.5px solid var(--border2);border-radius:var(--radius-sm);padding:6px 10px;font-size:13px;font-family:inherit;background:var(--surface);color:var(--text)">';
  if(curDoneDate) h += '<button class="btn btn-sm" onclick="setDoneDate(\'\')" style="font-size:11px">전체 날짜</button>';
  h += '</div>';
  h += todoViewTabs();
  h += '</div>';

  h += '<div style="background:var(--surface);border-radius:var(--radius-sm);padding:12px 14px;margin-bottom:12px;box-shadow:var(--shadow);font-size:13px;color:var(--text2)">';
  h += '<b style="color:var(--green)">'+curDoneMonth.slice(0,4)+'년 '+parseInt(curDoneMonth.slice(5,7),10)+'월</b> 완료 <b style="color:var(--primary)">'+inMonth.length+'건</b>';
  if(curDoneDate) h += ' · '+curDoneDate+' <b style="color:var(--primary)">'+shown.length+'건</b>';
  h += '</div>';

  if(!shown.length){
    h += '<div style="text-align:center;padding:24px;color:var(--text3);font-size:13px;background:var(--surface);border-radius:var(--radius-sm)">완료한 할일이 없어요</div>';
    return h;
  }
  var groups = {};
  shown.forEach(function(e){ (groups[e.date||'날짜 없음'] = groups[e.date||'날짜 없음'] || []).push(e); });
  Object.keys(groups).sort().reverse().forEach(function(d){
    h += '<div style="font-size:12px;font-weight:700;color:var(--text2);margin:14px 0 8px">'+escNote(d)+' <span style="color:var(--text3);font-weight:500">('+groups[d].length+'건)</span></div>';
    groups[d].forEach(function(e){
      h += '<div style="display:flex;align-items:flex-start;gap:10px;padding:10px 14px;background:var(--surface);border-radius:var(--radius-sm);margin-bottom:6px;box-shadow:var(--shadow);border-left:3px solid var(--green)">';
      h += '<div style="width:20px;height:20px;border-radius:50%;background:var(--green);color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;flex-shrink:0;margin-top:2px">✓</div>';
      h += '<div style="flex:1;min-width:0">';
      h += '<div style="font-size:13px;color:var(--text);line-height:1.6;white-space:pre-line;word-break:break-all">'+escNote(e.text)+'</div>';
      h += '<div style="font-size:11px;color:var(--text3);margin-top:2px">'+escNote(e.by||'')+(e.share==='shared'?' · 팀공유':' · 개인')+'</div>';
      h += '</div></div>';
    });
  });
  return h;
}

function renderTodoList(list){
  let html = '';
  list.sort(function(a,b){ return (a.done?1:0)-(b.done?1:0)||((b.pinned?1:0)-(a.pinned?1:0))||(a.createdAt||'').localeCompare(b.createdAt||''); });
  list.forEach(function(t){
    const isDone = t.done;
    var isRange = !!(t.dateStart && t.dateEnd && t.dateStart!==t.dateEnd);
    var borderColor = isDone?'var(--green)': isRange?'var(--amber)':'var(--primary)';
    var hasItems = !!(t.items && t.items.length>1);
    html += '<div style="display:flex;align-items:flex-start;gap:10px;padding:12px 14px;background:var(--surface);border-radius:var(--radius-sm);margin-bottom:8px;box-shadow:var(--shadow);opacity:'+(isDone?.6:1)+';border-left:3px solid '+borderColor+';'+pinTint(t.pinned&&!isDone)+'">';
    if(!hasItems){
      html += '<button onclick="toggleTodoDone(\''+t.id+'\')" style="width:24px;height:24px;border-radius:50%;border:2px solid '+(isDone?'var(--green)':'var(--border2)')+';background:'+(isDone?'var(--green)':'transparent')+';cursor:pointer;flex-shrink:0;margin-top:1px;display:flex;align-items:center;justify-content:center;font-size:13px">'+(isDone?'✓':'')+'</button>';
    }
    html += '<div style="flex:1;min-width:0">';
    if(hasItems){
      var doneCnt = t.items.filter(function(it){return it.done;}).length;
      html += '<div style="font-size:11px;font-weight:700;color:'+(isDone?'var(--green)':'var(--primary)')+';margin-bottom:6px">☑ '+doneCnt+' / '+t.items.length+' 완료</div>';
      t.items.forEach(function(it,i){
        html += '<div style="display:flex;align-items:flex-start;gap:8px;padding:3px 0">';
        html += '<button onclick="toggleTodoItem(\''+t.id+'\','+i+')" style="width:20px;height:20px;border-radius:50%;border:2px solid '+(it.done?'var(--green)':'var(--border2)')+';background:'+(it.done?'var(--green)':'transparent')+';cursor:pointer;flex-shrink:0;margin-top:2px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;padding:0">'+(it.done?'✓':'')+'</button>';
        html += '<div style="font-size:13px;line-height:1.6;word-break:break-all;'+(it.done?'text-decoration:line-through;color:var(--text3)':'color:var(--text)')+'">'+escNote(it.text)+'</div>';
        html += '</div>';
      });
    } else {
      html += '<div style="font-size:13px;color:var(--text);line-height:1.6;'+(isDone?'text-decoration:line-through;color:var(--text3)':'')+';white-space:pre-line">'+t.content+'</div>';
    }
    // 날짜 표시: 기간형이면 "시작일 ~ 종료일", 하루형이면 date
    var dateLabel = '';
    if(t.dateStart && t.dateEnd){
      dateLabel = t.dateStart+' ~ '+t.dateEnd;
      if(t.dateStart!==t.dateEnd){
        // 오늘 기준 D-day 계산
        var endMs = new Date(t.dateEnd).getTime();
        var todayMs = new Date(tod()).getTime();
        var diff = Math.round((endMs-todayMs)/(1000*60*60*24));
        if(diff>0) dateLabel += ' (D-'+diff+')';
        else if(diff===0) dateLabel += ' (오늘 마감)';
        else dateLabel += ' ('+Math.abs(diff)+'일 초과)';
      }
    } else {
      dateLabel = t.date||t.dateStart||'';
    }
    html += '<div style="font-size:11px;color:var(--text3);margin-top:4px">'+t.by+' · '+dateLabel+(t.share==='shared'?' · 팀공유':'')+'</div>';
    html += '</div>';
    html += '<div style="display:flex;gap:4px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end">';
    html += pinBtn('todos',t.id,t.pinned);
    if(t.by===userName||isAdmin){
      html += '<button class="btn btn-xs" onclick="openEditTodo(\''+t.id+'\')">수정</button>';
      html += '<button class="btn btn-xs btn-outline-red" onclick="deleteTodo(\''+t.id+'\')">삭제</button>';
    }
    html += '</div></div>';
  });
  return html;
}

function moveTodoDate(d){
  const dt = new Date(curTodoDate);
  dt.setDate(dt.getDate()+d);
  curTodoDate = dt.toISOString().slice(0,10);
  renderTodo();
}

function setTodoShare(v){
  document.getElementById('todo_share').value=v;
  document.getElementById('todo_priv_btn').style.background=v==='private'?'var(--primary)':'';
  document.getElementById('todo_priv_btn').style.color=v==='private'?'#fff':'';
  document.getElementById('todo_share_btn').style.background=v==='shared'?'var(--primary)':'';
  document.getElementById('todo_share_btn').style.color=v==='shared'?'#fff':'';
}

function setTodoPeriod(v){
  document.getElementById('todo_period').value=v;
  var isSingle = v==='single';
  document.getElementById('todo_date_single').style.display=isSingle?'':'none';
  document.getElementById('todo_date_range').style.display=isSingle?'none':'';
  document.getElementById('todo_single_btn').style.background=isSingle?'var(--primary)':'';
  document.getElementById('todo_single_btn').style.color=isSingle?'#fff':'';
  document.getElementById('todo_range_btn').style.background=isSingle?'':'var(--amber)';
  document.getElementById('todo_range_btn').style.color=isSingle?'':'#fff';
}

function openAddTodo(){
  document.getElementById('todo_id').value='';
  document.getElementById('todoModalTitle').textContent='할일 추가';
  document.getElementById('todo_date').value=curTodoDate||tod();
  document.getElementById('todo_date_start').value=curTodoDate||tod();
  document.getElementById('todo_date_end').value=curTodoDate||tod();
  document.getElementById('todo_content').value='';
  document.getElementById('todo_split').checked=true;
  setTodoPeriod('single');
  setTodoShare('private');
  openModal('addTodo');
}

function openEditTodo(id){
  const t=(db.todos||[]).find(function(x){return x.id===id;});
  if(!t) return;
  document.getElementById('todo_id').value=id;
  document.getElementById('todoModalTitle').textContent='할일 수정';
  document.getElementById('todo_content').value=t.content;
  document.getElementById('todo_split').checked=!!(t.items&&t.items.length>1);
  setTodoShare(t.share||'private');
  if(t.dateStart && t.dateEnd){
    setTodoPeriod('range');
    document.getElementById('todo_date_start').value=t.dateStart;
    document.getElementById('todo_date_end').value=t.dateEnd;
    document.getElementById('todo_date').value=t.dateStart;
  } else {
    setTodoPeriod('single');
    document.getElementById('todo_date').value=t.date||t.dateStart||tod();
  }
  openModal('addTodo');
}

function saveTodo(){
  const id=document.getElementById('todo_id').value;
  const period=document.getElementById('todo_period').value;
  const content=document.getElementById('todo_content').value.trim();
  const share=document.getElementById('todo_share').value||'private';
  if(!content){toast('할일 내용을 입력해 주세요','error');return;}
  var todoData;
  if(period==='range'){
    const dateStart=document.getElementById('todo_date_start').value;
    const dateEnd=document.getElementById('todo_date_end').value;
    if(!dateStart||!dateEnd){toast('시작일과 종료일을 모두 입력해 주세요','error');return;}
    if(dateEnd<dateStart){toast('종료일이 시작일보다 빠릅니다','error');return;}
    todoData={dateStart,dateEnd,date:dateStart};
  } else {
    const date=document.getElementById('todo_date').value;
    if(!date){toast('날짜를 입력해 주세요','error');return;}
    todoData={date,dateStart:date,dateEnd:date};
  }
  db.todos=db.todos||[];
  const splitOn=document.getElementById('todo_split').checked;
  if(id){
    const t=db.todos.find(function(x){return x.id===id;});
    if(t){
      Object.assign(t,Object.assign(todoData,{content,share,updatedAt:tod()}));
      applyTodoItems(t,splitOn);
    }
  } else {
    const nt=Object.assign({id:uid(),content,share,done:false,createdAt:new Date().toISOString(),by:getW()},todoData);
    applyTodoItems(nt,splitOn);
    db.todos.push(nt);
  }
  saveLocal();saveFirebase();closeModal('addTodo');renderTodo();
  toast(id?'수정됐습니다':'추가됐습니다','success');
}

// 여러 줄 할일을 줄별 항목으로 나누고, 기존 완료 상태는 같은 내용이면 유지
function applyTodoItems(t,splitOn){
  const lines=String(t.content||'').split('\n').map(function(x){return x.trim();}).filter(Boolean);
  if(splitOn && lines.length>=2){
    const prev=t.items||[];
    t.items=lines.map(function(text){
      const f=prev.find(function(it){return it.text===text;});
      return {text:text,done:f?!!f.done:false,doneAt:f?(f.doneAt||null):null,doneBy:f?(f.doneBy||null):null};
    });
    t.done=t.items.every(function(it){return it.done;});
    t.doneAt=t.done?(t.doneAt||tod()):null;
  } else if(t.items){
    // 줄별 체크를 끈 경우: 전체 완료 상태 유지, 항목 정보 제거
    delete t.items;
  }
}

function toggleTodoItem(id,idx){
  const t=(db.todos||[]).find(function(x){return x.id===id;});
  if(!t||!t.items||!t.items[idx]) return;
  t.items[idx].done=!t.items[idx].done;
  t.items[idx].doneAt=t.items[idx].done?tod():null;
  t.items[idx].doneBy=t.items[idx].done?getW():null;
  t.done=t.items.every(function(it){return it.done;});
  t.doneAt=t.done?tod():null;
  saveLocal();renderTodo();
}

function toggleTodoDone(id){
  const t=(db.todos||[]).find(function(x){return x.id===id;});
  if(!t) return;
  t.done=!t.done;
  t.doneAt=t.done?tod():null;
  t.doneBy=t.done?getW():null;
  saveLocal();renderTodo();
}

function deleteTodo(id){
  if(!confirm('삭제하시겠습니까?')) return;
  db.todos=(db.todos||[]).filter(function(x){return x.id!==id;});
  saveLocal();renderTodo();toast('삭제됐습니다');
}

// ── 소방시설 위치기록 ──
const FAC_BUILDINGS = ['신관','응급센터','외상센터','외래센터','후생관','정문주차장(후생관)','종합관','의학관','별관','진리관','영빈관','루가홀','원의1학사','원의2학사','원의3학사','장례식장','장례식장 철골주차장','부설주차장 및 재활용창고','가설사무실','YWCA 건물'];
const FAC_TYPES = ['소화전','방수기구함','셔터연동제어기','슈퍼비조리판넬','수신기','중계기','스프링클러헤드','감지기','기타'];
let curFacBuilding = FAC_BUILDINGS[0];

function renderFacility(){
  const el=document.getElementById('facilityContent');
  if(!el) return;
  const facData=(db.facilities||{})[curFacBuilding]||[];

  // 건물 탭
  let bldTabs='<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px">';
  FAC_BUILDINGS.forEach(function(b){
    const cnt=((db.facilities||{})[b]||[]).length;
    const isActive=b===curFacBuilding;
    bldTabs+='<button onclick="switchFacBuilding(\''+b+'\')" style="padding:6px 12px;border-radius:20px;border:1.5px solid '+(isActive?'var(--primary)':'var(--border2)')+';background:'+(isActive?'var(--primary)':'var(--surface)')+';color:'+(isActive?'#fff':'var(--text2)')+';font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit">'+b+(cnt?'<span style="background:rgba(255,255,255,.3);border-radius:10px;font-size:10px;padding:1px 5px;margin-left:4px">'+cnt+'</span>':'')+'</button>';
  });
  bldTabs+='</div>';

  // 종류 필터 + 검색 + 추가
  let toolbar='<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center">';
  toolbar+='<input type="text" id="facSearch" placeholder="🔍 층/실명/중계기 검색..." oninput="renderFacList()" style="flex:1;min-width:150px">';
  toolbar+='<select id="facTypeFilter" onchange="renderFacList()" style="border:1.5px solid var(--border2);border-radius:var(--radius-sm);padding:8px 10px;font-size:13px;background:var(--surface);color:var(--text);font-family:inherit"><option value="">전체 종류</option>'+FAC_TYPES.map(function(t){return'<option value="'+t+'">'+t+'</option>';}).join('')+'</select>';
  toolbar+='<button class="btn btn-primary btn-sm" onclick="openAddFacility()">+ 추가</button>';
  toolbar+='</div>';

  el.innerHTML=bldTabs+toolbar+'<div id="facList"></div>';
  renderFacList();
}

function renderFacList(){
  const el=document.getElementById('facList'); if(!el) return;
  const q=(document.getElementById('facSearch')||{}).value||'';
  const typeF=(document.getElementById('facTypeFilter')||{}).value||'';
  let items=((db.facilities||{})[curFacBuilding]||[]).filter(function(f){
    if(typeF&&f.type!==typeF) return false;
    if(!q) return true;
    return (f.floor+f.type+(f.relay||'')+(f.memo||'')).toLowerCase().includes(q.toLowerCase());
  });

  if(!items.length){
    el.innerHTML='<div class="empty"><div class="empty-icon">🗺️</div><div>등록된 시설이 없어요<br>+ 추가 버튼으로 등록해 주세요</div></div>';
    return;
  }

  const typeColor={'소화전':'b-primary','방수기구함':'b-teal','셔터연동제어기':'b-amber','슈퍼비조리판넬':'b-purple','수신기':'b-green','중계기':'b-gray','스프링클러헤드':'b-primary','감지기':'b-amber','기타':'b-gray'};
  let html='';
  items.forEach(function(f){
    html+='<div style="background:var(--surface);border-radius:var(--radius-sm);box-shadow:var(--shadow);padding:12px 14px;margin-bottom:8px;border-left:3px solid var(--primary)">';
    html+='<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">';
    html+='<div style="flex:1;min-width:0">';
    html+='<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">';
    html+='<span style="font-size:14px;font-weight:700;color:var(--text)">'+f.floor+'</span>';
    html+='<span class="badge '+(typeColor[f.type]||'b-gray')+'">'+f.type+'</span>';
    if(f.relay) html+='<span style="font-size:12px;color:var(--text2)">중계기: <strong>'+f.relay+'</strong></span>';
    html+='</div>';
    if(f.has45a||f.has65a){
      html+='<div style="font-size:12px;color:var(--text2);margin-bottom:4px">방수구: ';
      if(f.has45a) html+='<span class="badge b-primary" style="font-size:10px;margin-right:4px">45A</span>';
      if(f.has65a) html+='<span class="badge b-teal" style="font-size:10px">65A</span>';
      html+='</div>';
    }
    if(f.memo) html+='<div style="font-size:12px;color:var(--text3)">'+f.memo+'</div>';
    html+='</div>';
    html+='<div style="display:flex;gap:4px;flex-shrink:0">';
    html+='<button class="btn btn-xs" onclick="openEditFacility(\''+f.id+'\')">수정</button>';
    html+='<button class="btn btn-xs btn-outline-red" onclick="deleteFacility(\''+f.id+'\')">삭제</button>';
    html+='</div></div></div>';
  });
  el.innerHTML=html;
}

function switchFacBuilding(b){
  curFacBuilding=b;
  renderFacility();
}

function openAddFacility(){
  document.getElementById('fac_id').value='';
  document.getElementById('fac_bld').value=curFacBuilding;
  document.getElementById('facilityModalTitle').textContent=curFacBuilding+' 시설 위치 등록';
  ['fac_floor','fac_relay','fac_memo'].forEach(function(id){document.getElementById(id).value='';});
  document.getElementById('fac_type').value='소화전';
  document.getElementById('fac_45a').checked=false;
  document.getElementById('fac_65a').checked=false;
  openModal('addFacility');
}

function openEditFacility(id){
  const all=Object.values(db.facilities||{}).flat();
  const f=all.find(function(x){return x.id===id;}); if(!f) return;
  document.getElementById('fac_id').value=id;
  document.getElementById('fac_bld').value=f.bld;
  document.getElementById('facilityModalTitle').textContent='시설 위치 수정';
  document.getElementById('fac_floor').value=f.floor||'';
  document.getElementById('fac_type').value=f.type||'소화전';
  document.getElementById('fac_relay').value=f.relay||'';
  document.getElementById('fac_45a').checked=!!f.has45a;
  document.getElementById('fac_65a').checked=!!f.has65a;
  document.getElementById('fac_memo').value=f.memo||'';
  openModal('addFacility');
}

function saveFacility(){
  const id=document.getElementById('fac_id').value;
  const bld=document.getElementById('fac_bld').value;
  const floor=document.getElementById('fac_floor').value.trim();
  const type=document.getElementById('fac_type').value;
  const relay=document.getElementById('fac_relay').value.trim();
  const has45a=document.getElementById('fac_45a').checked;
  const has65a=document.getElementById('fac_65a').checked;
  const memo=document.getElementById('fac_memo').value.trim();
  if(!floor){toast('층/위치를 입력해 주세요','error');return;}
  db.facilities=db.facilities||{};
  if(!db.facilities[bld]) db.facilities[bld]=[];
  if(id){
    const f=db.facilities[bld].find(function(x){return x.id===id;});
    if(f) Object.assign(f,{floor,type,relay,has45a,has65a,memo,bld});
  } else {
    db.facilities[bld].push({id:uid(),bld,floor,type,relay,has45a,has65a,memo,by:getW(),createdAt:tod()});
  }
  saveLocal();closeModal('addFacility');renderFacility();
  toast(id?'수정됐습니다':'등록됐습니다','success');
}

function deleteFacility(id){
  if(!confirm('삭제하시겠습니까?')) return;
  Object.keys(db.facilities||{}).forEach(function(bld){
    db.facilities[bld]=(db.facilities[bld]||[]).filter(function(x){return x.id!==id;});
  });
  saveLocal();renderFacility();toast('삭제됐습니다');
}

// ── Toast ──
function toast(msg,type=''){
  const el=document.createElement('div');el.className='toast'+(type?' '+type:'');el.textContent=msg;
  document.getElementById('toastWrap').appendChild(el);setTimeout(()=>el.remove(),2800);
}

// ── 시작 ──
(function start(){
  const now=new Date();calYear=now.getFullYear();calMonth=now.getMonth();selDate=tod();
  isDark=localStorage.getItem('fb_dark')==='1';
  if(isDark)document.body.classList.add('dark');
  try{const d=localStorage.getItem('fb_db');if(d)db=Object.assign(db,JSON.parse(d));}catch{}

  // Firebase SDK 미리 로드 후 로그인 처리
  function loadFirebaseSDK(callback){
    if(typeof firebase!=='undefined'){
      try{ if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG); }catch(e){}
      callback();
      return;
    }
    let n=0;
    ['https://www.gstatic.com/firebasejs/9.22.2/firebase-app-compat.js',
     'https://www.gstatic.com/firebasejs/9.22.2/firebase-database-compat.js'].forEach(function(src){
      const s=document.createElement('script');s.src=src;
      s.onload=function(){
        if(++n===2){
          try{ if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG); }catch(e){}
          callback();
        }
      };
      document.head.appendChild(s);
    });
  }

  loadFirebaseSDK(function(){
    if(!tryAutoLogin()){
      document.getElementById('loginScreen').style.display='flex';
    }
  });
})();

// ── 자위소방대 훈련 ──
var curFFYear = null;

function getFFYear(){
  if(curFFYear) return curFFYear;
  var fy = getCurrentFY();
  curFFYear = String(fy);
  return curFFYear;
}

var FF_SUPPLIES_DEFAULT = [
  '비상방송 확인','소화기 비치 확인','호스·관창 점검','유도등 점검',
  '방화문 점검','비상구 확인','소방차 진입로 확인','훈련 시나리오 출력',
  '명단 출력','안전조끼 준비','확성기/메가폰 준비','응급처치 키트 확인'
];

function renderFirefighter(){
  var el = document.getElementById('firefighterContent');
  if(!el) return;
  var year = getFFYear();
  var all = (db.firefighters||[]);
  var cur = all.filter(function(r){ return r.year===year; });
  var rec = cur.length>0 ? cur[0] : null;

  var years = [];
  all.forEach(function(r){ if(years.indexOf(r.year)<0) years.push(r.year); });
  years.sort(function(a,b){return b-a;});
  var curFY = String(getCurrentFY());
  if(years.indexOf(curFY)<0) years.unshift(curFY);

  var html = '';
  html += '<div style="padding:12px 16px 8px">';
  html += '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">';
  html += '<h2 style="margin:0;font-size:17px;font-weight:700">🚒 자위소방대 훈련</h2>';
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap">';
  years.forEach(function(y){
    var active = y===year;
    html += '<button class="btn btn-sm'+(active?' btn-primary':'')+'" onclick="curFFYear=\''+y+'\';renderFirefighter()">'+y+'년</button>';
  });
  html += '</div>';
  html += '<button class="btn btn-sm btn-success" onclick="openFFModal(null)" style="margin-left:auto">+ 훈련 등록</button>';
  html += '</div>';
  html += '</div>';

  // ── 고정 메모판 (항상 표시) ──
  var ffNotes = db.ffNotes || [];
  html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin:0 16px 14px">';
  html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">';
  html += '<span style="font-size:13px;font-weight:700;color:var(--accent)">📌 훈련 메모장</span>';
  html += '<span style="font-size:11px;color:var(--text3);flex:1">다음 훈련 준비사항, 개선할 점 등을 자유롭게 메모하세요</span>';
  html += '<button class="btn btn-sm btn-primary" onclick="openFFNoteModal()" style="font-size:11px;padding:3px 10px">+ 메모 추가</button>';
  html += '</div>';
  if(ffNotes.length===0){
    html += '<div style="text-align:center;color:var(--text3);font-size:13px;padding:16px 0">메모가 없습니다</div>';
  } else {
    pinSort(ffNotes.slice().reverse()).forEach(function(note){
      html += '<div style="background:var(--surface);border-radius:var(--radius-sm);padding:10px 12px;margin-bottom:8px;border-left:3px solid var(--primary);'+pinTint(note.pinned)+'">';
      html += '<div style="display:flex;align-items:flex-start;gap:8px">';
      html += '<div style="flex:1;font-size:13px;color:var(--text);white-space:pre-line;line-height:1.5">'+note.content+'</div>';
      html += pinBtn('ffNotes',note.id,note.pinned);
      html += '<button class="btn btn-sm btn-danger" onclick="deleteFFNote(\''+note.id+'\')">삭제</button>';
      html += '</div>';
      html += '<div style="font-size:11px;color:var(--text3);margin-top:4px">'+note.date+'</div>';
      html += '</div>';
    });
  }
  html += '</div>';

  html += '<div style="padding:0 16px">';
  html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin-bottom:14px">';
  html += '<div style="font-size:13px;font-weight:700;margin-bottom:10px;color:var(--accent)">📋 '+year+'년 훈련 기본정보</div>';
  if(rec){
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px">';
    html += '<div><span style="color:var(--text2)">훈련일자</span><br><b>'+(rec.date||'-')+'</b></div>';
    html += '<div><span style="color:var(--text2)">훈련회차</span><br><b>'+(rec.round||'-')+'회차</b></div>';
    html += '<div><span style="color:var(--text2)">참가인원</span><br><b>'+(rec.headcount||'-')+'명</b></div>';
    html += '<div><span style="color:var(--text2)">훈련장소</span><br><b>'+(rec.location||'-')+'</b></div>';
    html += '</div>';
    html += '<div style="margin-top:8px;display:flex;gap:8px">';
    html += '<button class="btn btn-sm" onclick="openFFModal(\''+rec.id+'\')">✏️ 수정</button>';
    html += '<button class="btn btn-sm btn-danger" onclick="deleteFF(\''+rec.id+'\')">🗑️ 삭제</button>';
    html += '</div>';
  } else {
    html += '<div style="text-align:center;color:var(--text2);padding:16px;font-size:13px">'+year+'년 훈련 기록이 없습니다<br>';
    html += '<button class="btn btn-sm btn-primary" onclick="openFFModal(null)" style="margin-top:8px">+ 훈련 등록</button></div>';
  }
  html += '</div>';

  if(rec){
    var supList = rec.supplies || FF_SUPPLIES_DEFAULT.map(function(s){return {name:s,done:false};});
    var doneCount = supList.filter(function(s){return s.done;}).length;
    var pct = supList.length>0 ? Math.round(doneCount/supList.length*100) : 0;

    html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin-bottom:14px">';
    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">';
    html += '<span style="font-size:13px;font-weight:700;color:var(--accent)">✅ 준비물 체크리스트</span>';
    html += '<span style="font-size:12px;color:var(--text2);margin-left:auto">'+doneCount+'/'+supList.length+'</span>';
    html += '</div>';
    html += '<div style="height:6px;background:var(--border2);border-radius:4px;margin-bottom:10px">';
    html += '<div style="height:6px;background:var(--accent);border-radius:4px;width:'+pct+'%"></div></div>';
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">';
    supList.forEach(function(s,i){
      html += '<label style="display:flex;align-items:center;gap:7px;font-size:13px;cursor:pointer;padding:5px 6px;border-radius:6px;background:var(--surface)">';
      html += '<input type="checkbox"'+(s.done?' checked':'')+' onchange="toggleFFSupply(\''+rec.id+'\','+i+',this.checked)" style="width:15px;height:15px;accent-color:var(--accent)">';
      html += '<span style="'+(s.done?'text-decoration:line-through;color:var(--text2)':'')+'">'+s.name+'</span>';
      html += '</label>';
    });
    html += '<div style="grid-column:1/-1;margin-top:6px;display:flex;gap:6px">';
    html += '<input id="ffSupplyInput" type="text" placeholder="준비물 직접 추가..." style="flex:1;padding:6px 10px;border:1.5px solid var(--border2);border-radius:var(--radius-sm);font-size:13px;background:var(--surface);color:var(--text)">';
    html += '<button class="btn btn-sm btn-primary" onclick="addFFSupply(\''+rec.id+'\')">추가</button>';
    html += '</div>';
    html += '</div></div>';

    var coords = rec.coords || [];
    var coordDone = coords.filter(function(c){return c.done;}).length;
    var coordPct = coords.length>0 ? Math.round(coordDone/coords.length*100) : 0;
    html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin-bottom:14px">';
    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">';
    html += '<span style="font-size:13px;font-weight:700;color:var(--accent)">🤝 협조사항 · 담당자</span>';
    html += '<span style="font-size:12px;color:var(--text2);margin-left:4px">'+coordDone+'/'+coords.length+'</span>';
    html += '<button class="btn btn-sm btn-success" onclick="openFFCoordModal(\''+rec.id+'\',null)" style="margin-left:auto;font-size:11px">+ 추가</button>';
    html += '</div>';
    if(coords.length>0){
      html += '<div style="height:6px;background:var(--border2);border-radius:4px;margin-bottom:10px">';
      html += '<div style="height:6px;background:#22c55e;border-radius:4px;width:'+coordPct+'%"></div></div>';
    }
    if(coords.length===0){
      html += '<div style="text-align:center;color:var(--text2);padding:10px;font-size:13px">협조사항을 추가해 주세요</div>';
    } else {
      html += '<div style="display:flex;flex-direction:column;gap:6px">';
      coords.forEach(function(c,i){
        var isDone = !!c.done;
        html += '<div style="display:flex;align-items:flex-start;gap:8px;padding:10px;background:var(--surface);border-radius:var(--radius-sm);font-size:13px'+(isDone?';opacity:0.65':'')+'">';
        html += '<input type="checkbox"'+(isDone?' checked':'')+' onchange="toggleFFCoord(\''+rec.id+'\','+i+',this.checked)" style="width:16px;height:16px;margin-top:2px;flex-shrink:0;accent-color:#22c55e;cursor:pointer">';
        html += '<div style="flex:1;min-width:0">';
        html += '<div style="font-weight:700;margin-bottom:4px;'+(isDone?'text-decoration:line-through;color:var(--text2)':'')+'">'+c.content+'</div>';
        html += '<div style="font-size:12px;color:var(--text2);display:flex;gap:10px;flex-wrap:wrap">';
        if(c.dept) html += '<span>🏢 '+c.dept+'</span>';
        if(c.person) html += '<span>👤 '+c.person+'</span>';
        if(c.note) html += '<span>📌 '+c.note+'</span>';
        html += '</div></div>';
        html += '<div style="display:flex;gap:4px;flex-shrink:0">';
        html += '<button class="btn btn-sm" onclick="openFFCoordModal(\''+rec.id+'\','+i+')" style="font-size:11px;padding:3px 7px">✏️</button>';
        html += '<button class="btn btn-sm btn-danger" onclick="deleteFFCoord(\''+rec.id+'\','+i+')" style="font-size:11px;padding:3px 7px">🗑️</button>';
        html += '</div>';
        html += '</div>';
      });
      html += '</div>';
    }
    html += '</div>';

    html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin-bottom:14px">';
    html += '<div style="font-size:13px;font-weight:700;margin-bottom:8px;color:var(--accent)">📝 훈련 메모</div>';
    html += '<textarea id="ffMemoArea" rows="4" placeholder="훈련 관련 메모를 입력하세요..." style="width:100%;box-sizing:border-box;padding:8px 10px;border:1.5px solid var(--border2);border-radius:var(--radius-sm);font-size:13px;font-family:inherit;background:var(--surface);color:var(--text);resize:vertical">'+(rec.memo||'')+'</textarea>';
    html += '<button class="btn btn-sm btn-primary" onclick="saveFFMemo(\''+rec.id+'\')" style="margin-top:6px">저장</button>';
    html += '</div>';
  }

  if(all.length>0){
    html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin-bottom:14px">';
    html += '<div style="font-size:13px;font-weight:700;margin-bottom:10px;color:var(--accent)">📅 연도별 훈련 이력</div>';
    html += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">';
    html += '<thead><tr style="background:var(--surface);border-bottom:2px solid var(--border2)">';
    html += '<th style="padding:8px;text-align:left">연도</th><th style="padding:8px;text-align:center">훈련일</th>';
    html += '<th style="padding:8px;text-align:center">회차</th><th style="padding:8px;text-align:center">참가인원</th>';
    html += '<th style="padding:8px;text-align:center">장소</th></tr></thead><tbody>';
    var sorted = all.slice().sort(function(a,b){return b.year-a.year;});
    sorted.forEach(function(r){
      html += '<tr style="border-bottom:1px solid var(--border2);cursor:pointer" onclick="curFFYear=\''+r.year+'\';renderFirefighter()">';
      html += '<td style="padding:8px;font-weight:700;color:var(--accent)">'+r.year+'년</td>';
      html += '<td style="padding:8px;text-align:center">'+(r.date||'-')+'</td>';
      html += '<td style="padding:8px;text-align:center">'+(r.round||'-')+'회차</td>';
      html += '<td style="padding:8px;text-align:center">'+(r.headcount||'-')+'명</td>';
      html += '<td style="padding:8px;text-align:center">'+(r.location||'-')+'</td>';
      html += '</tr>';
    });
    html += '</tbody></table></div></div>';
  }
  html += '</div>';
  html += '</div>';
  el.innerHTML = html;
}

function openFFNoteModal(){
  document.getElementById('ffNoteContent').value = '';
  openModal('ffNoteModal');
}

function saveFFNote(){
  var content = (document.getElementById('ffNoteContent').value||'').trim();
  if(!content){ toast('내용을 입력해주세요','error'); return; }
  if(!db.ffNotes) db.ffNotes = [];
  var today = new Date();
  var dateStr = today.getFullYear()+'-'+(String(today.getMonth()+1).padStart(2,'0'))+'-'+(String(today.getDate()).padStart(2,'0'));
  db.ffNotes.push({ id: Date.now().toString(), content: content, date: dateStr });
  saveLocal();
  closeModal('ffNoteModal');
  renderFirefighter();
  toast('메모가 등록됐습니다','success');
}

function deleteFFNote(noteId){
  if(!confirm('이 메모를 삭제할까요?')) return;
  db.ffNotes = (db.ffNotes||[]).filter(function(n){ return n.id !== noteId; });
  saveLocal();
  renderFirefighter();
  toast('삭제됐습니다');
}

function openFFModal(id){
  var rec = id ? (db.firefighters||[]).find(function(r){return r.id===id;}) : null;
  var year = getFFYear();
  document.getElementById('ffModalTitle').textContent = rec ? '훈련 수정' : '훈련 등록';
  document.getElementById('ffYear').value = rec ? rec.year : year;
  document.getElementById('ffDate').value = rec ? (rec.date||'') : '';
  document.getElementById('ffRound').value = rec ? (rec.round||'') : '';
  document.getElementById('ffHeadcount').value = rec ? (rec.headcount||'') : '';
  document.getElementById('ffLocation').value = rec ? (rec.location||'') : '';
  document.getElementById('ffModalId').value = rec ? rec.id : '';
  openModal('ffModal');
}

function saveFFRecord(){
  var id = document.getElementById('ffModalId').value;
  var year = document.getElementById('ffYear').value.trim();
  var date = document.getElementById('ffDate').value;
  var round = document.getElementById('ffRound').value.trim();
  var headcount = document.getElementById('ffHeadcount').value.trim();
  var location = document.getElementById('ffLocation').value.trim();
  if(!year){ toast('연도를 입력해 주세요','error'); return; }
  if(!db.firefighters) db.firefighters=[];
  if(id){
    var idx = db.firefighters.findIndex(function(r){return r.id===id;});
    if(idx>=0){
      db.firefighters[idx].year=year;
      db.firefighters[idx].date=date;
      db.firefighters[idx].round=round;
      db.firefighters[idx].headcount=headcount;
      db.firefighters[idx].location=location;
    }
  } else {
    var exists = db.firefighters.find(function(r){return r.year===year;});
    if(exists){ toast(year+'년 훈련 기록이 이미 있습니다. 기존 기록을 수정해 주세요','error'); return; }
    db.firefighters.push({
      id:uid(), year:year, date:date, round:round,
      headcount:headcount, location:location,
      supplies: FF_SUPPLIES_DEFAULT.map(function(s){return {name:s,done:false};}),
      coords:[], memo:''
    });
    curFFYear = year;
  }
  saveLocal(); saveFirebase();
  closeModal('ffModal');
  renderFirefighter();
  toast('저장됐습니다','success');
}

function deleteFF(id){
  if(!confirm('이 훈련 기록을 삭제할까요?')) return;
  db.firefighters = (db.firefighters||[]).filter(function(r){return r.id!==id;});
  saveLocal(); saveFirebase();
  curFFYear = null;
  renderFirefighter();
  toast('삭제됐습니다','success');
}

function toggleFFSupply(recId, idx, val){
  var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
  if(!rec) return;
  if(!rec.supplies) rec.supplies = FF_SUPPLIES_DEFAULT.map(function(s){return {name:s,done:false};});
  rec.supplies[idx].done = val;
  saveLocal(); saveFirebase();
  renderFirefighter();
}

function addFFSupply(recId){
  var inp = document.getElementById('ffSupplyInput');
  var name = inp ? inp.value.trim() : '';
  if(!name){ toast('준비물을 입력해 주세요','error'); return; }
  var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
  if(!rec) return;
  if(!rec.supplies) rec.supplies=[];
  rec.supplies.push({name:name, done:false});
  saveLocal(); saveFirebase();
  renderFirefighter();
  toast('추가됐습니다','success');
}

function openFFCoordModal(recId, idx){
  document.getElementById('ffCoordRecId').value = recId;
  document.getElementById('ffCoordIdx').value = idx===null ? '' : idx;
  if(idx!==null && idx!==undefined && idx!==''){
    var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
    var c = rec && rec.coords ? rec.coords[idx] : null;
    if(c){
      document.getElementById('ffCoordContent').value = c.content||'';
      document.getElementById('ffCoordDept').value = c.dept||'';
      document.getElementById('ffCoordPerson').value = c.person||'';
      document.getElementById('ffCoordNote').value = c.note||'';
    }
  } else {
    document.getElementById('ffCoordContent').value='';
    document.getElementById('ffCoordDept').value='';
    document.getElementById('ffCoordPerson').value='';
    document.getElementById('ffCoordNote').value='';
  }
  document.getElementById('ffCoordModalTitle').textContent = (idx!==null&&idx!==undefined&&idx!=='') ? '협조사항 수정' : '협조사항 추가';
  openModal('ffCoordModal');
}

function saveFFCoord(){
  var recId = document.getElementById('ffCoordRecId').value;
  var idx = document.getElementById('ffCoordIdx').value;
  var content = document.getElementById('ffCoordContent').value.trim();
  var dept = document.getElementById('ffCoordDept').value.trim();
  var person = document.getElementById('ffCoordPerson').value.trim();
  var note = document.getElementById('ffCoordNote').value.trim();
  if(!content){ toast('협조내용을 입력해 주세요','error'); return; }
  var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
  if(!rec) return;
  if(!rec.coords) rec.coords=[];
  var obj = {content:content, dept:dept, person:person, note:note, done:false};
  if(idx!==''){
    var existing = rec.coords[parseInt(idx)];
    obj.done = existing ? !!existing.done : false;
    rec.coords[parseInt(idx)] = obj;
  } else {
    rec.coords.push(obj);
  }
  saveLocal(); saveFirebase();
  closeModal('ffCoordModal');
  renderFirefighter();
  toast('저장됐습니다','success');
}

function toggleFFCoord(recId, idx, val){
  var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
  if(!rec||!rec.coords) return;
  rec.coords[idx].done = val;
  saveLocal(); saveFirebase();
  renderFirefighter();
}

function addFFCoord(recId){
  openFFCoordModal(recId, null);
}

function deleteFFCoord(recId, idx){
  var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
  if(!rec||!rec.coords) return;
  rec.coords.splice(idx,1);
  saveLocal(); saveFirebase();
  renderFirefighter();
  toast('삭제됐습니다','success');
}

function saveFFMemo(recId){
  var rec = (db.firefighters||[]).find(function(r){return r.id===recId;});
  if(!rec) return;
  var el = document.getElementById('ffMemoArea');
  if(!el) return;
  rec.memo = el.value;
  saveLocal(); saveFirebase();
  toast('메모가 저장됐습니다','success');
}

// ── 사용내역 ──
var curTxnFY = null;
var curTxnBudgetType = 'repair'; // 'repair'=수선비, 'supply'=소모품비
var curTxnOrg = 'hospital'; // 'hospital','univ','dormitory'

function getTxnFY(){
  if(curTxnFY!==null) return curTxnFY;
  curTxnFY = getCurrentFY();
  return curTxnFY;
}

function getTxnData(){
  if(!db.txnHistory) db.txnHistory={docTypes:["공사사유서","단순작업의뢰서","물품청구","내부결재"],budgets:{},records:[]};
  if(!db.txnHistory.budgets) db.txnHistory.budgets={};
  if(!db.txnHistory.records) db.txnHistory.records=[];
  return db.txnHistory;
}

// 예산키: "FY_budgetType_org" ex) "2026_repair_hospital"
function getBudgetKey(fy, btype, org){ return fy+'_'+btype+'_'+org; }

function getBudget(fy, btype, org){
  var d = getTxnData();
  return d.budgets[getBudgetKey(fy,btype,org)] || 0;
}

function getRecords(fy, btype, org){
  var d = getTxnData();
  var r = getFYRange(fy);
  return (d.records||[]).filter(function(rec){
    return rec.budgetType===btype && rec.org===org && rec.date>=r.start && rec.date<=r.end;
  });
}

function getTotalUsed(fy, btype, org){
  return getRecords(fy, btype, org).reduce(function(s,r){return s+(r.amount||0);}, 0);
}

var ORG_LABELS = {hospital:'병원', univ:'대학', dormitory:'원의학사'};
var BUDGET_LABELS = {repair:'수선비', supply:'소모품비'};
var ORG_COLORS = {hospital:'var(--primary)', univ:'var(--green)', dormitory:'var(--amber)'};

function renderTxnHistory(){
  var el = document.getElementById('txnHistoryContent');
  if(!el) return;
  var fy = getTxnFY();
  var d = getTxnData();

  // 회계연도 목록
  var fySet = {};
  (d.records||[]).forEach(function(r){ if(r.date){ var f=getItemFY(r.date); fySet[f]=1; } });
  fySet[getCurrentFY()] = 1;
  var fyList = Object.keys(fySet).map(Number).sort(function(a,b){return b-a;});

  var html = '<div style="padding:12px 16px 8px">';

  // 헤더 + 연도 선택
  html += '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">';
  html += '<h2 style="margin:0;font-size:17px;font-weight:700">💰 소방시설 예산 사용내역</h2>';
  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-left:auto">';
  fyList.forEach(function(f){
    html += '<button class="btn btn-sm'+(f===fy?' btn-primary':'')+'" onclick="curTxnFY='+f+';renderTxnHistory()">'+f+'년도</button>';
  });
  html += '</div></div>';

  // ── 예산 현황 카드 3개 ──
  var orgs = ['hospital','univ','dormitory'];
  var btypes = ['repair','supply'];

  html += '<div style="margin-bottom:16px">';
  html += '<div style="font-size:13px;font-weight:700;color:var(--text2);margin-bottom:8px">📊 '+fy+'년도 예산 현황</div>';
  html += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">';
  orgs.forEach(function(org){
    var totalBudget=0, totalUsed=0;
    btypes.forEach(function(bt){
      totalBudget += getBudget(fy,bt,org);
      totalUsed += getTotalUsed(fy,bt,org);
    });
    var remain = totalBudget - totalUsed;
    var pct = totalBudget>0 ? Math.min(100,Math.round(totalUsed/totalBudget*100)) : 0;
    var barColor = pct>=90?'var(--red)':pct>=70?'var(--amber)':'var(--green)';
    html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:12px;border-top:3px solid '+ORG_COLORS[org]+';cursor:pointer" onclick="curTxnOrg=\''+org+'\';renderTxnHistory()">';
    html += '<div style="font-size:13px;font-weight:700;margin-bottom:6px">'+ORG_LABELS[org]+'</div>';
    html += '<div style="font-size:11px;color:var(--text2);margin-bottom:2px">총 예산</div>';
    html += '<div style="font-size:15px;font-weight:800;color:var(--text);margin-bottom:4px">'+(totalBudget?numberFmt(totalBudget)+'원':'미설정')+'</div>';
    if(totalBudget>0){
      html += '<div style="height:5px;background:var(--border2);border-radius:4px;margin-bottom:5px">';
      html += '<div style="height:5px;background:'+barColor+';border-radius:4px;width:'+pct+'%;transition:width .3s"></div></div>';
      html += '<div style="display:flex;justify-content:space-between;font-size:11px">';
      html += '<span style="color:var(--red)">사용 '+numberFmt(totalUsed)+'원</span>';
      html += '<span style="color:var(--green)">잔액 '+numberFmt(remain)+'원</span>';
      html += '</div>';
    }
    html += '</div>';
  });
  html += '</div></div>';

  // ── 탭 선택: 기관 ──
  html += '<div style="display:flex;gap:8px;margin-bottom:10px;border-bottom:2px solid var(--border2);padding-bottom:8px">';
  orgs.forEach(function(org){
    var active = org===curTxnOrg;
    html += '<button onclick="curTxnOrg=\''+org+'\';renderTxnHistory()" style="padding:6px 14px;border-radius:var(--radius-sm);border:none;cursor:pointer;font-size:13px;font-weight:'+(active?700:400)+';background:'+(active?ORG_COLORS[org]:'var(--surface2)')+';color:'+(active?'#fff':'var(--text2)')+'">'+ORG_LABELS[org]+'</button>';
  });
  html += '<button class="btn btn-sm btn-success" onclick="openTxnModal()" style="margin-left:auto">+ 건별 등록</button>';
  html += '<button class="btn btn-sm" onclick="downloadTxnExcel('+fy+')" style="font-size:12px">📥 엑셀 다운로드</button>';
  html += '</div>';

  // ── 수선비 / 소모품비 세부 ──
  btypes.forEach(function(bt){
    var budget = getBudget(fy,bt,curTxnOrg);
    var recs = getRecords(fy,bt,curTxnOrg).sort(function(a,b){return a.date.localeCompare(b.date);});
    var used = recs.reduce(function(s,r){return s+(r.amount||0);},0);
    var remain = budget - used;
    var pct = budget>0 ? Math.min(100,Math.round(used/budget*100)) : 0;
    var barColor = pct>=90?'var(--red)':pct>=70?'var(--amber)':'var(--green)';

    html += '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin-bottom:14px">';
    html += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">';
    html += '<span style="font-size:13px;font-weight:700;color:var(--accent)">■ '+ORG_LABELS[curTxnOrg]+' 소방시설 '+BUDGET_LABELS[bt]+'</span>';
    html += '<button class="btn btn-xs" onclick="openBudgetEdit('+fy+',\''+bt+'\',\''+curTxnOrg+'\')" style="font-size:11px">예산 '+(budget?'수정':'설정')+'</button>';
    html += '</div>';

    // 예산 바
    if(budget>0){
      html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:12px;margin-bottom:8px">';
      html += '<div style="text-align:center"><div style="color:var(--text2);margin-bottom:2px">총 예산</div><div style="font-weight:700">'+numberFmt(budget)+'원</div></div>';
      html += '<div style="text-align:center"><div style="color:var(--red);margin-bottom:2px">사용액 계</div><div style="font-weight:700;color:var(--red)">'+numberFmt(used)+'원</div></div>';
      html += '<div style="text-align:center"><div style="color:var(--green);margin-bottom:2px">최종 예산 잔액</div><div style="font-weight:700;color:var(--green)">'+numberFmt(remain)+'원</div></div>';
      html += '</div>';
      html += '<div style="height:6px;background:var(--border2);border-radius:4px;margin-bottom:12px">';
      html += '<div style="height:6px;background:'+barColor+';border-radius:4px;width:'+pct+'%"></div></div>';
    }

    // 목록 테이블
    if(recs.length===0){
      html += '<div style="text-align:center;color:var(--text3);padding:12px;font-size:13px">등록된 내역이 없어요</div>';
    } else {
      html += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px">';
      html += '<thead><tr style="background:var(--surface);border-bottom:2px solid var(--border2)">';
      html += '<th style="padding:6px 8px;text-align:left;white-space:nowrap">일자</th>';
      html += '<th style="padding:6px 8px;text-align:left;white-space:nowrap">문서종류</th>';
      html += '<th style="padding:6px 8px;text-align:left">건명</th>';
      html += '<th style="padding:6px 8px;text-align:left;white-space:nowrap">문서번호</th>';
      html += '<th style="padding:6px 8px;text-align:right;white-space:nowrap">금액(원)</th>';
      html += '<th style="padding:6px 8px;text-align:left;white-space:nowrap">업체명</th>';
      html += '<th style="padding:6px 8px;text-align:center;white-space:nowrap">관리</th>';
      html += '</tr></thead><tbody>';
      recs.forEach(function(r){
        html += '<tr style="border-bottom:1px solid var(--border2)">';
        html += '<td style="padding:6px 8px;white-space:nowrap">'+r.date+'</td>';
        html += '<td style="padding:6px 8px;white-space:nowrap"><span class="badge b-gray">'+r.docType+'</span></td>';
        html += '<td style="padding:6px 8px;font-size:12px">'+r.title+'</td>';
        html += '<td style="padding:6px 8px;white-space:nowrap;color:var(--text2)">'+r.docNo+'</td>';
        html += '<td style="padding:6px 8px;text-align:right;font-weight:700;color:var(--primary)">'+numberFmt(r.amount)+'</td>';
        html += '<td style="padding:6px 8px">'+r.vendor+'</td>';
        html += '<td style="padding:6px 8px;text-align:center;white-space:nowrap">';
        html += '<button class="btn btn-xs" onclick="openTxnModal(\''+r.id+'\')">수정</button> ';
        html += '<button class="btn btn-xs btn-outline-red" onclick="deleteTxnRecord(\''+r.id+'\')">삭제</button>';
        html += '</td></tr>';
      });
      html += '<tr style="background:var(--surface);font-weight:700">';
      html += '<td colspan="4" style="padding:7px 8px;text-align:right;font-size:12px">계</td>';
      html += '<td style="padding:7px 8px;text-align:right;color:var(--red)">'+numberFmt(used)+'</td>';
      html += '<td colspan="2"></td></tr>';
      html += '</tbody></table></div>';
    }
    html += '</div>';
  });

  html += '</div>';
  el.innerHTML = html;
}

function numberFmt(n){
  return (n||0).toLocaleString('ko-KR');
}

function openBudgetEdit(fy, btype, org){
  var d = getTxnData();
  var key = getBudgetKey(fy,btype,org);
  var cur = d.budgets[key]||0;
  var label = fy+'년 '+ORG_LABELS[org]+' '+BUDGET_LABELS[btype];
  var val = prompt(label+' 예산 금액을 입력해 주세요 (숫자만)', cur||'');
  if(val===null) return;
  var num = parseInt(val.replace(/[^0-9]/g,''));
  if(isNaN(num)||num<0){ toast('올바른 숫자를 입력해 주세요','error'); return; }
  d.budgets[key] = num;
  saveLocal(); saveFirebase();
  toast(label+' 예산이 '+numberFmt(num)+'원으로 저장됐습니다','success');
  renderTxnHistory();
}

function openTxnModal(editId){
  var d = getTxnData();
  var rec = editId ? (d.records||[]).find(function(r){return r.id===editId;}) : null;
  document.getElementById('txnModalTitle').textContent = rec ? '내역 수정' : '내역 등록';
  document.getElementById('txn_id').value = rec ? rec.id : '';
  document.getElementById('txn_date').value = rec ? rec.date : tod();
  document.getElementById('txn_org').value = rec ? rec.org : curTxnOrg;
  document.getElementById('txn_btype').value = rec ? rec.budgetType : curTxnBudgetType;
  document.getElementById('txn_title').value = rec ? rec.title : '';
  document.getElementById('txn_docno').value = rec ? rec.docNo : '';
  document.getElementById('txn_amount').value = rec ? rec.amount : '';
  document.getElementById('txn_vendor').value = rec ? rec.vendor : '';
  // 문서종류 드롭다운 채우기
  renderTxnDocTypeSelect(rec ? rec.docType : '');
  openModal('txnModal');
}

function renderTxnDocTypeSelect(selected){
  var d = getTxnData();
  var types = d.docTypes||['공사사유서','단순작업의뢰서','물품청구','내부결재'];
  var sel = document.getElementById('txn_doctype');
  if(!sel) return;
  sel.innerHTML = types.map(function(t){
    return '<option value="'+t+'"'+(t===selected?' selected':'')+'>'+t+'</option>';
  }).join('');
}

function saveTxnRecord(){
  var id = document.getElementById('txn_id').value;
  var date = document.getElementById('txn_date').value;
  var org = document.getElementById('txn_org').value;
  var btype = document.getElementById('txn_btype').value;
  var docType = document.getElementById('txn_doctype').value;
  var title = document.getElementById('txn_title').value.trim();
  var docNo = document.getElementById('txn_docno').value.trim();
  var amountRaw = document.getElementById('txn_amount').value.replace(/[^0-9]/g,'');
  var amount = parseInt(amountRaw)||0;
  var vendor = document.getElementById('txn_vendor').value.trim();
  if(!date||!title){ toast('일자와 건명은 필수입니다','error'); return; }
  var d = getTxnData();
  if(id){
    var r = d.records.find(function(x){return x.id===id;});
    if(r) Object.assign(r,{date,org,budgetType:btype,docType,title,docNo,amount,vendor,updatedAt:tod()});
  } else {
    d.records.push({id:uid(),date,org,budgetType:btype,docType,title,docNo,amount,vendor,createdAt:tod(),by:getW()});
  }
  saveLocal(); saveFirebase();
  closeModal('txnModal');
  renderTxnHistory();
  toast('저장됐습니다','success');
}

function deleteTxnRecord(id){
  if(!confirm('삭제하시겠습니까?')) return;
  var d = getTxnData();
  d.records = d.records.filter(function(r){return r.id!==id;});
  saveLocal(); saveFirebase();
  renderTxnHistory();
  toast('삭제됐습니다');
}

// 문서종류 관리 (설정에서)
function addTxnDocType(){
  var inp = document.getElementById('txnDocTypeInput');
  if(!inp) return;
  var val = inp.value.trim();
  if(!val){ toast('종류명을 입력해 주세요','error'); return; }
  var d = getTxnData();
  if(!d.docTypes) d.docTypes=[];
  if(d.docTypes.includes(val)){ toast('이미 있는 종류입니다','error'); return; }
  d.docTypes.push(val);
  inp.value='';
  saveLocal(); saveFirebase();
  renderTxnDocTypeManager();
  toast(val+' 추가됐습니다','success');
}

function removeTxnDocType(val){
  if(!confirm('"'+val+'" 을 삭제하시겠습니까?')) return;
  var d = getTxnData();
  d.docTypes = d.docTypes.filter(function(t){return t!==val;});
  saveLocal(); saveFirebase();
  renderTxnDocTypeManager();
  toast('삭제됐습니다');
}

function renderTxnDocTypeManager(){
  var el = document.getElementById('txnDocTypeList');
  if(!el) return;
  var d = getTxnData();
  var types = d.docTypes||[];
  el.innerHTML = types.map(function(t){
    return '<span style="display:inline-flex;align-items:center;gap:4px;background:var(--surface2);border-radius:20px;padding:3px 10px;font-size:12px;margin:2px">'
      +t+'<button onclick="removeTxnDocType(\''+t+'\')" style="border:none;background:none;cursor:pointer;color:var(--text3);font-size:14px;line-height:1;padding:0">×</button></span>';
  }).join('');
}

// ── 엑셀 다운로드 ──
function downloadTxnExcel(fy){
  var d = getTxnData();
  var r = getFYRange(fy);
  var allRecs = (d.records||[]).filter(function(rec){return rec.date>=r.start && rec.date<=r.end;});

  // SheetJS 로드
  if(typeof XLSX === 'undefined'){
    var s=document.createElement('script');
    s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload=function(){ buildTxnExcel(fy, allRecs, d.budgets); };
    document.head.appendChild(s);
  } else {
    buildTxnExcel(fy, allRecs, d.budgets);
  }
}

function buildTxnExcel(fy, allRecs, budgets){
  var wb = XLSX.utils.book_new();
  var orgs = [{key:'hospital',label:'병원'},{key:'univ',label:'대학'},{key:'dormitory',label:'원의학사'}];
  var btypes = [{key:'repair',label:'수선비'},{key:'supply',label:'소모품비'}];

  // 시트1: 병원
  // 시트2: 대학 (대학 + 원의학사)
  var sheetDefs = [
    {sheetName:'병원', orgs:['hospital']},
    {sheetName:'대학', orgs:['univ','dormitory']}
  ];

  sheetDefs.forEach(function(def){
    var rows = [];
    def.orgs.forEach(function(orgKey){
      var orgLabel = orgKey==='hospital'?'병원':orgKey==='univ'?'의과대학':'원의학사';
      btypes.forEach(function(bt){
        var recs = allRecs.filter(function(r){return r.org===orgKey&&r.budgetType===bt.key;})
          .sort(function(a,b){return a.date.localeCompare(b.date);});
        var budget = budgets[getBudgetKey(fy,bt.key,orgKey)]||0;
        var used = recs.reduce(function(s,r){return s+(r.amount||0);},0);

        // 제목 행
        rows.push(['■ '+orgLabel+' 소방시설 '+bt.label+' 사용액']);
        rows.push(['일자','문서 종류','건 명','문서 번호','세금계산서 금액','업체명','','총 예산']);
        recs.forEach(function(rec, i){
          rows.push([
            rec.date, rec.docType, rec.title, rec.docNo,
            rec.amount, rec.vendor, '',
            i===0 ? budget : ''
          ]);
        });
        rows.push(['','','계','',used]);
        rows.push(['','','최종 예산 잔액','',budget-used]);
        rows.push([]);
      });
    });
    var ws = XLSX.utils.aoa_to_sheet(rows);
    // 열 너비 설정
    ws['!cols'] = [{wch:14},{wch:14},{wch:50},{wch:20},{wch:16},{wch:16},{wch:4},{wch:16}];
    XLSX.utils.book_append_sheet(wb, ws, def.sheetName);
  });

  XLSX.writeFile(wb, fy+'년도_소방시설_예산사용내역.xlsx');
  toast('엑셀 다운로드 완료','success');
}


// ── 페이지 메모 (자체점검 / 종합관 / 서미감관) ──
var curPageNoteKey = '';
function purgeExpiredPageNotes(){
  if(!db.pageNotes) return false;
  var t = tod(), before = db.pageNotes.length;
  db.pageNotes = db.pageNotes.filter(function(n){ return !(n.expiry && n.expiry < t); });
  return db.pageNotes.length !== before;
}
function escNote(v){
  return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function renderPageNotes(pageKey){
  if(purgeExpiredPageNotes()) saveLocal();
  var notes = (db.pageNotes||[]).filter(function(n){ return n.page===pageKey; });
  var h = '<div style="background:var(--surface2);border-radius:var(--radius);padding:14px;margin:14px 16px">';
  h += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">';
  h += '<span style="font-size:13px;font-weight:700;color:var(--accent)">📌 메모</span>';
  h += '<span style="font-size:11px;color:var(--text3);flex:1">계속 표시하거나, 날짜를 지정하면 그 날짜 이후 자동 삭제돼요</span>';
  h += '<button class="btn btn-sm btn-primary" onclick="openPageNoteModal(\''+pageKey+'\')" style="font-size:11px;padding:3px 10px">+ 메모 추가</button>';
  h += '</div>';
  if(notes.length===0){
    h += '<div style="text-align:center;color:var(--text3);font-size:13px;padding:12px 0">메모가 없습니다</div>';
  } else {
    pinSort(notes.slice().reverse()).forEach(function(n){
      h += '<div style="background:var(--surface);border-radius:var(--radius-sm);padding:10px 12px;margin-bottom:8px;border-left:3px solid var(--primary);'+pinTint(n.pinned)+'">';
      h += '<div style="display:flex;align-items:flex-start;gap:8px">';
      h += '<div style="flex:1;font-size:13px;color:var(--text);white-space:pre-line;line-height:1.5">'+escNote(n.content)+'</div>';
      h += pinBtn('pageNotes',n.id,n.pinned);
      h += '<button class="btn btn-sm btn-danger" onclick="deletePageNote(\''+n.id+'\',\''+pageKey+'\')" style="font-size:11px;padding:2px 7px;flex-shrink:0">삭제</button>';
      h += '</div>';
      h += '<div style="font-size:11px;color:var(--text3);margin-top:4px">'+escNote(n.date)+' · '+(n.expiry?('⏳ '+escNote(n.expiry)+' 까지 표시'):'♾️ 계속 표시')+(n.by?' · '+escNote(n.by):'')+'</div>';
      h += '</div>';
    });
  }
  h += '</div>';
  return h;
}
function openPageNoteModal(pageKey){
  curPageNoteKey = pageKey;
  document.getElementById('pageNoteContent').value = '';
  document.getElementById('pageNoteExpiry').value = '';
  setPageNoteMode('forever');
  openModal('pageNoteModal');
}
function setPageNoteMode(mode){
  document.getElementById('pageNoteMode').value = mode;
  document.getElementById('pageNoteExpiryWrap').style.display = (mode==='expiry') ? 'block' : 'none';
  var a = document.getElementById('pageNote_forever_btn'), b = document.getElementById('pageNote_expiry_btn');
  if(a) a.className = 'btn btn-sm' + (mode==='forever' ? ' btn-primary' : '');
  if(b) b.className = 'btn btn-sm' + (mode==='expiry' ? ' btn-primary' : '');
}
function rerenderPageByKey(pageKey){
  if(pageKey==='selfcheck') renderSelfCheck(); else renderBuilding(pageKey);
}
function savePageNote(){
  var content = (document.getElementById('pageNoteContent').value||'').trim();
  var mode = document.getElementById('pageNoteMode').value;
  var expiry = document.getElementById('pageNoteExpiry').value;
  if(!content){ toast('메모 내용을 입력해주세요','error'); return; }
  if(mode==='expiry'){
    if(!expiry){ toast('만료일을 선택해주세요','error'); return; }
    if(expiry < tod()){ toast('만료일이 오늘보다 이전이에요','error'); return; }
  }
  if(!db.pageNotes) db.pageNotes = [];
  db.pageNotes.push({ id: uid(), page: curPageNoteKey, content: content, date: tod(), expiry: mode==='expiry' ? expiry : '', by: getW() });
  saveLocal();
  closeModal('pageNoteModal');
  rerenderPageByKey(curPageNoteKey);
  toast('메모가 등록됐습니다','success');
}
function deletePageNote(noteId, pageKey){
  if(!confirm('이 메모를 삭제할까요?')) return;
  db.pageNotes = (db.pageNotes||[]).filter(function(n){ return n.id !== noteId; });
  saveLocal();
  rerenderPageByKey(pageKey);
  toast('삭제됐습니다');
}


// ── 📌 상단 고정 (팀 전체 공유) ──
function pinSort(list){
  // 고정된 것을 위로, 각 그룹 안에서는 기존 순서 유지
  return list.filter(function(x){return x.pinned;}).concat(list.filter(function(x){return !x.pinned;}));
}
function pinBtn(kind,id,pinned){
  var st = pinned
    ? 'background:var(--amber);color:#fff;border-color:var(--amber);font-weight:700'
    : 'background:transparent;color:var(--text3);border-color:var(--border2)';
  return '<button class="btn btn-xs" onclick="togglePin(\''+kind+'\',\''+id+'\')" title="'+(pinned?'고정 해제':'상단 고정')+'" style="font-size:11px;padding:2px 7px;'+st+'">📌'+(pinned?' 고정됨':'')+'</button>';
}
function pinTint(pinned){
  return pinned ? 'outline:2px solid var(--amber);outline-offset:-2px;' : '';
}
function togglePin(kind,id){
  var arr = kind==='memos' ? db.memos : kind==='todos' ? db.todos : kind==='pageNotes' ? db.pageNotes : kind==='ffNotes' ? db.ffNotes : null;
  var it = (arr||[]).find(function(x){return x.id===id;});
  if(!it) return;
  it.pinned = !it.pinned;
  saveLocal();
  if(kind==='memos') renderMemo();
  else if(kind==='todos') renderTodo();
  else if(kind==='pageNotes') rerenderPageByKey(it.page);
  else if(kind==='ffNotes') renderFirefighter();
  toast(it.pinned?'상단에 고정했어요':'고정을 해제했어요');
}
