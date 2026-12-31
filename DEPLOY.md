# Seliber — Beginner Deployment Guide (`DEPLOY.md`)

This guide walks you step by step through deploying your Seliber backend (Firestore rules, Storage rules, Cloud Functions, and Paystack webhooks) to your Firebase project on the **Blaze** plan.

Do **not** paste any secret keys into chat or commit them to Git.

---

## 1. Install the Firebase CLI (one time)
1. Install **Node.js 20 or newer** from [nodejs.org](https://nodejs.org).
2. Open your terminal (Command Prompt on Windows, Terminal on Mac) and run:
   ```bash
   npm install -g firebase-tools
   ```
3. Sign in to Google:
   ```bash
   firebase login
   ```
4. Inside your project folder, confirm your Firebase project ID:
   ```bash
   firebase use gen-lang-client-0040442379
   ```
   *(If you want to deploy to a different Firebase project on your Blaze plan, replace the ID above and update `firebase-applet-config.json` and `DATABASE_ID` in `functions/src/index.ts`.)*

---

## 2. Turn on Firebase Authentication & Storage
1. Open the [Firebase Console](https://console.firebase.google.com) and select your project.
2. Go to **Build → Authentication → Sign-in method**:
   - Enable **Google**.
   - Enable **Email/Password** (leave Email link off).
3. Go to **Build → Storage → Get started** and create your default bucket.

---

## 3. Add Your Paystack Secret Keys Safely (Firebase Secrets)
You need **two** Paystack accounts/businesses: one for **Ghana (GHS)** and one for **Nigeria (NGN)**.

In your terminal, store the secret keys inside Firebase Secret Manager (they are encrypted and only readable by Cloud Functions):

```bash
firebase functions:secrets:set PAYSTACK_SECRET_GH
# Paste your Ghana Paystack Secret Key (starts with sk_live_ or sk_test_)

firebase functions:secrets:set PAYSTACK_SECRET_NG
# Paste your Nigeria Paystack Secret Key (starts with sk_live_ or sk_test_)
```

*(Never put `sk_live_` or `sk_test_` keys in `.env`, React code, or GitHub.)*

---

## 4. Deploy Rules & Cloud Functions
Install Cloud Functions packages first:
```bash
cd functions
npm install
npm run build
cd ..
```

Deploy Firestore rules, Storage rules, and all Cloud Functions:
```bash
firebase deploy --only firestore:rules,storage,functions
```

After deployment finishes, Firebase prints two **webhook URLs** that look like:
- **Ghana webhook:** `https://<region>-<project-id>.cloudfunctions.net/paystackWebhookGH`
- **Nigeria webhook:** `https://<region>-<project-id>.cloudfunctions.net/paystackWebhookNG`

Copy both URLs.

---

## 5. Connect Both Paystack Dashboards
Do this separately in each Paystack dashboard:

### Ghana Paystack Dashboard (GHS)
1. Go to **Settings → API Keys & Webhooks**.
2. Paste your **Ghana webhook URL** (`.../paystackWebhookGH`) into **Live Webhook URL** (and **Test Webhook URL** while testing).
3. Save changes.
4. Make sure **Card** and **Mobile Money** payment channels are enabled in **Settings → Preferences**.

### Nigeria Paystack Dashboard (NGN)
1. Go to **Settings → API Keys & Webhooks**.
2. Paste your **Nigeria webhook URL** (`.../paystackWebhookNG`) into **Live Webhook URL** (and **Test Webhook URL** while testing).
3. Save changes.
4. Make sure **Card**, **Bank Transfer**, and **USSD** payment channels are enabled in **Settings → Preferences**.

*(Paystack signs every webhook with your account's Secret Key in the `x-paystack-signature` header. Our Cloud Functions verify that HMAC SHA512 signature before unlocking any book.)*

---

## 6. Activate Your Admin Account
1. Open the app and sign in using **`melvinkelvin973@gmail.com`** (with Google sign-in, or verify your email if you used Email/Password).
2. Visit **`/control-room`** directly in your browser address bar. (There is intentionally no button or menu link to it.)
3. On your first visit after deploying Cloud Functions, click **Activate server admin claim** inside `/control-room` (or run `syncAdminClaim`) so Firebase issues your server-verified `admin: true` claim. Sign out and sign back in once to refresh your token.

---

## 7. Moving Files to Cloudflare R2 Later
All ebook and cover storage calls live inside:
- Frontend: `src/lib/storage.ts`
- Backend: `functions/src/storage.ts`

Firestore stores only file **paths** (for example `books/user123/guide.pdf`), never full URLs. When you are ready to switch to Cloudflare R2, update those two files only.
