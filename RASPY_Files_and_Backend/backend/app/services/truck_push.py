from firebase_admin import messaging


def truck_push_options(title, body):
    return {
        "notification": messaging.Notification(title=title, body=body),
        "data": {"event_type": "truck_present"},
        "android": messaging.AndroidConfig(
            priority="high",
            notification=messaging.AndroidNotification(
                channel_id="garbage_collection_alerts",
                default_sound=True,
            ),
        ),
        "apns": messaging.APNSConfig(
            headers={"apns-push-type": "alert", "apns-priority": "10"},
            payload=messaging.APNSPayload(aps=messaging.Aps(sound="default")),
        ),
    }
