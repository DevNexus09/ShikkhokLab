from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response

from app.deps import (
    SESSION_COOKIE,
    AppSettings,
    ClientIp,
    Db,
    MaybeSignedIn,
    Me,
    clear_session_cookies,
    set_session_cookies,
)
from app.schemas.account import (
    Account,
    DemoLoginRequest,
    ForgotPasswordRequest,
    LoginRequest,
    OtpChallenge,
    OtpRequest,
    OtpVerifyRequest,
    ResetPasswordRequest,
    SignupRequest,
    VerifyEmailRequest,
)
from app.schemas.envelope import Envelope, Ok
from app.services import account, auth
from app.services.notify import Notifier

router = APIRouter(prefix="/auth", tags=["auth"])


def get_notifier(request: Request) -> Notifier:
    notifier: Notifier = request.app.state.notifier
    return notifier


Notify = Annotated[Notifier, Depends(get_notifier)]


class Browser:
    """Signs this browser in: a new session in the database and its cookies on the response."""

    def __init__(
        self, request: Request, response: Response, db: Db, settings: AppSettings, ip: ClientIp
    ) -> None:
        self._request, self._response = request, response
        self._db, self._settings, self._ip = db, settings, ip

    async def sign_in(self, user_id: str) -> Envelope[Account]:
        headers, cookies = self._request.headers, self._request.cookies
        token = await auth.start_session(
            self._db,
            user_id,
            self._ip,
            headers.get("user-agent", ""),
            cookies.get(SESSION_COOKIE),
        )
        set_session_cookies(self._response, self._settings, token)
        return Envelope(data=await account.get(self._db, user_id))


ThisBrowser = Annotated[Browser, Depends()]


@router.get("/session")
async def session(db: Db, me: MaybeSignedIn) -> Envelope[Account | None]:
    """Who is signed in. Null, not an error, when nobody is."""
    return Envelope(data=await account.get(db, me.user_id) if me else None)


@router.post("/signup")
async def signup(
    body: SignupRequest,
    db: Db,
    settings: AppSettings,
    notifier: Notify,
    tasks: BackgroundTasks,
    ip: ClientIp,
) -> Envelope[OtpChallenge]:
    """Texts a code. The account is created when the code comes back to /auth/otp/verify."""
    challenge = await auth.send_code(db, settings, notifier, tasks, body.phone, ip, signup=body)
    return Envelope(data=OtpChallenge(challenge_id=challenge))


@router.post("/otp/request")
async def otp_request(
    body: OtpRequest,
    db: Db,
    settings: AppSettings,
    notifier: Notify,
    tasks: BackgroundTasks,
    ip: ClientIp,
) -> Envelope[OtpChallenge]:
    challenge = await auth.send_code(db, settings, notifier, tasks, body.phone, ip)
    return Envelope(data=OtpChallenge(challenge_id=challenge))


@router.post("/otp/verify")
async def otp_verify(
    body: OtpVerifyRequest,
    db: Db,
    settings: AppSettings,
    notifier: Notify,
    tasks: BackgroundTasks,
    browser: ThisBrowser,
) -> Envelope[Account]:
    user_id, is_new = await auth.check_code(db, settings, body.challenge_id, body.code)
    if is_new:
        await auth.send_email_check(db, settings, notifier, tasks, user_id)
    return await browser.sign_in(user_id)


@router.post("/login")
async def login(
    body: LoginRequest, db: Db, ip: ClientIp, browser: ThisBrowser
) -> Envelope[Account]:
    user_id = await auth.check_password(db, body.email, body.password, ip)
    return await browser.sign_in(user_id)


@router.post("/demo")
async def demo(
    body: DemoLoginRequest, db: Db, settings: AppSettings, browser: ThisBrowser
) -> Envelope[Account]:
    return await browser.sign_in(await auth.demo_user(db, settings, body.role))


@router.post("/logout")
async def logout(db: Db, me: Me, response: Response) -> Envelope[Ok]:
    await auth.end_session(db, me.session_id)
    clear_session_cookies(response)
    return Envelope(data=Ok())


@router.post("/logout/others")
async def logout_others(db: Db, me: Me) -> Envelope[Ok]:
    await auth.end_other_sessions(db, me.user_id, me.session_id)
    return Envelope(data=Ok())


@router.post("/password/forgot")
async def forgot_password(
    body: ForgotPasswordRequest,
    db: Db,
    settings: AppSettings,
    notifier: Notify,
    tasks: BackgroundTasks,
    ip: ClientIp,
) -> Envelope[Ok]:
    await auth.send_reset_link(db, settings, notifier, tasks, body.email, ip)
    return Envelope(data=Ok())


@router.post("/password/reset")
async def reset_password(
    body: ResetPasswordRequest, db: Db, notifier: Notify, tasks: BackgroundTasks, ip: ClientIp
) -> Envelope[Ok]:
    await auth.reset_password(db, notifier, tasks, body.token, body.password, ip)
    return Envelope(data=Ok())


@router.post("/email/send")
async def send_email_check(
    db: Db, me: Me, settings: AppSettings, notifier: Notify, tasks: BackgroundTasks
) -> Envelope[Ok]:
    await auth.send_email_check(db, settings, notifier, tasks, me.user_id)
    return Envelope(data=Ok())


@router.post("/email/verify")
async def verify_email(
    body: VerifyEmailRequest, db: Db, me: Me, settings: AppSettings
) -> Envelope[Account]:
    await auth.verify_email(db, settings, me.user_id, body.token)
    return Envelope(data=await account.get(db, me.user_id))
