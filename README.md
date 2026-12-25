# InterviewVault

Interview questions on cards. Write a question once, and it comes back on the right day until you know it.

**Practise**
- **Today and Revise**: a card box with seven slots (1, 3, 7, 15, 30, 60, 90 days). Rate a card Forgot, Hard or Easy and it moves.
- **Answer check**: write or speak your answer, and the AI scores it and shows what is missing.
- **Mock interview**: a timer, voice, a score at the end, and a saved history.
- **Quiz** made from your own questions.

**Vault**
- Questions with an answer, code in 7 languages, private notes, links, tags and a rating. Everything saves by itself.
- Run code in a sandbox, also against test cases.
- Add questions by hand, from ready packs, from a LeetCode link, from pasted text, from a JSON export, or by uploading a Markdown file: each heading becomes a card, and the heading above it the topic.
- Collections in your own order, with a public link to share them. Notes and companies are never shared.
- Topics, companies, a map, search (Ctrl K), and downloads as JSON, Markdown or PDF.

**Track**
- Interviews with a day-by-day plan until the date.
- Weak topics with the reason, a year of activity, and a daily reminder by email or Telegram.

Light and dark. Can be installed on a phone from the browser menu.

## Run it

You need Node.js 20 or newer and MongoDB.

```bash
cd server
cp .env.example .env    # fill in the values; every line is explained there
npm install
npm run dev             # http://localhost:5000
```

```bash
cd client
npm install
npm run dev             # http://localhost:5173
```

`npm run seed` in `server` makes a demo account for local use (`demo@interviewvault.dev` / `password123`).

Only `MONGO_URI`, `CLIENT_URL` and the two `JWT_` secrets are needed. Without the others, that part is switched off:

| Values | For |
| --- | --- |
| `GEMINI_API_KEY` | everything with AI |
| `PISTON_URL`, `PISTON_SECRET` | running code |
| `SMTP_*` | forgot password, email reminders |
| `TELEGRAM_*` | Telegram reminders |

## Tests

```bash
cd server
TEST_MONGO_URI=mongodb://127.0.0.1:27017/iv_test npm test
```

They use their own database and delete it afterwards. Gemini, Piston, Telegram, LeetCode and the mail server are replaced by stand-ins.

## Deploy

A push to `main` runs the tests, then updates the API on the server (PM2), checks that it answers, and copies the new website. If a test fails, nothing is deployed.

## Where things are

```
server/src
  app.js, index.js     the API, and the file that starts it
  controllers, routes  one file for each part
  models               User, Question, Collection, Activity; the small ones are in index.js
  services             Gemini, mail, Telegram, daily reminders
  utils/day.js         "today" in each person's time zone
  data/packs.js        the ready question packs
client/src
  pages                one file for each page, loaded when it is opened
  components           shared parts; ui.jsx has the small ones
  hooks/useDraft.js    autosave of a question
  index.css            colours for light and dark
```
