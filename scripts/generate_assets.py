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


def draw_icon_16() -> Image.Image:
    rows = [
        "................",
        "................",
        "..############..",
        "..#**......**#..",
        "..#*#......#*#..",
        "..#*#......#*#..",
        "..#*#......#*#..",
        "..##*......*##..",
        "..#*#......#*#..",
        "..#*#......#*#..",
        "..#*#......#*#..",
        "..#**......**#..",
        "..############..",
        "..############..",
        "................",
        "................",
    ]
    image = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    pixels = image.load()
    for y, row in enumerate(rows):
        for x, cell in enumerate(row):
            if cell == "#":
                pixels[x, y] = NAVY
            elif cell == "*":
                pixels[x, y] = MINT
    for point in ((2, 2), (13, 2), (2, 13), (13, 13)):
        pixels[point] = (0, 0, 0, 0)
    return image


def draw_icon(size: int) -> Image.Image:
    if size == 16:
        return draw_icon_16()
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    pad = max(1, round(size * 16 / 128))
    radius = max(1, round(size * 8 / 128))
    art = size - (pad * 2)
    draw.rounded_rectangle(
        [pad, pad, size - 1 - pad, size - 1 - pad],
        radius=radius,
        fill=NAVY,
    )
    font = ImageFont.truetype(SANS, max(8, round(art * 0.78)))
    center = size / 2
    gap = art * 0.2
    baseline = center + size * 0.02
    draw.text((center - gap, baseline), "{", font=font, fill=MINT, anchor="mm")
    draw.text((center + gap, baseline), "}", font=font, fill=MINT, anchor="mm")
    return image


def draw_promo() -> Image.Image:
    width, height = 440, 280
    image = Image.new("RGB", (width, height), (16, 36, 58))
    draw = ImageDraw.Draw(image)
    for y in range(height):
        mix = y / height
        color = (int(16 + 10 * mix), int(36 + 20 * mix), int(58 + 16 * mix))
        draw.line([(0, y), (width, y)], fill=color)
    icon = draw_icon(112)
    image.paste(icon, (18, 14), icon)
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
