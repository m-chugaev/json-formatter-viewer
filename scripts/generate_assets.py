from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ICON_DIR = ROOT / "src" / "icons"
STORE_DIR = ROOT / "store" / "formatter"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SANS_REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
NAVY = (16, 36, 58, 255)
MINT = (61, 220, 151, 255)
CREAM = (244, 247, 251, 255)
INK = (232, 238, 245, 255)
MUTED = (176, 196, 186, 255)


def brace_glyph(font_px: int, stroke: int, text: str) -> Image.Image:
    span = font_px * 6
    image = Image.new("RGBA", (span, span), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(MONO, font_px)
    draw.text(
        (span / 2, span / 2),
        text,
        font=font,
        fill=MINT,
        anchor="mm",
        stroke_width=stroke,
        stroke_fill=NAVY,
    )
    return image.crop(image.getbbox())


def brace_pair(font_px: int, stroke: int, gap: int) -> Image.Image:
    left = brace_glyph(font_px, stroke, "{")
    right = brace_glyph(font_px, stroke, "}")
    height = max(left.height, right.height)
    width = left.width + gap + right.width
    image = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    image.paste(left, (0, (height - left.height) // 2), left)
    image.paste(right, (left.width + gap, (height - right.height) // 2), right)
    return image.crop(image.getbbox())


def draw_icon(size: int) -> Image.Image:
    target = round(size * 96 / 128)
    limit = size - 2
    stroke = 0 if size < 24 else max(1, round(size / 42))
    chosen = None
    for font_px in range(4, size * 3):
        for gap in range(1, max(5, size // 16)):
            art = brace_pair(font_px, stroke, gap)
            if art.width > limit or art.height > limit:
                continue
            score = (
                abs(art.width - target) + abs(art.height - target),
                abs(art.width - art.height),
                -(art.width * art.height),
            )
            if chosen is None or score < chosen[0]:
                chosen = (score, art)
    art = chosen[1]
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    image.paste(art, ((size - art.width) // 2, (size - art.height) // 2), art)
    return image


def draw_promo() -> Image.Image:
    width, height = 440, 280
    image = Image.new("RGB", (width, height), (16, 36, 58))
    draw = ImageDraw.Draw(image)
    for y in range(height):
        mix = y / height
        color = (int(16 + 10 * mix), int(36 + 20 * mix), int(58 + 16 * mix))
        draw.line([(0, y), (width, y)], fill=color)
    icon = draw_icon(132)
    image.paste(icon, (8, 6), icon)
    title_font = ImageFont.truetype(SANS, 30)
    sub_font = ImageFont.truetype(SANS, 26)
    body_font = ImageFont.truetype(SANS_REGULAR, 18)
    tree_font = ImageFont.truetype(MONO, 18)
    draw.text((142, 32), "JSON Formatter", font=title_font, fill=CREAM)
    draw.text((142, 72), "& Viewer", font=sub_font, fill=MINT)
    draw.rounded_rectangle([28, 132, 412, 248], radius=16, fill=(12, 28, 46))
    tree = '{ "active": true, "wind": 14 }'
    draw.text((48, 168), tree, font=tree_font, fill=INK)
    draw.text((28, 256), "Beautify, validate, and read JSON", font=body_font, fill=MUTED)
    return image


def main() -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    (STORE_DIR / "icons").mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 48, 128):
        icon = draw_icon(size)
        icon.save(ICON_DIR / f"icon-{size}.png")
        icon.save(STORE_DIR / "icons" / f"icon-{size}.png")
    draw_promo().save(STORE_DIR / "promo-440x280.png")


if __name__ == "__main__":
    main()
