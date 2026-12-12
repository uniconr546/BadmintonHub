import json
import logging
from urllib import error as urllib_error
from urllib import request as urllib_request
from django.conf import settings
from django.core.mail import EmailMultiAlternatives

logger = logging.getLogger(__name__)


def _send_via_brevo_api(to_email, to_name, subject, html_body, text_body):
    api_key = getattr(settings, "BREVO_API_KEY", "").strip()
    sender_email = (getattr(settings, "EMAIL_HOST_USER", "") or "noreply@badmintonhub.vn").strip()
    payload = {
        "sender": {"name": "BadmintonHub", "email": sender_email},
        "to": [{"email": to_email, "name": to_name or to_email}],
        "subject": subject,
        "htmlContent": html_body,
        "textContent": text_body,
    }
    req = urllib_request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "accept": "application/json",
            "content-type": "application/json",
            "api-key": api_key,
        },
        method="POST",
    )
    try:
        with urllib_request.urlopen(req, timeout=15) as resp:
            if resp.status not in (200, 201, 202):
                raise RuntimeError(f"Brevo API HTTP {resp.status}")
    except urllib_error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"Brevo API loi {exc.code}: {err_body}")


def send_otp_email(user, otp_code, purpose):
    expire_minutes = getattr(settings, "OTP_EXPIRE_MINUTES", 10)
    if purpose == "REGISTER":
        subject = "[BadmintonHub] Mã OTP xác thực đăng ký tài khoản"
        title = "Xác thực đăng ký tài khoản BadmintonHub"
        intro = "Cảm ơn bạn đã đăng ký tài khoản tại <strong>BadmintonHub</strong>. Vui lòng nhập mã OTP bên dưới để kích hoạt tài khoản của bạn:"
    else:
        subject = "[BadmintonHub] Mã OTP xác nhận đổi mật khẩu"
        title = "Xác nhận đổi mật khẩu tài khoản BadmintonHub"
        intro = "Chúng tôi nhận được yêu cầu đổi mật khẩu cho tài khoản <strong>BadmintonHub</strong> của bạn. Vui lòng nhập mã OTP bên dưới để hoàn tất:"

    text_body = (
        f"Xin chào {user.full_name},\n\n"
        f"Mã OTP xác thực của bạn tại BadmintonHub là: {otp_code}\n"
        f"Mã có hiệu lực trong {expire_minutes} phút và chỉ sử dụng được một lần.\n"
        f"Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.\n\n"
        f"Trân trọng,\nĐội ngũ hỗ trợ BadmintonHub"
    )

    from_display = getattr(settings, "DEFAULT_FROM_EMAIL", "") or getattr(settings, "EMAIL_HOST_USER", "")
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #059669; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px;">BadmintonHub</h2>
      </div>
      <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
        <h3 style="margin-top: 0; color: #0f172a;">{title}</h3>
        <p>Xin chào <strong>{user.full_name}</strong>,</p>
        <p>{intro}</p>
        <div style="margin: 24px 0; text-align: center;">
          <span style="display: inline-block; font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px 28px; background: #ecfdf5; color: #047857; border: 1px dashed #10b981; border-radius: 10px;">
            {otp_code}
          </span>
        </div>
        <p style="font-size: 13px; color: #475569;">
          • Mã OTP có hiệu lực trong <strong>{expire_minutes} phút</strong> và chỉ được sử dụng <strong>1 lần</strong>.<br/>
          • Tuyệt đối không chia sẻ mã này cho bất kỳ ai.<br/>
          • Nếu bạn cần hỗ trợ, vui lòng liên hệ quản trị viên qua email: {from_display}.
        </p>
      </div>
      <div style="background: #f8fafc; padding: 14px 24px; font-size: 12px; color: #64748b; text-align: center;">
        © BadmintonHub - Hệ thống quản lý sân cầu lông &amp; phụ kiện trực tuyến
      </div>
    </div>
    """

    if getattr(settings, "BREVO_API_KEY", "").strip():
        _send_via_brevo_api(user.email, user.full_name, subject, html_body, text_body)
        logger.info("Sent %s OTP email via Brevo API to user_id=%s", purpose, user.user_id)
        return

    if not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD:
        raise RuntimeError("May chu chua cau hinh BREVO_API_KEY hoac Gmail SMTP trong .env.")

    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    msg.attach_alternative(html_body, "text/html")
    msg.send(fail_silently=False)
    logger.info("Sent %s OTP email via SMTP to user_id=%s", purpose, user.user_id)