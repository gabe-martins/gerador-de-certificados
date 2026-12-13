import io
import json
import sqlite3
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader
from reportlab.pdfgen.canvas import Canvas

from server.main import create_app
from tools.create_profile import create_profile


@pytest.fixture
def profile(tmp_path):
    """A starter profile whose female artwork prints ARTE ALUNA."""
    directory = create_profile("curso", "Curso", tmp_path / "profile")
    meta_path = directory / "assets" / "modelos.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    canvas = Canvas(str(directory / "assets" / "aluna.pdf"), pagesize=(meta["page"]["width_pt"], meta["page"]["height_pt"]))
    canvas.drawString(100, 100, "ARTE ALUNA")
    canvas.save()
    meta["variants"] = {"f": "aluna.pdf"}
    meta_path.write_text(json.dumps(meta), encoding="utf-8")
    return directory


def row(**patch):
    return {"nome_aluno": "Ana Souza", "cidade": "Curitiba", "uf": "PR", "data": "2026-12-01", "modelo_id": "participacao"} | patch


def emit(client, *rows):
    return client.post("/api/emissoes", json={"request_id": str(uuid4()), "rows": list(rows)})


def texts(content):
    return [page.extract_text() for page in PdfReader(io.BytesIO(content)).pages]


def test_gender_picks_the_artwork_and_filters_history(tmp_path, profile):
    with TestClient(create_app(tmp_path / "data", profile=profile)) as client:
        assert "ARTE ALUNA" in texts(client.post("/api/preview", json=row(genero="f")).content)[0]
        assert "ARTE ALUNA" not in texts(client.post("/api/preview", json=row()).content)[0]
        job = emit(client, row(genero="f"), row(nome_aluno="Bruno Lima")).json()
        assert ["ARTE ALUNA" in t for t in texts(client.get(job["pdf_url"]).content)] == [True, False]
        for gender, name in (("f", "Ana Souza"), ("m", "Bruno Lima")):
            found = client.get("/api/emissoes", params={"genero": gender}).json()["items"]
            assert [i["nome_aluno"] for i in found] == [name]
        assert emit(client, row(genero="x")).status_code == 422
        csv = "nome;cidade;uf;data;modelo_id;gênero\nA;X;PR;2026-12-01;participacao;Aluna\nB;X;PR;2026-12-01;participacao;\nC;X;PR;2026-12-01;participacao;?\n"
        items = client.post("/api/lotes/importar", files={"file": ("a.csv", csv.encode())}, data={"defaults": '{"genero":"f"}'}).json()["items"]
        assert [i["row"]["genero"] for i in items] == ["f", "f", "?"]
        assert "genero" in items[2]["errors"]
        assert client.get("/api/lotes/modelo.csv").text.strip().endswith(";genero")


def test_profile_without_variant_records_gender_and_keeps_the_artwork(tmp_path):
    directory = create_profile("neutro", "Neutro", tmp_path / "profile")
    with TestClient(create_app(tmp_path / "data", profile=directory)) as client:
        job = emit(client, row(genero="f"), row(nome_aluno="Bruno Lima")).json()
        assert all("Certificamos a participação de" in t for t in texts(client.get(job["pdf_url"]).content))
        assert [i["genero"] for i in client.get("/api/emissoes").json()["items"]] == ["f", "m"]
        assert client.get("/api/lotes/modelo.csv").text.strip().endswith(";genero")


def test_old_database_keeps_history_as_not_informed(tmp_path, profile):
    data = tmp_path / "data"
    data.mkdir()
    with sqlite3.connect(data / "certificates.sqlite3") as conn:
        conn.executescript("""
          CREATE TABLE jobs (id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, payload_hash TEXT NOT NULL,
            created_at TEXT NOT NULL, template_version TEXT NOT NULL, count INTEGER NOT NULL);
          CREATE TABLE certificates (job_id TEXT NOT NULL REFERENCES jobs(id), position INTEGER NOT NULL,
            nome_aluno TEXT NOT NULL, cidade TEXT NOT NULL, uf TEXT NOT NULL, data TEXT NOT NULL,
            modelo_id TEXT NOT NULL, duplicate_key TEXT NOT NULL, PRIMARY KEY(job_id, position));
          INSERT INTO jobs VALUES('1','r','h','2026-01-01T00:00:00','v',1);
          INSERT INTO certificates VALUES('1',0,'Antiga','X','PR','2026-01-01','participacao','k');
        """)
    for _ in range(2):  # reopening must not migrate twice
        with TestClient(create_app(data, profile=profile)) as client:
            assert client.get("/api/emissoes").json()["items"][0]["genero"] == ""
            assert client.get("/api/emissoes", params={"genero": "m"}).json()["total"] == 0
    with TestClient(create_app(data, profile=profile)) as client:
        assert emit(client, row(genero="f")).status_code == 200
