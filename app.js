let editorInstance;const $=id=>document.getElementById(id);const samples={python:"def average(nums):\n    return sum(nums) / len(nums)\n\nnumbers = [4, 5, 6]\nprint(average(numbers))",c:"",cpp:"",csharp:"",java:"",html:"<!doctype html>\n<h1>Сәлем, ADAL!</h1>",css:"body { font-family: Arial; }",javascript:"console.log('Сәлем, ADAL!');",typescript:"const greeting: string = 'Сәлем, ADAL!';\nconsole.log(greeting);"};const getCode=()=>editorInstance?editorInstance.getValue():$('editor').textContent;const key='adal_demo_';function loadVersions(){const a=JSON.parse(localStorage.getItem(key+'versions')||'[]');$('versions').innerHTML=a.length?a.slice().reverse().map((v,i)=>'<div class="version"><span>'+new Date(v.time).toLocaleString('kk-KZ')+' · '+v.language+'</span><button data-i="'+(a.length-1-i)+'">Қарау</button></div>').join(''):'Әзірге сақталған нұсқа жоқ.';$('versions').querySelectorAll('button').forEach(b=>b.onclick=()=>{const v=a[Number(b.dataset.i)];if(editorInstance)editorInstance.setValue(v.code);});}function saveVersion(){const a=JSON.parse(localStorage.getItem(key+'versions')||'[]');a.push({time:Date.now(),language:$('language').value,code:getCode(),task:$('taskTitle').value});localStorage.setItem(key+'versions',JSON.stringify(a));$('status').textContent='Нұсқа сақталды';loadVersions();}function setLanguage(){const l=$('language').value;if(editorInstance){editorInstance.setValue(samples[l]||'');monaco.editor.setModelLanguage(editorInstance.getModel(),({c:'c',cpp:'cpp',csharp:'csharp',html:'html',css:'css',javascript:'javascript',typescript:'typescript'}[l]||l));}}$('save').onclick=saveVersion;$('language').onchange=setLanguage;$('preview').onclick=()=>{if($('language').value!=='html'){alert('Алдын ала қарау тек HTML тілі үшін қолжетімді.');return;}$('previewFrame').style.display='block';$('previewFrame').srcdoc=getCode();};$('role').onchange=()=>{$('teacher').classList.toggle('hidden',$('role').value!=='teacher');};$('saveDefense').onclick=()=>{localStorage.setItem(key+'defense',JSON.stringify({explanation:$('explanation').value,answer:$('answer').value}));$('defenseStatus').textContent='Жауаптар осы браузерде сақталды.';};$('saveGrade').onclick=()=>{const n=Number($('grade').value);if(!Number.isFinite(n)||n<0||n>100){$('gradeStatus').textContent='Бағаны 0 мен 100 аралығында енгіз.';return;}localStorage.setItem(key+'grade',JSON.stringify({grade:n,feedback:$('feedback').value}));$('gradeStatus').textContent='Баға осы браузерде сақталды.';};loadVersions();require.config({paths:{vs:'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs'}});require(['vs/editor/editor.main'],()=>{editorInstance=monaco.editor.create($('editor'),{value:$('editor').textContent,language:'python',theme:'vs-dark',automaticLayout:true,minimap:{enabled:false},fontSize:14,scrollBeyondLastLine:false});});
const API_BASE = '';
const accountTokenKey = 'adal_auth_token';
const accountStatus = $('accountStatus');
function authHeaders(){const t=localStorage.getItem(accountTokenKey);return t?{Authorization:'Bearer '+t,'Content-Type':'application/json'}:{'Content-Type':'application/json'};}
async function apiRequest(url,options={}){const response=await fetch(API_BASE+url,{...options,headers:{...authHeaders(),...(options.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Сервер қатесі');return data;}
function showAccount(user){$('accountInfo').classList.remove('hidden');$('accountInfo').textContent='Жүйеге кірдіңіз: '+user.name+' · '+(user.role==='teacher'?'Мұғалім':'Оқушы');accountStatus.textContent='Аккаунт сервермен байланысқан.';}
$('registerBtn').onclick=async()=>{try{accountStatus.textContent='Тіркелу орындалып жатыр...';const data=await apiRequest('/api/auth/register',{method:'POST',body:JSON.stringify({fullName:$('regName').value,email:$('regEmail').value,password:$('regPassword').value,role:'student'})});accountStatus.textContent='Тіркелу сәтті аяқталды. Енді жүйеге кіріңіз.';}catch(e){accountStatus.textContent=e.message;}};
$('loginBtn').onclick=async()=>{try{accountStatus.textContent='Жүйеге кіру...';const data=await apiRequest('/api/auth/login',{method:'POST',body:JSON.stringify({email:$('loginEmail').value,password:$('loginPassword').value})});localStorage.setItem(accountTokenKey,data.token);showAccount(data.user);loadServerTasks();}catch(e){accountStatus.textContent=e.message;}};
$('logoutBtn').onclick=()=>{localStorage.removeItem(accountTokenKey);$('accountInfo').classList.add('hidden');accountStatus.textContent='Жүйеден шықтыңыз.';};
async function loadServerTasks(){try{const data=await apiRequest('/api/tasks');const box=document.getElementById('serverTasks');if(box)box.innerHTML=data.tasks.length?data.tasks.map(t=>'<article class="server-task"><strong>'+escapeHtml(t.title)+'</strong><p>'+escapeHtml(t.description)+'</p><small>'+escapeHtml(t.language)+'</small></article>').join(''):'Әзірге тапсырма жарияланбаған.';}catch(e){accountStatus.textContent=e.message;}}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
(async()=>{const token=localStorage.getItem(accountTokenKey);if(!token)return;try{const data=await apiRequest('/api/auth/me');showAccount(data.user);loadServerTasks();}catch{localStorage.removeItem(accountTokenKey);accountStatus.textContent='Сеанс аяқталған. Қайта кіріңіз.';}})();

let currentAdalUser=null;
const originalShowAccount=showAccount;
showAccount=function(user){currentAdalUser=user;originalShowAccount(user);$('role').value=user.role;$('role').disabled=true;$('teacher').classList.toggle('hidden',user.role!=='teacher');if(user.role==='teacher')loadTeacherSubmissions();};
$('role').onchange=()=>{if(currentAdalUser){$('role').value=currentAdalUser.role;$('teacher').classList.toggle('hidden',currentAdalUser.role!=='teacher');}};
async function loadServerTasks(){
 try{
  const data=await apiRequest('/api/tasks');
  const box=$('serverTasks');
  box.innerHTML=data.tasks.length?data.tasks.map(t=>'<article class="server-task"><strong>'+escapeHtml(t.title)+'</strong><p>'+escapeHtml(t.description)+'</p><small>'+escapeHtml(t.language)+(t.due_at?' · Мерзімі: '+escapeHtml(new Date(t.due_at).toLocaleString('kk-KZ')):'')+'</small></article>').join(''):'Әзірге тапсырма жарияланбаған.';
  const select=$('taskSelect');const previous=select.value;
  select.innerHTML='<option value="">Тапсырманы таңдаңыз</option>'+data.tasks.map(t=>'<option value="'+t.id+'" data-language="'+escapeHtml(t.language)+'">'+escapeHtml(t.title)+'</option>').join('');
  if(previous)select.value=previous;
 }catch(e){$('serverTasks').textContent=e.message;}
}
$('taskSelect').onchange=()=>{const option=$('taskSelect').selectedOptions[0];if(option&&option.dataset.language){$('language').value=option.dataset.language;setLanguage();$('taskTitle').value=option.textContent;}};
$('submitWork').onclick=async()=>{
 try{
  if(!currentAdalUser)throw new Error('Алдымен оқушы аккаунтымен кіріңіз.');
  if(currentAdalUser.role!=='student')throw new Error('Жұмысты оқушы аккаунты жібереді.');
  if(!$('taskSelect').value)throw new Error('Алдымен тапсырманы таңдаңыз.');
  $('status').textContent='Жұмыс жіберіліп жатыр...';
  await apiRequest('/api/submissions',{method:'POST',body:JSON.stringify({taskId:Number($('taskSelect').value),language:$('language').value,code:getCode(),explanation:$('explanation').value,defenseAnswer:$('answer').value,status:'submitted'})});
  $('status').textContent='Жұмыс мұғалімге жіберілді.';
 }catch(e){$('status').textContent=e.message;}
};
$('createTaskBtn').onclick=async()=>{
 try{
  $('taskCreateStatus').textContent='Тапсырма жарияланып жатыр...';
  await apiRequest('/api/tasks',{method:'POST',body:JSON.stringify({title:$('newTaskTitle').value.trim(),description:$('newTaskDescription').value.trim(),language:$('newTaskLanguage').value})});
  $('taskCreateStatus').textContent='Тапсырма жарияланды.';
  $('newTaskTitle').value='';$('newTaskDescription').value='';
  await loadServerTasks();
 }catch(e){$('taskCreateStatus').textContent=e.message;}
};
async function loadTeacherSubmissions(){
 try{
  const data=await apiRequest('/api/submissions');
  const box=$('teacherSubmissions');
  box.innerHTML=data.submissions.length?data.submissions.map(s=>'<article class="server-task"><strong>'+escapeHtml(s.task_title)+' — '+escapeHtml(s.student_name||'Оқушы')+'</strong><p>Тіл: '+escapeHtml(s.language)+' · Күйі: '+escapeHtml(s.status)+'</p><details><summary>Код пен түсіндірмені көру</summary><pre class="submitted-code">'+escapeHtml(s.code)+'</pre><p><b>Түсіндірмесі:</b> '+escapeHtml(s.explanation||'Жоқ')+'</p><p><b>Қорғау жауабы:</b> '+escapeHtml(s.defense_answer||'Жоқ')+'</p></details><label>Баға (0–100)</label><input type="number" min="0" max="100" id="grade-'+s.id+'" value="'+(s.grade??'')+'" placeholder="Баға"><textarea id="feedback-'+s.id+'" rows="2" placeholder="Мұғалім пікірі">'+escapeHtml(s.teacher_feedback||'')+'</textarea><button data-grade-id="'+s.id+'">Бағаны сақтау</button></article>').join(''):'Әзірге оқушы жұмысы түскен жоқ.';
  box.querySelectorAll('[data-grade-id]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.gradeId;try{await apiRequest('/api/submissions/'+id+'/grade',{method:'PATCH',body:JSON.stringify({grade:$('grade-'+id).value,feedback:$('feedback-'+id).value})});btn.textContent='Сақталды ✓';}catch(e){alert(e.message);}});
 }catch(e){$('teacherSubmissions').textContent=e.message;}
}
