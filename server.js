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
app.use(express.static(path.join(__dirname)));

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
    if (req.user.role === 'teacher') { values.push(req.user.id); where = 'WHERE t.created_by=$1'; }
    if (req.query.kind) { values.push(req.query.kind); where += (where ? ' AND ' : 'WHERE ') + 't.kind=
  } catch (e) { console.error(e); res.status(500).json({ error: 'Тапсырмаларды алу мүмкін болмады.' }); }
});

app.post('/api/tasks', auth, teacherOnly, async (req, res) => {
  try {
    const { title, description, language='python', dueAt=null, kind='practice', courseId=null, points=100, topic='' } = req.body;
    if (!title || !description) return res.status(400).json({ error: 'Тапсырма атауы мен сипаттамасын енгізіңіз.' });
    if (!['practice','homework','quiz','project'].includes(kind)) return res.status(400).json({error:'Тапсырма түрі қате.'});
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
   FROM courses c JOIN users u ON u.id=c.created_by WHERE c.published=true ORDER BY c.created_at DESC`,[req.user.id]);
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
  const enrolled=await pool.query('SELECT id FROM course_enrollments WHERE course_id=$1 AND student_id=$2',[req.params.id,req.user.id]);
  res.json({course:q.rows[0],lessons:lessons.rows,enrolled:!!enrolled.rowCount});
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

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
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
 + values.length; }
    const q = await pool.query('SELECT t.*,u.full_name AS teacher_name,c.title AS course_title FROM tasks t JOIN users u ON u.id=t.created_by LEFT JOIN courses c ON c.id=t.course_id ' + where + ' ORDER BY t.created_at DESC', values);
    res.json({ tasks: q.rows });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Тапсырмаларды алу мүмкін болмады.' }); }
});

app.post('/api/tasks', auth, teacherOnly, async (req, res) => {
  try {
    const { title, description, language='python', dueAt=null } = req.body;
    if (!title || !description) return res.status(400).json({ error: 'Тапсырма атауы мен сипаттамасын енгізіңіз.' });
    const q = await pool.query(
      'INSERT INTO tasks(title,description,language,created_by,due_at) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [title,description,language,req.user.id,dueAt]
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

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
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
