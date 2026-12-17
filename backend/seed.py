"""Fill the database with sample study data.

    python seed.py                      demo student demo@student.com / demo123
    python seed.py --email you@x.com    add the sample data to an existing account

The demo student is deleted and created fresh each time. For an existing account, the
sample subjects, topics, tasks, commitments and study history are added next to what is
already there (subjects/commitments with the same name are skipped), then the timetable
is regenerated. Dates are relative to today.
"""

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
VENV_PYTHON = BACKEND_DIR / ".venv" / "bin" / "python"

# Use the project's virtual environment even when started with plain `python seed.py`
if VENV_PYTHON.exists() and Path(sys.prefix).resolve() != VENV_PYTHON.parent.parent.resolve():
    os.execv(VENV_PYTHON, [str(VENV_PYTHON), __file__, *sys.argv[1:]])

os.chdir(BACKEND_DIR)  # so .env is found
sys.path.insert(0, str(BACKEND_DIR))

import datetime as dt  # noqa: E402

import argparse  # noqa: E402

from sqlalchemy import delete, func, select  # noqa: E402

from app.core.security import hash_password  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models import Commitment, StudySession, Subject, Task, Topic, User  # noqa: E402
from app.services.notifications import sync_notifications  # noqa: E402
from app.services.scheduler import generate_timetable  # noqa: E402

EMAIL = "demo@student.com"
PASSWORD = "demo123"

TODAY = dt.date.today()


def days(n: int) -> dt.date:
    return TODAY + dt.timedelta(days=n)


# name, exam in N days, weightage, target score, color
SUBJECTS = [
    ("Database Management Systems", 12, 30, 85, "#6366f1"),
    ("Data Structures", 9, 25, 90, "#8b5cf6"),
    ("Computer Networks", 18, 25, 80, "#ec4899"),
    ("Operating Systems", 15, 20, 85, "#f59e0b"),
]

# subject, topic, difficulty, estimated hours, completion %
TOPICS = [
    ("Database Management Systems", "ER Model & Diagrams", "Medium", 4, 100),
    ("Database Management Systems", "Relational Algebra", "Hard", 6, 80),
    ("Database Management Systems", "Normalization", "Hard", 5, 60),
    ("Database Management Systems", "SQL Queries", "Medium", 8, 70),
    ("Database Management Systems", "Transaction Management", "Hard", 4, 30),
    ("Database Management Systems", "Indexing & Hashing", "Medium", 3, 40),
    ("Data Structures", "Arrays & Linked Lists", "Easy", 3, 100),
    ("Data Structures", "Stacks & Queues", "Easy", 3, 100),
    ("Data Structures", "Trees & BST", "Medium", 6, 85),
    ("Data Structures", "Graph Algorithms", "Hard", 8, 60),
    ("Data Structures", "Dynamic Programming", "Hard", 10, 50),
    ("Data Structures", "Sorting Algorithms", "Medium", 4, 90),
    ("Computer Networks", "OSI & TCP/IP Model", "Easy", 3, 100),
    ("Computer Networks", "Data Link Layer", "Medium", 5, 60),
    ("Computer Networks", "Network Layer & Routing", "Hard", 7, 30),
    ("Computer Networks", "Transport Layer (TCP/UDP)", "Medium", 5, 40),
    ("Computer Networks", "Application Layer Protocols", "Easy", 3, 20),
    ("Operating Systems", "Process Management", "Medium", 5, 80),
    ("Operating Systems", "CPU Scheduling", "Medium", 4, 70),
    ("Operating Systems", "Memory Management", "Hard", 6, 45),
    ("Operating Systems", "Deadlocks", "Medium", 4, 60),
    ("Operating Systems", "File Systems", "Easy", 3, 30),
]

# subject, title, due in N days, hours, priority, status
TASKS = [
    ("Operating Systems", "Process Scheduling Simulation", 1, 3, "Urgent", "In Progress"),
    ("Database Management Systems", "Complete Normalization Practice Set", 2, 3, "High", "In Progress"),
    ("Data Structures", "Graph Algorithms Homework", 3, 3, "High", "Pending"),
    ("Database Management Systems", "SQL Query Assignment - Chapter 5", 4, 4, "Urgent", "Pending"),
    ("Computer Networks", "Network Routing Simulation Report", 5, 4, "High", "In Progress"),
    ("Data Structures", "Dynamic Programming Problem Set", 6, 5, "Medium", "Pending"),
    ("Computer Networks", "TCP/UDP Protocol Analysis", 7, 2, "Medium", "Pending"),
    ("Operating Systems", "Memory Management Case Study", 8, 4, "Low", "Pending"),
    ("Database Management Systems", "ER Diagram Assignment", -1, 2, "Medium", "Completed"),
    ("Data Structures", "Linked List Implementation", -2, 3, "High", "Completed"),
]

# type, title, day, start, end
COMMITMENTS = [
    ("Class", "DBMS Lecture", "Monday", "08:00", "09:00"),
    ("Class", "Data Structures Lab", "Monday", "13:00", "15:00"),
    ("Class", "Computer Networks Lecture", "Tuesday", "08:00", "09:00"),
    ("Class", "OS Tutorial", "Tuesday", "13:00", "14:00"),
    ("Class", "DBMS Tutorial", "Wednesday", "08:00", "09:00"),
    ("Class", "Data Structures Lecture", "Thursday", "08:00", "09:00"),
    ("Class", "Computer Networks Lab", "Thursday", "13:00", "15:00"),
    ("Class", "OS Lecture", "Friday", "08:00", "09:00"),
    ("Meal", "Lunch Break", "Wednesday", "12:00", "13:00"),
    ("Meal", "Lunch Break", "Friday", "12:00", "13:00"),
    ("Exercise", "Gym", "Monday", "17:00", "18:00"),
    ("Exercise", "Gym", "Wednesday", "17:00", "18:00"),
    ("Exercise", "Gym", "Friday", "17:00", "18:00"),
    ("Sleep", "Sleep", "Sunday", "22:30", "06:30"),
]

