"""Generate the public 1200x627 social sharing cover from MedWaste assets."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "client" / "public"
OUT = PUBLIC / "media" / "medwaste-social-cover-v1.jpg"
SCALE = 2
W, H = 1200 * SCALE, 627 * SCALE


def p(value):
    return round(value * SCALE)


def font(name, size):
    windows = Path("C:/Windows/Fonts") / name
    fallback = Path("/usr/share/fonts/truetype/dejavu") / (
        "DejaVuSans-Bold.ttf" if "bd" in name else "DejaVuSans.ttf"
    )
    return ImageFont.truetype(str(windows if windows.exists() else fallback), p(size))


cream = (248, 249, 243)
gold = (247, 196, 39)
mint = (105, 222, 211)
canvas = Image.new("RGB", (W, H))
pixels = canvas.load()
for y in range(H):
    for x in range(W):
        t = x / W
        glow = max(0, 1 - ((x / SCALE - 960) / 580) ** 2 - ((y / SCALE - 300) / 540) ** 2)
        pixels[x, y] = (
            round(7 + 7 * t + 8 * glow),
            round(28 + 22 * t + 29 * glow),
            round(37 + 24 * t + 25 * glow),
        )

draw = ImageDraw.Draw(canvas)
for radius, alpha in [(226, 55), (260, 36), (295, 25), (335, 18)]:
    ring = Image.new("RGBA", (W, H))
    rd = ImageDraw.Draw(ring)
    cx, cy = p(975), p(305)
    rd.ellipse((cx - p(radius), cy - p(radius), cx + p(radius), cy + p(radius)),
               outline=(*mint, alpha), width=p(1.5))
    canvas = Image.alpha_composite(canvas.convert("RGBA"), ring)

glow_layer = Image.new("RGBA", (W, H))
gd = ImageDraw.Draw(glow_layer)
gd.ellipse((p(760), p(94), p(1160), p(494)), fill=(30, 210, 191, 52))
glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(p(75)))
canvas = Image.alpha_composite(canvas, glow_layer)
draw = ImageDraw.Draw(canvas)

# Strong frame and spacing keep the artwork readable in cropped link previews.
draw.rounded_rectangle((p(63), p(52), p(1137), p(575)), radius=p(33),
                       outline=(100, 155, 155, 105), width=p(1.3))
draw.rounded_rectangle((p(100), p(92), p(163), p(155)), radius=p(17), fill=(238, 249, 241))
logo = Image.open(PUBLIC / "logo-new.png").convert("RGBA")
logo.thumbnail((p(57), p(57)), Image.Resampling.LANCZOS)
canvas.alpha_composite(logo, (p(131.5) - logo.width // 2, p(123.5) - logo.height // 2))
draw = ImageDraw.Draw(canvas)
draw.text((p(177), p(93)), "MedWaste", font=font("georgiab.ttf", 41), fill=cream)
draw.rounded_rectangle((p(178), p(148), p(351), p(152)), radius=p(2), fill=gold)

draw.rounded_rectangle((p(100), p(205), p(384), p(240)), radius=p(17),
                       fill=(17, 73, 76), outline=(54, 142, 140, 170), width=p(1))
draw.text((p(119), p(213)), "SAFE  /  SIMPLE  /  RELIABLE",
          font=font("arialbd.ttf", 14), fill=mint)

draw.text((p(95), p(265)), "From pickup", font=font("georgiab.ttf", 72), fill=cream)
draw.text((p(95), p(352)), "to proof.", font=font("georgiab.ttf", 77), fill=gold)
draw.text((p(100), p(473)), "Medical waste management, made clear.",
          font=font("arial.ttf", 25), fill=(200, 227, 224))

# Pale medallion gives the dark logo enough contrast on every social surface.
shadow = Image.new("RGBA", (W, H))
sd = ImageDraw.Draw(shadow)
sd.ellipse((p(752), p(140), p(1126), p(514)), fill=(0, 0, 0, 110))
shadow = shadow.filter(ImageFilter.GaussianBlur(p(25)))
canvas = Image.alpha_composite(canvas, shadow)
draw = ImageDraw.Draw(canvas)
draw.ellipse((p(765), p(122), p(1115), p(472)), fill=(239, 248, 241),
             outline=(159, 233, 220), width=p(5))
logo = Image.open(PUBLIC / "logo-new.png").convert("RGBA")
logo.thumbnail((p(293), p(293)), Image.Resampling.LANCZOS)
canvas.alpha_composite(logo, (p(940) - logo.width // 2, p(297) - logo.height // 2))
draw = ImageDraw.Draw(canvas)
draw.rounded_rectangle((p(824), p(483), p(1057), p(522)), radius=p(19), fill=(10, 55, 64))
draw.text((p(851), p(494)), "PICKUP   •   TRACE   •   PROOF",
          font=font("arialbd.ttf", 12), fill=cream)
draw.rounded_rectangle((p(64), p(568), p(1136), p(575)), radius=p(3), fill=gold)

canvas.convert("RGB").resize((1200, 627), Image.Resampling.LANCZOS).save(
    OUT, "JPEG", quality=91, optimize=True, progressive=True
)
print(f"Generated {OUT}")
