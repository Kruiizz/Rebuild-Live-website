# REBUILD Live — audience dashboard and impact calculator

A small web app with no dependencies, made of three pages:

| Page | Who uses it | What it does |
|---|---|---|
| `/join` | Audience, on their phones | 5 quick questions. Anonymous: no account and no personal data. One answer per phone, which can be changed. |
| `/screen` | Presenter, on the projector | Real-time dashboard: participants, tires pledged, incentives, confidence, plus *simulated* outcomes from the pledges. Includes a QR code for `/join`, fullscreen, demo mode and reset. |
| `/calculator` | Presenter or decision-makers | REBUILD Impact Calculator: scenarios, comparison with and without REBUILD, method and sources, and the measurement framework. |

Audience answers are **real responses**. Tires pledged are **hypothetical pledges**, not collected tires. Waste, rubber and reward figures on the screen are **simulated** from stated assumptions, and the screen labels each one.

---

## Deploy for free on Render (about 15 minutes, done once)

You need a free GitHub account and a free Render account.

1. **Create a GitHub repository.** On github.com, click **New repository**, name it `rebuild-live`, set it to **Private** (or Public), and click **Create**.
2. **Upload the files.** On the new repo page, click **uploading an existing file** and drag in *everything inside this folder* (`server.js`, `package.json`, `render.yaml`, `README.md` and the `public` folder). Click **Commit changes**.
3. **Create the web service.** On render.com, click **New → Blueprint**, connect your GitHub account, choose `rebuild-live`, and click **Apply**. Render reads `render.yaml`, which sets Node, `node server.js` and a random `ADMIN_KEY`.
   - If you prefer: **New → Web Service**, pick the repo, Runtime **Node**, Build command `echo no build`, Start command `node server.js`, Instance type **Free**. Under **Environment**, add `ADMIN_KEY` with a password of your choice.
4. Wait for **Live** (1–3 minutes). Your address looks like `https://rebuild-live-xxxx.onrender.com`.
5. **Find your admin key.** In the Render dashboard, open **Environment** and copy the `ADMIN_KEY` value. You need it to reset the dashboard.

### Before presenting

- **Wake the server 5 minutes before you start.** Render's free plan sleeps after about 15 minutes without visits, and the first visit can take up to a minute to wake it. Open `/screen` on the presenting laptop early and leave it open: the open dashboard keeps the server awake.
- Do one test vote from your own phone, then press **Reset** (move the mouse to show the buttons; it asks for the admin key).
- Press **F** or click **Fullscreen** on the projector.
- Keep **Slido** ready as the backup activity.

### During the talk

- Audience members scan the QR code on the screen, or on the slide, and answer in about 30 seconds.
- The dashboard updates live. Point at the top incentive and the confidence figures.
- Press **D** to switch demo mode on or off. Demo mode shows a clear **DEMO DATA** banner and never mixes with real answers.

### If the internet fails

Open `REBUILD_Dashboard_Offline.html` from the laptop, by double-clicking it. It needs no internet and starts in clearly labelled demo mode. `REBUILD_Calculator_Offline.html` also works offline. Use Slido or a show of hands for real answers.

---

## Run on a laptop (for testing)

Install Node 18 or newer, then in this folder run:

```
node server.js
```

Open http://localhost:3000/screen. Phones on the same Wi-Fi can join at `http://<laptop-ip>:3000/join`.

## Technical notes

- **Real-time:** Server-Sent Events push every new answer to all open dashboards instantly. Many phones can answer at the same time; this was tested with 25 simultaneous submissions.
- **Storage:** in memory. Answers survive until you press Reset or the server restarts or sleeps. Nothing is written to disk, and no names, emails or IP addresses are stored.
- **Privacy:** each phone gets a random anonymous ID in its own browser, so it can change its answer instead of voting twice.
- **Limits:** up to 3,000 participants per session. A request limit is in place, set high so a whole room on one Wi-Fi network is not blocked.
- **Changing assumptions** on the dashboard: edit `A = { tireKg: 10.2, recoverable: 0.70, rewardSAR: 10 }` near the top of the script in `public/screen.html`.
- **Other hosts:** any Node 18+ host works, such as Railway, Fly.io or Azure App Service. Set the `PORT` (usually automatic) and `ADMIN_KEY` environment variables.
