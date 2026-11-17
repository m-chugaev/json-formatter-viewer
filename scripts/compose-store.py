import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CAPTURES = ROOT / "tmp-store-captures"
GRAPHICS = ROOT / "store" / "formatter" / "graphics"
SHOTS = ROOT / "store" / "formatter" / "screenshots"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
INK = (22, 18, 16, 255)
CORAL = (226, 61, 18, 255)
INDIGO = (47, 60, 255, 255)
PAPER = (255, 247, 241, 255)
ICE = (244, 246, 255, 255)

spec = importlib.util.spec_from_file_location("assets", ROOT / "scripts" / "generate_assets.py")
assets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)

HEADLINES = [
    ("raw", "Raw JSON to a tree"),
    ("beautify", "Beautify JSON in one click"),
    ("find", "Find anything instantly"),
    ("error", "Spot errors fast"),
    ("dark", "Dark theme"),
]


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(SANS, size)


def braces(px: int, fill: tuple[int, int, int, int]) -> Image.Image:
    left_canvas = Image.new("RGBA", (px * 3, px * 3), (0, 0, 0, 0))
    right_canvas = Image.new("RGBA", (px * 3, px * 3), (0, 0, 0, 0))
    face = font(px)
    ImageDraw.Draw(left_canvas).text((0, 0), "{", font=face, fill=fill)
    ImageDraw.Draw(right_canvas).text((0, 0), "}", font=face, fill=fill)
    left = left_canvas.crop(left_canvas.getbbox())
    right = right_canvas.crop(right_canvas.getbbox())
    gap = max(10, px // 8)
    width = left.width + gap + right.width
    height = max(left.height, right.height)
    image = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    image.paste(left, (0, (height - left.height) // 2), left)
    image.paste(right, (left.width + gap, (height - right.height) // 2), right)
    return image


def content_bbox(image: Image.Image) -> tuple[int, int, int, int]:
    arr = np.asarray(image.convert("RGBA"))
    red, green, blue, alpha = [arr[:, :, i].astype(np.int16) for i in range(4)]
    low = np.minimum(np.minimum(red, green), blue)
    high = np.maximum(np.maximum(red, green), blue)
    mask = (alpha >= 16) & (((high - low) > 28) | (low < 90))
    if not mask.any():
        return (0, 0, image.width, image.height)
    core = mask.copy()
    core[:, max(0, mask.shape[1] - 80) :] = False
    rows = np.where(core.any(axis=1))[0]
    cols = np.where(mask.any(axis=0))[0]
    if len(rows) == 0 or len(cols) == 0:
        ys, xs = np.where(mask)
        return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    return (int(cols.min()), int(rows.min()), int(cols.max()) + 1, int(rows.max()) + 1)


def tight_card(image: Image.Image, pad: int = 26) -> Image.Image:
    crop = image.convert("RGBA").crop(content_bbox(image))
    card = Image.new("RGBA", (crop.width + pad * 2, crop.height + pad * 2), (255, 255, 255, 255))
    card.paste(crop, (pad, pad))
    ImageDraw.Draw(card).rounded_rectangle(
        (1, 1, card.width - 2, card.height - 2),
        radius=22,
        outline=(226, 220, 214, 255),
        width=3,
    )
    return card


def fit(image: Image.Image, box: tuple[int, int]) -> Image.Image:
    image = image.convert("RGBA")
    scale = min(box[0] / image.width, box[1] / image.height)
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    return image.resize(size, Image.Resampling.LANCZOS)


def rounded(image: Image.Image, radius: int) -> Image.Image:
    image = image.convert("RGBA")
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, image.width - 1, image.height - 1), radius=radius, fill=255)
    image.putalpha(mask)
    return image


def shadow_paste(canvas: Image.Image, image: Image.Image, origin: tuple[int, int]) -> None:
    plate = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    shade = Image.new("RGBA", image.size, (40, 24, 16, 0))
    shade.putalpha(image.getchannel("A").point(lambda value: 70 if value else 0))
    shade = shade.filter(ImageFilter.GaussianBlur(12))
    plate.paste(shade, (origin[0] + 6, origin[1] + 12), shade)
    plate.paste(image, origin, image)
    canvas.alpha_composite(plate)


def paper(width: int, height: int, tint: tuple[int, int, int]) -> Image.Image:
    image = Image.new("RGB", (width, height), tint)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        mix = y / max(1, height - 1)
        color = tuple(int(tint[i] + (255 - tint[i]) * (1 - mix) * 0.35) for i in range(3))
        draw.line([(0, y), (width, y)], fill=color)
    return image.convert("RGBA")


def edge_margin(image: Image.Image, bg: tuple[int, int, int]) -> tuple[int, int, int, int]:
    arr = np.asarray(image.convert("RGB")).astype(np.int16)
    base = np.array(bg, dtype=np.int16)
    diff = np.abs(arr - base).sum(axis=2)
    mask = diff > 28
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return (image.width, image.height, image.width, image.height)
    return (int(xs.min()), int(image.width - 1 - xs.max()), int(ys.min()), int(image.height - 1 - ys.max()))


def tile(bg: Image.Image, glyph_fill: tuple[int, int, int, int], line_a: str, line_b: str, accent: tuple[int, int, int, int]) -> Image.Image:
    image = bg.copy()
    glyph = braces(118, glyph_fill)
    max_h = 210
    if glyph.height > max_h:
        glyph = glyph.resize((round(glyph.width * max_h / glyph.height), max_h), Image.Resampling.LANCZOS)
    x = 28
    y = (280 - glyph.height) // 2
    text_x = x + glyph.width + 16
    room = 440 - 28 - text_x
    size = 64
    while size > 28:
        face = font(size)
        if face.getlength(line_a) <= room and face.getlength(line_b) <= room:
            break
        size -= 2
    face = font(size)
    block_h = size + 8 + size
    text_y = (280 - block_h) // 2
    draw = ImageDraw.Draw(image)
    image.paste(glyph, (x, y), glyph)
    draw.text((text_x, text_y), line_a, font=face, fill=accent)
    draw.text((text_x, text_y + size + 8), line_b, font=face, fill=INK)
    return image


def variant_a() -> Image.Image:
    return tile(paper(440, 280, (255, 236, 224)), INK, "Format", "JSON", CORAL)


def variant_b() -> Image.Image:
    return tile(paper(440, 280, (228, 232, 255)), INDIGO, "JSON", "Formatter", INDIGO)


def preview(image: Image.Image) -> Image.Image:
    return image.convert("RGB").resize((275, 172), Image.Resampling.LANCZOS)


def headline_font(text: str) -> ImageFont.FreeTypeFont:
    size = 58
    while size > 34:
        face = font(size)
        if face.getlength(text) <= 1160:
            return face
        size -= 2
    return font(34)


def place_card(canvas: Image.Image, image: Image.Image, top: int) -> None:
    shadow_paste(canvas, image.convert("RGBA"), ((canvas.width - image.width) // 2, top))


def shot(title: str, body: Image.Image, box: tuple[int, int] = (1160, 600)) -> Image.Image:
    canvas = paper(1280, 800, (255, 236, 224))
    draw = ImageDraw.Draw(canvas)
    face = headline_font(title)
    draw.text((48, 28), title, font=face, fill=INK)
    draw.rounded_rectangle((48, 104, 168, 114), radius=4, fill=CORAL)
    fitted = fit(body, box)
    place_card(canvas, fitted, 132)
    return canvas


def text_crop(image: Image.Image, pad: int = 12) -> Image.Image:
    image = image.convert("RGBA")
    arr = np.asarray(image).astype(np.int16)
    height, width = arr.shape[:2]
    sample = np.median(arr[28:44, 70:110, :3].reshape(-1, 3), axis=0)
    diff = np.abs(arr[:, :, :3] - sample).sum(axis=2)
    mask = diff > 48
    inset = max(12, int(min(height, width) * 0.025))
    mask[:inset, :] = False
    mask[-inset:, :] = False
    mask[:, :inset] = False
    mask[:, -inset:] = False
    height, width = mask.shape
    grip = np.zeros_like(mask)
    grip[max(0, height - 36) :, max(0, width - 42) :] = True
    mask &= ~grip
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return image
    box = (
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(width, int(xs.max()) + 1 + pad),
        min(height, int(ys.max()) + 1 + pad),
    )
    return image.crop(box)


def rounded_card(size: tuple[int, int], fill: tuple[int, int, int, int], outline: tuple[int, int, int, int]) -> Image.Image:
    image = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(image).rounded_rectangle(
        (1, 1, size[0] - 2, size[1] - 2),
        radius=26,
        fill=fill,
        outline=outline,
        width=3,
    )
    return image


def paint_into(panel: Image.Image, text: Image.Image, margin: int) -> None:
    inner = (panel.width - margin * 2, panel.height - margin * 2)
    fitted = fit(text, inner)
    x = margin + (inner[0] - fitted.width) // 2
    y = margin + max(0, (inner[1] - fitted.height) // 2)
    panel.alpha_composite(fitted, (x, y))


def pair_board(
    left_name: str,
    right_name: str,
    left_label: str,
    right_label: str,
    left_ratio: float = 0.4,
) -> Image.Image:
    width, height = 1200, 668
    label_h = 54
    gap = 86
    card_h = height - label_h
    left_w = int((width - gap) * left_ratio)
    right_w = width - gap - left_w
    board = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(board)
    label = font(34)
    draw.text((6, 6), left_label, font=label, fill=INK)
    draw.text((left_w + gap + 6, 6), right_label, font=label, fill=CORAL)
    left = rounded_card((left_w, card_h), (255, 255, 255, 255), (226, 220, 214, 255))
    right = rounded_card((right_w, card_h), (255, 255, 255, 255), (226, 220, 214, 255))
    paint_into(left, text_crop(Image.open(CAPTURES / left_name)), 32)
    paint_into(right, text_crop(Image.open(CAPTURES / right_name)), 32)
    board.alpha_composite(left, (0, label_h))
    board.alpha_composite(right, (left_w + gap, label_h))
    draw.text((left_w + 24, label_h + card_h // 2 - 34), "→", font=font(54), fill=CORAL)
    return board


def dark_board() -> Image.Image:
    source = Image.open(CAPTURES / "dark.png").convert("RGBA")
    arr = np.asarray(source)
    pixel = np.median(arr[28:44, 70:110, :3].reshape(-1, 3), axis=0)
    fill = (int(pixel[0]), int(pixel[1]), int(pixel[2]), 255)
    panel = rounded_card((1200, 668), fill, (58, 74, 92, 255))
    paint_into(panel, text_crop(source), 40)
    return panel


def tight_ready(name: str) -> Image.Image:
    image = Image.open(CAPTURES / name).convert("RGBA")
    return rounded(tight_card(image, pad=36), 22)


def main() -> None:
    GRAPHICS.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    for old in SHOTS.glob("*.png"):
        old.unlink()
    tiles = {"a": variant_a(), "b": variant_b()}
    for key, image in tiles.items():
        rgb = image.convert("RGB")
        rgb.save(GRAPHICS / f"promo-440x280-{key}.png", optimize=True)
        preview(rgb).save(GRAPHICS / f"promo-440x280-{key}-275.png", optimize=True)
        print(key, "margin", edge_margin(rgb, rgb.getpixel((2, 2))))
    tiles["a"].convert("RGB").save(ROOT / "store" / "formatter" / "promo-440x280.png", optimize=True)
    marquee = paper(1400, 560, (255, 236, 224))
    glyph = braces(200, INK)
    word = font(120)
    lockup = glyph.width + 48 + int(word.getlength("Format"))
    origin = max(48, (1400 - lockup) // 2)
    marquee.paste(glyph, (origin, (560 - glyph.height) // 2), glyph)
    draw = ImageDraw.Draw(marquee)
    draw.text((origin + glyph.width + 48, 150), "Format", font=word, fill=CORAL)
    draw.text((origin + glyph.width + 48, 290), "JSON", font=font(128), fill=INK)
    marquee.convert("RGB").save(GRAPHICS / "marquee-1400x560.png", optimize=True)
    boards = {
        "raw": pair_board("raw-plain.png", "raw-light.png", "Raw", "Tree", 0.42),
        "beautify": pair_board("minified.png", "beautify.png", "Minified", "Formatted", 0.4),
        "find": tight_ready("find.png"),
        "error": tight_ready("error.png"),
        "dark": dark_board(),
    }
    for index, (key, title) in enumerate(HEADLINES, start=1):
        if key in {"raw", "beautify", "dark"}:
            image = shot(title, boards[key], (1200, 650))
        else:
            image = shot(title, boards[key], (1180, 620))
        image.convert("RGB").save(GRAPHICS / f"screenshot-{index}.png", optimize=True)
        image.convert("RGB").save(SHOTS / f"screenshot-{index}.png", optimize=True)


if __name__ == "__main__":
    main()
