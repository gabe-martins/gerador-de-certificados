"""Turn an uploaded picture of a signature into transparent artwork."""
import io

from PIL import Image, ImageChops, ImageEnhance, ImageOps

MAX_BYTES = 5_000_000
MAX_PIXELS = 25_000_000
MAX_SIZE = (1520, 596)
# Paper lighter than WHITE disappears; ink darker than INK stays opaque.
INK, WHITE = 200, 235


def render(content, brightness=100, contrast=100):
    try:
        image = Image.open(io.BytesIO(content), formats=("PNG", "JPEG"))
        if image.width * image.height > MAX_PIXELS:
            raise ValueError("A imagem é grande demais. Use uma com até 25 megapixels.")
        image = ImageOps.exif_transpose(image).convert("RGBA")
    except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError("Envie uma imagem PNG ou JPG válida.") from exc
    image.thumbnail(MAX_SIZE)
    alpha = image.getchannel("A")
    color = ImageEnhance.Brightness(image.convert("RGB")).enhance(brightness / 100)
    color = ImageEnhance.Contrast(color).enhance(contrast / 100)
    paper = color.convert("L").point(lambda v: max(0, min(255, (WHITE - v) * 255 // (WHITE - INK))))
    alpha = ImageChops.darker(alpha, paper)
    # Trim the empty margins so that centring centres the ink, not the photo.
    box = alpha.point(lambda v: 255 if v > 16 else 0).getbbox()
    if box is None:
        raise ValueError("A imagem ficou em branco. Reduza o brilho ou envie outra.")
    color.putalpha(alpha)
    return color.crop(box)
