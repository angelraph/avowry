# Builds the web logo assets from the original brand PNG (transparent, with a soft glow).
# Usage: python scripts/brand-assets.py
from PIL import Image, ImageDraw, ImageFont

SRC = "public/brand/avowry-logo-original.png"
NAVY = (11, 28, 69)

src = Image.open(SRC).convert("RGBA")


def clean(im: Image.Image) -> Image.Image:
    """Drop the soft glow: keep solid pixels, keep anti-aliased edges crisp."""
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v < 90 else min(255, int((v - 90) * 255 / 120)))
    return Image.merge("RGBA", (r, g, b, a))


def trim(im: Image.Image, pad: int = 0) -> Image.Image:
    box = im.getchannel("A").getbbox()
    im = im.crop(box)
    if pad:
        out = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
        out.paste(im, (pad, pad), im)
        im = out
    return im


def whiten(im: Image.Image) -> Image.Image:
    """Navy parts become white, the gold check stays gold (for dark backgrounds)."""
    px = im.load()
    out = im.copy()
    po = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and not (r > 150 and g > 110 and b < 120):  # not gold
                po[x, y] = (255, 255, 255, a)
    return out


def fit(im: Image.Image, h: int) -> Image.Image:
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


base = clean(src)
mark = trim(base.crop((440, 170, 1100, 600)))
lockup = trim(base)

fit(mark, 256).save("public/brand/avowry-mark.png")
fit(whiten(mark), 256).save("public/brand/avowry-mark-white.png")
fit(lockup, 400).save("public/brand/avowry-logo.png")
fit(whiten(lockup), 400).save("public/brand/avowry-logo-white.png")

# favicon and touch icon: the mark on a white rounded square
def icon(size: int, path: str, radius_ratio: float = 0.22):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bg = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * radius_ratio), fill=255)
    canvas.paste(bg, (0, 0), m)
    mk = fit(mark, int(size * 0.62))
    if mk.width > size * 0.8:
        mk = mk.resize((int(size * 0.8), round(mk.height * size * 0.8 / mk.width)), Image.LANCZOS)
    canvas.alpha_composite(mk, ((size - mk.width) // 2, (size - mk.height) // 2))
    canvas.save(path)

icon(512, "src/app/icon.png")
icon(180, "src/app/apple-icon.png", 0)

# social share image
og = Image.new("RGBA", (1200, 630), NAVY + (255,))
glow = Image.new("RGBA", (1200, 630), (0, 0, 0, 0))
ImageDraw.Draw(glow).ellipse((700, -200, 1400, 500), fill=(31, 58, 122, 160))
og.alpha_composite(glow)
lw = fit(whiten(lockup), 230)
og.alpha_composite(lw, (90, 120))
d = ImageDraw.Draw(og)
try:
    f1 = ImageFont.truetype("arialbd.ttf", 46)
    f2 = ImageFont.truetype("arial.ttf", 28)
except OSError:
    f1 = f2 = ImageFont.load_default()
d.text((92, 410), "Your crypto is real money. Now you can prove it.", font=f1, fill=(255, 255, 255))
d.text((92, 480), "Proof of funds anyone can verify. Sealed on Solana, priced by CoinGecko.", font=f2, fill=(212, 162, 76))
og.convert("RGB").save("src/app/opengraph-image.png")
print("brand assets written")

# wordmark alone, for horizontal lockups in navigation
word = trim(base.crop((170, 630, 1370, 830)))
fit(word, 120).save("public/brand/avowry-wordmark.png")
fit(whiten(word), 120).save("public/brand/avowry-wordmark-white.png")
print("wordmark written")
