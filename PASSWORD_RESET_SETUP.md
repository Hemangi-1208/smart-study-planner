# Forgot Password Setup

The project now supports a secure email-based password reset. A reset link is valid for 30 minutes and can be used only once.

## 1. Configure email in the backend

Open `backend/.env` and add these settings (replace the example values):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-gmail-address@gmail.com
SMTP_PASSWORD=your-google-app-password
SMTP_FROM_EMAIL=your-gmail-address@gmail.com
SMTP_USE_TLS=true
FRONTEND_RESET_URL=http://localhost:5173/reset-password
```

For Gmail, use a **Google App Password**, not your normal Gmail sign-in password. App Passwords require 2-Step Verification on the Google account. Create one from your Google Account security settings and keep it private. Do not share it or upload it publicly.

If you use a different email provider, use that provider's SMTP host, port, TLS settings, and an app-specific password where required.

## 2. Apply the database migration

Open a terminal in the `backend` folder, activate the project's virtual environment, then run:

```powershell
.\venv\Scripts\Activate.ps1
alembic upgrade head
```

This creates the table used to store short-lived, one-time reset tokens. It does not delete existing users or study data.

## 3. Restart the backend and frontend

Restart the backend API and the Vite frontend. On the sign-in page, click **Forgot password?**, enter the registered email address, and check that email's inbox (and spam folder). Open the reset link and set a new password of at least 6 characters.

## Notes

- The reset link expires after 30 minutes and works once.
- The app stores only a hash of the reset token, not the raw token.
- Without SMTP settings, the app cannot deliver reset emails; configure the settings above before testing this feature.
