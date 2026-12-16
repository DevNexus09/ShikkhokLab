"""Sign-in, onboarding and settings. Requests are checked here; responses mirror src/types."""

import re
import unicodedata
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, Field, StringConstraints, model_validator

from app.schemas.base import Role, Schema, Topic
from app.schemas.school import Teacher

PHONE = re.compile(r"(?:\+?88)?0(1[3-9]\d{8})")
EMAIL = re.compile(r"[^\s@<>\"']+@[^\s@<>\"']+\.[^\s@<>\"']+")


def _phone(value: str) -> str:
    """'01712-345678', '+880 1712 345678' or Bangla digits -> '+8801712345678'."""
    digits = "".join(
        str(unicodedata.digit(c)) if c.isdigit() else c for c in value if c not in " -"
    )
    if not (match := PHONE.fullmatch(digits)):
        raise ValueError("Enter a Bangladeshi mobile number, like 01712345678.")
    return f"+880{match.group(1)}"


def _email(value: str) -> str:
    if not EMAIL.fullmatch(value):
        raise ValueError("Enter a valid email address.")
    return value.lower()


def _nfc(value: str) -> str:
    return unicodedata.normalize("NFC", value)


Phone = Annotated[str, Field(max_length=30), AfterValidator(_phone)]
Email = Annotated[str, Field(max_length=254), AfterValidator(_email)]
# Bangla text is stored NFC-normalized so searches and comparisons work.
Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=120),
    AfterValidator(_nfc),
]
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]
Years = Literal["0", "1-2", "3-5", "6-10", "10+"]


class SignupRequest(Schema):
    name: Name
    email: Email
    phone: Phone
    school: Name
    role: Role
    password: NewPassword


class LoginRequest(Schema):
    email: Email
    password: Annotated[str, Field(max_length=128)]


class OtpRequest(Schema):
    phone: Phone


class OtpChallenge(Schema):
    challenge_id: str


class OtpVerifyRequest(Schema):
    challenge_id: Annotated[str, Field(max_length=64)]
    code: Annotated[str, Field(pattern=r"^\d{6}$")]


class VerifyEmailRequest(Schema):
    token: Annotated[str, Field(max_length=128)]


class ForgotPasswordRequest(Schema):
    email: Email


class ResetPasswordRequest(Schema):
    token: Annotated[str, Field(max_length=128)]
    password: NewPassword


class DemoLoginRequest(Schema):
    role: Role


class Preferences(Schema):
    practice_mode: Literal["voice", "text"] = "voice"
    roll_only: bool = False
    auto_share: bool = False  # sends every marked lesson to the mentor
    notify_mentor: bool = True
    notify_recheck: bool = True
    notify_weekly: bool = False
    notify_sms: bool = False
    topics: list[Topic] = Field(default=[])


class PreferencesPatch(Schema):
    practice_mode: Literal["voice", "text"] | None = None
    roll_only: bool | None = None
    auto_share: bool | None = None
    notify_mentor: bool | None = None
    notify_recheck: bool | None = None
    notify_weekly: bool | None = None
    notify_sms: bool | None = None
    topics: list[Topic] | None = None


class ProfilePatch(Schema):
    name: Name | None = None
    name_bn: Name | None = None
    subject: Name | None = None
    years_teaching: Annotated[int, Field(ge=0, le=60)] | None = None


class SchoolSettingsPatch(Schema):
    name: Name | None = None
    delete_photos_after_days: Literal[1, 7, 30] | None = None


class ConsentRequest(Schema):
    signed_by: Name
    document_key: Annotated[str, Field(max_length=200)] | None = None  # the uploaded scan


class QualityConsentRequest(Schema):
    signed_by: Name


class Account(Teacher):
    """The signed-in person. Before onboarding, role and school are what they typed at sign-up."""

    email: str | None = None
    email_verified: bool
    phone: str | None = None
    onboarded: bool
    is_admin: bool
    is_demo: bool
    is_platform_admin: bool  # our own staff: may open the admin console
    preferences: Preferences
    delete_photos_after_days: int
    consent_signed_by: str | None = None
    quality_consent_signed_by: str | None = None  # optional: keeps answer boxes for quality checks


class NewSection(Schema):
    class_level: Annotated[int, Field(ge=6, le=8)]
    section: Annotated[str, Field(pattern=r"^[A-Z]$")]
    students: Annotated[int, Field(ge=1, le=150)]


class OnboardingRequest(Schema):
    role: Role
    school: Name
    years: Years
    classes: Annotated[list[NewSection], Field(max_length=30)]
    topics: Annotated[list[Topic], Field(min_length=1, max_length=3)]
    consent_signed_by: Name | None = None

    @model_validator(mode="after")
    def _no_repeated_class(self) -> Self:
        keys = [(c.class_level, c.section) for c in self.classes]
        if len(keys) != len(set(keys)):
            raise ValueError("The same class was added twice.")
        return self


class ImportRequest(Schema):
    csv: Annotated[str, Field(max_length=50_000)]
    commit: bool = False  # false = preview only


class ImportRow(Schema):
    line: int
    roll: str
    name: str
    name_bn: str
    status: Literal["new", "update", "error"]
    error: str | None = None


class ImportResult(Schema):
    rows: list[ImportRow]
    saved: bool
