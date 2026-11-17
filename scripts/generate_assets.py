from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ICON_DIR = ROOT / "src" / "icons"
STORE_DIR = ROOT / "store" / "formatter"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
NAVY = (16, 36, 58, 255)
MINT = (61, 220, 151, 255)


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


def main() -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    (STORE_DIR / "icons").mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 48, 128):
        icon = draw_icon(size)
        icon.save(ICON_DIR / f"icon-{size}.png")
        icon.save(STORE_DIR / "icons" / f"icon-{size}.png")


if __name__ == "__main__":
    main()
