# PaySafeAI (`FraudDetectionUsingGAN`)

**PaySafeAI** is a real-time UPI fraud detection and simulated digital payment application. It combines a React + Firebase/Firestore web app with a Python Flask Random Forest ML API and offline GAN/NumPy dataset generation and model training scripts.

---

## Project Architecture (3 Parts)

1. **`client/`** — React + Vite + Tailwind CSS + Radix UI + Framer Motion + Recharts + Firebase Auth & Cloud Firestore.
2. **`server/`** — Python Flask ML API (`app.py`) that loads the pre-trained Random Forest model (`best_rf_model (1).pkl`) and exposes `POST /predict`.
3. **`AI_model_Py_Scripts/`** — Offline Jupyter notebooks (`DataSetGeneratorUSingNumpy.ipynb`, `FraudDetectionUSingGAN.ipynb`) and synthetic dataset (`fraud_dataset_Generator_using_numpy.csv`) used to generate synthetic training data and train the classifier.

---

## Features

- **Google Sign-In & Auto UPI ID**: Signs users in via Firebase Authentication (`GoogleAuthProvider`), creates a unique UPI ID (`<firstname><4digits>@expressbank`), and initializes `balance` (`₹25,000`), `dailyLimit` (`₹50,000`), and ML risk profile features in Firestore.
- **Send Money & Real-Time ML Fraud Verification**:
  - Quick Select saved beneficiaries or enter any recipient UPI ID.
  - Queries the recipient's 22-feature profile and calls `POST /predict` to display `LOW` / `MEDIUM` / `HIGH` risk badges and risk probability percentage.
  - **"See Why" Risk Analysis Modal**: Inspects human-readable risk factors and profile signals before and after payment.
  - Validates self-transfers, balance, daily transfer limits, and requires explicit risk acknowledgement for `HIGH` risk recipients.
  - Executes atomic balance transfers via Firestore `runTransaction` (deducting sender balance, crediting registered recipients, awarding 1.5% cashback on `LOW`-risk transfers, and pushing notifications).
- **Dashboard**: Live Total Balance, Monthly Spending, Total Transactions, Cashback Earned, Recharts Transaction History & Spending Categories charts, and a **Receive / My QR** modal.
- **Recent Transactions & Receipt Modal**: Real-time list of incoming (`CREDIT`) and outgoing (`DEBIT`) transactions with search and a detailed receipt modal (UTR, ML risk snapshot, and **Dispute / Report Issue**).
- **Statements**: Live filtered statement table with search, date range, `All / Credit / Debit` filter, summary cards (`Total Credit`, `Total Debit`, `Net`), pagination, and **Export CSV**.
- **Beneficiaries**: Manage saved UPI recipients with last paid date, total amount sent, last ML risk badge, and one-click **Pay**.
- **Settings**: Copy UPI ID, configure Daily Transfer Limit, theme toggle, **Load Demo Activity** (seeds 10 demo UPI users and 28 historical transactions), and **Delete Account** confirmation.
- **Help & Support**: FAQ, transaction-linked dispute/fraud reporting, and live support ticket status tracking (`Open`, `In Review`, `Resolved`).
- **Header Notification Bell**: Live unread alert counter with dropdown and **Mark all as read**.

---

## How It Works

1. **Authentication & User Seeding**:
   - User signs in with Google.
   - `ensureUserDocument()` creates `users/{uid}` in Firestore with a generated `upiId`, starting `balance`, `transactionDetails`, and 22 numeric `modelData` features sampled from `mapped_transactions.json`.
2. **Recipient Lookup & ML Prediction**:
   - On `/send-money`, clicking **Verify** queries Firestore `users` for the matching `upiId`, extracts the 22 features, and sends them to the Flask backend (`POST ${VITE_API_URL}/predict`).
   - `server/app.py` returns `prediction` (`0` or `1`), `risk_score` (`0.0`–`1.0`), and `risk_level` (`LOW`, `MEDIUM`, `HIGH`).
3. **Risk Review & Atomic Payment**:
   - Users can inspect the **See Why** Risk Analysis modal.
   - Confirming the payment runs a Firestore `runTransaction` that updates sender/recipient balances, records the transaction in the `transactions` collection, and adds notifications to both accounts.

---

## Local Setup (3 Terminals + Firestore Emulator)

### Terminal 1 — Flask ML Server
From `FraudDetectionUsingGAN/server`:
```bash
../../.venv/Scripts/python.exe app.py
```
The API runs at `http://127.0.0.1:5000`.

### Terminal 2 — Firestore Emulator (Optional for Localhost)
From `FraudDetectionUsingGAN/client`:
```bash
firebase emulators:start --only firestore --project fraudupi-demo
```
- The emulator runs on port `8081` (configured in `client/firebase.json`).
- **Note on `client/src/components/logic/firebase.js`**: When `window.location.hostname === "localhost"`, `firebase.js` automatically connects to `localhost:8081`. If you want `localhost` to connect directly to your live Cloud Firestore project (`fraudupi-demo`), comment out the `connectFirestoreEmulator(db, "localhost", 8081)` block in `firebase.js`.

### Terminal 3 — React Vite Client
From `FraudDetectionUsingGAN/client`:
```bash
npm install
npm run dev
```
Open the local Vite URL in your browser, sign in with Google, and optionally click **Settings → Load Demo Activity** to populate demo UPI recipients and 6 months of sample transactions.

---

## Deployment Checklist

1. **Deploy `server/` (Flask ML API)**:
   - Host `server/` on Render, Railway, or Google Cloud Run to obtain a public HTTPS URL.
2. **Configure `VITE_API_URL` in `client/`**:
   - Set `VITE_API_URL=https://<your-deployed-flask-url>` in `client/.env` (or your hosting environment) so the frontend does not call `http://127.0.0.1:5000`.
3. **Build & Deploy `client/` to Firebase Hosting**:
   ```bash
   cd FraudDetectionUsingGAN/client
   npm run build
   firebase deploy
   ```
4. **Firebase Auth Authorized Domains**:
   - Add your deployed domain in **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works in production.
5. **Tighten `client/firestore.rules`**:
   - Replace the demo rule (`allow read, write: if request.auth != null;`) with per-user ownership checks before public production use.
