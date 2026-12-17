from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession, get_owned
from app.models import QuizAttempt, QuizQuestion, Subject, Task, Topic
from app.services.quiz_generator import generate_task_questions
from app.schemas.study import (
    QuizQuestionIn, QuizSubmitIn, QuizSubmitOut, TaskIn, TaskOut, TaskQuizOut,
)

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskOut])
def get_tasks(db: DbSession, user: CurrentUser):
    return db.scalars(select(Task).where(Task.user_id == user.id).order_by(Task.due_date, Task.id)).all()


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(data: TaskIn, db: DbSession, user: CurrentUser):
    values = data.model_dump()
    # Generate the topic-specific quiz before saving, so a task is never created without its quiz.
    subject = get_owned(db, Subject, data.subject_id, user, "Subject")
    related_topics = db.scalars(
        select(Topic.name).where(Topic.subject_id == subject.id, Topic.user_id == user.id)
    ).all()
    generated_questions = generate_task_questions(data.title, subject.name, list(related_topics))
    values["status"] = "Pending"
    task = Task(user_id=user.id, **values)
    db.add(task)
    db.flush()
    for item in generated_questions:
        db.add(QuizQuestion(user_id=user.id, task_id=task.id, **item))
    db.commit()
    db.refresh(task)
    return task


@router.put("/{task_id}", response_model=TaskOut)
def update_task(task_id: int, data: TaskIn, db: DbSession, user: CurrentUser):
    task = get_owned(db, Task, task_id, user, "Task")
    get_owned(db, Subject, data.subject_id, user, "Subject")
    values = data.model_dump()
    if values["status"] == "Completed":
        has_attempt = db.scalar(
            select(QuizAttempt.id).where(
                QuizAttempt.task_id == task.id, QuizAttempt.user_id == user.id
            ).limit(1)
        )
        if not has_attempt:
            raise HTTPException(
                status_code=400,
                detail="Complete the task quiz before marking this task as completed.",
            )
    for key, value in values.items():
        setattr(task, key, value)
    db.commit()
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: DbSession, user: CurrentUser):
    db.delete(get_owned(db, Task, task_id, user, "Task"))
    db.commit()



@router.get("/{task_id}/quiz", response_model=TaskQuizOut)
def get_task_quiz(task_id: int, db: DbSession, user: CurrentUser):
    task = get_owned(db, Task, task_id, user, "Task")
    subject = get_owned(db, Subject, task.subject_id, user, "Subject")
    questions = db.scalars(
        select(QuizQuestion)
        .where(QuizQuestion.task_id == task.id, QuizQuestion.user_id == user.id)
        .order_by(QuizQuestion.id)
    ).all()
    if not questions:
        related_topics = db.scalars(
            select(Topic.name).where(Topic.subject_id == subject.id, Topic.user_id == user.id)
        ).all()
        generated_questions = generate_task_questions(task.title, subject.name, list(related_topics))
        for item in generated_questions:
            db.add(QuizQuestion(user_id=user.id, task_id=task.id, **item))
        db.commit()
        questions = db.scalars(
            select(QuizQuestion)
            .where(QuizQuestion.task_id == task.id, QuizQuestion.user_id == user.id)
            .order_by(QuizQuestion.id)
        ).all()
    attempts_used = db.scalar(
        select(func.count(QuizAttempt.id)).where(QuizAttempt.task_id == task.id, QuizAttempt.user_id == user.id)
    ) or 0
    attempt = db.scalar(
        select(QuizAttempt)
        .where(QuizAttempt.task_id == task.id, QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.submitted_at.desc(), QuizAttempt.id.desc())
        .limit(1)
    )
    return {
        "task_id": task.id,
        "task_title": task.title,
        "subject_name": subject.name,
        "questions": [
            {"id": q.id, "prompt": q.prompt, "options": q.options}
            for q in questions
        ],
        "attempted": attempts_used > 0,
        "attempts_used": attempts_used,
        "max_attempts": 2,
        "latest_score": attempt.score if attempt else None,
        "latest_total": attempt.total if attempt else None,
    }


@router.post("/{task_id}/quiz/questions", status_code=status.HTTP_201_CREATED)
def add_quiz_question(task_id: int, data: QuizQuestionIn, db: DbSession, user: CurrentUser):
    task = get_owned(db, Task, task_id, user, "Task")
    if task.status == "Completed":
        raise HTTPException(status_code=400, detail="This task is already completed.")
    if db.scalar(select(QuizAttempt.id).where(QuizAttempt.task_id == task.id, QuizAttempt.user_id == user.id).limit(1)):
        raise HTTPException(status_code=400, detail="Quiz questions cannot be changed after an attempt.")
    question = QuizQuestion(
        user_id=user.id,
        task_id=task.id,
        **data.model_dump(),
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return {"id": str(question.id), "prompt": question.prompt, "options": question.options}


@router.delete("/{task_id}/quiz/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quiz_question(task_id: int, question_id: int, db: DbSession, user: CurrentUser):
    task = get_owned(db, Task, task_id, user, "Task")
    if db.scalar(select(QuizAttempt.id).where(QuizAttempt.task_id == task.id, QuizAttempt.user_id == user.id).limit(1)):
        raise HTTPException(status_code=400, detail="Quiz questions cannot be changed after an attempt.")
    question = db.scalar(
        select(QuizQuestion).where(
            QuizQuestion.id == question_id,
            QuizQuestion.task_id == task.id,
            QuizQuestion.user_id == user.id,
        )
    )
    if question is None:
        raise HTTPException(status_code=404, detail="Quiz question not found.")
    db.delete(question)
    db.commit()


@router.post("/{task_id}/quiz/submit", response_model=QuizSubmitOut)
def submit_task_quiz(task_id: int, data: QuizSubmitIn, db: DbSession, user: CurrentUser):
    task = get_owned(db, Task, task_id, user, "Task")
    attempts_used = db.scalar(
        select(func.count(QuizAttempt.id)).where(
            QuizAttempt.task_id == task.id, QuizAttempt.user_id == user.id
        )
    ) or 0
    if attempts_used >= 2:
        raise HTTPException(status_code=400, detail="You have used both quiz attempts for this task.")

    questions = db.scalars(
        select(QuizQuestion).where(
            QuizQuestion.task_id == task.id, QuizQuestion.user_id == user.id
        ).order_by(QuizQuestion.id)
    ).all()
    if not questions:
        raise HTTPException(status_code=400, detail="Add quiz questions before attempting the quiz.")

    answer_map = {answer.question_id: answer.selected_index for answer in data.answers}
    question_ids = {question.id for question in questions}
    if set(answer_map) != question_ids:
        raise HTTPException(status_code=400, detail="Please answer every quiz question.")
    results = []
    score = 0
    for question in questions:
        selected = answer_map[question.id]
        if selected >= len(question.options):
            raise HTTPException(status_code=400, detail="An answer option is invalid.")
        correct = selected == question.correct_index
        score += int(correct)
        results.append({
            "question_id": question.id,
            "selected_index": selected,
            "correct_index": question.correct_index,
            "is_correct": correct,
            "explanation": question.explanation,
        })

    attempt = QuizAttempt(
        user_id=user.id, task_id=task.id, score=score, total=len(questions)
    )
    db.add(attempt)
    task.status = "Completed"
    db.commit()
    return {"score": score, "total": len(questions), "results": results}
