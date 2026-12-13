"""Build modelos_aluna.pdf: the same artwork reading "Confere à aluna,".

Run again whenever modelos.pdf changes. The original line is emptied and written
again, same font, size, baseline and centre: the embedded subset has no "à".
"""
import argparse
import io
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ByteStringObject, ContentStream, NameObject
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

# "Confere ao aluno," as encoded by the font subset embedded in modelos.pdf.
MALE = bytes.fromhex("01 02 03 04 05 06 05 07 08 02 07 08 09 0a 03 02 0b")
FONT = "LiberationSans"
pdfmetrics.registerFont(TTFont(FONT, str(Path(__file__).with_name("LiberationSans-Regular.ttf"))))


def build(assets):
    writer = PdfWriter()
    reader = PdfReader(assets / "modelos.pdf")
    writer.clone_document_from_reader(reader)
    writer.pdf_header = reader.pdf_header
    for number, page in enumerate(writer.pages, 1):
        content = ContentStream(page.get_contents(), writer)
        position, found = None, []
        for values, operator in content.operations:
            if operator == b"Td":
                position = [float(value) for value in values]
            elif operator == b"Tf":
                size = float(values[1])
            elif operator == b"Tj" and getattr(values[0], "original_bytes", values[0]) == MALE:
                found.append((values, position, size))
        if len(found) != 1:
            raise ValueError(f"Página {number}: texto 'Confere ao aluno,' não encontrado.")
        values, (x, y), size = found[0]
        values[0] = ByteStringObject(b"")
        page[NameObject("/Contents")] = writer._add_object(content)
        centre = x + pdfmetrics.stringWidth("Confere ao aluno,", FONT, size) / 2
        overlay = io.BytesIO()
        canvas = Canvas(overlay, pagesize=(float(page.mediabox.width), float(page.mediabox.height)))
        canvas.setFont(FONT, size)
        canvas.drawCentredString(centre, y, "Confere à aluna,")
        canvas.save()
        page.merge_page(PdfReader(overlay).pages[0])
    partial = assets / "modelos_aluna.pdf.partial"
    with partial.open("wb") as output:
        writer.write(output)
    partial.replace(assets / "modelos_aluna.pdf")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=Path(__file__).resolve().parents[1] / "assets")
    build(parser.parse_args().assets)
