import argparse

from firebase_admin import messaging
from firebase_admin.exceptions import FirebaseError

from app.database import SessionLocal
from app.models.user import Resident, User
from app.services.firebase_service import initialize_firebase
from app.services.truck_push import truck_push_options


def main():
    parser = argparse.ArgumentParser(
        description="Validate or send the truck sound alert to one test resident's registered phone."
    )
    parser.add_argument("resident_username", help="Username of your own test resident account")
    parser.add_argument("--send", action="store_true", help="Deliver the push. The default only validates it.")
    args = parser.parse_args()

    try:
        initialize_firebase()
    except FileNotFoundError:
        parser.exit(1, "Set FCM_CREDENTIALS_PATH in backend/.env to the private Firebase service-account JSON.\n")
    except ValueError:
        parser.exit(1, "The configured Firebase service-account JSON could not be loaded.\n")

    with SessionLocal() as db:
        token = (
            db.query(Resident.fcm_token)
            .join(User, User.user_id == Resident.user_id)
            .filter(
                User.username == args.resident_username,
                User.roles == "resident",
                User.is_active.is_(True),
                User.is_approved == 1,
            )
            .scalar()
        )
    if not token:
        parser.exit(1, "No registered phone for that approved resident. Sign in on the test phone first.\n")

    message = messaging.Message(
        token=token,
        **truck_push_options("TEST: Garbage Truck Detected", "Vision-Trak notification sound check."),
    )
    try:
        messaging.send(message, dry_run=not args.send)
    except FirebaseError as exc:
        parser.exit(1, f"Firebase rejected the test push ({exc.code}).\n")

    if args.send:
        print("Firebase accepted the test push for one phone. Check the phone for the sound.")
    else:
        print("Firebase validated the test push. Run again with --send to deliver it.")


if __name__ == "__main__":
    main()
