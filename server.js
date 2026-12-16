require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const app = express();
// Render terminates HTTPS at its proxy; trust the platform proxy for rate-limit client IPs.
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET орнатылмаған. .env файлын толтырыңыз.');
  process.exit(1);
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.use(express.static(path.join(__dirname, 'docs')));

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Алдымен жүйеге кіріңіз.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Сеанс аяқталды. Қайта кіріңіз.' });
  }
}
const teacherOnly = (req, res, next) => req.user.role === 'teacher'
  ? next() : res.status(403).json({ error: 'Бұл әрекет тек мұғалімге қолжетімді.' });

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'ADAL API' }));

let runtimeCache=null,runtimeCacheUntil=0;
function chooseWandboxCompiler(list,language){
 const candidates=list.filter(x=>String(x.language||'').toLowerCase()===language.toLowerCase());
 return candidates.find(x=>!/(head|nightly|beta|rc)/i.test(String(x.name||'')+' '+String(x.version||'')))||candidates[0]||null;
}
app.get('/api/adal/runtimes', async (req,res)=>{
 try{
  if(runtimeCache&&Date.now()<runtimeCacheUntil)return res.json({runtimes:runtimeCache,provider:'Wandbox'});
  const response=await fetch('https://wandbox.org/api/list.json',{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error('Компиляторлар тізімі қолжетімсіз.');
  const list=await response.json();
  const allowed=['Python','C','C++','Java','JavaScript','TypeScript','C#'];
  const available=allowed.map(language=>{
   const compiler=chooseWandboxCompiler(list,language);
   return {language,available:!!compiler,compiler:compiler?.name||null,version:compiler?.version||null};
  });
  runtimeCache=available;runtimeCacheUntil=Date.now()+5*60*1000;
  res.set('Cache-Control','public, max-age=300');
  res.json({runtimes:available,provider:'Wandbox'});
 }catch(e){console.error('Wandbox runtimes:',e.message);res.status(502).json({error:'Компиляторлар тізімін алу мүмкін болмады. Кейін қайталап көріңіз.'});}
});
const executeCodeLimit=rateLimit({windowMs:5*60*1000,limit:10,standardHeaders:true,legacyHeaders:false,message:{error:'Код орындау лимиті аяқталды. 5 минуттан кейін қайталап көріңіз.'}});
app.post('/api/adal/execute',auth,executeCodeLimit,async(req,res)=>{
 try{
  if(req.user.role!=='student')return res.status(403).json({error:'Кодты орындау оқушы аккаунтына арналған.'});
  const language=String(req.body.language||'').trim(),code=String(req.body.code||''),stdin=String(req.body.stdin||'');
  if(req.body.consent!==true)return res.status(400).json({error:'Кодты сыртқы компиляторға жіберуге келісім қажет.'});
  if(!code.trim())return res.status(400).json({error:'Орындайтын кодты енгізіңіз.'});
  if(code.length>30000||stdin.length>5000)return res.status(413).json({error:'Код немесе кіріс деректері тым үлкен.'});
  const allowed=['Python','C','C++','Java','JavaScript','TypeScript','C#'];
  if(!allowed.includes(language))return res.status(400).json({error:'Бұл тілге онлайн орындау қосылмаған.'});
  const listResponse=await fetch('https://wandbox.org/api/list.json',{signal:AbortSignal.timeout(12000)});
  if(!listResponse.ok)throw new Error('Компиляторлар тізімі қолжетімсіз.');
  const list=await listResponse.json();
  const compiler=chooseWandboxCompiler(list,language);
  if(!compiler)return res.status(422).json({error:language+' тілі қазіргі компиляторлар тізімінде жоқ.'});
  const runResponse=await fetch('https://wandbox.org/api/compile.json',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({compiler:compiler.name,code,stdin}),
   signal:AbortSignal.timeout(25000)
  });
  if(!runResponse.ok)throw new Error('Сыртқы компилятор сұрауды қабылдамады ('+runResponse.status+').');
  const result=await runResponse.json();
  res.json({language,compiler:compiler.name,version:compiler.version||'',exitCode:result.status??null,stdout:String(result.program_output||'').slice(0,10000),stderr:String(result.program_error||'').slice(0,10000),compileOutput:String(result.compiler_output||'').slice(0,10000),compileError:String(result.compiler_error||'').slice(0,10000),signal:result.signal||null});
 }catch(e){
  console.error('ADAL code execution:',e.message);
  const timeout=e.name==='TimeoutError';
  res.status(timeout?504:502).json({error:timeout?'Кодты орындау уақыты аяқталды. Кодты қысқартып, қайталап көріңіз.':'Онлайн компилятормен байланыс болмады. Кейін қайталап көріңіз.'});
 }
});


app.post('/api/admin/bootstrap-teacher', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5 }), async (req, res) => {
  try {
    const setupKey = process.env.ADMIN_SETUP_KEY;
    if (!setupKey || req.headers['x-setup-key'] !== setupKey)
      return res.status(403).json({ error: 'Әкімші кілті жарамсыз.' });
    const existing = await pool.query("SELECT id FROM users WHERE role='teacher' LIMIT 1");
    if (existing.rowCount)
      return res.status(409).json({ error: 'Мұғалім аккаунты бұрыннан бар. Бұл бастапқы орнату тек бір рет орындалады.' });
    const { fullName, email, password } = req.body;
    if (!fullName || !email || !password || String(password).length < 12)
      return res.status(400).json({ error: 'Аты-жөні, email және кемінде 12 таңбалы құпиясөз қажет.' });
    const hash = await bcrypt.hash(String(password), 12);
    const result = await pool.query(
      "INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,'teacher') RETURNING id,full_name,email,role",
      [String(fullName).trim(),String(email).trim().toLowerCase(),hash]
    );
    res.status(201).json({ user: result.rows[0], message: 'Бірінші мұғалім аккаунты құрылды. ADMIN_SETUP_KEY мәнін Render ортасынан алып тастаңыз.' });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Бұл электрондық пошта тіркелген.' });
    console.error(e); res.status(500).json({ error: 'Мұғалім аккаунтын құру мүмкін болмады.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, email, password, role } = req.body;
    if (!fullName || !email || !password || !['student','teacher'].includes(role))
      return res.status(400).json({ error: 'Барлық өрісті дұрыс толтырыңыз.' });
    if (String(password).length < 8)
      return res.status(400).json({ error: 'Құпиясөз кемінде 8 таңбадан тұруы керек.' });
    // Мұғалім рөліне тіркелу ашық емес: оны әкімші тағайындауы керек.
    if (role === 'teacher')
      return res.status(403).json({ error: 'Мұғалім аккаунтын әкімші жасауы керек.' });
    const normalizedEmail = String(email).trim().toLowerCase();
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      'INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,full_name,email,role',
      [String(fullName).trim(), normalizedEmail, hash, 'student']
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Бұл электрондық пошта тіркелген.' });
    console.error(e); res.status(500).json({ error: 'Тіркелу кезінде сервер қатесі.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const result = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash)))
      return res.status(401).json({ error: 'Электрондық пошта немесе құпиясөз қате.' });
    const payload = { id: user.id, role: user.role, name: user.full_name, email: user.email };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '12h' });
    res.json({ token, user: payload });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Кіру кезінде сервер қатесі.' }); }
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

app.get('/api/tasks', auth, async (req, res) => {
  try {
    const values = [];
    let where = '';
    if (req.user.role === 'teacher') {
      values.push(req.user.id);
      where = 'WHERE t.created_by=$1';
    }
    if (req.query.kind) {
      values.push(req.query.kind);
      where += (where ? ' AND ' : 'WHERE ') + 't.kind=$' + values.length;
    }
    const q = await pool.query(
      'SELECT t.*,u.full_name AS teacher_name,c.title AS course_title FROM tasks t JOIN users u ON u.id=t.created_by LEFT JOIN courses c ON c.id=t.course_id ' + where + ' ORDER BY t.created_at DESC',
      values
    );
    res.json({ tasks: q.rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Тапсырмаларды алу мүмкін болмады.' });
  }
});

app.post('/api/tasks', auth, teacherOnly, async (req, res) => {
  try {
    const { title, description, language='python', dueAt=null, kind='practice', courseId=null, points=100, topic='' } = req.body;
    if (!title || !description) return res.status(400).json({ error: 'Тапсырма атауы мен сипаттамасын енгізіңіз.' });
    if (!['practice','homework','quiz','project'].includes(kind)) return res.status(400).json({error:'Тапсырма түрі қате.'});
    if (!courseId) return res.status(400).json({error:'Тапсырманы тиісті курсқа байланыстырыңыз.'});
    const course = await pool.query('SELECT id FROM courses WHERE id=$1 AND created_by=$2',[courseId,req.user.id]);
    if (!course.rowCount) return res.status(400).json({error:'Таңдалған курс табылмады немесе сізге тиесілі емес.'});
    const q = await pool.query(
      'INSERT INTO tasks(title,description,language,created_by,due_at,kind,course_id,points,topic) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
      [title,description,language,req.user.id,dueAt,kind,courseId,Math.max(1,Math.min(100,Number(points)||100)),topic]
    );
    res.status(201).json({ task: q.rows[0] });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Тапсырма сақталмады.' }); }
});

app.post('/api/submissions', auth, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Жұмысты тек оқушы жібере алады.' });
  try {
    const { taskId, language, code='', explanation='', defenseAnswer='', status='draft' } = req.body;
    if (!taskId || !language || !['draft','submitted'].includes(status))
      return res.status(400).json({ error: 'Тапсырма мен бағдарламалау тілін таңдаңыз.' });
    const task = await pool.query('SELECT id FROM tasks WHERE id=$1',[taskId]);
    if (!task.rowCount) return res.status(404).json({ error: 'Тапсырма табылмады.' });
    const q = await pool.query(
      `INSERT INTO submissions(task_id,student_id,language,code,explanation,defense_answer,status)
       VALUES($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT(task_id,student_id) DO UPDATE SET language=EXCLUDED.language,code=EXCLUDED.code,
       explanation=EXCLUDED.explanation,defense_answer=EXCLUDED.defense_answer,status=EXCLUDED.status,updated_at=NOW()
       RETURNING *`,
      [taskId,req.user.id,language,code,explanation,defenseAnswer,status]
    );
    const s = q.rows[0];
    await pool.query('INSERT INTO code_versions(submission_id,code,language) VALUES($1,$2,$3)',[s.id,code,language]);
    res.status(201).json({ submission: s });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Жұмысты сақтау мүмкін болмады.' }); }
});

app.get('/api/submissions', auth, async (req, res) => {
  try {
    const q = req.user.role === 'teacher'
      ? await pool.query(`SELECT s.*,t.title AS task_title,u.full_name AS student_name
          FROM submissions s JOIN tasks t ON t.id=s.task_id JOIN users u ON u.id=s.student_id
          WHERE t.created_by=$1 ORDER BY s.updated_at DESC`,[req.user.id])
      : await pool.query(`SELECT s.*,t.title AS task_title FROM submissions s
          JOIN tasks t ON t.id=s.task_id WHERE s.student_id=$1 ORDER BY s.updated_at DESC`,[req.user.id]);
    res.json({ submissions: q.rows });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Жұмыстарды алу мүмкін болмады.' }); }
});

app.get('/api/submissions/:id/versions', auth, async (req, res) => {
  try {
    const owned = await pool.query(`SELECT s.id FROM submissions s JOIN tasks t ON t.id=s.task_id
      WHERE s.id=$1 AND (s.student_id=$2 OR t.created_by=$2)`,[req.params.id,req.user.id]);
    if (!owned.rowCount) return res.status(404).json({ error: 'Жұмыс табылмады.' });
    const q = await pool.query('SELECT id,code,language,created_at FROM code_versions WHERE submission_id=$1 ORDER BY created_at DESC',[req.params.id]);
    res.json({ versions: q.rows });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Нұсқалар алынбады.' }); }
});

app.patch('/api/submissions/:id/grade', auth, teacherOnly, async (req, res) => {
  try {
    const { grade, feedback='' } = req.body;
    const value = Number(grade);
    if (!Number.isFinite(value) || value < 0 || value > 100)
      return res.status(400).json({ error: 'Баға 0 мен 100 аралығында болуы керек.' });
    const q = await pool.query(`UPDATE submissions s SET grade=$1,teacher_feedback=$2,status='graded',updated_at=NOW()
      FROM tasks t WHERE s.task_id=t.id AND s.id=$3 AND t.created_by=$4 RETURNING s.*`,
      [value,feedback,req.params.id,req.user.id]);
    if (!q.rowCount) return res.status(404).json({ error: 'Бағаланатын жұмыс табылмады.' });
    res.json({ submission: q.rows[0] });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Баға сақталмады.' }); }
});


app.get('/api/courses', auth, async (req,res)=>{
 try {
  const q=await pool.query(`SELECT c.*,u.full_name AS teacher_name,
   (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
   (SELECT COUNT(*) FROM course_enrollments e WHERE e.course_id=c.id) AS student_count,
   EXISTS(SELECT 1 FROM course_enrollments e WHERE e.course_id=c.id AND e.student_id=$1) AS enrolled
   FROM courses c JOIN users u ON u.id=c.created_by WHERE c.published=true AND ($2=false OR c.created_by=$1) ORDER BY c.created_at DESC`,[req.user.id,req.user.role==='teacher']);
  res.json({courses:q.rows});
 } catch(e){console.error(e);res.status(500).json({error:'Курстарды алу мүмкін болмады.'});}
});
app.post('/api/courses', auth, teacherOnly, async(req,res)=>{
 try{
  const {title,description='',category='Бағдарламалау',level='Бастапқы'}=req.body;
  if(!title?.trim())return res.status(400).json({error:'Курс атауын енгізіңіз.'});
  const q=await pool.query('INSERT INTO courses(title,description,category,level,created_by) VALUES($1,$2,$3,$4,$5) RETURNING *',[title.trim(),description,category,level,req.user.id]);
  res.status(201).json({course:q.rows[0]});
 }catch(e){console.error(e);res.status(500).json({error:'Курс құрылмады.'});}
});
app.get('/api/courses/:id',auth,async(req,res)=>{
 try{
  const q=await pool.query('SELECT c.*,u.full_name AS teacher_name FROM courses c JOIN users u ON u.id=c.created_by WHERE c.id=$1 AND (c.published=true OR c.created_by=$2)',[req.params.id,req.user.id]);
  if(!q.rowCount)return res.status(404).json({error:'Курс табылмады.'});
  const lessons=await pool.query('SELECT id,title,content,video_url,position FROM lessons WHERE course_id=$1 ORDER BY position,id',[req.params.id]);
  const tasks=await pool.query(`SELECT t.id,t.title,t.description,t.language,t.kind,t.points,t.topic,t.due_at,t.created_at
    FROM tasks t WHERE t.course_id=$1 ORDER BY CASE t.kind WHEN 'practice' THEN 1 WHEN 'homework' THEN 2 WHEN 'quiz' THEN 3 ELSE 4 END,t.created_at DESC`,[req.params.id]);
  const enrolled=await pool.query('SELECT id FROM course_enrollments WHERE course_id=$1 AND student_id=$2',[req.params.id,req.user.id]);
  res.json({course:q.rows[0],lessons:lessons.rows,tasks:tasks.rows,enrolled:!!enrolled.rowCount});
 }catch(e){console.error(e);res.status(500).json({error:'Курс ашылмады.'});}
});
app.post('/api/courses/:id/enroll',auth,async(req,res)=>{
 if(req.user.role!=='student')return res.status(403).json({error:'Курсқа оқушы тіркеле алады.'});
 try{await pool.query('INSERT INTO course_enrollments(course_id,student_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[req.params.id,req.user.id]);res.json({ok:true});}
 catch(e){console.error(e);res.status(500).json({error:'Курсқа жазылу орындалмады.'});}
});
app.post('/api/courses/:id/lessons',auth,teacherOnly,async(req,res)=>{
 try{
  const owns=await pool.query('SELECT id FROM courses WHERE id=$1 AND created_by=$2',[req.params.id,req.user.id]);
  if(!owns.rowCount)return res.status(404).json({error:'Курс табылмады.'});
  const {title,content='',videoUrl=null,position=1}=req.body;
  if(!title?.trim())return res.status(400).json({error:'Сабақ атауын енгізіңіз.'});
  const q=await pool.query('INSERT INTO lessons(course_id,title,content,video_url,position) VALUES($1,$2,$3,$4,$5) RETURNING *',[req.params.id,title.trim(),content,videoUrl,position]);
  res.status(201).json({lesson:q.rows[0]});
 }catch(e){console.error(e);res.status(500).json({error:'Сабақ қосылмады.'});}
});
app.get('/api/announcements',auth,async(req,res)=>{
 try{const q=await pool.query('SELECT a.*,u.full_name AS teacher_name FROM announcements a JOIN users u ON u.id=a.teacher_id ORDER BY a.created_at DESC LIMIT 30');res.json({announcements:q.rows});}
 catch(e){console.error(e);res.status(500).json({error:'Хабарландырулар алынбады.'});}
});
app.post('/api/announcements',auth,teacherOnly,async(req,res)=>{
 try{const {title,body}=req.body;if(!title?.trim()||!body?.trim())return res.status(400).json({error:'Тақырып пен мәтінді енгізіңіз.'});const q=await pool.query('INSERT INTO announcements(teacher_id,title,body) VALUES($1,$2,$3) RETURNING *',[req.user.id,title.trim(),body.trim()]);res.status(201).json({announcement:q.rows[0]});}
 catch(e){console.error(e);res.status(500).json({error:'Хабарландыру жарияланбады.'});}
});
app.get('/api/dashboard',auth,async(req,res)=>{
 try{
  if(req.user.role==='teacher'){
   const [students,tasks,submissions,pending]=await Promise.all([
    pool.query('SELECT COUNT(DISTINCT student_id) AS n FROM submissions s JOIN tasks t ON t.id=s.task_id WHERE t.created_by=$1',[req.user.id]),
    pool.query('SELECT COUNT(*) AS n FROM tasks WHERE created_by=$1',[req.user.id]),
    pool.query('SELECT COUNT(*) AS n FROM submissions s JOIN tasks t ON t.id=s.task_id WHERE t.created_by=$1',[req.user.id]),
    pool.query("SELECT COUNT(*) AS n FROM submissions s JOIN tasks t ON t.id=s.task_id WHERE t.created_by=$1 AND s.status='submitted'",[req.user.id])
   ]);
   return res.json({role:'teacher',stats:{students:Number(students.rows[0].n),tasks:Number(tasks.rows[0].n),submissions:Number(submissions.rows[0].n),pending:Number(pending.rows[0].n)}});
  }
  const [courses,tasks,submissions,average]=await Promise.all([
   pool.query('SELECT COUNT(*) AS n FROM course_enrollments WHERE student_id=$1',[req.user.id]),
   pool.query('SELECT COUNT(*) AS n FROM tasks'),
   pool.query('SELECT COUNT(*) AS n FROM submissions WHERE student_id=$1',[req.user.id]),
   pool.query('SELECT COALESCE(AVG(grade),0) AS n FROM submissions WHERE student_id=$1 AND grade IS NOT NULL',[req.user.id])
  ]);
  res.json({role:'student',stats:{courses:Number(courses.rows[0].n),tasks:Number(tasks.rows[0].n),submissions:Number(submissions.rows[0].n),average:Number(average.rows[0].n).toFixed(1)}});
 }catch(e){console.error(e);res.status(500).json({error:'Көрсеткіштер алынбады.'});}
});


function codeSimilarity(a,b){
 const norm=s=>String(s||"").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*/g," ").replace(/\s+/g," ").trim();
 const x=norm(a),y=norm(b);
 if(!x||!y)return 0;
 if(x===y)return 1;
 const tokens=s=>new Set(s.match(/[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|[^\s]/g)||[]);
 const A=tokens(x),B=tokens(y);let same=0;for(const t of A)if(B.has(t))same++;
 return same/(A.size+B.size-same||1);
}
app.post('/api/adal/work',auth,async(req,res)=>{
 if(req.user.role!=='student')return res.status(403).json({error:'Жұмысты тек оқушы тапсыра алады.'});
 try{
  const {taskKey,taskTitle,language,level='',code,solutionNotes='',codeExplanation='',aiUse='no',aiDetails='',defenseAnswers='',versions=[],runResult={}}=req.body;
  if(!taskKey||!taskTitle||!language||!String(code||'').trim())return res.status(400).json({error:'Тапсырма, тіл және код міндетті.'});
  if(String(code).length>50000||String(solutionNotes).length>12000||String(codeExplanation).length>12000||String(defenseAnswers).length>20000)return res.status(413).json({error:'Жіберілген мәтін көлемі тым үлкен.'});
  if(!['no','idea','debug','code','other'].includes(aiUse))return res.status(400).json({error:'AI қолдану мәлімдемесі жарамсыз.'});
  const q=await pool.query(`INSERT INTO adal_work_submissions
   (student_id,task_key,task_title,language,level,code,solution_notes,code_explanation,ai_use,ai_details,defense_answers,run_result,status,updated_at)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,'submitted',NOW())
   ON CONFLICT(student_id,task_key) DO UPDATE SET task_title=EXCLUDED.task_title,language=EXCLUDED.language,level=EXCLUDED.level,
   code=EXCLUDED.code,solution_notes=EXCLUDED.solution_notes,code_explanation=EXCLUDED.code_explanation,
   ai_use=EXCLUDED.ai_use,ai_details=EXCLUDED.ai_details,defense_answers=EXCLUDED.defense_answers,run_result=EXCLUDED.run_result,status='submitted',updated_at=NOW()
   RETURNING *`,
   [req.user.id,String(taskKey).slice(0,160),String(taskTitle).slice(0,200),String(language).slice(0,30),String(level).slice(0,30),String(code),String(solutionNotes),String(codeExplanation),aiUse,String(aiDetails),String(defenseAnswers),JSON.stringify(runResult&&typeof runResult==='object'?runResult:{})]);
  const submission=q.rows[0];
  const candidates=Array.isArray(versions)?versions.slice(-20):[];
  for(const v of candidates){
   const versionCode=String(v?.code||'');
   if(!versionCode||versionCode.length>50000)continue;
   const latest=await pool.query('SELECT code FROM adal_work_versions WHERE submission_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1',[submission.id]);
   if(!latest.rowCount||latest.rows[0].code!==versionCode)await pool.query('INSERT INTO adal_work_versions(submission_id,code) VALUES($1,$2)',[submission.id,versionCode]);
  }
  const latest=await pool.query('SELECT code FROM adal_work_versions WHERE submission_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1',[submission.id]);
  if(!latest.rowCount||latest.rows[0].code!==String(code))await pool.query('INSERT INTO adal_work_versions(submission_id,code) VALUES($1,$2)',[submission.id,String(code)]);
  res.status(201).json({submission,message:'Жұмыс серверге сақталды. Бұл автоматты баға емес.'});
 }catch(e){console.error(e);res.status(500).json({error:'Жұмысты серверге сақтау мүмкін болмады.'});}
});
app.get('/api/adal/work',auth,async(req,res)=>{
 try{
  const q=req.user.role==='teacher'
   ?await pool.query(`SELECT w.*,u.full_name AS student_name FROM adal_work_submissions w JOIN users u ON u.id=w.student_id ORDER BY w.updated_at DESC`)
   :await pool.query('SELECT * FROM adal_work_submissions WHERE student_id=$1 ORDER BY updated_at DESC',[req.user.id]);
  const rows=q.rows;
  if(req.user.role==='teacher'){
   for(const row of rows){
    row.similarityMatches=[];
    for(const other of rows){
     if(other.id===row.id||other.task_key!==row.task_key||other.language!==row.language)continue;
     const score=codeSimilarity(row.code,other.code);
     if(score>=0.4)row.similarityMatches.push({submissionId:other.id,studentName:other.student_name,score:Number((score*100).toFixed(1)),exact:score===1});
    }
    row.similarityMatches.sort((a,b)=>b.score-a.score);
   }
  }
  res.json({submissions:rows});
 }catch(e){console.error(e);res.status(500).json({error:'ADAL жұмыстарын алу мүмкін болмады.'});}
});
app.get('/api/adal/work/:id/versions',auth,async(req,res)=>{
 try{
  const own=await pool.query('SELECT id FROM adal_work_submissions WHERE id=$1 AND ($2=true OR student_id=$3)',[req.params.id,req.user.role==='teacher',req.user.id]);
  if(!own.rowCount)return res.status(404).json({error:'Жұмыс табылмады.'});
  const q=await pool.query('SELECT id,code,created_at FROM adal_work_versions WHERE submission_id=$1 ORDER BY created_at DESC,id DESC',[req.params.id]);
  res.json({versions:q.rows});
 }catch(e){console.error(e);res.status(500).json({error:'Код нұсқалары алынбады.'});}
});
app.patch('/api/adal/work/:id/grade',auth,teacherOnly,async(req,res)=>{
 try{
  const grade=Number(req.body.grade),feedback=String(req.body.feedback||'');
  const rubric=req.body.rubric&&typeof req.body.rubric==='object'?req.body.rubric:{};
  if(!Number.isFinite(grade)||grade<0||grade>100)return res.status(400).json({error:'Баға 0 мен 100 аралығында болуы керек.'});
  const q=await pool.query(`UPDATE adal_work_submissions SET grade=$1,teacher_feedback=$2,rubric=$3::jsonb,status='graded',updated_at=NOW()
   WHERE id=$4 RETURNING *`,[grade,feedback,JSON.stringify(rubric),req.params.id]);
  if(!q.rowCount)return res.status(404).json({error:'Бағаланатын жұмыс табылмады.'});
  res.json({submission:q.rows[0]});
 }catch(e){console.error(e);res.status(500).json({error:'Қорытынды баға сақталмады.'});}
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'docs', 'index.html')));
async function start() {
  try {
    const schema = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
    await pool.query(schema);
    app.listen(PORT, '0.0.0.0', () => console.log(`ADAL сервері ${PORT} портында іске қосылды.`));
  } catch (error) {
    console.error('Дерекқор кестелерін дайындау қатесі:', error);
    process.exit(1);
  }
}
start();
