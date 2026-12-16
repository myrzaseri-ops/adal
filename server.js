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
    const q = req.user.role === 'teacher'
      ? await pool.query('SELECT t.*,u.full_name AS teacher_name FROM tasks t JOIN users u ON u.id=t.created_by WHERE t.created_by=$1 ORDER BY t.created_at DESC',[req.user.id])
      : await pool.query('SELECT t.*,u.full_name AS teacher_name FROM tasks t JOIN users u ON u.id=t.created_by ORDER BY t.created_at DESC');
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
