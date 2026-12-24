"""
Certificate of Child Dedication (PDF, A4 landscape).

It carries the child's birth details because the family gave them to the church,
but it is a church record. Only the government can issue a birth certificate, and
the certificate says so.

Drawn with reportlab, like the admission letter, so it needs no browser on Render.
Fonts and the church emblem are kept in backend/assets: nothing here depends on
another server answering.
"""

from __future__ import annotations

import io
import math
import unicodedata
from datetime import date
from pathlib import Path
from typing import Optional

from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as _canvas

from services.admission_letter import _fetch, _image, _qr_png

# Text-safe encoding of the pictures doubles the drawing time and the file size,
# and nothing that carries a PDF today needs it.
rl_config.useA85 = 0

ASSETS = Path(__file__).resolve().parent.parent / "assets"

NAVY = HexColor("#140152")
GOLD = HexColor("#c99a16")
GOLD_BRIGHT = HexColor("#f5bb00")
GOLD_INK = HexColor("#8a6100")
PAPER = HexColor("#fffdf7")
INK = HexColor("#2b2740")

W, H = landscape(A4)
CX = W / 2

TITLE = "LetwTitle"      # Italiana, for the title only
NAME = "LetwName"        # Libre Baskerville, covers Yoruba, Igbo and Hausa letters
TEXT = "LetwText"        # Crimson Pro
ITALIC = "LetwItalic"

_FILES = {
    TITLE: "Italiana-Regular.ttf",
    NAME: "LibreBaskerville-Regular.ttf",
    TEXT: "CrimsonPro-Regular.ttf",
    ITALIC: "CrimsonPro-Italic.ttf",
}


# Yoruba writes a tone over a dotted letter, and no single character exists for
# most of those pairs. The tone is then a character of its own that has to be
# placed over the letter before it. These are the middles of each font's own
# tone marks, in ems, and how far to lift one over a capital.
_MARKS = {
    NAME: ({0x300: .138, 0x301: .138, 0x302: .184, 0x303: .191, 0x304: .155, 0x308: .162,
            0x30c: .184, 0x323: .082, 0x331: .155}, .24, 0.0),
    TEXT: ({0x300: .225, 0x301: .361, 0x302: .293, 0x303: .293, 0x304: .293, 0x308: .293,
            0x30c: .293, 0x323: .293, 0x331: .293}, .155, 0.0),
    ITALIC: ({0x300: .294, 0x301: .430, 0x302: .355, 0x303: .369, 0x304: .368, 0x308: .368,
              0x30c: .375, 0x323: .218, 0x331: .218}, .155, .045),
}


def _fonts() -> None:
    for name, file in _FILES.items():
        if name not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont(name, str(ASSETS / "fonts" / file)))


def _has(font: str, ch: str) -> bool:
    return ord(ch) in pdfmetrics.getFont(font).face.charToGlyph


def clean(text: Optional[str]) -> str:
    """One line of text with accents joined to their letters where possible."""
    return " ".join(unicodedata.normalize("NFC", text or "").split())


def unprintable(text: Optional[str]) -> str:
    """The characters in a name that this certificate has no letters for."""
    _fonts()
    return "".join(dict.fromkeys(ch for ch in clean(text) if not _has(NAME, ch)))


def _runs(text: str, font: str) -> list[tuple[str, str]]:
    """Split text so letters missing from one font are drawn in the wider one,
    and so every tone mark stands alone."""
    runs: list[tuple[str, str]] = []
    alone = True
    for ch in text:
        use = font if _has(font, ch) else NAME
        mark = bool(unicodedata.combining(ch))
        if runs and not mark and not alone and runs[-1][0] == use:
            runs[-1] = (use, runs[-1][1] + ch)
        else:
            runs.append((use, ch))
        alone = mark
    return runs


def _advance(text: str, font: str, size: float) -> float:
    return 0.0 if unicodedata.combining(text[0]) else pdfmetrics.stringWidth(text, font, size)


def _width(text: str, font: str, size: float) -> float:
    return sum(_advance(t, f, size) for f, t in _runs(text, font))


def _centre(c, text: str, x: float, y: float, font: str, size: float, colour) -> None:
    c.setFillColor(colour)
    x -= _width(text, font, size) / 2
    letter, letter_font = "", font
    for f, t in _runs(text, font):
        c.setFont(f, size)
        if unicodedata.combining(t[0]) and letter and f in _MARKS:
            middles, lift, lean = _MARKS[f]
            below = 0x316 <= ord(t[0]) <= 0x333
            over = x - pdfmetrics.stringWidth(letter, letter_font, size) / 2
            tall = letter.isupper() or letter in "bdfhklt"
            c.drawString(over + (0 if below else lean * size) - middles.get(ord(t[0]), .2) * size,
                         y + (lift * size if tall and not below else 0), t)
            continue
        c.drawString(x, y, t)
        x += _advance(t, f, size)
        letter, letter_font = t[-1], f


