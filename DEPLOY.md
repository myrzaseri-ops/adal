# ADAL серверін іске қосу

## 1. PostgreSQL
Neon немесе басқа PostgreSQL провайдерінде дерекқор ашыңыз. SQL Editor ішіне `db/schema.sql` файлының мазмұнын толық көшіріп орындаңыз.

## 2. Render-ге жариялау
1. Render.com сайтына кіріп, New → Web Service таңдаңыз.
2. GitHub-тағы `myrzaseri-ops/adal` репозиторийін қосыңыз.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Environment Variables бөлімінде:
   - `DATABASE_URL` — PostgreSQL connection string
   - `JWT_SECRET` — ұзын, кездейсоқ құпия кілт (кемінде 32 таңба)
   - `NODE_ENV` — `production`
6. Deploy басыңыз.

## 3. Маңызды қауіпсіздік ескертулері
- `.env` файлын GitHub-қа жүктемеңіз. Тек Render Environment Variables қолданыңыз.
- Қазіргі тіркелу API-і тек оқушы аккаунтын ашады. Мұғалім рөлін өздігінен таңдау қауіпсіз емес; мұғалім аккаунтын сенімді әкімші бөлек тағайындауы керек.
- Код орындау сервері бұл нұсқаға қосылмаған. Оқушы кодын серверде тікелей орындауға болмайды; оқшауланған Judge0 сияқты орындау ортасын бөлек қосу қажет.
- Қазіргі веб-беттегі ескі демо интерфейс API-ге әлі толық жалғанбаған. Backend API дайын, келесі қадамда тіркелу/кіру және тапсырма интерфейстері осы API-ге жалғанады.

## 4. Бірінші мұғалім аккаунтын ашу
1. Render Environment Variables ішіне `ADMIN_SETUP_KEY` қосып, ұзын кездейсоқ мән енгізіңіз.
2. Deploy аяқталған соң төмендегі сұрауды өз компьютеріңіздің терминалында орындаңыз. URL мен кілтті өз мәндеріңізге ауыстырыңыз:
```bash
curl -X POST "https://YOUR-SERVICE.onrender.com/api/admin/bootstrap-teacher" \
  -H "Content-Type: application/json" \
  -H "x-setup-key: YOUR_ADMIN_SETUP_KEY" \
  -d '{"fullName":"Мұғалім аты-жөні","email":"teacher@example.com","password":"кемінде-12-таңбалы-құпиясөз"}'
```
3. Мұғалім аккаунты құрылған соң Render ортасынан `ADMIN_SETUP_KEY` айнымалысын өшіріп, қайта deploy жасаңыз.
4. Сайттағы жүйеге кіру бөлімінен мұғалім email-і мен құпиясөзімен кіріңіз.

Бұл бастапқы орнату endpoint-і тек бір мұғалім аккаунтын құруға арналған. Құпия кілтті ешкімге жібермеңіз және GitHub-қа жазбаңыз.
