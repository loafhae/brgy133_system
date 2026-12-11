from pathlib import Path

import firebase_admin
from firebase_admin import credentials

from app.config import settings


def initialize_firebase():
    try:
        return firebase_admin.get_app()
    except ValueError:
        credential_path = (
            Path(settings.FCM_CREDENTIALS_PATH)
            if settings.FCM_CREDENTIALS_PATH
            else Path(__file__).resolve().parents[1] / "serviceAccountKey.json"
        )
        return firebase_admin.initialize_app(credentials.Certificate(str(credential_path)))