def _spaced(c, text: str, x: float, y: float, font: str, size: float, colour, gap: float) -> None:
    c.setFillColor(colour)
    c.setFont(font, size)
    total = pdfmetrics.stringWidth(text, font, size) + gap * (len(text) - 1)
    t = c.beginText(x - total / 2, y)
    t.setCharSpace(gap)
    t.textOut(text)
    t.setCharSpace(0)
    c.drawText(t)


def _wrap(text: str, font: str, size: float, width: float) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if line and _width(trial, font, size) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    return lines + [line] if line else lines


def _balanced(text: str, font: str, size: float, width: float) -> list[str]:
    """Wrap into the fewest lines, then narrow them so no line is left with a word."""
    lines = _wrap(text, font, size, width)
    if len(lines) < 2:
        return lines
    low, high = width / 2, width
    for _ in range(12):
        mid = (low + high) / 2
        if len(_wrap(text, font, size, mid)) > len(lines):
            low = mid
        else:
            high = mid
    return _wrap(text, font, size, high)


def _fit(text: str, font: str, size: float, smallest: float, width: float, lines: int = 1):
    """The largest size at which the text fits, and its lines."""
    while size > smallest:
        got = _balanced(text, font, size, width)
        if len(got) <= lines and all(_width(g, font, size) <= width for g in got):
            return size, got
        size -= 0.5
    return size, _balanced(text, font, size, width)


def long_date(d: Optional[date]) -> str:
    return f"{d.day} {d.strftime('%B %Y')}" if d else ""


def _wave(c, x0, y0, x1, y1, amp, period, phase) -> None:
    length = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / length, (y1 - y0) / length
    waves = max(1, round(length / period))
    steps = waves * 14
    p = c.beginPath()
    for i in range(steps + 1):
        s = length * i / steps
        a = amp * math.sin(2 * math.pi * waves * i / steps + phase)
        x, y = x0 + ux * s - uy * a, y0 + uy * s + ux * a
        (p.moveTo if i == 0 else p.lineTo)(x, y)
    c.drawPath(p)


def _rosette(c, x, y, r, petals, inner=0.35) -> None:
    p = c.beginPath()
    steps = petals * 24
    for i in range(steps + 1):
        t = 2 * math.pi * i / steps
        rr = r * (inner + (1 - inner) * abs(math.cos(petals * t / 2)))
        (p.moveTo if i == 0 else p.lineTo)(x + rr * math.cos(t), y + rr * math.sin(t))
    c.drawPath(p)


def _frame(c) -> None:
    band = 25
    c.setFillColor(NAVY)
    c.rect(0, 0, W, H, stroke=0, fill=1)
    # Interlaced engraving, the pattern used on share certificates and banknotes.
    m = band / 2
    corner = band + 3
    c.setLineWidth(0.45)
    for k in range(4):
        c.setStrokeColor(GOLD_BRIGHT if k % 2 == 0 else GOLD)
        ph = k * math.pi / 2
        for a, b in (((corner, m), (W - corner, m)), ((corner, H - m), (W - corner, H - m)),
                     ((m, corner), (m, H - corner)), ((W - m, corner), (W - m, H - corner))):
            _wave(c, *a, *b, 6.4, 27, ph)
    c.setLineWidth(0.5)
    for x in (m, W - m):
        for y in (m, H - m):
            c.setStrokeColor(GOLD_BRIGHT)
            _rosette(c, x, y, 9.4, 12, 0.30)
            _rosette(c, x, y, 9.4, 12, 0.62)
            c.setFillColor(GOLD_BRIGHT)
            c.circle(x, y, 1.5, stroke=0, fill=1)
    c.setFillColor(PAPER)
    c.setStrokeColor(GOLD_BRIGHT)
    c.setLineWidth(1.6)
    c.rect(band, band, W - 2 * band, H - 2 * band, stroke=1, fill=1)
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.5)
    c.rect(band + 5, band + 5, W - 2 * band - 10, H - 2 * band - 10, stroke=1, fill=0)


