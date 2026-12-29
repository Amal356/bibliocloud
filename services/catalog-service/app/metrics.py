import time

from fastapi import Request
from prometheus_client import Counter, Gauge, Histogram

HTTP_REQUESTS = Counter(
    "http_requests_total", "Nombre total de requêtes HTTP", ["method", "route", "status"]
)
HTTP_DURATION = Histogram(
    "http_request_duration_seconds", "Durée des requêtes HTTP", ["method", "route", "status"],
    buckets=[0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
)
LOANS_CREATED = Counter("loans_created_total", "Nombre d'emprunts créés")
LOANS_RETURNED = Counter("loans_returned_total", "Nombre de livres rendus")
ACTIVE_LOANS = Gauge("active_loans", "Emprunts en cours")


async def metrics_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    route = request.scope.get("route")
    path = route.path if route else "unknown"
    labels = (request.method, path, str(response.status_code))
    HTTP_REQUESTS.labels(*labels).inc()
    HTTP_DURATION.labels(*labels).observe(time.perf_counter() - start)
    return response
