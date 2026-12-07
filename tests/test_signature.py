import io
from uuid import uuid4
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from pypdf import PdfReader

from server.main import create_app
from server.signature import render
from tools.create_profile import create_profile


def picture(format="PNG", background="white", stroke=True, size=(600, 300)):
    image = Image.new("RGB", size, background)
    if stroke:
        ImageDraw.Draw(image).line((100, 100, 500, 200), fill="navy", width=12)
    output = io.BytesIO()
    image.save(output, format)
    return output.getvalue()


@pytest.fixture
def client(tmp_path):
    # A neutral profile of its own: artwork without images, whatever the installed default is.
    profile = create_profile("curso-assinatura", "Curso", tmp_path / "profile")
    with TestClient(create_app(tmp_path / "data", profile=profile)) as c:
        yield c


def send(client, content, method="put", url="/api/assinatura", **data):
    files = {"file": ("assinatura.png", content)} if content is not None else None
    return client.request(method.upper(), url, files=files, data=data)


def images(content):
    return len(PdfReader(io.BytesIO(content)).pages[0].images)


def issue(client):
    row = {"nome_aluno": f"Pessoa {uuid4()}", "cidade": "Lages", "uf": "SC", "data": "2026-12-07", "modelo_id": "participacao"}
    result = client.post("/api/emissoes", json={"request_id": str(uuid4()), "rows": [row]}).json()
    return client.get(result["pdf_url"]).content


@pytest.mark.parametrize("format", ["PNG", "JPEG"])
def test_white_paper_becomes_transparent_and_margins_are_trimmed(format):
    result = render(picture(format))
    assert result.mode == "RGBA" and result.width < 450 and result.height < 150
    assert result.getchannel("A").getextrema() == (0, 255)


def test_rejects_what_is_not_a_signature_image(client):
    for content in (b"not an image", picture("GIF"), picture(stroke=False)):
        assert send(client, content).status_code == 422
    assert send(client, b"0" * 5_000_001).status_code == 413
    assert send(client, picture(), brightness=500).status_code == 422
    assert send(client, None).status_code == 422
    assert client.get("/api/assinatura").json()["custom"] is False


def test_signature_is_previewed_saved_applied_and_removed(client):
    unsigned = issue(client)
    preview = send(client, picture(), "post", "/api/assinatura/preview")
    assert preview.status_code == 200 and images(preview.content) == 1
    assert client.get("/api/assinatura").json()["custom"] is False

    saved = send(client, picture("JPEG"), brightness=90, contrast=120, offset_x=5, offset_y=-3).json()
    assert saved == {"enabled": True, "custom": True, "brightness": 90, "contrast": 120, "offset_x": 5, "offset_y": -3}
    # Adjusting again does not require uploading the file again.
    assert send(client, None, offset_x=0).json()["offset_x"] == 0
    assert images(issue(client)) == 1
    assert images(client.post("/api/preview", json={}).content) == 1
    assert images(unsigned) == 0
    first = client.get("/api/emissoes").json()["items"][-1]
    assert client.get(f'/api/emissoes/{first["job_id"]}/pdf').content == unsigned

    client.delete("/api/emissoes?confirmacao=sim")
    assert client.get("/api/assinatura").json()["custom"] is True
    backup = ZipFile(io.BytesIO(client.get("/api/backup").content))
    assert any(name.endswith(".sqlite3") for name in backup.namelist())

    assert client.delete("/api/assinatura").json()["custom"] is False
    assert images(issue(client)) == 0


def test_other_sites_cannot_change_the_signature(client):
    response = client.put("/api/assinatura", files={"file": ("a.png", picture())}, headers={"Origin": "https://other.example"})
    assert response.status_code == 403