def _drawn_seal(c, x, y, r) -> None:
    """The church seal, used until a picture of the real one is uploaded."""
    c.saveState()
    c.setFillColor(HexColor("#fbf0cd"))
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.8)
    p = c.beginPath()
    steps = 48 * 8
    for i in range(steps + 1):
        t = 2 * math.pi * i / steps
        rr = r + 1.3 * math.cos(48 * t)
        (p.moveTo if i == 0 else p.lineTo)(x + rr * math.cos(t), y + rr * math.sin(t))
    c.drawPath(p, stroke=1, fill=1)
    c.setLineWidth(0.9)
    c.circle(x, y, r * 0.90, stroke=1, fill=0)
    c.setLineWidth(0.5)
    c.circle(x, y, r * 0.62, stroke=1, fill=0)
    c.setLineWidth(0.3)
    _rosette(c, x, y, r * 0.60, 24, 0.55)

    size = r * 0.170
    ring = r * 0.70

    def around(text: str, start: float, turn: int) -> None:
        widths = [pdfmetrics.stringWidth(ch, TEXT, size) + size * 0.17 for ch in text]
        rad = ring if turn < 0 else ring + size * 0.62
        angle = start - turn * sum(widths) / rad / 2
        c.setFont(TEXT, size)
        c.setFillColor(GOLD_INK)
        for ch, w in zip(text, widths):
            mid = angle + turn * w / rad / 2
            c.saveState()
            c.translate(x + rad * math.cos(mid), y + rad * math.sin(mid))
            c.rotate(math.degrees(mid) + (90 if turn > 0 else -90))
            c.drawCentredString(0, 0, ch)
            c.restoreState()
            angle += turn * w / rad

    around("LIGHT ENCOUNTER TABERNACLE", math.pi / 2, -1)
    around("WORLDWIDE", -math.pi / 2, 1)
    c.setFillColor(GOLD)
    bar = r * 0.075
    c.rect(x - bar / 2, y - r * 0.36, bar, r * 0.74, stroke=0, fill=1)
    c.rect(x - r * 0.24, y + r * 0.06, r * 0.48, bar, stroke=0, fill=1)
    c.restoreState()


def _round_photo(c, photo: ImageReader, x: float, y: float, r: float) -> None:
    iw, ih = photo.getSize()
    scale = 2 * r / min(iw, ih)
    c.saveState()
    p = c.beginPath()
    p.circle(x, y, r)
    c.clipPath(p, stroke=0, fill=0)
    # A little above centre, where a face usually is.
    c.drawImage(photo, x - iw * scale / 2, y - ih * scale / 2 - (ih * scale - 2 * r) * 0.12,
                iw * scale, ih * scale, mask="auto")
    c.restoreState()
    c.setStrokeColor(GOLD)
    c.setLineWidth(2)
    c.circle(x, y, r + 1.4, stroke=1, fill=0)
    c.setLineWidth(0.5)
    c.circle(x, y, r + 4.6, stroke=1, fill=0)


