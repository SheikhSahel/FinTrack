# Fintrack — Foundation & Architecture

A production-ready personal finance management foundation built with **Next.js (App Router)**, **React**, **TypeScript (strict)**, **Tailwind CSS v4**, **Firebase Authentication**, **Cloud Firestore**, **Recharts**, and **Lucide React**.

## Architecture Rules

- **Cloud Firestore** is the only database.
- **Firebase Authentication** handles registration, login, Google sign-in, session persistence, and logout.
- All financial documents are strictly scoped under `users/{uid}`:
  - `users/{uid}`
  - `users/{uid}/accounts/{accountId}`
  - `users/{uid}/categories/{categoryId}`
  - `users/{uid}/transactions/{transactionId}`
  - `users/{uid}/budgets/{budgetId}`
- No SQL databases, no Admin SDK in client code, no hardcoded credentials, and no insecure `localStorage` UID flags.

## Project Structure

```
app/
  (auth)/login/page.tsx        # Email/password + Google sign-in
  (auth)/register/page.tsx     # Account registration + verification email
  (app)/dashboard/page.tsx     # Protected dashboard foundation
  (app)/transactions/page.tsx  # Protected transactions foundation
  (app)/accounts/page.tsx      # Protected accounts foundation
  (app)/budgets/page.tsx       # Protected budgets foundation
  (app)/settings/page.tsx      # Profile, currency, theme, session settings
components/
  auth/                        # AuthGuard, AuthShell, forms, verification banner
  feedback/                    # React ErrorBoundary
  layout/                      # AppShell, Sidebar, MobileNav, Header, BrandMark
  pages/                       # FoundationPlaceholder, SettingsView
  ui/                          # Button, Card, Input, Select, Dialog, Dropdown, States
hooks/                         # useAuth, useTheme, useIsMobile
lib/
  firebase/                    # Config resolver, singleton client, structured errors
  services/firestore/          # Typed UID-scoped CRUD service layer
  validation.ts                # Zod schemas synced with blueprint & rules
providers/                     # ThemeProvider, AuthProvider, AppProviders
types/                         # Strict TypeScript data models & navigation types
firebase-blueprint.json        # Firestore schema intermediate representation
firestore.rules                # Hardened default-deny Firestore Security Rules
security_spec.md               # Security invariants & adversarial payload specs
```

## 1. Install Dependencies

```bash
npm install
```

## 2. Configure Firebase

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Register a **Web app** (`</>`) under **Project settings → General → Your apps**.
3. Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

4. Populate all required environment variables from your Firebase web app config:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_DATABASE_ID=
```

> Leave `NEXT_PUBLIC_FIREBASE_DATABASE_ID` empty or set to `(default)` if you use the default Firestore database. If you run against a named Firestore database (such as the one provisioned in AI Studio), set its database ID explicitly.

## 3. Enable Email/Password Authentication

1. Open **Firebase Console → Build → Authentication**.
2. Click **Get started** if not yet initialized.
3. Open the **Sign-in method** tab.
4. Click **Email/Password**, toggle **Enable**, and click **Save**.

> Note: Fintrack's Firestore security rules require `request.auth.token.email_verified == true` for write operations. Newly registered email/password users automatically receive a verification email and see a banner until verified.

## 4. Enable Google Authentication

1. In **Authentication → Sign-in method**, click **Add new provider → Google**.
2. Toggle **Enable**, pick a **Project support email**, and click **Save**.
3. Under **Authentication → Settings → Authorized domains**, ensure `localhost` and your production Vercel domain are listed.

## 5. Create a Cloud Firestore Database

1. Open **Firebase Console → Build → Firestore Database**.
2. Click **Create database**.
3. Choose **Production mode** (do not leave the database in test mode).
4. Select your preferred region and finish creation.

## 6. Configure Firestore Security Rules

Deploy the included `firestore.rules` file (which enforces default-deny, strict UID isolation, immutable ownership fields, schema validation, and verified-email writes):

```bash
npx firebase login
npx firebase deploy --only firestore:rules
```

Alternatively, paste the contents of `firestore.rules` into **Firestore Database → Rules** in the Firebase Console and click **Publish**.

To lint rules locally after any modification:

```bash
npx eslint firestore.rules
```

## 7. Run Locally

```bash
npm run dev
```

Visit `http://localhost:3000`. Unauthenticated visitors are redirected to `/login`.

Verify type-checking, linting, and production compilation:

```bash
npm run lint
npm run build
```

## 8. Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/).
3. Under **Project Settings → Environment Variables**, add all six `NEXT_PUBLIC_FIREBASE_*` variables (plus `NEXT_PUBLIC_FIREBASE_DATABASE_ID` if using a named database).
4. Deploy the project.
5. Add your assigned `*.vercel.app` (and custom domain) to **Firebase Console → Authentication → Settings → Authorized domains**.
