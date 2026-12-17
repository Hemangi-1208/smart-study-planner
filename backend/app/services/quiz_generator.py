"""Generate task-specific multiple-choice questions with the Gemini API."""

import json
import re
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from fastapi import HTTPException, status

from app.config import get_settings


def generate_task_questions(
    task_title: str,
    subject_name: str,
    related_topics: list[str]
) -> list[dict]:

    settings = get_settings()

    if not settings.gemini_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Automatic quiz generation is not configured. Add GEMINI_API_KEY to backend/.env and restart the backend.",
        )

    context = "\n".join(
        f"- {topic}" for topic in related_topics
    ) or "- No additional topic names are available"

    prompt = f"""Create exactly 5 accurate, student-level multiple-choice quiz questions for this study task.

Task topic: {task_title}
Subject: {subject_name}
Related topics:
{context}

Questions must test the actual task topic, not generic study skills.
If the task is a calculation topic, include suitable conceptual and worked/calculation questions.
Each question must have exactly 4 distinct options and exactly one correct option.
Vary the correct option position.

Return ONLY valid JSON in this exact shape:
{{"questions":[{{"prompt":"question text","options":["option 1","option 2","option 3","option 4"],"correct_index":0,"explanation":"brief reason"}}]}}

Do not include markdown fences or text outside JSON.
correct_index is zero-based.
Do not invent facts.
If the topic is too broad, focus the questions on the task title and subject."""

    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{quote(settings.gemini_model, safe='')}:generateContent"
        f"?key={quote(settings.gemini_api_key, safe='')}"
    )

    payload = {
        "contents": [
            {"parts": [{"text": prompt}]}
        ],
        "generationConfig": {
            "temperature": 0.25,
            "responseMimeType": "application/json",
        },
    }

    request = Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=45) as response:
            result = json.loads(
                response.read().decode("utf-8")
            )

    except HTTPError as exc:
        detail = exc.read().decode(
            "utf-8", errors="replace"
        )[:1000]

        print(
            f"Gemini API error: HTTP {exc.code}: {detail}"
        )

        raise HTTPException(
            status_code=502,
            detail=f"Gemini API error: HTTP {exc.code}. {detail}"
        ) from exc

    except (URLError, TimeoutError, OSError) as exc:
        print(f"Gemini connection error: {exc}")

        raise HTTPException(
            status_code=502,
            detail="Could not connect to Gemini to generate this task's quiz. Check your internet connection and try again."
        ) from exc

    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise HTTPException(
            status_code=502,
            detail="Gemini returned an unreadable response. Please try adding the task again."
        ) from exc

    try:
        text = result["candidates"][0]["content"]["parts"][0]["text"]

        text = re.sub(
            r"^```(?:json)?\s*|\s*```$",
            "",
            text.strip(),
            flags=re.IGNORECASE,
        )

        parsed = json.loads(text)
        questions = parsed["questions"]

        if not isinstance(questions, list) or len(questions) != 5:
            raise ValueError("Expected exactly five questions")

        cleaned = []

        for item in questions:
            prompt_text = str(item["prompt"]).strip()

            options = [
                str(option).strip()
                for option in item["options"]
            ]

            correct_index = int(item["correct_index"])

            explanation = str(
                item.get("explanation", "")
            ).strip()

            if (
                not prompt_text
                or len(options) != 4
                or any(not option for option in options)
                or len({option.casefold() for option in options}) != 4
                or correct_index not in range(4)
            ):
                raise ValueError("Invalid question structure")

            cleaned.append({
                "prompt": prompt_text,
                "options": options,
                "correct_index": correct_index,
                "explanation": explanation[:1000],
            })

        return cleaned

    except (
        KeyError,
        TypeError,
        ValueError,
        IndexError,
        json.JSONDecodeError,
    ) as exc:

        raise HTTPException(
            status_code=502,
            detail="Gemini did not return five valid MCQs. Please try adding the task again."
        ) from exc