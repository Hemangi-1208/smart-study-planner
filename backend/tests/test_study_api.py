import datetime as dt

from tests.conftest import make_user

TODAY = dt.date.today()


def days(n: int) -> str:
    return (TODAY + dt.timedelta(days=n)).isoformat()


def add_subject(api, name="DBMS", exam_in=20, weightage=30):
    res = api.post("/api/subjects", json={"name": name, "examDate": days(exam_in), "weightage": weightage, "targetScore": 85})
    assert res.status_code == 201, res.text
    return res.json()


def add_topic(api, subject_id, name="Normalization", hours=4, done=0, difficulty="Hard"):
    res = api.post("/api/topics", json={
        "subjectId": subject_id, "name": name, "difficulty": difficulty,
        "estimatedHours": hours, "completionPercentage": done,
    })
    assert res.status_code == 201, res.text
    return res.json()


def test_requires_login(client):
    for path in ["/api/subjects", "/api/topics", "/api/tasks", "/api/sessions", "/api/exams",
                 "/api/commitments", "/api/notifications", "/api/profile"]:
        assert client.get(path).status_code == 401, path


def test_subject_crud_and_completion(api):
    subject = add_subject(api)
    assert subject["id"].isdigit()  # ids are strings for the frontend
    assert subject["completionPercentage"] == 0
    assert subject["color"].startswith("#")

    add_topic(api, subject["id"], hours=6, done=100)
    add_topic(api, subject["id"], name="SQL", hours=2, done=0)
    [listed] = api.get("/api/subjects").json()
    assert listed["completionPercentage"] == 75  # weighted by hours: 6 of 8 done

    res = api.put(f"/api/subjects/{subject['id']}", json={"name": "DBMS II", "examDate": days(30), "weightage": 40, "targetScore": 90})
    assert res.json()["name"] == "DBMS II"
    assert res.json()["completionPercentage"] == 75


def test_deleting_subject_removes_its_data(api):
    subject = add_subject(api)
    add_topic(api, subject["id"])
    api.post("/api/tasks", json={"subjectId": subject["id"], "title": "HW", "dueDate": days(3),
                                 "estimatedHours": 2, "priority": "High", "status": "Pending"})
    api.post("/api/sessions/generate")
    assert api.get("/api/sessions").json()

    assert api.delete(f"/api/subjects/{subject['id']}").status_code == 204
    for path in ["/api/subjects", "/api/topics", "/api/tasks", "/api/sessions", "/api/exams"]:
        assert api.get(path).json() == [], path


def test_users_cannot_see_or_change_each_others_data(api, client):
    subject = add_subject(api)
    other = make_user(client, "other@example.com")
    assert other.get("/api/subjects").json() == []
    assert other.delete(f"/api/subjects/{subject['id']}").status_code == 404
    assert other.post("/api/topics", json={"subjectId": subject["id"], "name": "x", "difficulty": "Easy",
                                           "estimatedHours": 1}).status_code == 404


def test_validation_errors(api):
    assert api.post("/api/subjects", json={"name": " ", "examDate": days(5), "weightage": 10, "targetScore": 50}).status_code == 422
    assert api.post("/api/subjects", json={"name": "X", "examDate": days(5), "weightage": 150, "targetScore": 50}).status_code == 422
    subject = add_subject(api)
    assert api.post("/api/tasks", json={"subjectId": subject["id"], "title": "T", "dueDate": days(1),
                                        "estimatedHours": 1, "priority": "Whenever", "status": "Pending"}).status_code == 422


def test_exams_are_upcoming_subjects_with_progress(api):
    later = add_subject(api, "Networks", exam_in=20)
    sooner = add_subject(api, "Data Structures", exam_in=10)
    add_subject(api, "Old Subject", exam_in=-5)  # exam already happened
    add_topic(api, sooner["id"], done=100)
    add_topic(api, sooner["id"], name="Graphs", done=20)

    exams = api.get("/api/exams").json()
    assert [e["subjectId"] for e in exams] == [sooner["id"], later["id"]]
    assert exams[0]["totalTopics"] == 2
    assert exams[0]["remainingTopics"] == 1
    assert exams[0]["date"] == days(10)


