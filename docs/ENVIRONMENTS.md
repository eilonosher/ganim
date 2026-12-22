# סביבות עבודה: DEV מול PROD, קידום (Promotion) ושחזור (Rollback)

ל-`ganim` יש שתי סביבות נפרדות ומבודדות לחלוטין:

| | סביבת בדיקות (DEV) | סביבת ייצור (PROD) |
|---|---|---|
| Firebase Project | `eilontomerrest` (ברירת המחדל ב-`.firebaserc`) | `gan-tiyulim-db` |
| כתובת האפליקציה | `https://ganim-app-dev.web.app` | `https://ganim-app.web.app` |
| דף התקנת אנדרואיד | `https://ganim-app-dev.web.app/install.html` | רק לאחר APK חתום (Release) |
| מאגר נתונים וחשבונות | Firestore + Auth נפרדים, נתוני דמה בלבד | נתוני אמת של גנים ומעונות |
| ערוצי התראות (ntfy) | קידומת `gandev...` | קידומת `gan...` |
| מזהה אפליקציית אנדרואיד | `il.ganim.app.dev` (ניתן להתקין במקביל ל-PROD) | `il.ganim.app` |

---

## הגנות בטיחות (מניעת גישה לייצור בבדיקות)
1. **ברירת מחדל בטוחה ב-Web (`env-config.js`):** כל כתובת מקומית (`localhost`, `127.*`, `10.0.2.2`), ערוץ Preview או דומיין לא מוכר מתחברים אוטומטית ל-`eilontomerrest` (אמולטור או DEV). ייצור נבחר **רק** בדומיינים המפורשים של `PROD_HOSTS`.
2. **ברירת מחדל בטוחה ב-CLI (`.firebaserc`):** פרויקט `default` הוא `eilontomerrest`. הרצת `firebase deploy` בלי `-P prod` לעולם לא תיגע בייצור.
3. **חסימת סקריפטים הרסניים (`scripts/env-guard.js`):** `seed-dev.js`, `reset`, ו-`acceptance.js` זורקים שגיאה ויוצאים מיד אם מועבר `gan-tiyulim-db` או כתובת ייצור — גם דרך משתני סביבה.
4. **אנדרואיד (`env/android-config.json`, `scripts/android-env.js`):** ברירת המחדל היא `dev`. בנייה/פרסום לייצור חסומים ללא חתימת Release, ו-`scripts/deploy.js prod` חוסם פריסה אם קיים קובץ Debug APK בתיקיית `apk/`.

---

## הקמה חד-פעמית של סביבת ה-DEV בענן

```bash
# 1. התחברות ל-Firebase CLI (במחשב עם הרשאות יצירת פרויקט)
firebase login

# 2. הקמה אוטומטית של eilontomerrest, Firestore, Hosting, Web SDK ופריסה ראשונה ל-DEV
node scripts/bootstrap-dev.js --dry-run   # תצוגה מקדימה
npm run bootstrap:dev                     # הרצה בפועל
```

לאחר מכן, פעם אחת ב-Firebase Console של `eilontomerrest`:
- **Authentication → Sign-in method:** להפעיל `Email/Password` ו-`Anonymous`.

ופעם אחת ב-GitHub Repo Settings:
- **Environments:** ליצור `dev` (ללא אישור ידני) ו-`production` (עם **Required reviewers** — אישור ידני חובה לפני ייצור).
- **Variables:** ל־DEV יש ברירת מחדל בקוד (pool `github`, provider `ganim`, חשבון `ganim-dev-deploy`, מאושר רק ל־`eilonosher/ganim` על `main`); אפשר לעקוף עם `DEV_WIF_PROVIDER`, `DEV_DEPLOY_SA`. ל־PROD צריך להגדיר, `PROD_WIF_PROVIDER`, `PROD_DEPLOY_SA` (באמצעות GitHub OIDC Workload Identity, ללא מפתחות שמורים).

---

## עבודה שוטפת על DEV (ללא מעורבות יומיומית של בעל המערכת)

1. כל מיזוג ל-`main` מפעיל אוטומטית את `.github/workflows/deploy.yml`:
   - מריץ את כל הבדיקות האוטומטיות (`npm test`) מול אמולטורים של `eilontomerrest`.
   - פורס אוטומטית **ל-DEV בלבד** (`https://ganim-app-dev.web.app`) ומריץ Smoke Check.
2. זריעת נתוני דמה (מועצה, קב"ט, מנהלת, גננות, קבוצות, נוכחות, טיולים פעילים/באיחור, ערוצי ntfy):
   ```bash
   # מקומי (אמולטורים)
   npm run seed:dev
   npm run reset:dev

   # מול DEV בענן (לעולם לא עובד מול PROD; חובה להגדיר DEV_FIREBASE_API_KEY — אין ברירת מחדל בקוד)
   export DEV_FIREBASE_API_KEY="<web-api-key-of-eilontomerrest>"
   export GOOGLE_TOKEN="$(gcloud auth print-access-token)"
   node scripts/seed-dev.js --target=dev --reset --confirm
   ```
3. הרצת בדיקת קבלה מרובת מכשירים (קב"ט + מנהלת + 2 גננות + התראות ntfy + אמולטור אנדרואיד אופציונלי):
   ```bash
   npm run acceptance           # מקומי מלא עם אמולטורים
   npm run acceptance:android   # כולל אמולטור אנדרואיד מחובר ב-adb
   ```
4. התקנה על טלפוני בדיקה באנדרואיד: פותחים את `https://ganim-app-dev.web.app/install.html`.

---

## קידום מ-DEV ל-PROD (Promotion Flow)

כשהבדיקות ב-DEV עברו והכול תקין:

### דרך מומלצת (GitHub Actions — קליק אחד + אישור)
1. ב-GitHub נכנסים ללשונית **Actions → deploy → Run workflow**.
2. בוחרים `target: promote-prod` ולוחצים **Run workflow**.
3. ה-Workflow מריץ מחדש `checks` ו-`deploy-dev`, ואז עוצר ומחכה לאישור על סביבת `production`.
4. המאשר לוחץ **Review deployments → Approve and deploy** — ורק אז הגרסה עולה ל-`https://ganim-app.web.app`.

### דרך מקומית (CLI)
```bash
CONFIRM_PROD_DEPLOY=gan-tiyulim-db node scripts/deploy.js prod --approve-prod
```

---

## שחזור לאחור (Rollback)

### 1. שחזור מהיר של האתר (Firebase Hosting — שניות ספורות)
- **דרך Firebase Console:** פרויקט `gan-tiyulim-db` ← **Hosting** ← אתר `ganim-app` ← טבלת Release history ← ליד הגרסה הקודמת ללחוץ **⋮ ← Rollback**.
- **או מ-Git (קומיט קודם):**
  ```bash
  git checkout <previous-good-commit>
  CONFIRM_PROD_DEPLOY=gan-tiyulim-db node scripts/deploy.js prod --approve-prod
  ```

### 2. שחזור כללי אבטחה ואינדקסים (Firestore Rules / Indexes)
```bash
git checkout <previous-good-commit> -- firestore.rules firestore.indexes.json
firebase deploy --only firestore:rules,firestore:indexes -P prod
```

### 3. שחזור נתונים (Firestore Data)
המערכת שומרת גיבוי יומי מוצפן ב-GitHub Actions (`backup.yml`, נשמר 90 יום). הוראות פענוח ושחזור מלאות נמצאות ב-`docs/BACKUP.md`.
