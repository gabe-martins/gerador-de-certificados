from pypdf import PdfReader

from server.profiles import ROOT

ASSETS = ROOT / "profiles" / "pagels-jiu-jitsu" / "assets"


def test_female_artwork_differs_only_in_the_wording():
    male, female = PdfReader(ASSETS / "modelos.pdf").pages, PdfReader(ASSETS / "modelos_aluna.pdf").pages
    assert len(male) == len(female) == 23
    for a, b in zip(male, female):
        # A page left behind after modelos.pdf changes also fails here.
        before, after = a.get_contents().get_data(), b.get_contents().get_data()
        assert "Confere ao aluna," in b.extract_text()
        assert b.extract_text() == a.extract_text().replace("ao aluno,", "ao aluna,")
        assert [op for op in a.get_contents().operations if op[1] != b"Tj"] == [op for op in b.get_contents().operations if op[1] != b"Tj"]
        assert before != after
