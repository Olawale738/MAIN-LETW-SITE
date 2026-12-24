"""Send a song kept in the database the way phones need it."""

from urllib.parse import quote

from fastapi.responses import Response


def parse_range(header: str, size: int):
    """Turn a Range header into (start, end) inclusive, or None.

    Only the single-range form is handled, which is all any browser sends for
    media. A malformed or multi-range header is ignored rather than refused —
    the whole file is a valid answer to a range we do not understand.
    """
    if not header:
        return None
    header = header.strip().lower()
    if not header.startswith("bytes=") or "," in header:
        return None
    spec = header[6:].strip()
    try:
        if spec.startswith("-"):
            # "-500" means the last 500 bytes.
            length = int(spec[1:])
            if length <= 0:
                return None
            return (max(0, size - length), size - 1)
        first, _, last = spec.partition("-")
        start = int(first)
        end = int(last) if last else size - 1
    except ValueError:
        return None
    if start >= size or start < 0 or end < start:
        return None
    return (start, min(end, size - 1))


def audio_response(data: bytes, mime: str, filename: str, range_header: str) -> Response:
    """iPhones and Macs ask for two bytes first and refuse to play anything
    that answers with the whole file."""
    headers = {
        # Written this way so a Yoruba title in the file name is allowed.
        "Content-Disposition": f"inline; filename*=UTF-8''{quote(filename)}",
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=86400",
    }
    part = parse_range(range_header, len(data))
    if part is None:
        return Response(content=data, media_type=mime, headers=headers)
    start, end = part
    headers["Content-Range"] = f"bytes {start}-{end}/{len(data)}"
    return Response(content=data[start:end + 1], status_code=206, media_type=mime, headers=headers)
