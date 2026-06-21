# Gmail Auto-Reply Backend

A Node.js/Express backend that watches your Gmail inbox and automatically sends a personalized reply whenever **`datasciencecourse2147@gmail.com`** emails **`ayushmanpanigrahi2147@gmail.com`**.

---

## 📁 Project Structure

```
gmail-autoreply-backend/
├── src/
│   ├── index.js           ← Express server + all API routes
│   ├── auth.js            ← Google OAuth2 setup
│   ├── gmailService.js    ← Gmail read / send / mark-as-read
│   ├── emailPoller.js     ← Core logic: fetch → reply → mark read
│   └── replyGenerator.js  ← Builds the auto-reply message
├── .env.example           ← Copy this to .env and fill in values
├── package.json
└── README.md
```

---

## 🚀 Setup Guide

### Step 1 — Install dependencies
```bash
npm install
```

### Step 2 — Create a Google Cloud Project & OAuth Credentials

1. Go to [https://console.cloud.google.com/](https://console.cloud.google.com/)
2. Create a new project (e.g. `gmail-autoreply`)
3. Go to **APIs & Services → Library** and enable **Gmail API**
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
5. Application type: **Web Application**
6. Add Authorized Redirect URI: `http://localhost:3000/auth/callback`
7. Copy your **Client ID** and **Client Secret**

### Step 3 — Configure your .env file
```bash
cp .env.example .env
```

Edit `.env`:
```env
MY_EMAIL=ayushmanpanigrahi2147@gmail.com
ALLOWED_SENDER=datasciencecourse2147@gmail.com
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/callback
GOOGLE_REFRESH_TOKEN=         # Leave blank for now
PORT=3000
POLL_INTERVAL_MINUTES=1
```

### Step 4 — Start the server
```bash
npm start
# or for auto-reload during development:
npm run dev
```

### Step 5 — Authorize Gmail Access (one-time)

1. Open your browser and visit: [http://localhost:3000/auth/start](http://localhost:3000/auth/start)
2. Click the `authUrl` link shown in the response
3. Sign in with `ayushmanpanigrahi2147@gmail.com` and grant permission
4. You'll be redirected to `/auth/callback` — copy the `refresh_token` from the JSON response
5. Paste the `refresh_token` into your `.env` file as `GOOGLE_REFRESH_TOKEN=...`
6. Restart the server: `npm start`

### Step 6 — Start the Auto-Reply Poller
```bash
curl -X POST http://localhost:3000/poller/start
```
The poller will now check for new emails from `datasciencecourse2147@gmail.com` every minute and auto-reply to them.

---

## 📡 API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/` | Health check + endpoint list |
| GET | `/auth/start` | Get the Google OAuth2 login URL |
| GET | `/auth/callback` | OAuth2 redirect handler (called by Google) |
| GET | `/poller/status` | Check if poller is running |
| POST | `/poller/start` | Start the auto-reply poller |
| POST | `/poller/stop` | Stop the poller |
| POST | `/poller/check-now` | Manually trigger one email check |

---

## 💬 Auto-Reply Message Preview

When `datasciencecourse2147@gmail.com` emails you, they'll receive:

```
Hey [First Name],

Thank you so much for reaching out and replying to me! 😊 I truly appreciate 
you taking the time to send me a message — it means a lot.

I've received your email regarding "[Subject]" and I'm going over it carefully...

[Full warm message with bullet points and sign-off]

Warm regards,
Ayushman Panigrahi
```

---

## 🔒 Security Notes

- **Only** `datasciencecourse2147@gmail.com` will ever trigger a reply — all other senders are ignored
- The backend double-checks the sender's email before replying (not just the Gmail search filter)
- Emails are marked as **read** after replying so they are never replied to twice
- Your `.env` file contains sensitive tokens — **never commit it to Git** (add `.env` to `.gitignore`)

---

## 🔗 Connecting to React Native App

From your React Native app, call the backend like this:

```javascript
const BASE_URL = 'http://YOUR_SERVER_IP:3000'; // use your machine's local IP

// Check poller status
const status = await fetch(`${BASE_URL}/poller/status`).then(r => r.json());

// Start poller
await fetch(`${BASE_URL}/poller/start`, { method: 'POST' });

// Stop poller
await fetch(`${BASE_URL}/poller/stop`, { method: 'POST' });

// Manual check
await fetch(`${BASE_URL}/poller/check-now`, { method: 'POST' });
```
