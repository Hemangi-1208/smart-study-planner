# Automatic Topic Quiz and Password Reset Setup

## What changed

- When a student adds a task, the backend asks Google Gemini to create exactly five MCQs based on the task title, its subject, and the subject's saved topic names.
- Existing tasks without questions also get a generated quiz the first time their quiz page is opened.
- Each task allows two submissions. The first submission marks the task completed; the student can still use the second attempt to improve their score. After two submissions, the quiz is locked.
- The quiz screen no longer asks the student/teacher to manually type questions or select a correct option.
- Forgot Password uses a single-use reset token that expires after 30 minutes.

## 1. Configure Gemini question generation

1. Open Google AI Studio in your browser and sign in with your Google account.
2. Create an API key from the API key section.
3. Keep the key private. Do not send it in chat or upload it to GitHub.
4. Open `backend/.env` in VS Code. Add:

```env
GEMINI_API_KEY=PASTE_YOUR_GEMINI_API_KEY_HERE
GEMINI_MODEL=gemini-3.8-flash
```

If `backend/.env` does not exist, copy `backend/.env.example` and rename the copy to `.env`. Keep your existing database and secret-key settings; do not overwrite them with the example values.

## 2. Configure password reset email

Add these settings to the same `backend/.env` file. For Gmail, use a Google App Password, not your normal Gmail password:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-gmail-address@gmail.com
SMTP_PASSWORD=your-google-app-password
SMTP_FROM_EMAIL=your-gmail-address@gmail.com
SMTP_USE_TLS=true
FRONTEND_RESET_URL=http://localhost:5173/reset-password
```

For opening a reset link on an Android phone connected to the same Wi-Fi as the laptop, replace `localhost` with the laptop's Wi-Fi IPv4 address. Example only:

```env
FRONTEND_RESET_URL=http://192.168.1.10:5173/reset-password
```

Use your laptop's actual IPv4 address, not the example address. On Windows, open Command Prompt and run `ipconfig`; find the IPv4 Address under the active Wi-Fi adapter. Both laptop and phone must be on the same Wi-Fi. Allow Node.js / Python through Windows Firewall if Windows asks.

## 3. Run the project

Backend terminal (PowerShell, from the `backend` folder):

```powershell
.\venv\Scripts\Activate.ps1
alembic upgrade head
python -m uvicorn app.main:app --reload --host 0.0.0.0
```

Frontend terminal (from `frontend\smart-study-planner`):

```powershell
npm install
npm run dev
```

The Vite server is configured to listen on the laptop's network interface. To open the app on the phone, use `http://LAPTOP-IP:5173` in the phone browser. Example only: `http://192.168.1.10:5173`.

If the app is only being used on the laptop, the reset URL can remain `http://localhost:5173/reset-password`.

## 4. Test the changes

1. Sign in and add a subject, then add a task with a specific topic in its title (for example, `Booth's Algorithm - signed multiplication`).
2. Open Quiz Module. Five MCQs should already be available for that task; there is no manual correct-option selection step.
3. Submit the first attempt. The task becomes Completed and the quiz shows `1/2 Attempts Used`.
4. Select the same task again and choose Retake Quiz. Submit the second attempt. The quiz should show `2/2 Attempts Used` and no further attempt button.
5. On the login screen, use Forgot Password and check the registered email inbox and spam folder. Open the reset link and choose a new password.

## Notes

- Gemini question generation requires an internet connection and a valid API key. Task creation will show an error rather than silently creating a task without its required quiz if Gemini is not configured or unavailable.
- Five generated questions are saved in PostgreSQL for each task, so refreshing the page does not regenerate or lose them.
- Do not share `.env`; it contains private API keys, database credentials, and email credentials.
