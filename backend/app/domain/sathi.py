"""Scripted Shikkhok Sathi (port of askSathi), for the sample school. Real schools: ai/sathi.py."""

from app.schemas.base import Role
from app.schemas.sathi import SathiMessage, SathiScript


def best_script(question: str, scripts: list[SathiScript]) -> SathiScript | None:
    """An exact suggested question always wins; otherwise the script with most keyword hits."""
    q = question.strip().lower()
    scored = [
        (float("inf") if s.question.lower() == q else sum(k.lower() in q for k in s.keywords), s)
        for s in scripts
    ]
    hits = [x for x in scored if x[0] > 0]
    return max(hits, key=lambda x: x[0])[1] if hits else None  # max keeps the first of ties


def answer(
    message_id: str,
    question: str,
    role: Role,
    scripts: list[SathiScript],
    fallback: str,
    principal_only: str,
) -> SathiMessage:
    """Nothing is generated. Unknown questions get the honest fallback, and principals never
    receive a teacher-only (student-level) answer."""
    script = best_script(question, scripts)
    if script is None:
        return SathiMessage(id=message_id, role="sathi", text=fallback)
    if role == "principal" and script.teacher_only:
        return SathiMessage(id=message_id, role="sathi", text=principal_only)
    return SathiMessage(
        id=message_id,
        role="sathi",
        text=script.answer,
        students=script.students,
        table=script.table,
        confirm=script.confirm,
        citations=script.citations,
        actions=script.actions,
    )
