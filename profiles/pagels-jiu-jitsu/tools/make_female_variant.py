"""Build modelos_aluna.pdf: the same artwork reading "Confere ao aluna,".

Run again whenever modelos.pdf changes. Only the last "o" of "aluno" becomes "a":
both glyphs are already embedded and equally wide, so nothing moves.
"""
import argparse
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ByteStringObject, ContentStream, NameObject

# "Confere ao aluno," in the embedded font subset; 0x02 is "o" and 0x08 is "a".
MALE = bytes.fromhex("01 02 03 04 05 06 05 07 08 02 07 08 09 0a 03 02 0b")
FEMALE = MALE[:-2] + b"\x08" + MALE[-1:]


def build(assets):
    reader = PdfReader(assets / "modelos.pdf")
    writer = PdfWriter()
    writer.clone_document_from_reader(reader)
    writer.pdf_header = reader.pdf_header
    for number, page in enumerate(writer.pages, 1):
        content = ContentStream(page.get_contents(), writer)
        found = [values for values, operator in content.operations
                 if operator == b"Tj" and getattr(values[0], "original_bytes", values[0]) == MALE]
        if len(found) != 1:
            raise ValueError(f"Página {number}: texto 'Confere ao aluno,' não encontrado.")
        found[0][0] = ByteStringObject(FEMALE)
        page[NameObject("/Contents")] = writer._add_object(content)
        if "Confere ao aluna," not in page.extract_text():
            raise ValueError(f"Página {number}: a troca do texto falhou.")
    partial = assets / "modelos_aluna.pdf.partial"
    with partial.open("wb") as output:
        writer.write(output)
    partial.replace(assets / "modelos_aluna.pdf")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=Path(__file__).resolve().parents[1] / "assets")
    build(parser.parse_args().assets)