def test_commitments_and_profile(api):
    res = api.post("/api/commitments", json={"type": "Sleep", "title": "Sleep", "day": "Monday",
                                             "startTime": "22:30", "endTime": "06:30"})
    assert res.status_code == 201
    assert res.json()["startTime"] == "22:30"

    profile = api.get("/api/profile").json()
    assert profile["name"] == "Test Student"
    assert set(profile["availability"]) == {"Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"}

    profile.update(name="Renamed Student", focusDuration=45, educationLevel="B.Tech")
    res = api.put("/api/profile", json=profile)
    assert res.status_code == 200, res.text
    assert res.json()["focusDuration"] == 45
    assert api.get("/api/auth/me").json()["full_name"] == "Renamed Student"


def test_profile_save_does_not_change_email(api):
    # email changes need the current password, via PATCH /api/auth/me
    profile = api.get("/api/profile").json()
    res = api.put("/api/profile", json={**profile, "email": "sneaky@example.com"})
    assert res.status_code == 200
    assert res.json()["email"] == "student@example.com"
    assert api.get("/api/auth/me").json()["email"] == "student@example.com"


def test_session_updates(api):
    subject = add_subject(api)
    topic = add_topic(api, subject["id"])
    sessions = api.post("/api/sessions/generate").json()["sessions"]
    session = sessions[0]

    res = api.patch(f"/api/sessions/{session['id']}", json={"status": "Completed"})
    assert res.json()["status"] == "Completed"
    res = api.patch(f"/api/sessions/{session['id']}", json={"locked": True, "startTime": "07:00", "endTime": "07:50"})
    assert res.json()["locked"] is True and res.json()["startTime"] == "07:00"
    # end before start is rejected
    assert api.patch(f"/api/sessions/{session['id']}", json={"startTime": "08:00", "endTime": "07:00"}).status_code == 422
    # topic from another subject is rejected
    other = add_subject(api, "Other")
    other_topic = add_topic(api, other["id"], name="Elsewhere")
    assert api.patch(f"/api/sessions/{session['id']}", json={"topicId": other_topic["id"]}).status_code == 422
    assert api.patch(f"/api/sessions/{session['id']}", json={"topicId": topic["id"]}).status_code == 200

    assert api.delete(f"/api/sessions/{session['id']}").status_code == 204
    assert all(s["id"] != session["id"] for s in api.get("/api/sessions").json())


def test_notifications(api):
    subject = add_subject(api, exam_in=3)
    add_topic(api, subject["id"])
    api.post("/api/tasks", json={"subjectId": subject["id"], "title": "Lab report", "dueDate": days(1),
                                 "estimatedHours": 1, "priority": "High", "status": "Pending"})

    notifications = api.get("/api/notifications").json()
    titles = {n["title"] for n in notifications}
    assert "Upcoming Exam Alert" in titles
    assert "Assignment Due Tomorrow" in titles
    assert all(not n["read"] for n in notifications)

    # listing again doesn't duplicate
    assert len(api.get("/api/notifications").json()) == len(notifications)

    first = notifications[0]
    assert api.post(f"/api/notifications/{first['id']}/read").json()["read"] is True
    api.post("/api/notifications/read-all")
    assert all(n["read"] for n in api.get("/api/notifications").json())

    # deleted notifications stay deleted
    api.delete(f"/api/notifications/{first['id']}")
    assert all(n["id"] != first["id"] for n in api.get("/api/notifications").json())


def test_generate_explains_when_nothing_can_be_scheduled(api):
    res = api.post("/api/sessions/generate").json()
    assert res["created"] == 0 and "Add a subject" in res["message"]

    subject = add_subject(api)
    res = api.post("/api/sessions/generate").json()
    assert res["created"] == 0 and "add topics" in res["message"]

    profile = api.get("/api/profile").json()
    for day in profile["availability"].values():
        day["available"] = False
    api.put("/api/profile", json=profile)
    add_topic(api, subject["id"])
    res = api.post("/api/sessions/generate").json()
    assert res["created"] == 0 and "not available on any day" in res["message"]

    for day in profile["availability"].values():
        day["available"] = True
    api.put("/api/profile", json=profile)
    res = api.post("/api/sessions/generate").json()
    assert res["created"] > 0
    assert res["message"].startswith(f"Planned {res['created']} study session")
    assert len(res["sessions"]) == res["created"]
