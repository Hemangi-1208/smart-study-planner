# Quiz Module – Setup and Usage

The original Smart Study Planner screens and existing features are retained. This update adds a quiz workflow linked to each task.

## How it works

1. Add a task from **Tasks & Assignments** as usual.
2. Open the **Quiz Module** from the sidebar, or use the brain icon beside a pending task.
3. Select the task and choose **Prepare Quiz** / **Add Questions**.
4. Add multiple-choice questions (four answer options per question), select the correct answer, and optionally add an explanation.
5. Start the quiz and answer every question.
6. Submit the quiz. The backend saves the score and marks the linked task **Completed** in PostgreSQL.
7. A page refresh does not remove the submitted result or completion status.

A submitted quiz completes the task regardless of score. The score is saved for review; there is no pass-mark rule in this implementation.

## Database migration

After extracting the modified ZIP and activating the backend virtual environment, run this from the `backend` folder:

```powershell
alembic upgrade head
```

This creates the `quiz_questions` and `quiz_attempts` tables. It does not delete existing subjects, tasks, timetable sessions, or other records.

Then start the backend as usual:

```powershell
python -m uvicorn app.main:app --reload
```

Start the frontend in a second terminal as usual:

```powershell
npm install
npm run dev
```

## Notes

- Quiz questions are created for each task so that the quiz can match the topic the student actually studied. The application does not invent subject-specific questions from a task title.
- A task cannot be manually marked **Completed** from the task editor or API unless a quiz attempt has been submitted for it.
- Existing tasks remain in the database. They need quiz questions and a submitted quiz before they can be completed under the new workflow.
