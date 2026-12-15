"""Pure-Python RGBA PNG writer and pixel-art drawing primitives."""
import os
import struct
import zlib


def write_png(filepath, width, height, pixels):
    """Write a flat RGBA bytearray/list of length width*height*4 to a PNG file."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter type 0
        start = y * stride
        raw.extend(pixels[start:start + stride])

    def chunk(tag, data):
        return (
            struct.pack("!I", len(data))
            + tag
            + data
            + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(raw), level=6)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    with open(filepath, "wb") as f:
        f.write(png)


class Canvas:
    def __init__(self, width, height, bg=(0, 0, 0, 0)):
        self.w = width
        self.h = height
        self.buf = bytearray(width * height * 4)
        if bg[3] != 0:
            r, g, b, a = bg
            for i in range(0, len(self.buf), 4):
                self.buf[i] = r
                self.buf[i + 1] = g
                self.buf[i + 2] = b
                self.buf[i + 3] = a

    def px(self, x, y, col):
        if 0 <= x < self.w and 0 <= y < self.h:
            r, g, b, *rest = col
            a = rest[0] if rest else 255
            if a == 0:
                return
            idx = (y * self.w + x) * 4
            if a == 255 or self.buf[idx + 3] == 0:
                self.buf[idx] = r
                self.buf[idx + 1] = g
                self.buf[idx + 2] = b
                self.buf[idx + 3] = a
            else:
                alpha = a / 255.0
                inv = 1.0 - alpha
                self.buf[idx] = int(r * alpha + self.buf[idx] * inv)
                self.buf[idx + 1] = int(g * alpha + self.buf[idx + 1] * inv)
                self.buf[idx + 2] = int(b * alpha + self.buf[idx + 2] * inv)
                self.buf[idx + 3] = min(255, int(a + self.buf[idx + 3] * inv))

    def get_px(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            idx = (y * self.w + x) * 4
            return (self.buf[idx], self.buf[idx + 1], self.buf[idx + 2], self.buf[idx + 3])
        return (0, 0, 0, 0)

    def rect(self, x, y, w, h, col):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.px(xx, yy, col)

    def ellipse(self, cx, cy, rx, ry, col):
        if rx <= 0 or ry <= 0:
            return
        for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for xx in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (xx - cx) / rx
                dy = (yy - cy) / ry
                if dx * dx + dy * dy <= 1.0:
                    self.px(xx, yy, col)

    def line(self, x0, y0, x1, y1, col):
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.px(x0, y0, col)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def outline(self, outline_col=(20, 14, 24, 255)):
        """Add 1px dark outline around opaque pixels."""
        to_draw = []
        for y in range(self.h):
            for x in range(self.w):
                if self.get_px(x, y)[3] == 0:
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                        if self.get_px(nx, ny)[3] > 180:
                            to_draw.append((x, y))
                            break
        for x, y in to_draw:
            self.px(x, y, outline_col)

    def blit(self, src, dx, dy, flip_x=False, tint=None, alpha_mul=1.0):
        for sy in range(src.h):
            for sx in range(src.w):
                c = src.get_px(sx, sy)
                if c[3] == 0:
                    continue
                tx = dx + (src.w - 1 - sx if flip_x else sx)
                ty = dy + sy
                r, g, b, a = c
                if tint:
                    tr, tg, tb, strength = tint
                    r = int(r * (1 - strength) + tr * strength)
                    g = int(g * (1 - strength) + tg * strength)
                    b = int(b * (1 - strength) + tb * strength)
                a = int(a * alpha_mul)
                self.px(tx, ty, (r, g, b, a))

    def save(self, filepath):
        write_png(filepath, self.w, self.h, self.buf)