def build_dedication_certificate(
    *,
    child_name: str,
    born_on: Optional[date],
    birth_place: Optional[str],
    father_name: Optional[str],
    mother_name: Optional[str],
    dedicated_on: Optional[date],
    place: Optional[str],
    minister: str,
    number: str,
    fingerprint: str,
    verify_url: str,
    seal_url: Optional[str] = None,
    photo_url: Optional[str] = None,
    sample: bool = False,
) -> bytes:
    """Draw the certificate and return the PDF."""
    _fonts()
    child_name, birth_place, father_name = clean(child_name), clean(birth_place), clean(father_name)
    mother_name, place, minister = clean(mother_name), clean(place), clean(minister)

    buf = io.BytesIO()
    c = _canvas.Canvas(buf, pagesize=(W, H), pageCompression=1)
    c.setTitle(f"Certificate of Child Dedication, {child_name}")
    c.setAuthor("Light Encounter Tabernacle Worldwide")
    c.setSubject(number)

    _frame(c)
    mark = ImageReader(str(ASSETS / "church-mark.png"))
    mw, mh = mark.getSize()

    c.saveState()
    c.setFillAlpha(0.055)
    ww = 430
    c.drawImage(mark, CX - ww / 2, 128, ww, ww * mh / mw, mask="auto")
    c.restoreState()

    # Heading
    top_h = 66
    c.drawImage(mark, CX - top_h * mw / mh / 2, 485, top_h * mw / mh, top_h, mask="auto")
    _spaced(c, "LIGHT ENCOUNTER TABERNACLE WORLDWIDE", CX, 468, TEXT, 10.5, GOLD_INK, 2.3)
    _centre(c, "Certificate of Child Dedication", CX, 424, TITLE, 41, NAVY)
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.8)
    c.line(CX - 92, 408, CX - 9, 408)
    c.line(CX + 9, 408, CX + 92, 408)
    c.saveState()
    c.translate(CX, 408)
    c.rotate(45)
    c.setFillColor(GOLD_BRIGHT)
    c.rect(-2.9, -2.9, 5.8, 5.8, stroke=0, fill=1)
    c.restoreState()

    # The child
    photo = _image(_fetch(photo_url))
    room = 500 if photo else 640
    if photo:
        _round_photo(c, photo, 122, 336, 48)
    _centre(c, "This certifies that", CX, 382, ITALIC, 15, INK)
    size, lines = _fit(child_name, NAME, 33, 17, room, 1)
    if len(lines) > 1:
        size, lines = _fit(child_name, NAME, 22, 12, room, 2)
    two_line_name = len(lines) > 1
    y = 355 if two_line_name else 345
    for line in lines[:2]:
        _centre(c, line, CX, y, NAME, size, NAVY)
        y -= size * 1.15

    parents = " and ".join(p for p in (father_name, mother_name) if p)
    words = "was presented before God"
    if parents:
        words += f" by {parents}"
    if dedicated_on:
        words += f", and dedicated to Him on {dedicated_on.strftime('%A')} {long_date(dedicated_on)}"
    else:
        words += ", and dedicated to Him"
    if place:
        words += f" at {place}"
    words += "."
    size, lines = _fit(words, TEXT, 12.5 if two_line_name else 14.5, 11.5, room, 2)
    if len(lines) > 2:
        size, lines = _fit(words, TEXT, 12 if two_line_name else 13, 8, room, 3)
    # Centred in the space between the name and the birth details.
    last_name_line = 330 if two_line_name else 345
    y = (last_name_line - 11 + 262) / 2 + (len(lines) - 1) * size * 1.32 / 2 - size * 0.30
    for line in lines[:3]:
        _centre(c, line, CX, y, TEXT, size, INK)
        y -= size * 1.32

    # Birth details, as the family gave them
    cells = [("Date of birth", long_date(born_on)), ("Place of birth", birth_place),
             ("Father", father_name), ("Mother", mother_name)]
    cells = [(k, v) for k, v in cells if v]
    if cells:
        left, right, top, bottom = 92, W - 92, 262, 212
        c.setStrokeColor(GOLD)
        c.setLineWidth(0.6)
        c.line(left, top, right, top)
        c.line(left, bottom, right, bottom)
        col = (right - left) / len(cells)
        for i, (label, value) in enumerate(cells):
            mid = left + col * (i + 0.5)
            if i:
                c.setLineWidth(0.35)
                c.line(left + col * i, top - 9, left + col * i, bottom + 9)
            _centre(c, label, mid, top - 16, ITALIC, 11, GOLD_INK)
            size, lines = _fit(value, NAME, 11.5, 7, col - 18, 2)
            y = top - 34 if len(lines) == 1 else top - 29.5
            for line in lines[:2]:
                _centre(c, line, mid, y, NAME, size, NAVY)
                y -= size * 1.25

    _centre(c, "\u201cFor this child I prayed; and the LORD hath given me my petition which I asked of him.\u201d",
            CX, 189, ITALIC, 13, INK)
    _centre(c, "1 Samuel 1:27", CX, 174.5, TEXT, 10, GOLD_INK)

    # Minister, seal, code
    base = 92
    sx = 92 + 105
    size, lines = _fit(minister, ITALIC, 20, 11, 206, 1)
    _centre(c, lines[0] if lines else "", sx, base + 9, ITALIC, size, NAVY)
    c.setStrokeColor(NAVY)
    c.setLineWidth(0.7)
    c.line(sx - 105, base, sx + 105, base)
    _centre(c, "Officiating minister", sx, base - 14, TEXT, 11, INK)

    seal = _image(_fetch(seal_url))
    if seal:
        c.drawImage(seal, CX - 42, base - 24, 84, 84, mask="auto", preserveAspectRatio=True, anchor="c")
    else:
        _drawn_seal(c, CX, base + 18, 42)

    qr = _image(_qr_png(verify_url))
    q = 66
    qx = W - 92 - q
    if qr:
        c.drawImage(qr, qx, base - 13, q, q)
    c.setFillColor(INK)
    for i, (text, font, size, colour) in enumerate((
        ("Certificate number", ITALIC, 10.5, GOLD_INK), (number, NAME, 10, NAVY),
        ("Scan to check it is genuine", TEXT, 10, INK), (fingerprint, TEXT, 10, INK),
    )):
        c.setFillColor(colour)
        c.setFont(font, size)
        c.drawRightString(qx - 10, base + 41 - i * 14.5, text)

    _centre(c, "This is a church record. It does not replace the birth certificate issued by the government.",
            CX, 41, TEXT, 9.5, INK)

    if sample:
        c.saveState()
        c.setFillColor(HexColor("#b3261e"))
        c.setFillAlpha(0.16)
        c.translate(CX, H / 2 - 20)
        c.rotate(24)
        c.setFont(NAME, 108)
        c.drawCentredString(0, -30, "PREVIEW")
        c.restoreState()

    c.showPage()
    c.save()
    return buf.getvalue()
