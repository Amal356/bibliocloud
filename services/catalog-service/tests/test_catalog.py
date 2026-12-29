from datetime import timedelta

from tests.conftest import ADMIN, MEMBER, OTHER


def add_book(client, isbn="9782070368228", copies=1):
    res = client.post("/books", headers=ADMIN, json={
        "title": "L'Étranger", "author": "Albert Camus", "isbn": isbn, "total_copies": copies,
    })
    assert res.status_code == 201
    return res.json()


def test_admin_ajoute_un_livre(client):
    book = add_book(client, copies=3)
    assert book["available_copies"] == 3


def test_membre_ne_peut_pas_ajouter(client):
    res = client.post("/books", headers=MEMBER, json={"title": "X", "author": "Y", "isbn": "1234567890"})
    assert res.status_code == 403


def test_isbn_en_double(client):
    add_book(client)
    res = client.post("/books", headers=ADMIN, json={"title": "X", "author": "Y", "isbn": "9782070368228"})
    assert res.status_code == 409


def test_recherche(client):
    add_book(client)
    assert len(client.get("/books", params={"search": "camus"}).json()) == 1
    assert client.get("/books", params={"search": "hugo"}).json() == []


def test_sans_token_401(client):
    assert client.post("/loans", json={"book_id": 1}).status_code == 401


def test_emprunt_et_retour(client, sent):
    book = add_book(client)
    loan = client.post("/loans", headers=MEMBER, json={"book_id": book["id"]})
    assert loan.status_code == 201
    assert client.get(f"/books/{book['id']}").json()["available_copies"] == 0
    assert ("2", "LOAN_CONFIRMED") in sent

    ret = client.post(f"/loans/{loan.json()['id']}/return", headers=MEMBER)
    assert ret.status_code == 200
    assert client.get(f"/books/{book['id']}").json()["available_copies"] == 1
    assert ("2", "RETURN_CONFIRMED") in sent


def test_plus_d_exemplaire(client):
    book = add_book(client)
    client.post("/loans", headers=MEMBER, json={"book_id": book["id"]})
    assert client.post("/loans", headers=OTHER, json={"book_id": book["id"]}).status_code == 409


def test_retour_par_un_autre_membre_refuse(client):
    book = add_book(client)
    loan = client.post("/loans", headers=MEMBER, json={"book_id": book["id"]}).json()
    assert client.post(f"/loans/{loan['id']}/return", headers=OTHER).status_code == 403


def test_mes_emprunts(client):
    book = add_book(client)
    client.post("/loans", headers=MEMBER, json={"book_id": book["id"]})
    assert len(client.get("/loans/me", headers=MEMBER).json()) == 1
    assert client.get("/loans/me", headers=OTHER).json() == []


def test_alerte_retard(client, sent, monkeypatch):
    book = add_book(client)
    client.post("/loans", headers=MEMBER, json={"book_id": book["id"]})
    # On avance l'horloge de 30 jours
    from app import main
    real_now = main.now
    monkeypatch.setattr(main, "now", lambda: real_now() + timedelta(days=30))
    assert client.post("/loans/check-overdue", headers=ADMIN).json() == {"overdue_notified": 1}
    assert ("2", "LOAN_OVERDUE") in sent
    # Pas de double alerte
    assert client.post("/loans/check-overdue", headers=ADMIN).json() == {"overdue_notified": 0}


def test_health_et_metrics(client):
    assert client.get("/health").json()["status"] == "UP"
    assert "http_requests_total" in client.get("/metrics").text
