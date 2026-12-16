"""Tokens, keyed hashes and password hashing. Pure functions, no I/O."""

import asyncio
import hashlib
import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError

# OWASP's low-memory argon2id setting: the API runs on 512 MB machines.
_hasher = PasswordHasher(time_cost=2, memory_cost=19_456, parallelism=1)
_DUMMY_HASH = _hasher.hash(secrets.token_hex())

OTP_DIGITS = 6
# Each hash holds 19 MB, so a burst of requests waits its turn instead of exhausting memory.
_hashing = asyncio.Semaphore(4)


def new_id(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(12)}"


def new_token() -> str:
    return secrets.token_urlsafe(32)


def new_otp() -> str:
    return f"{secrets.randbelow(10**OTP_DIGITS):0{OTP_DIGITS}d}"


def digest(token: str) -> str:
    """For random tokens only: they are too long to guess, so no key or salt is needed."""
    return hashlib.sha256(token.encode()).hexdigest()


def sign(secret: str, purpose: str, value: str) -> str:
    return hmac.new(secret.encode(), f"{purpose}:{value}".encode(), hashlib.sha256).hexdigest()


def same(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


async def hash_password(password: str) -> str:
    async with _hashing:
        return await asyncio.to_thread(_hasher.hash, password)


async def password_matches(stored: str | None, password: str) -> bool:
    """Does the same work when there is no account, so timing does not reveal which emails exist."""

    def check() -> bool:
        try:
            return _hasher.verify(stored or _DUMMY_HASH, password) and stored is not None
        except VerificationError:
            return False

    async with _hashing:
        return await asyncio.to_thread(check)
