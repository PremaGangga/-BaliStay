"""Dua komponen Streamlit. Hanya server yang menentukan hak akses sesi."""

import logging, os, secrets, time
import streamlit as st
import streamlit.components.v1 as components
from db import ROOT
from services import request
from portal import public_request

st.set_page_config(
    page_title="BaliStay • Reservasi Bali",
    page_icon="🌴",
    layout="wide",
    initial_sidebar_state="collapsed",
)
st.markdown(
    """<style>
header[data-testid="stHeader"],[data-testid="stToolbar"],#MainMenu,footer{display:none!important}
.stMainBlockContainer,.block-container{padding:0!important;max-width:none!important}
.stVerticalBlock{gap:0!important}
iframe{border:0!important;display:block}
</style>""",
    unsafe_allow_html=True,
)
guest_ui = components.declare_component("balistay_public", path=str(ROOT / "public"))
admin_ui = components.declare_component("balistay_admin", path=str(ROOT / "frontend"))
s = st.session_state


def change_role(logged_in):
    s.expires = time.monotonic() + 1800 if logged_in else 0
    s.reply = {}
    s.generation = s.get("generation", 0) + 1
    st.rerun()


def login(p):
    now = time.monotonic()
    s.failed = [t for t in s.get("failed", []) if now - t < 60]
    if len(s.failed) >= 5:
        raise ValueError("Tunggu satu menit sebelum mencoba lagi.")
    secret = os.getenv("BALISTAY_ADMIN_PASSWORD", "BaliStayDemo5!")
    if (
        not secret
        or p.get("user") != "admin"
        or not secrets.compare_digest(
            str(p.get("password", "")).encode(), secret.encode()
        )
    ):
        s.failed.append(now)
        raise ValueError("Nama pengguna atau kata sandi salah.")
    s.failed = []
    change_role(True)


if s.get("expires", 0) and time.monotonic() >= s.expires:
    change_role(False)
admin = bool(s.get("expires", 0))
reply = s.get("reply", {})
component = admin_ui if admin else guest_ui
message = component(
    reply=reply, key="view-" + str(s.get("generation", 0)), default=None
)
if (
    isinstance(message, dict)
    and message.get("uid")
    and message["uid"] != reply.get("uid")
):
    result = {"uid": message["uid"]}
    try:
        if admin:
            if message.get("action") == "logout":
                change_role(False)
            s.expires = time.monotonic() + 1800
            result["data"] = request(message)
        else:
            if message.get("action") == "login":
                login(message)
            result["data"] = public_request(message)
    except ValueError as exc:
        result["error"] = str(exc)
    except Exception:
        logging.exception("Permintaan BaliStay gagal")
        result["error"] = "Proses gagal. Periksa layanan PostgreSQL dan log server."
    s.reply = result
    st.rerun()
