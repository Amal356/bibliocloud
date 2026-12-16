"""Client REST vers notification-service.

Une panne de notification-service ne doit pas bloquer un emprunt :
l'erreur est journalisée et comptée dans une métrique Prometheus.
"""
import logging

import httpx
from prometheus_client import Counter

from app import config

log = logging.getLogger("catalog.notifier")

NOTIFICATION_FAILURES = Counter(
    "notification_send_failures_total", "Échecs d'envoi vers notification-service"
)


def send_notification(user_id: str, type_: str, message: str, loan_id: int | None = None) -> bool:
    try:
        resp = httpx.post(
            f"{config.NOTIFICATION_URL}/notifications",
            json={"userId": user_id, "type": type_, "message": message, "loanId": loan_id},
            headers={"X-Internal-Token": config.INTERNAL_TOKEN},
            timeout=3,
        )
        resp.raise_for_status()
        return True
    except httpx.HTTPError as exc:
        NOTIFICATION_FAILURES.inc()
        log.warning("Notification non envoyée (%s) : %s", type_, exc)
        return False
