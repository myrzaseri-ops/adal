CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('student','teacher')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  language VARCHAR(30) NOT NULL DEFAULT 'python',
  created_by BIGINT NOT NULL REFERENCES users(id),
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS submissions (
  id BIGSERIAL PRIMARY KEY,
  task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  language VARCHAR(30) NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  defense_answer TEXT NOT NULL DEFAULT '',
  grade NUMERIC(5,2) CHECK (grade >= 0 AND grade <= 100),
  teacher_feedback TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','graded')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(task_id, student_id)
);

CREATE TABLE IF NOT EXISTS code_versions (
  id BIGSERIAL PRIMARY KEY,
  submission_id BIGINT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  language VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_teacher ON tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_versions_submission ON code_versions(submission_id, created_at DESC);

-- ADAL learning platform extensions
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS kind VARCHAR(20) NOT NULL DEFAULT 'practice';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS course_id BIGINT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS points INTEGER NOT NULL DEFAULT 100 CHECK(points BETWEEN 1 AND 100);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS topic VARCHAR(160) NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS courses (
 id BIGSERIAL PRIMARY KEY,
 title VARCHAR(200) NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 category VARCHAR(100) NOT NULL DEFAULT 'Бағдарламалау',
 level VARCHAR(40) NOT NULL DEFAULT 'Бастапқы',
 cover_color VARCHAR(30) NOT NULL DEFAULT '#176b4b',
 created_by BIGINT NOT NULL REFERENCES users(id),
 published BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS lessons (
 id BIGSERIAL PRIMARY KEY,
 course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 title VARCHAR(200) NOT NULL,
 content TEXT NOT NULL DEFAULT '',
 video_url TEXT,
 position INTEGER NOT NULL DEFAULT 1,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS course_enrollments (
 id BIGSERIAL PRIMARY KEY,
 course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(course_id,student_id)
);
CREATE TABLE IF NOT EXISTS announcements (
 id BIGSERIAL PRIMARY KEY,
 teacher_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title VARCHAR(200) NOT NULL,
 body TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id,position);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON course_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_tasks_kind ON tasks(kind);


-- ADAL standalone programming assessment submissions (independent of courses)
CREATE TABLE IF NOT EXISTS adal_work_submissions (
 id BIGSERIAL PRIMARY KEY,
 student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 task_key VARCHAR(160) NOT NULL,
 task_title VARCHAR(200) NOT NULL,
 language VARCHAR(30) NOT NULL,
 level VARCHAR(30) NOT NULL DEFAULT '',
 code TEXT NOT NULL,
 solution_notes TEXT NOT NULL DEFAULT '',
 code_explanation TEXT NOT NULL DEFAULT '',
 ai_use VARCHAR(30) NOT NULL DEFAULT 'no',
 ai_details TEXT NOT NULL DEFAULT '',
 defense_answers TEXT NOT NULL DEFAULT '',
 grade NUMERIC(5,2) CHECK (grade >= 0 AND grade <= 100),
 teacher_feedback TEXT,
 rubric JSONB NOT NULL DEFAULT '{}'::jsonb,
 status VARCHAR(20) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','graded')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(student_id,task_key)
);
CREATE TABLE IF NOT EXISTS adal_work_versions (
 id BIGSERIAL PRIMARY KEY,
 submission_id BIGINT NOT NULL REFERENCES adal_work_submissions(id) ON DELETE CASCADE,
 code TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_adal_work_student ON adal_work_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_adal_work_task ON adal_work_submissions(task_key,language);
CREATE INDEX IF NOT EXISTS idx_adal_work_versions ON adal_work_versions(submission_id,created_at DESC);

ALTER TABLE adal_work_submissions ADD COLUMN IF NOT EXISTS run_result JSONB NOT NULL DEFAULT '{}'::jsonb;
