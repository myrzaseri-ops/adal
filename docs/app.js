
const $=s=>document.querySelector(s);
const view=$("#view"),crumb=$("#crumbTitle"),toast=$("#toast");
const API_BASE="https://adal-3767.onrender.com";
let currentUser=null;
let authToken="";
try{authToken=localStorage.getItem("adal_auth_token")||""}catch{}
async function api(path,options={}){
 const headers={"Content-Type":"application/json",...(options.headers||{})};
 if(authToken)headers.Authorization="Bearer "+authToken;
 const response=await fetch(API_BASE+path,{...options,headers});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"Сервермен байланыс болмады.");
 return data;
}
function setSession(token,user){
 authToken=token;currentUser=user;
 try{localStorage.setItem("adal_auth_token",token)}catch{}
 updateAuthUI();render();
}
function clearSession(){
 authToken="";currentUser=null;
 try{localStorage.removeItem("adal_auth_token")}catch{}
 updateAuthUI();render();
}
function updateAuthUI(){
 const area=$("#authArea");
 if(!area)return;
 area.innerHTML=currentUser
  ? '<span class="account-name">'+esc(currentUser.name)+'</span><button class="auth-button ghost" id="logoutBtn">Шығу</button>'
  : '<button class="auth-button" id="loginBtn">Кіру / Тіркелу</button>';
 $("#logoutBtn")?.addEventListener("click",clearSession);
 $("#loginBtn")?.addEventListener("click",()=>openAuth("login"));
 const mini=document.querySelector(".mini-user");
 if(mini)mini.innerHTML='<div class="avatar">'+(currentUser?esc(currentUser.name.slice(0,1).toUpperCase()):'A')+'</div><div><b>'+esc(currentUser?currentUser.name:"Қонақ")+'</b><small>'+(currentUser?(currentUser.role==="teacher"?"Мұғалім":"Оқушы"):"Жүйеге кірмеген")+'</small></div>';
}
function openAuth(mode="login"){
 const modal=$("#authModal");if(!modal)return;
 modal.hidden=false;$("#authTitle").textContent=mode==="register"?"ADAL жүйесінде тіркелу":"Аккаунтқа кіру";
 $("#authSubmit").textContent=mode==="register"?"Тіркелу":"Кіру";
 $("#authFullNameWrap").hidden=mode!=="register";$("#authFullName").required=mode==="register";
 $("#authSwitch").textContent=mode==="register"?"Аккаунтым бар — кіру":"Аккаунтым жоқ — тіркелу";
 $("#authForm").dataset.mode=mode;$("#authError").textContent="";$("#authForm").hidden=false;$("#authSwitch").hidden=false;$("#teacherSetupToggle").hidden=false;$("#teacherSetupForm").hidden=true;
}
function closeAuth(){$("#authModal").hidden=true}
async function restoreSession(){
 if(!authToken){updateAuthUI();return}
 try{const result=await api("/api/auth/me");currentUser=result.user;updateAuthUI();render()}
 catch{try{localStorage.removeItem("adal_auth_token")}catch{}authToken="";currentUser=null;updateAuthUI();render()}
}
const esc=s=>String(s??"").replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
const names={home:"Басты бет",tasks:"Тапсырмалар",submissions:"Менің жұмыстарым",assessment:"Әділ бағалау",teacher:"Тексеру панелі",profile:"Профиль",guide:"Жүйе туралы"};
const languages=["Python","C","C++","Java","JavaScript","C#","HTML","CSS","TypeScript"];
function notify(t){toast.textContent=t;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2200)}
function head(t,s){return '<div class="page-head"><div><div class="eyebrow">ADAL · ӘДІЛ БАҒАЛАУ</div><h1>'+t+'</h1><p>'+s+'</p></div></div>'}
function home(){
 const who=currentUser?'Қош келдіңіз, '+esc(currentUser.name):'Бағдарламалау білімін дәлелмен бағалау';
 const role=currentUser?(currentUser.role==="teacher"?"МҰҒАЛІМ КАБИНЕТІ":"ОҚУШЫ КАБИНЕТІ"):"АШЫҚ ТАНЫСТЫРЫЛЫМ";
 return '<section class="welcome adal-hero"><div class="welcome-copy"><div class="eyebrow">'+role+' · ADAL</div><h1>'+who+'</h1><p>Кодтың жауабын ғана емес, оны кім және қалай түсініп жазғанын бағалаймыз.</p><div class="hero-actions"><a class="btn-lime" href="#tasks">Тапсырмалар орталығы →</a>'+(currentUser?'<a class="hero-link" href="'+(currentUser.role==="teacher"?"#teacher":"#submissions")+'">'+(currentUser.role==="teacher"?"Жұмыстарды тексеру":"Менің жұмыстарым")+'</a>':'<button class="btn-outline hero-login" id="homeLogin">Кіру / Тіркелу</button>')+'</div></div><div class="welcome-art"><div class="art-top"><span>ADAL / REVIEW</span><span>✦</span></div><div class="art-bars"><span></span><span></span><span></span><span></span><span></span></div><div class="art-foot">ДӘЛЕЛ · ТҮСІНІК · ӘДІЛ БАҒА</div></div></section>'+
 '<div class="home-section-title"><div><div class="eyebrow">ЖҮЙЕ ҚАЛАЙ ЖҰМЫС ІСТЕЙДІ</div><h2>Бір код — бірнеше дәлел</h2><p>Жүйе AI қолдануды кінә ретінде емес, тексеруді қажет ететін контекст ретінде қарайды.</p></div></div>'+
 '<div class="proof-grid"><article class="proof-card"><span>01</span><h3>Кодтың дұрыстығы</h3><p>Тапсырма шартына сәйкестік, алгоритм қадамдары және тексерілетін нәтиже.</p><small>30% · ұсынылатын салмақ</small></article><article class="proof-card"><span>02</span><h3>Түсіну деңгейі</h3><p>Оқушы өз кодындағы айнымалыны, шартты, циклді және функцияны түсіндіреді.</p><small>25% · ұсынылатын салмақ</small></article><article class="proof-card"><span>03</span><h3>Авторлық үлес</h3><p>Жұмыс барысы, бастапқы нұсқалар, AI қолдану туралы ашық мәлімдеме.</p><small>20% · ұсынылатын салмақ</small></article><article class="proof-card"><span>04</span><h3>Бейімдеу қабілеті</h3><p>Шағын өзгеріс енгізу, қатені түзету және жаңа шартқа бейімдеу.</p><small>15% · ұсынылатын салмақ</small></article></div>'+
 '<div class="home-lower"><section class="panel"><div class="panel-head"><h3>ADAL бағалау қағидасы</h3><span class="tag done">Адам шешімі маңызды</span></div><p>AI көмегін пайдалану өздігінен академиялық адалдықты бұзу емес. Оқушы құралды қалай пайдаланғанын көрсетіп, шешімін түсіндіре алса, бұл дерек бағалауда ескеріледі.</p><p class="muted">AI детекторының пайызы дәлел болып саналмайды. Ұқсастық та автоматты түрде көшіруді білдірмейді: ортақ үлгі, тапсырма шарты және стандартты шешімдер болуы мүмкін.</p></section><section class="panel"><div class="panel-head"><h3>Қолдау көрсетілетін тілдер</h3><span class="tag">9 бағыт</span></div><div class="language-chips"><span>Python</span><span>C</span><span>C++</span><span>Java</span><span>JavaScript</span><span>C#</span><span>HTML</span><span>CSS</span><span>TypeScript</span></div><a class="text-link" href="#tasks">Тапсырмаларға өту →</a></section></div>'+
 '<section class="integrity-note"><b>Техникалық ашықтық</b><p>Бұл нұсқада кодты қауіпсіз серверлік орындау, нақты репозиторий тарихын жинау және автоматты плагиат/AI детекторы толық іске қосылған деп көрсетілмейді. Жүйе тек қолда бар нақты деректерді көрсетеді; дәлел жоқ жерде қорытынды жасамайды.</p></section>';
}
const taskLibrary={
Python:[["Айнымалылар және есептеу","Екі санды енгізіп, қосындысы мен көбейтіндісін шығар.","Базалық"],["Жұп және тақ сандар","1-ден N-ге дейінгі жұп және тақ сандар санын есепте.","Базалық"],["Баға есептеу","Оқушының 5 бағасының орташа мәнін есептеп, деңгейін анықта.","Орташа"],["Санды кері жазу","Бүтін санның цифрларын кері ретпен шығар.","Орташа"],["Қайталанатын элементтер","Тізімдегі қайталанатын элементтерді анықта.","Күрделі"],["Сөз жиілігі","Мәтіндегі әр сөздің кездесу санын сөздік арқылы есепте.","Күрделі"],["Функция құру","Екі санның үлкенін қайтаратын функция жаз.","Базалық"],["Файлмен жұмыс","Мәтіндік файлдан сандарды оқып, қосындысын тап.","Күрделі"]],
C:[["Айнымалы және printf","Екі бүтін санның қосындысын экранға шығар.","Базалық"],["Шартты оператор","Санның оң, теріс немесе нөл екенін анықта.","Базалық"],["Цикл","1-ден N-ге дейінгі сандар қосындысын есепте.","Орташа"],["Массив","10 элементтің ең үлкенін тап.","Орташа"],["Функция","Екі санның максимумын қайтаратын функция жаз.","Орташа"],["Көрсеткіш","Массив элементтерін көрсеткіш арқылы аралап шық.","Күрделі"],["Жолдар","Жолдағы дауысты әріптер санын есепте.","Күрделі"],["Файл","Файлға бірнеше сан жазып, қайта оқы.","Күрделі"]],
"C++":[["Екі санның қосындысы","Екі бүтін санды қосып, нәтижесін шығар.","Базалық"],["Санның дәрежесі","Цикл көмегімен a санының n дәрежесін есепте.","Базалық"],["Вектор","Вектордағы жұп сандарды сана.","Орташа"],["Сұрыптау","Массивті өсу ретімен сұрыпта.","Орташа"],["Класс құру","Student класын құрып, аты мен бағасын сақта.","Орташа"],["Мұрагерлік","Person класынан Student класын шығар.","Күрделі"],["STL map","Сөздер жиілігін map арқылы есепте.","Күрделі"],["Файл","Объектілер тізімін файлға сақта.","Күрделі"]],
"C#":[["Консольдік есеп","Екі санның қосындысы мен айырмасын шығар.","Базалық"],["Шарт","Жасты тексеріп, санатқа бөл.","Базалық"],["Цикл және массив","Массивтің орташа мәнін есепте.","Орташа"],["Әдіс жазу","Санның жай сан екенін тексеретін әдіс құр.","Орташа"],["Класс және объект","Book класын және бірнеше объект жаса.","Орташа"],["Мұрагерлік","Employee және Manager кластарын құр.","Күрделі"],["LINQ","Бағалар тізімінен 80-нен жоғары мәндерді таңда.","Күрделі"],["Файл","Оқушылар тізімін файлға жазып, қайта оқы.","Күрделі"]],
Java:[["Алғашқы есеп","Екі санның көбейтіндісін есепте.","Базалық"],["Шартты оператор","Жылдың кібісе жыл екенін анықта.","Базалық"],["Массив","Массивтен ең кіші элементті тап.","Орташа"],["Әдіс","Санды факториалын есептейтін әдіс жаз.","Орташа"],["Класс","Student класын құрып, орташа балын есепте.","Орташа"],["Мұрагерлік","Animal және Dog кластарын жаса.","Күрделі"],["ArrayList","Тізімнен қайталанатын элементтерді алып таста.","Күрделі"],["Файл","Мәтіндік файлдан жолдарды оқы.","Күрделі"]],
HTML:[["Профиль беті","Аты, сыныбы, суреті және қызығушылықтары бар профиль жаса.","Базалық"],["Кесте","Сабақ кестесін caption, thead және tbody қолданып құр.","Базалық"],["Форма","Тіркелу формасын label және required арқылы жаса.","Орташа"],["Семантикалық бет","header, nav, main, section, footer қолданып бет құр.","Орташа"],["Портфолио","Бірнеше бөлімнен тұратын жеке портфолио бет жаса.","Күрделі"],["Қолжетімділік","Суреттерге alt, формаларға label қосып, құрылымды түзет.","Күрделі"]],
CSS:[["Түс және қаріп","Карточкаға фон, түс, қаріп және шекара бер.","Базалық"],["Box model","Ені, padding, margin және border қолданып блок жаса.","Базалық"],["Flexbox","Үш карточканы бір қатарға орналастыр.","Орташа"],["Grid","Галереяны үш бағанды CSS Grid арқылы құр.","Орташа"],["Адаптивті бет","Экран 600px-ден кіші болғанда бір бағанға ауыссын.","Күрделі"],["Анимация","Батырмаға hover және transition әсерін қос.","Күрделі"]],
JavaScript:[["Айнымалылар","Екі санның қосындысын есептеп console-ға шығар.","Базалық"],["Шарт","Санның оң не теріс екенін анықта.","Базалық"],["Массив","Массивтегі ең үлкен санды тап.","Орташа"],["Функция","Мәтінді кері қайтаратын функция жаз.","Орташа"],["DOM","Батырма басылғанда мәтінді өзгерт.","Орташа"],["Оқиғалар","Формадағы бос өрістерді тексер.","Күрделі"],["LocalStorage","Тапсырмалар тізімін браузерде сақта.","Күрделі"],["Fetch","JSON дерегін алып, тізім ретінде көрсет.","Күрделі"]],
TypeScript:[["Негізгі типтер","string, number және boolean айнымалыларын сипатта.","Базалық"],["Типтелген функция","Екі санды қабылдап, қосындысын қайтаратын функция жаз.","Базалық"],["Interface","Student интерфейсін және объект жаса.","Орташа"],["Union типі","ID мәнін string немесе number ретінде сипатта.","Орташа"],["Generic функция","Кез келген типтегі мәнді қайтаратын функция жаз.","Күрделі"],["Класс","Қасиеттері мен әдісі бар Product класын құр.","Күрделі"],["Type narrowing","typeof арқылы типті тексеріп, дұрыс амал орында.","Күрделі"]]
};
const starterCode={Python:"a = 12\nb = 8\nprint(a + b)",C:"#include <stdio.h>\nint main(void) {\n int a=12, b=8;\n printf(\"%d\\n\", a+b);\n return 0;\n}", "C++":"#include <iostream>\nusing namespace std;\nint main(){ int a=12,b=8; cout << a+b; return 0; }","C#":"int a = 12, b = 8;\nConsole.WriteLine(a + b);",Java:"public class Main { public static void main(String[] args) { int a=12, b=8; System.out.println(a+b); } }",HTML:"<main>\n  <h1>Менің парақшам</h1>\n  <p>ADAL оқушысы</p>\n</main>",CSS:".card {\n  padding: 20px;\n  border-radius: 12px;\n  background: #eaf4ef;\n}",JavaScript:"const a = 12;\nconst b = 8;\nconsole.log(a + b);",TypeScript:"const a: number = 12;\nconst b: number = 8;\nconsole.log(a + b);"};
function getLang(){try{return localStorage.getItem("adal_task_lang")||"Python"}catch{return "Python"}}
function getIndex(){try{return Number(localStorage.getItem("adal_task_index")||0)}catch{return 0}}
function tasks(){
 const lang=getLang(),bank=taskLibrary[lang]||[],idx=Math.min(getIndex(),Math.max(0,bank.length-1)),task=bank[idx]||null;
 const total=Object.values(taskLibrary).reduce((n,a)=>n+a.length,0);
 return head("Тапсырмалар","9 бағдарламалау бағыты бойынша "+total+" практикалық тапсырма. Тілді, деңгейді және есепті таңда.")+
 '<div class="task-toolbar"><label>Бағдарламалау тілі<select id="taskLang" class="field">'+languages.map(x=>'<option '+(x===lang?'selected':'')+'>'+x+'</option>').join("")+'</select></label>'+
 '<label>Тапсырма<select id="taskSelect" class="field">'+bank.map((x,i)=>'<option value="'+i+'" '+(i===idx?'selected':'')+'>'+(i+1)+'. '+esc(x[0])+'</option>').join("")+'</select></label>'+
 '<div class="task-total"><b>'+total+'</b><small>барлық тапсырма</small></div></div>'+
 (task?'<div class="task-detail"><div class="task-detail-head"><div><div class="eyebrow">'+lang.toUpperCase()+' · ПРАКТИКАЛЫҚ ЖҰМЫС</div><h2>'+esc(task[0])+'</h2></div><span class="tag">'+task[2]+'</span></div><h3>Тапсырма шарты</h3><p>'+esc(task[1])+'</p><div class="answer-area"><label for="taskCode">Шешім коды немесе жұмысың</label><textarea id="taskCode" class="editor"></textarea><div class="run-controls"><label for="taskStdin">Кіріс деректері (stdin)<textarea id="taskStdin" class="field explain" placeholder="Мысалы: 5 10"></textarea></label><label for="taskExpected">Күтілетін нәтиже (міндетті емес)<textarea id="taskExpected" class="field explain" placeholder="Дұрыс нәтиже осында"></textarea></label><label class="run-consent"><input type="checkbox" id="runConsent"> Компиляция кезінде кодым Wandbox сыртқы сервисіне жіберілетініне келісемін.</label><div class="run-actions"><button type="button" class="btn-green" id="runTask">▶ Кодты орындау</button><span class="muted">HTML/CSS алдын ала көрінісі браузерде жергілікті ашылады.</span></div><div id="taskRunResult" class="task-run-result">Код орындалмаған.</div></div><div class="code-audit"><div class="code-audit-head"><div><b>Код құрылымын алдын ала талдау</b><small>Бұл — орындалудан бөлек құрылымдық шолу; нақты нәтиже жоғарыдағы орындау панелінде көрсетіледі.</small></div><button type="button" class="btn-outline" id="analyzeCode">Талдау</button></div><div id="codeAuditResult" class="code-audit-result">Кодты жазып болған соң «Талдау» батырмасын бас.</div></div><label for="taskSteps">Шешу жолыңды түсіндір</label><textarea id="taskSteps" class="field explain" placeholder="Қандай қадамдармен орындадың?"></textarea><label for="taskExplain">Кодтың негізгі бөлігін түсіндір</label><textarea id="taskExplain" class="field explain" placeholder="Қандай операторлар мен тәсілдерді қолдандың?"></textarea><div class="integrity-form"><label for="aiUse">AI құралын қолдандың ба?</label><select id="aiUse" class="field"><option value="no">Жоқ, өзім орындадым</option><option value="idea">Иә, идея/түсіндіру алу үшін</option><option value="debug">Иә, қатені түсіну/түзету үшін</option><option value="code">Иә, код ұсынды немесе құрды</option><option value="other">Басқа көмек түрі</option></select><label for="aiDetails">Қолданған болсаң, қалай пайдаланғаныңды жаз</label><textarea id="aiDetails" class="field explain" placeholder="Қай бөлігіне көмек алдың? Нені өзің тексеріп, өзгерттің?"></textarea></div><div class="defense-question-box"><h3>Кодты түсінуіңді тексеру</h3><ol id="taskDefenseQuestions"><li>Бұл код қандай есепті шешеді?</li><li>Негізгі айнымалылардың қызметін түсіндір.</li><li>Кодтағы бір шартты өзгертсең, нәтиже қалай өзгереді?</li><li>Шешімнің бір балама тәсілін ата.</li><li>Кодтың бір бөлігін өзгертіп, жаңа нәтижені болжа.</li></ol><label for="taskDefenseAnswers">Жауаптарың</label><textarea id="taskDefenseAnswers" class="field explain" placeholder="Сұрақтарға ретімен жауап бер..."></textarea></div><div class="task-actions"><button class="btn-outline" id="resetTask">Үлгі кодты қою</button><button class="btn-outline" id="checkTask">Мәтіннің толтырылуын тексеру</button><button class="btn-green" id="submitTask">Жұмысты сақтау</button></div><div class="result-output" id="taskFeedback">Кодты ▶ Кодты орындау батырмасымен тексер. Компиляцияланған тілдерде код сыртқы Wandbox сервисіне жіберіледі.</div><p class="honest-note">Код, орындау нәтижесі, AI қолдану туралы мәлімдеме және қорғау жауаптары ADAL серверіне сақталады. Компиляцияланған код Wandbox сыртқы сервисінде орындалады; құпиясөздер мен жеке деректерді кодқа енгізбе.</p></div></div>':'<div class="panel empty-note">Бұл тілде тапсырма табылмады.</div>');
}
function bindTasks(){
 const lang=$("#taskLang"),select=$("#taskSelect"),code=$("#taskCode"),steps=$("#taskSteps"),explain=$("#taskExplain"),aiUse=$("#aiUse"),aiDetails=$("#aiDetails"),defense=$("#taskDefenseAnswers");
 const setStarter=()=>{code.value=starterCode[lang.value]||""};
 lang.onchange=()=>{localStorage.setItem("adal_task_lang",lang.value);localStorage.setItem("adal_task_index","0");render()};
 select.onchange=()=>{localStorage.setItem("adal_task_index",select.value);render()};
 const bank=taskLibrary[lang.value]||[],task=bank[Number(select.value)]||bank[0],key="adal_draft_"+lang.value+"_"+select.value;
 try{const d=JSON.parse(localStorage.getItem(key)||"null");code.value=d?.code??starterCode[lang.value]??"";steps.value=d?.steps??"";explain.value=d?.explain??"";if(aiUse)aiUse.value=d?.aiUse||"no";if(aiDetails)aiDetails.value=d?.aiDetails||"";if(defense)defense.value=d?.defense||""}catch{setStarter()}
 const updateDefense=()=>{
  const text=code.value, vars=[...new Set([...text.matchAll(/(?:let|const|var|int|double|string|float|bool)\s+([A-Za-z_$][\w$]*)/g)].map(m=>m[1]))];
  const fn=[...text.matchAll(/(?:def|function)\s+([A-Za-z_$][\w$]*)/g)].map(m=>m[1]);
  const hasLoop=/\b(for|while|foreach)\b/.test(text),hasIf=/\b(if|else|switch)\b/.test(text);
  const qs=["«"+(task?.[0]||"Тапсырма")+"» есебін осы код қалай шешеді? Кіріс пен шығысты түсіндір.",vars.length?"«"+vars[0]+"» айнымалысы қандай міндет атқарады?":"Кодтағы негізгі деректер қалай сақталады?",hasLoop?"Цикл қай кезде тоқтайды? Шекаралық мәнде не болады?":"Қайталанатын әрекет бар ма? Оны қалай ұйымдастырдың?",hasIf?"Шарттың бір тармағын өзгертсең, нәтиже қалай өзгереді?":"Кодқа бір тексеру шартын қоссақ, логика қалай өзгереді?",fn.length?"«"+fn[0]+"» функциясына бір параметр қосу керек болса, не өзгертер едің?":"Осы шешімді басқа алгоритммен қалай орындауға болады?"];
  const list=$("#taskDefenseQuestions");if(list)list.innerHTML=qs.map(q=>"<li>"+esc(q)+"</li>").join("");
 };

 updateDefense();
 $("#analyzeCode")?.addEventListener("click",()=>{
  const source=code.value||"",lines=source.split(/\r?\n/),trimmed=lines.map(x=>x.trim()).filter(Boolean);
  const out=[];
  const commentFree=source
   .replace(/\/\*[\s\S]*?\*\//g," ")
   .replace(/(^|\s)\/\/.*$/gm,"$1")
   .replace(/^\s*#.*$/gm," ");
  const counts={
   variables:(commentFree.match(/\b(let|const|var|int|double|float|string|bool|char|auto)\b/g)||[]).length,
   loops:(commentFree.match(/\b(for|while|foreach)\b/g)||[]).length,
   conditions:(commentFree.match(/\b(if|else|switch|case)\b/g)||[]).length,
   functions:(commentFree.match(/\b(function|def|class)\b/g)||[]).length
  };
  const stack=[],pairs={")":"(","]":"[","}":"{"};let mismatch=false;
  for(const ch of commentFree){if("([{".includes(ch))stack.push(ch);else if(")]}".includes(ch)){if(stack.pop()!==pairs[ch]){mismatch=true;break}}}
  if(mismatch||stack.length)out.push("Жақшалар: ашылған және жабылған жақшалар сәйкес келмеуі мүмкін.");
  if(!trimmed.length)out.push("Код бос. Алдымен шешіміңді енгіз.");
  if(trimmed.length>0&&trimmed.length<4)out.push("Код өте қысқа: енгізу, өңдеу және нәтиже шығару қадамдарын қайта тексер.");
  if(counts.loops)out.push("Цикл конструкциялары табылды: "+counts.loops+". Тоқтау шартын және шекаралық мәндерді тексер.");
  if(counts.conditions)out.push("Шартты конструкциялар табылды: "+counts.conditions+". Барлық тармаққа мысал қарастыр.");
  if(counts.functions)out.push("Функция/класс жарияланымдары табылды: "+counts.functions+". Әрқайсысының міндетін түсіндіре ал.");
  if(counts.variables)out.push("Айнымалы жарияланымдары табылды: "+counts.variables+". Атаулары мен бастапқы мәндерін тексер.");
  if(/TODO|FIXME|pass\s*$|NotImplementedError/.test(commentFree))out.push("Аяқталмаған код белгісі (TODO/pass/FIXME) кездесуі мүмкін.");
  if(!/(print\s*\(|console\.log|System\.out|printf\s*\(|cout\s*<<|Console\.Write|<h[1-6]|<main|<body)/i.test(commentFree))out.push("Нәтиже шығару белгісі бірден байқалмайды. Тапсырмаға сай нәтиже бар-жоғын қолмен тексер.");
  const result=$("#codeAuditResult");
  result.innerHTML='<div class="audit-metrics"><span><b>'+lines.length+'</b><small>жол</small></span><span><b>'+counts.variables+'</b><small>айнымалы кілтсөзі</small></span><span><b>'+counts.loops+'</b><small>цикл</small></span><span><b>'+counts.conditions+'</b><small>шарт</small></span></div><ul>'+((out.length?out:["Айқын құрылымдық белгі байқалмады. Бұл код дұрыс дегенді білдірмейді; нәтижені және шеткі жағдайларды міндетті түрде тексер."]).map(x=>'<li>'+esc(x)+'</li>').join(""))+'</ul><p class="audit-disclaimer">Талдау тілді толық парсинг жасамайды, кодты іске қоспайды және AI қолданылғанын анықтамайды.</p>';
 });
 let latestRunResult=null;
 const runButton=$("#runTask"),runPanel=$("#taskRunResult");
 runButton?.addEventListener("click",async()=>{
  const selectedLanguage=lang.value,source=code.value||"",input=$("#taskStdin")?.value||"",expected=$("#taskExpected")?.value||"";
  if(!source.trim()){notify("Алдымен код енгіз");return}
  if(!currentUser){notify("Кодты орындау үшін жүйеге кір");openAuth("login");return}
  if(currentUser.role!=="student"){notify("Кодты орындау оқушы аккаунтына арналған");return}
  runButton.disabled=true;runButton.textContent="Орындалып жатыр…";
  if(runPanel)runPanel.textContent="Код орындалып жатыр. Күте тұр…";
  try{
   if(selectedLanguage==="HTML"||selectedLanguage==="CSS"){
    const frame=document.createElement("iframe");frame.className="code-preview-frame";frame.setAttribute("sandbox","allow-scripts");frame.title="Кодтың қауіпсіз алдын ала көрінісі";
    const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; connect-src \'none\'; font-src data:;">';
    const html=selectedLanguage==="HTML"?policy+source:'<!doctype html><html><head><meta charset="utf-8">'+policy+'<style>'+source.replace(/<\/style/gi,'<\\/style')+'</style></head><body><main><h2>ADAL алдын ала көрінісі</h2><p>CSS стильдерін осы бетте тексер.</p><button>Үлгі батырма</button></main></body></html>';
    latestRunResult={preview:true,language:selectedLanguage,executedAt:new Date().toISOString()};
    runPanel.replaceChildren();const title=document.createElement("p");title.textContent="Жергілікті алдын ала көрініс — код сыртқы сервиске жіберілген жоқ.";runPanel.append(title,frame);frame.srcdoc=html;
   }else{
    if(!$("#runConsent")?.checked)throw new Error("Компиляциялау үшін кодты Wandbox сервисіне жіберуге келісу қажет.");
    const result=await api("/api/adal/execute",{method:"POST",body:JSON.stringify({language:selectedLanguage,code:source,stdin:input,consent:true})});
    const normalize=v=>String(v??"").replace(/\\r\\n/g,"\\n").trim();
    const passed=expected.trim()?normalize(result.stdout)===normalize(expected):null;
    latestRunResult={provider:"Wandbox",language:result.language,compiler:result.compiler,version:result.version,exitCode:result.exitCode,stdout:result.stdout,stderr:result.stderr,compileOutput:result.compileOutput,compileError:result.compileError,signal:result.signal,expected:expected.trim(),passed,executedAt:new Date().toISOString()};
    const compileText=[result.compileError,result.compileOutput].filter(Boolean).join("\\n");
    const outputText=[result.stdout,result.stderr].filter(Boolean).join("\\n")||"Бағдарлама мәтіндік нәтиже шығармады.";
    runPanel.innerHTML='<div class="run-status '+(passed===true?"is-pass":passed===false?"is-fail":"")+'"><b>'+(passed===true?"Күтілетін нәтижемен сәйкес":passed===false?"Күтілетін нәтижемен сәйкес емес":(String(result.exitCode)==="0"?"Орындалды":"Орындау қатесі"))+'</b><small>'+esc(result.language+" · "+result.version+" · exit code: "+result.exitCode)+'</small></div>'+(compileText?'<h4>Компиляция хабарламасы</h4><pre>'+esc(compileText)+'</pre>':'')+'<h4>Бағдарлама нәтижесі</h4><pre>'+esc(outputText)+'</pre>'+(expected.trim()?'<p class="muted">Күтілетін нәтиже: '+esc(expected)+'</p>':'<p class="muted">Күтілетін нәтиже енгізілмеді — автоматты сәйкестік салыстыру жасалған жоқ.</p>')+'<p class="honest-note">Бұл нәтиже бір рет орындалған тестке жатады. Толық жасырын тесттер мен баға қоюды алмастырмайды.</p>';
   }
  }catch(error){latestRunResult={error:error.message,language:selectedLanguage,executedAt:new Date().toISOString()};if(runPanel)runPanel.textContent=error.message}
  finally{runButton.disabled=false;runButton.textContent="▶ Кодты орындау"}
 });
 let versionTimer=0;
 const invalidateRun=()=>{latestRunResult=null;if(runPanel)runPanel.textContent="Код немесе кіріс деректері өзгертілді — нәтижені қайта орында.";};
 $("#taskStdin")?.addEventListener("input",invalidateRun);$("#taskExpected")?.addEventListener("input",invalidateRun);
 code.addEventListener("input",()=>{invalidateRun();updateDefense();clearTimeout(versionTimer);versionTimer=setTimeout(()=>{try{const hist=JSON.parse(localStorage.getItem("adal_code_history_"+key)||"[]");if(!hist.length||hist[hist.length-1].code!==code.value){hist.push({code:code.value,date:new Date().toLocaleString("kk-KZ")});localStorage.setItem("adal_code_history_"+key,JSON.stringify(hist.slice(-20)))}}catch{}},500)});
 $("#resetTask").onclick=()=>{setStarter();steps.value="";explain.value="";if(aiUse)aiUse.value="no";if(aiDetails)aiDetails.value="";if(defense)defense.value="";notify("Үлгі код қойылды")};
 $("#checkTask").onclick=()=>{$("#taskFeedback").textContent=code.value.trim().length>8?"Код мәтіні енгізілген. Бұл орындалу немесе дұрыстық тексерісі емес.":"Код мәтіні тым қысқа немесе бос."};
 $("#submitTask").onclick=async()=>{
  if(!code.value.trim()||!steps.value.trim()||!explain.value.trim()||!defense?.value.trim()){notify("Кодты, түсіндірмені және қорғау жауаптарын толтыр");return} if(!currentUser){notify("Жұмысты серверге жіберу үшін алдымен кіріңіз");openAuth("login");return}
  try{const hist=JSON.parse(localStorage.getItem("adal_code_history_"+key)||"[]");if(!hist.length||hist[hist.length-1].code!==code.value){hist.push({code:code.value,date:new Date().toLocaleString("kk-KZ")});localStorage.setItem("adal_code_history_"+key,JSON.stringify(hist.slice(-20)))}}catch{}
  const item={id:lang.value+"-"+select.value,lang:lang.value,title:task?.[0]||"Тапсырма",level:task?.[2]||"",code:code.value,steps:steps.value,explain:explain.value,aiUse:aiUse?.value||"no",aiDetails:aiDetails?.value||"",defense:defense.value,versions:(()=>{try{return JSON.parse(localStorage.getItem("adal_code_history_"+key)||"[]")}catch{return []}})(),date:new Date().toLocaleString("kk-KZ"),status:"Сақталды — баға қойылмаған"};
  let items=[];try{items=JSON.parse(localStorage.getItem("adal_submissions")||"[]")}catch{}
  const at=items.findIndex(x=>x.id===item.id);if(at>=0)items[at]=item;else items.unshift(item);try{await api("/api/adal/work",{method:"POST",body:JSON.stringify({taskKey:item.id,taskTitle:item.title,language:item.lang,level:item.level,code:item.code,solutionNotes:item.steps,codeExplanation:item.explain,aiUse:item.aiUse,aiDetails:item.aiDetails,defenseAnswers:item.defense,versions:item.versions,runResult:latestRunResult||{notRun:true}})});}catch(error){$("#taskFeedback").textContent=error.message;notify("Серверге жіберу сәтсіз аяқталды");return}
  try{localStorage.setItem("adal_submissions",JSON.stringify(items));localStorage.setItem(key,JSON.stringify({code:code.value,steps:steps.value,explain:explain.value,aiUse:aiUse?.value||"no",aiDetails:aiDetails?.value||"",defense:defense.value}))}catch{notify("Браузерде сақтау мүмкін болмады");return}
  $("#taskFeedback").textContent="Жұмыс серверге жіберілді. AI қолдану мәлімдемесі, қорғау жауаптары және қолда бар код нұсқалары сақталды. Баға әлі қойылған жоқ.";
  notify("Жұмыс серверге сәтті жіберілді");
 };
}
function getSubmissions(){try{return JSON.parse(localStorage.getItem("adal_submissions")||"[]")}catch{return []}}
function submissions(){
 return head("Менің жұмыстарым","Серверге жіберілген тапсырмалар, қорғау жауаптары және мұғалім бағасы.")+
 (currentUser?'<div class="teacher-toolbar"><span class="tag">ЖЕКЕ НӘТИЖЕЛЕР</span><button class="btn-outline" id="exportStudent">Өз есебімді жүктеу ↓</button></div><section class="panel analytics-panel" id="studentAnalytics"><p>Көрсеткіштер жүктелуде…</p></section><div id="studentWorkResults" class="teacher-results"><section class="panel"><p>Жұмыстар жүктелуде…</p></section></div>':'<section class="panel"><h3>Жеке жұмыстарыңды көру үшін кір</h3><p>Тіркелгеннен кейін тапсырманы серверге жіберіп, бағалау нәтижесін осы жерден көресің.</p><button class="btn-green" id="submissionsLogin">Кіру / Тіркелу</button></section>');
}
async function bindSubmissions(){
 const root=$("#studentWorkResults");if(!root||!currentUser)return;
 try{
  const data=await api("/api/adal/work"),rows=data.submissions||[];let weights=[30,25,20,15,10];try{const saved=JSON.parse(localStorage.getItem("adal_rubric")||"null");if(saved&&saved.length===5)weights=saved.map(v=>Number(v[1]))}catch{}
  const analytics=$("#studentAnalytics");
  if(analytics){const graded=rows.filter(x=>x.grade!==null&&x.grade!==undefined),avg=graded.length?graded.reduce((n,x)=>n+Number(x.grade),0)/graded.length:0;analytics.innerHTML='<div class="analytics-grid"><div><small>Жіберген жұмысым</small><b>'+rows.length+'</b></div><div><small>Бағаланған жұмыс</small><b>'+graded.length+'</b></div><div><small>Орташа бағам</small><b>'+(graded.length?avg.toFixed(1):"—")+'</b></div><div><small>Баға күтіп тұр</small><b>'+(rows.length-graded.length)+'</b></div></div><p class="honest-note">Көрсеткіштер тек өз аккаунтыңыздан серверге жіберілген жұмыстар бойынша есептеледі.</p>'}
  $("#exportStudent")?.addEventListener("click",()=>{const fields=["Тапсырма","Тіл","Деңгей","Баға","Мұғалім пікірі","Жаңартылған"];const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const lines=[fields.map(q).join(","),...rows.map(x=>[x.task_title,x.language,x.level,x.grade,x.teacher_feedback,x.updated_at].map(q).join(","))];const blob=new Blob(["\\uFEFF"+lines.join("\\r\\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="adal-oku-shi-esebi.csv";a.click();URL.revokeObjectURL(url)});
  if(!rows.length){root.innerHTML='<section class="panel empty-state"><h3>Әзірге серверге жіберілген жұмыс жоқ</h3><p>Тапсырмалар орталығынан есеп таңдап, жұмысты жібер.</p><a class="btn-green" href="#tasks">Тапсырмаларға өту →</a></section>';return}
  root.innerHTML=rows.map(x=>'<article class="submission-card"><div class="teacher-submission-head"><div><div class="eyebrow">'+esc(x.language)+' · '+esc(x.level)+'</div><h3>'+esc(x.task_title)+'</h3><small>'+esc(x.updated_at)+'</small></div><span class="tag '+(x.grade!==null?"done":"warn")+'">'+(x.grade!==null?esc(x.grade)+"/100":"Тексерілуде")+'</span></div><p class="muted">'+(x.teacher_feedback?esc(x.teacher_feedback):"Мұғалімнің қорытынды пікірі әлі енгізілмеген.")+'</p><details><summary>Жұмыс пен мәлімдемені көру</summary><pre>'+esc(x.code)+'</pre><p><b>AI мәлімдемесі:</b> '+esc(({no:"Қолданбадым",idea:"Идея/түсіндіру",debug:"Қате түзету",code:"Код ұсыну/құру",other:"Басқа"})[x.ai_use]||x.ai_use)+'</p><p>'+esc(x.ai_details||"Қосымша мәлімет жоқ")+'</p><p>'+esc(x.solution_notes||"")+'</p><p>'+esc(x.code_explanation||"")+'</p><p><b>Қорғау:</b> '+esc(x.defense_answers||"")+'</p><p><b>Кодты орындау нәтижесі:</b> '+esc(x.run_result?.preview?"HTML/CSS алдын ала көрінісі":x.run_result?.notRun?"Орындалмаған":x.run_result?.error||("Exit code: "+(x.run_result?.exitCode??"—")+" · "+String(x.run_result?.stdout||"").slice(0,1200)))+'</p></details></article>').join("");
 }catch(e){root.innerHTML='<section class="panel"><p>'+esc(e.message)+'</p></section>'}
}
function assessment(){
 const criteria=[["Кодтың дұрыстығы",30],["Алгоритмді түсінуі",25],["Өз бетімен орындауы",20],["Кодты өзгертіп, бейімдеуі",15],["Тапсырманы түсіндіруі",10]];
 let saved=criteria;try{saved=JSON.parse(localStorage.getItem("adal_rubric")||"null")||criteria}catch{}
 return head("Әділ бағалау","Дәлелге негізделген бағалау. Салмақтарды мұғалім өзгерте алады.")+
 '<div class="detail-banner"><h1>AI қолдану — автоматты түрде төмен баға емес.</h1><p>Жүйе AI қолдану туралы мәлімдемені, код нұсқаларын және оқушының түсіндіруін бөлек қарайды. AI детекторының нәтижесі дәлел ретінде қолданылмайды; соңғы шешімді мұғалім қабылдайды.</p></div>'+
 '<div class="proof-grid"><article class="proof-card"><span>01</span><h3>Тарих пен авторлық үлес</h3><p>Қолда бар бастапқы/соңғы нұсқаларды, оқушының бұрынғы жұмыстарын және түсіндірмесін салыстыру.</p></article><article class="proof-card"><span>02</span><h3>Нақты кодты қорғау</h3><p>Оқушыдан өз кодындағы таңдалған айнымалыны, функцияны немесе шартты түсіндіру.</p></article><article class="proof-card"><span>03</span><h3>Өзгертіп көру</h3><p>Функцияға жаңа шарт қосу, шекаралық мәнді өзгерту немесе нәтижені алдын ала болжау.</p></article><article class="proof-card"><span>04</span><h3>Ұқсастықты түсіндіру</h3><p>Ұқсас фрагмент табылса, ортақ тапсырма үлгісі мен стандартты шешім екенін де тексеру.</p></article></div>'+
 '<section class="panel mt rubric-panel"><div class="panel-head"><div><h3>Бағалау салмақтары</h3><p class="muted">Барлық мәннің қосындысы 100% болуы керек.</p></div><span class="tag">Мұғалім реттейді</span></div>'+
 '<div class="rubric-editor">'+saved.map((x,i)=>'<label class="rubric-row"><span>'+esc(x[0])+'</span><input class="field rubric-weight" type="number" min="0" max="100" value="'+Number(x[1])+'" data-index="'+i+'"><b>%</b></label>').join("")+'</div><div class="rubric-total" id="rubricTotal">Жалпы: <b>'+saved.reduce((n,x)=>n+Number(x[1]),0)+'%</b></div><button class="btn-green" id="saveRubric">Салмақтарды сақтау</button><p class="honest-note">Бұл салмақтар осы браузерде сақталады. Мұғалім аккаунттары арасында синхрондау серверлік баптау ретінде әлі қосылмаған.</p></section>'+
 '<section class="panel mt"><h3>Оқушыға қойылатын нақты сұрақтар</h3><ol class="defense-list"><li>Бұл код қандай есепті шешеді? Кіріс және шығыс деректерін ата.</li><li>Кодтағы негізгі айнымалының қызметі қандай?</li><li>Цикл неше рет орындалады және тоқтау шарты қандай?</li><li>Шартты өзгерткенде нәтиже қалай өзгереді? Мысал келтір.</li><li>Осы есепті басқа алгоритммен шешуге бола ма? Артықшылығы мен кемшілігін түсіндір.</li><li>Кездейсоқ таңдалған функцияға шағын өзгеріс енгізіп, жаңа нәтижені болжа.</li></ol><p class="muted">Сұрақтар кодтың нақты құрылымына бейімделуі тиіс. Бұл тізім — тексеру үлгісі, автоматты ауызша емтихан модулі емес.</p></section>';
}
function teacher(){
 if(!currentUser||currentUser.role!=="teacher")return head("Мұғалім кабинеті","Бұл бөлім тек мұғалім аккаунтына қолжетімді.")+'<section class="panel"><h3>Мұғалім рұқсаты қажет</h3><p>Оқушы аккаунтымен мұғалімнің бағалау панелін ашу мүмкін емес.</p></section>';
 return head("Мұғалім кабинеті","Нақты тапсырылған жұмыстарды қарау және қорытынды бағаны бекіту.")+
 '<div class="teacher-toolbar"><div><span class="tag">СЕРВЕРДЕГІ ДЕРЕКТЕР</span><p class="muted">Нақты жіберілген жұмыстар. Баға мен AI қолдану туралы шешімді мұғалім бекітеді.</p></div><div class="toolbar-actions"><button class="btn-outline" id="exportTeacher">CSV есебін жүктеу ↓</button><button class="btn-outline" id="refreshTeacher">Жаңарту ↻</button></div></div>'+
 '<section class="panel analytics-panel" id="teacherAnalytics"><p>Көрсеткіштер жүктелуде…</p></section><div class="panel filter-panel"><label>Оқушыны, тапсырманы немесе тілді іздеу<input class="field" id="teacherSearch" placeholder="Іздеу..."></label><label>Бағалау күйі<select class="field" id="teacherStatus"><option value="all">Барлығы</option><option value="pending">Баға қойылмаған</option><option value="graded">Бағаланған</option></select></label></div>'+
 '<div id="teacherResults" class="teacher-results"><section class="panel"><p>Жұмыстар жүктелуде…</p></section></div>';
}
async function bindTeacher(){
 if(!currentUser||currentUser.role!=="teacher")return;
 const root=$("#teacherResults");if(!root)return;
 try{
  const data=await api("/api/adal/work"),rows=data.submissions||[];let weights=[30,25,20,15,10];try{const saved=JSON.parse(localStorage.getItem("adal_rubric")||"null");if(saved&&saved.length===5)weights=saved.map(v=>Number(v[1]))}catch{}
  if(!rows.length){root.innerHTML='<section class="panel empty-state"><h3>Әзірге тапсырылған жұмыс жоқ</h3><p>Оқушылар бағдарламалау тапсырмаларын серверге жібергенде осы панельде көрінеді.</p></section>';return}
  const analytics=$("#teacherAnalytics");
  if(analytics){const graded=rows.filter(x=>x.grade!==null&&x.grade!==undefined),avg=graded.length?graded.reduce((n,x)=>n+Number(x.grade),0)/graded.length:0,ai=rows.filter(x=>x.ai_use&&x.ai_use!=="no").length,flagged=rows.filter(x=>(x.similarityMatches||[]).length).length;analytics.innerHTML='<div class="analytics-grid"><div><small>Жіберілген жұмыс</small><b>'+rows.length+'</b></div><div><small>Бағаланған</small><b>'+graded.length+'</b></div><div><small>Орташа баға</small><b>'+(graded.length?avg.toFixed(1):"—")+'</b></div><div><small>AI көмегін мәлімдеген</small><b>'+ai+'</b></div><div><small>Ұқсастық сигналы бар</small><b>'+flagged+'</b></div></div><p class="honest-note">Бұл сандар тек серверге нақты жіберілген жұмыстардан есептелді. Ұқсастық немесе AI көмегі автоматты түрде заң бұзушылықты білдірмейді.</p>'}
  const renderRows=(list)=>{root.innerHTML=list.length?list.map(x=>{
   const matches=Array.isArray(x.similarityMatches)?x.similarityMatches:[];
   const similarity=matches.length?matches.map(m=>esc(m.studentName)+": "+m.score+"%"+(m.exact?" · дәл сәйкестік":"")).join("; "):"Елеулі ұқсастық табылмады";
   const aiLabels={no:"Қолданбадым",idea:"Идея/түсіндіру",debug:"Қате түзету",code:"AI код ұсынды/құрды",other:"Басқа"};
   const run=x.run_result||{};const runText=run.preview?"HTML/CSS жергілікті алдын ала көрінісі":run.error||run.notRun?"Орындалмаған":("Exit code: "+(run.exitCode??"—")+" · "+String(run.stdout||"").slice(0,1800));
   return '<article class="submission-card teacher-submission"><div class="teacher-submission-head"><div><div class="eyebrow">'+esc(x.language||"Тіл көрсетілмеген")+' · '+esc(x.status||"")+'</div><h3>'+esc(x.task_title||"Тапсырма")+'</h3><p class="muted">Оқушы: <b>'+esc(x.student_name||"")+'</b> · Жаңартылды: '+esc(x.updated_at||"")+'</p></div><span class="tag '+(x.grade!==null?"done":"warn")+'">'+(x.grade!==null?esc(x.grade)+"/100":"Баға қойылмаған")+'</span></div>'+
   '<details><summary>Код, түсіндірме және AI мәлімдемесі</summary><pre>'+esc(x.code||"")+'</pre><p><b>Шешу жолы:</b> '+esc(x.solution_notes||"Берілмеген")+'</p><p><b>Кодты түсіндіру:</b> '+esc(x.code_explanation||"Берілмеген")+'</p><p><b>AI мәлімдемесі:</b> '+esc(aiLabels[x.ai_use]||"Көрсетілмеген")+'</p><p>'+esc(x.ai_details||"Қосымша мәлімет жоқ")+'</p><p><b>Қорғау жауаптары:</b> '+esc(x.defense_answers||"Берілмеген")+'</p><p><b>Кодты орындау нәтижесі:</b> '+esc(runText)+'</p>'+(run.compileError?'<pre>'+esc(run.compileError)+'</pre>':'')+'</details>'+
   '<details class="version-history" data-version-id="'+esc(x.id)+'"><summary>Серверде сақталған код нұсқаларын көру</summary><div class="version-list"><p class="muted">Ашу үшін басыңыз.</p></div></details>'+
   '<div class="evidence-line"><span>Ұқсастық: '+similarity+'</span><span>AI анықтау: автоматты қорытынды жасалмайды</span></div>'+
   '<div class="grade-form" data-id="'+esc(x.id)+'"><div class="rubric-inputs">'+["Код дұрыстығы","Алгоритмді түсіну","Өз бетімен орындау","Бейімдеу","Түсіндіру"].map((label,i)=>'<label>'+label+' ('+weights[i]+'%)<input class="field rubric-score" type="number" min="0" max="100" value="'+(x.rubric&&Array.isArray(x.rubric.scores)&&x.rubric.scores[i]!=null?x.rubric.scores[i]:"")+'" placeholder="0–100"></label>').join("")+'</div><button type="button" class="btn-outline calc-grade">Ұсынылатын бағаны есептеу</button><label>Мұғалімнің қорытынды бағасы<input class="field grade-value" type="number" min="0" max="100" value="'+(x.grade===null?"":Number(x.grade))+'" placeholder="0–100"></label><label>Кері байланыс<input class="field grade-feedback" value="'+esc(x.teacher_feedback||"")+'" placeholder="Нақты дәлелге сүйенген пікір"></label><button class="btn-green save-grade">Бағаны бекіту</button></div></article>';
  }).join(""):'<section class="panel empty-state"><h3>Сүзгіге сәйкес жұмыс жоқ</h3></section>'};
  renderRows(rows);
  const applyFilter=()=>{const q=($("#teacherSearch")?.value||"").toLocaleLowerCase("kk"),status=$("#teacherStatus")?.value||"all";renderRows(rows.filter(x=>{const hay=[x.student_name,x.task_title,x.language].join(" ").toLocaleLowerCase("kk");return (!q||hay.includes(q))&&(status==="all"||(status==="graded"&&x.grade!==null&&x.grade!==undefined)||(status==="pending"&&(x.grade===null||x.grade===undefined)))}));bindTeacherCards()};
  $("#teacherSearch")?.addEventListener("input",applyFilter);$("#teacherStatus")?.addEventListener("change",applyFilter);
  $("#exportTeacher")?.addEventListener("click",()=>{const fields=["Оқушы","Тапсырма","Тіл","AI мәлімдемесі","Баға","Мұғалім пікірі","Жаңартылған"];const escCsv=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const lines=[fields.map(escCsv).join(","),...rows.map(x=>[x.student_name,x.task_title,x.language,x.ai_use,x.grade,x.teacher_feedback,x.updated_at].map(escCsv).join(","))];const blob=new Blob(["\\uFEFF"+lines.join("\\r\\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="adal-mugalim-esebi.csv";a.click();URL.revokeObjectURL(url)});
  bindTeacherCards();
 function bindTeacherCards(){
  root.querySelectorAll(".version-history").forEach(box=>box.addEventListener("toggle",async()=>{
   if(!box.open||box.dataset.loaded)return;
   const target=box.querySelector(".version-list");
   try{const v=await api("/api/adal/work/"+box.dataset.versionId+"/versions");const versions=v.versions||[];target.innerHTML=versions.length?versions.map((item,i)=>'<div class="version-item"><b>Нұсқа '+(versions.length-i)+'</b><small>'+esc(item.created_at)+'</small><pre>'+esc(item.code)+'</pre></div>').join(""):'<p>Серверде аралық нұсқа жоқ. Тек соңғы жіберілген код сақталған.</p>';box.dataset.loaded="1"}catch(e){target.textContent=e.message}
  }));
  root.querySelectorAll(".calc-grade").forEach(btn=>btn.addEventListener("click",()=>{const form=btn.closest(".grade-form"),scores=[...form.querySelectorAll(".rubric-score")].map(input=>input.value.trim()===""?NaN:Number(input.value));if(scores.some(value=>!Number.isFinite(value)||value<0||value>100)){notify("Әр критерийге 0–100 аралығында балл енгіз");return}const total=scores.reduce((sum,value,index)=>sum+value*weights[index],0)/100;form.querySelector(".grade-value").value=total.toFixed(1);notify("Салмақталған баға ұсынылды; мұғалім өзгерте алады")}));
  root.querySelectorAll(".save-grade").forEach(btn=>btn.addEventListener("click",async()=>{
   const form=btn.closest(".grade-form"),gradeText=form.querySelector(".grade-value").value.trim(),grade=gradeText===""?NaN:Number(gradeText),feedback=form.querySelector(".grade-feedback").value;
   if(!Number.isFinite(grade)||grade<0||grade>100){notify("Баға 0–100 аралығында болсын");return}
   btn.disabled=true;try{await api("/api/adal/work/"+form.dataset.id+"/grade",{method:"PATCH",body:JSON.stringify({grade,feedback,rubric:{weights,scores:[...form.querySelectorAll(".rubric-score")].map(input=>input.value.trim()===""?null:Number(input.value))}})});notify("Мұғалімнің қорытынды бағасы сақталды");bindTeacher()}catch(e){notify(e.message)}finally{btn.disabled=false}
  }));
  }
 }catch(e){root.innerHTML='<section class="panel"><h3>Деректерді жүктеу мүмкін болмады</h3><p>'+esc(e.message)+'</p></section>'}
}
function profile(){
 return head("Аккаунт","Тіркелу және кіру деректері серверде сақталады.")+
 (currentUser?'<section class="panel profile-edit"><div class="eyebrow">ЖҮЙЕГЕ КІРГЕН ПАЙДАЛАНУШЫ</div><h2>'+esc(currentUser.name)+'</h2><p>'+esc(currentUser.email)+'</p><p class="tag">'+(currentUser.role==="teacher"?"Мұғалім":"Оқушы")+'</p><button id="profileLogout" class="btn-outline">Аккаунттан шығу</button></section>'
 :'<section class="panel profile-edit"><p>Аккаунтыңызға кіріңіз немесе жаңа оқушы ретінде тіркеліңіз.</p><button id="profileLogin" class="btn-green">Кіру / Тіркелу</button></section>');
}
function guide(){return head("Жүйе туралы","ADAL — бағдарламалау жұмысын нақты дәлелдермен бағалауға арналған платформа.")+'<div class="two-col"><section class="panel"><h3>Қосылған мүмкіндіктер</h3><p>Нақты аккаунттар; 9 тілге арналған тапсырмалар; серверге жұмыс жіберу; AI қолдану туралы мәлімдеме; код нұсқалары; код құрылымын талдау; жеке қорғау сұрақтары; Wandbox арқылы қолжетімді тілдерде компиляция және орындау; HTML/CSS жергілікті алдын ала көрінісі; кіріс деректері мен күтілетін нәтижені салыстыру; мұғалім рубрикасы, сүзгі, статистика және CSV есеп.</p></section><section class="panel"><h3>Орындау және қауіпсіздік шектеулері</h3><p>Компиляцияланатын кодты орындау үшін оқушының келісімі қажет: код Wandbox сыртқы сервисіне жіберіледі. HTML/CSS көрінісі браузер ішінде оқшауланған iframe-де ашылады. Қолжетімді тілдер Wandbox тізіміне тәуелді; C# немесе TypeScript қолжетімсіз болса, интерфейс оны хабарлайды. Бір реттік орындау жасырын тесттер жиынтығын алмастырмайды.</p></section></div><section class="panel mt"><p>Ұқсастық пайызы — тек салыстыру сигналы, көшірудің дәлелі емес. Код тарихы браузерде сақталған аралық нұсқаларға сүйенеді, пернетақтадағы әр әрекетті толық тіркемейді. AI детекторы сенімді дәлел бермейтіндіктен автоматты үкім шығарылмайды. Соңғы бағаны мұғалім бекітеді.</p></section>'}
function render(){
 let page=location.hash.replace("#","")||"home";if(!names[page])page="home";
 crumb.textContent=names[page];document.querySelectorAll(".nav a").forEach(a=>a.classList.toggle("active",a.dataset.page===page));
 const pages={home,tasks,submissions,assessment,teacher,profile,guide};view.innerHTML=pages[page]();
 $("#sidebar").classList.remove("open");
 if(page==="tasks")bindTasks();
 if(page==="teacher"){bindTeacher();$("#refreshTeacher")?.addEventListener("click",bindTeacher)}
 if(page==="submissions"){bindSubmissions();$("#submissionsLogin")?.addEventListener("click",()=>openAuth("login"))}
 if(page==="assessment"){
  const update=()=>{const n=[...document.querySelectorAll(".rubric-weight")].reduce((a,x)=>a+(Number(x.value)||0),0);$("#rubricTotal").innerHTML="Жалпы: <b>"+n+"%</b>";};
  document.querySelectorAll(".rubric-weight").forEach(x=>x.addEventListener("input",update));
  $("#saveRubric")?.addEventListener("click",()=>{const vals=[...document.querySelectorAll(".rubric-weight")].map(x=>Number(x.value));if(vals.some(x=>!Number.isFinite(x)||x<0||x>100)||vals.reduce((a,b)=>a+b,0)!==100){notify("Салмақтардың қосындысы дәл 100% болуы керек");return}localStorage.setItem("adal_rubric",JSON.stringify([["Кодтың дұрыстығы",vals[0]],["Алгоритмді түсінуі",vals[1]],["Өз бетімен орындауы",vals[2]],["Кодты өзгертіп, бейімдеуі",vals[3]],["Тапсырманы түсіндіруі",vals[4]]]));notify("Бағалау салмақтары сақталды")});
 }
 if(page==="home")$("#homeLogin")?.addEventListener("click",()=>openAuth("login"));
 if(page==="profile"){
  $("#profileLogin")?.addEventListener("click",()=>openAuth("login"));
  $("#profileLogout")?.addEventListener("click",clearSession);
 }
}
$("#authClose").addEventListener("click",closeAuth);
$("#authSwitch").addEventListener("click",()=>openAuth($("#authForm").dataset.mode==="register"?"login":"register"));
$("#teacherSetupToggle").addEventListener("click",()=>{$("#authForm").hidden=true;$("#authSwitch").hidden=true;$("#teacherSetupToggle").hidden=true;$("#teacherSetupForm").hidden=false;$("#authTitle").textContent="Мұғалім аккаунтын орнату";$("#teacherSetupError").textContent=""});
$("#teacherSetupBack").addEventListener("click",()=>openAuth("login"));
$("#teacherSetupForm").addEventListener("submit",async e=>{
 e.preventDefault();const setupKey=$("#teacherSetupKey").value,fullName=$("#teacherSetupName").value.trim(),email=$("#teacherSetupEmail").value.trim(),password=$("#teacherSetupPassword").value;
 $("#teacherSetupSubmit").disabled=true;$("#teacherSetupError").textContent="Аккаунт құрылуда…";
 try{
  const response=await fetch(API_BASE+"/api/admin/bootstrap-teacher",{method:"POST",headers:{"Content-Type":"application/json","x-setup-key":setupKey},body:JSON.stringify({fullName,email,password})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"Мұғалім аккаунтын құру мүмкін болмады.");
  const login=await api("/api/auth/login",{method:"POST",body:JSON.stringify({email,password})});
  setSession(login.token,login.user);closeAuth();notify("Мұғалім аккаунты құрылды. Қош келдіңіз!");
 }catch(error){$("#teacherSetupError").textContent=error.message}
 finally{$("#teacherSetupSubmit").disabled=false}
});
$("#authModal").addEventListener("click",e=>{if(e.target.id==="authModal")closeAuth()});
$("#authForm").addEventListener("submit",async e=>{
 e.preventDefault();const mode=$("#authForm").dataset.mode;
 const fullName=$("#authFullName").value.trim(),email=$("#authEmail").value.trim(),password=$("#authPassword").value;
 $("#authSubmit").disabled=true;$("#authError").textContent="Өтінім өңделуде…";
 try{
  if(mode==="register"){
   await api("/api/auth/register",{method:"POST",body:JSON.stringify({fullName,email,password,role:"student"})});
  }
  const result=await api("/api/auth/login",{method:"POST",body:JSON.stringify({email,password})});
  setSession(result.token,result.user);closeAuth();notify("Қош келдіңіз, "+result.user.name+"!");
 }catch(error){$("#authError").textContent=error.message}
 finally{$("#authSubmit").disabled=false}
});
window.addEventListener("hashchange",render);$("#mobileMenu").onclick=()=>$("#sidebar").classList.toggle("open");render();restoreSession();
