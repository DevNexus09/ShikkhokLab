"""Response models mirror src/types/*.ts field for field (camelCase on the wire)."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, SerializerFunctionWrapHandler, model_serializer
from pydantic.alias_generators import to_camel


class Schema(BaseModel):
    """An optional field (TS `x?: T`) that is None is left out of the JSON, as in TypeScript.
    A required field that may be null (TS `x: T | null`) is kept as null."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, frozen=True)

    @model_serializer(mode="wrap")
    def _omit_unset_optionals(self, handler: SerializerFunctionWrapHandler) -> Any:
        data = handler(self)
        for name, field in type(self).model_fields.items():
            if not field.is_required() and getattr(self, name) is None:
                data.pop(name, None)
                data.pop(field.alias or name, None)
        return data


class Bilingual(Schema):
    en: str
    bn: str


Topic = Literal["fractions", "decimals", "ratio"]
Role = Literal["teacher", "newTeacher", "mentor", "principal"]
PersonaId = Literal["rafi", "mitu", "sabbir", "nusrat", "tanvir"]
RubricKey = Literal["questions", "inclusion", "cleared", "checking", "clarity"]
