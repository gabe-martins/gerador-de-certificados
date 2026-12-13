from pypdf import PdfReader

from server.profiles import ROOT

ASSETS = ROOT / "profiles" / "pagels-jiu-jitsu" / "assets"


def test_female_artwork_differs_only_in_the_wording():
    male, female = PdfReader(ASSETS / "modelos.pdf").pages, PdfReader(ASSETS / "modelos_aluna.pdf").pages
    assert len(male) == len(female) == 23
    for a, b in zip(male, female):
        def lines(page):
            return sorted(line.strip() for line in page.extract_text().splitlines() if line.strip())

        # A page left behind after modelos.pdf changes also fails here.
        assert lines(b) == sorted(line.replace("Confere ao aluno,", "Confere à aluna,") for line in lines(a))
        assert "Confere à aluna," in lines(b)
