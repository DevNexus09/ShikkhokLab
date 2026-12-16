from app.schemas.base import Role, Schema


class Teacher(Schema):
    id: str
    name: str
    name_bn: str
    role: Role
    school: str
    subject: str
    years_teaching: int
    section_ids: list[str]
    mentor_id: str | None = None
    designation: str | None = None


class Student(Schema):
    id: str
    roll: int
    name: str
    section_id: str


class ClassSection(Schema):
    id: str
    class_level: int
    section: str
    name: str
    school: str
    teacher_id: str
    students: list[Student]


class AppNotification(Schema):
    id: str
    title: str
    time: str
    unread: bool