# Last week's history: days ago, start hour, topic, type, status
PAST_SESSIONS = [
    (7, 9, "ER Model & Diagrams", "Learning", "Completed"),
    (7, 10, "Arrays & Linked Lists", "Learning", "Completed"),
    (6, 9, "OSI & TCP/IP Model", "Learning", "Completed"),
    (6, 10, "Process Management", "Learning", "Missed"),
    (5, 9, "Relational Algebra", "Practice", "Completed"),
    (5, 10, "Stacks & Queues", "Learning", "Completed"),
    (4, 9, "Data Link Layer", "Learning", "Completed"),
    (4, 14, "CPU Scheduling", "Revision", "Missed"),
    (3, 9, "Normalization", "Learning", "Completed"),
    (3, 10, "Trees & BST", "Practice", "Completed"),
    (2, 9, "Network Layer & Routing", "Learning", "Postponed"),
    (2, 14, "Memory Management", "Learning", "Completed"),
    (1, 9, "SQL Queries", "Practice", "Completed"),
    (1, 10, "Graph Algorithms", "Learning", "Completed"),
]


def t(hhmm: str) -> dt.time:
    return dt.time.fromisoformat(hhmm)


def create_demo_user(db) -> User:
    # Start fresh: deleting the user removes all their data (ON DELETE CASCADE)
    db.execute(delete(User).where(User.email == EMAIL))
    user = User(
        full_name="Demo Student",
        email=EMAIL,
        hashed_password=hash_password(PASSWORD),
        education_level="B.Tech Computer Science - 3rd Year",
        timezone="Asia/Kolkata (IST)",
        preferred_study_hours=4,
        high_energy_period="Morning (8 AM - 12 PM)",
        focus_duration=50,
        break_duration=10,
        availability={
            **{d: {"available": True, "startTime": "09:00", "endTime": "20:00"}
               for d in ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]},
            "Saturday": {"available": True, "startTime": "10:00", "endTime": "16:00"},
            "Sunday": {"available": False, "startTime": "10:00", "endTime": "14:00"},
        },
    )
    db.add(user)
    db.flush()
    return user


def add_sample_data(db, user: User) -> list[str]:
    """Add the sample data to this user; skips subjects/commitments they already have."""
    existing_subjects = {n.lower() for n in db.scalars(select(Subject.name).where(Subject.user_id == user.id))}
    existing_commitments = {tuple(row) for row in db.execute(
        select(Commitment.day, Commitment.start_time, func.lower(Commitment.title)).where(Commitment.user_id == user.id)
    )}
    color_offset = len(existing_subjects)

    subjects = {}
    for i, (name, exam_in, weightage, target, color) in enumerate(SUBJECTS):
        if name.lower() in existing_subjects:
            continue
        palette = [c for *_, c in SUBJECTS]
        subjects[name] = Subject(user_id=user.id, name=name, exam_date=days(exam_in), weightage=weightage,
                                 target_score=target, color=palette[(i + color_offset) % len(palette)])
    db.add_all(subjects.values())
    db.flush()

    topics = {}
    for subject, name, difficulty, hours, done in TOPICS:
        if subject in subjects:
            topics[name] = Topic(user_id=user.id, subject_id=subjects[subject].id, name=name,
                                 difficulty=difficulty, estimated_hours=hours, completion_percentage=done)
    db.add_all(topics.values())
    db.flush()

    tasks = [
        Task(user_id=user.id, subject_id=subjects[subject].id, title=title, due_date=days(due_in),
             estimated_hours=hours, priority=priority, status=status)
        for subject, title, due_in, hours, priority, status in TASKS if subject in subjects
    ]
    commitments = [
        Commitment(user_id=user.id, type=type_, title=title, day=day, start_time=t(start), end_time=t(end))
        for type_, title, day, start, end in COMMITMENTS
        if (day, t(start), title.lower()) not in existing_commitments
    ]
    past = [
        StudySession(user_id=user.id, subject_id=topics[topic].subject_id, topic_id=topics[topic].id,
                     date=days(-ago), start_time=dt.time(hour), end_time=dt.time(hour, 50),
                     type=type_, status=status, priority="High", locked=False)
        for ago, hour, topic, type_, status in PAST_SESSIONS if topic in topics
    ]
    db.add_all(tasks + commitments + past)
    db.commit()
    return [f"{len(subjects)} subjects", f"{len(topics)} topics", f"{len(tasks)} tasks",
            f"{len(commitments)} commitments", f"{len(past)} past sessions"]


def main() -> None:
    parser = argparse.ArgumentParser(description="Add sample study data")
    parser.add_argument("--email", help="add the sample data to this existing account instead of the demo student")
    args = parser.parse_args()

    with SessionLocal() as db:
        if args.email:
            user = db.scalar(select(User).where(User.email == args.email.lower()))
            if user is None:
                sys.exit(f"No account with email {args.email}. Sign up on the website first.")
        else:
            user = create_demo_user(db)

        added = add_sample_data(db, user)
        result = generate_timetable(db, user)
        sync_notifications(db, user)

        print(f"Added to {user.email}: {', '.join(added)}.")
        print(result.message)
        if not args.email:
            print(f"Log in at http://localhost:5173 with {EMAIL} / {PASSWORD}")


if __name__ == "__main__":
    main()
