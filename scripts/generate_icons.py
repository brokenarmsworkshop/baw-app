import struct
import zlib
import binascii
from pathlib import Path

NAVY = (26, 26, 46, 255)
RED = (230, 57, 70, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)
FONT = {
    'B': ['11111', '10001', '10001', '11111', '10001', '10001', '11111'],
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'W': ['10001', '10001', '10001', '10101', '10101', '10101', '01010']
}


def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', binascii.crc32(kind + data) & 0xffffffff)


def write_png(path, size, maskable=False):
    pixels = bytearray(size * size * 4)
    scale = size / 512
    radius = int(96 * scale)

    def setpx(x, y, color):
        if 0 <= x < size and 0 <= y < size:
            i = (y * size + x) * 4
            pixels[i:i + 4] = bytes(color)

    for y in range(size):
        for x in range(size):
            inside = True
            if not maskable and radius:
                cx = min(max(x, radius), size - 1 - radius)
                cy = min(max(y, radius), size - 1 - radius)
                inside = (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2 or radius <= x < size - radius or radius <= y < size - radius
            setpx(x, y, NAVY if inside or maskable else CLEAR)

    def rect(x0, y0, x1, y1, color):
        for y in range(max(0, int(y0)), min(size, int(y1))):
            for x in range(max(0, int(x0)), min(size, int(x1))):
                setpx(x, y, color)

    unit = max(1, round((18 if maskable else 22) * scale))
    text = 'BAW'
    width = (len(text) * 5 + len(text) - 1) * unit
    x0 = (size - width) // 2
    y0 = (size - 7 * unit) // 2 - int(8 * scale)
    for li, ch in enumerate(text):
        glyph = FONT[ch]
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit == '1':
                    x = x0 + (li * 6 + gx) * unit
                    y = y0 + gy * unit
                    rect(x, y, x + unit, y + unit, WHITE)
    rect(x0, y0 + 8 * unit, x0 + width, y0 + 8 * unit + max(2, int(4 * scale)), RED)
    raw = b''.join(b'\x00' + bytes(pixels[y * size * 4:(y + 1) * size * 4]) for y in range(size))
    data = b'\x89PNG\r\n\x1a\n'
    data += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(raw, 9))
    data += chunk(b'IEND', b'')
    Path(path).write_bytes(data)


root = Path(__file__).resolve().parent.parent
write_png(root / 'icon-192.png', 192)
write_png(root / 'icon-512.png', 512)
write_png(root / 'icon-maskable.png', 512, True)
