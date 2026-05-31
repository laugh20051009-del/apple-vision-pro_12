from PIL import Image, ImageDraw

URL = "http://192.168.0.127:4189/tryon.html"
OUT = "assets/site-qr.png"

VERSION = 3
SIZE = 21 + 4 * (VERSION - 1)
DATA_CODEWORDS = 44
ECC_CODEWORDS = 26


def gf_tables():
    exp = [0] * 512
    log = [0] * 256
    x = 1
    for i in range(255):
        exp[i] = x
        log[x] = i
        x <<= 1
        if x & 0x100:
            x ^= 0x11D
    for i in range(255, 512):
        exp[i] = exp[i - 255]
    return exp, log


EXP, LOG = gf_tables()


def gf_mul(a, b):
    if a == 0 or b == 0:
        return 0
    return EXP[LOG[a] + LOG[b]]


def rs_generator(degree):
    poly = [1]
    for i in range(degree):
        nxt = [0] * (len(poly) + 1)
        for j, coef in enumerate(poly):
            nxt[j] ^= gf_mul(coef, 1)
            nxt[j + 1] ^= gf_mul(coef, EXP[i])
        poly = nxt
    return poly


def rs_ecc(data, degree):
    gen = rs_generator(degree)
    rem = [0] * degree
    for byte in data:
        factor = byte ^ rem[0]
        rem = rem[1:] + [0]
        for i in range(degree):
            rem[i] ^= gf_mul(gen[i + 1], factor)
    return rem


def bits_to_codewords(bits):
    codewords = []
    for i in range(0, len(bits), 8):
        b = 0
        for bit in bits[i:i + 8]:
            b = (b << 1) | bit
        codewords.append(b)
    return codewords


def make_data():
    payload = URL.encode("utf-8")
    bits = [0, 1, 0, 0]
    bits += [(len(payload) >> i) & 1 for i in range(7, -1, -1)]
    for byte in payload:
        bits += [(byte >> i) & 1 for i in range(7, -1, -1)]
    capacity = DATA_CODEWORDS * 8
    bits += [0] * min(4, capacity - len(bits))
    bits += [0] * ((8 - len(bits) % 8) % 8)
    codewords = bits_to_codewords(bits)
    pad = [0xEC, 0x11]
    i = 0
    while len(codewords) < DATA_CODEWORDS:
        codewords.append(pad[i % 2])
        i += 1
    return codewords


def blank_matrix():
    return [[None for _ in range(SIZE)] for _ in range(SIZE)], [[False for _ in range(SIZE)] for _ in range(SIZE)]


def set_module(m, reserved, x, y, value, is_reserved=True):
    if 0 <= x < SIZE and 0 <= y < SIZE:
        m[y][x] = bool(value)
        if is_reserved:
            reserved[y][x] = True


def draw_finder(m, reserved, x, y):
    for dy in range(-1, 8):
        for dx in range(-1, 8):
            xx, yy = x + dx, y + dy
            if 0 <= xx < SIZE and 0 <= yy < SIZE:
                val = dx in (0, 6) or dy in (0, 6) or (2 <= dx <= 4 and 2 <= dy <= 4)
                set_module(m, reserved, xx, yy, val)


def draw_alignment(m, reserved, cx, cy):
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            dist = max(abs(dx), abs(dy))
            set_module(m, reserved, cx + dx, cy + dy, dist != 1)


def draw_functions(m, reserved):
    draw_finder(m, reserved, 0, 0)
    draw_finder(m, reserved, SIZE - 7, 0)
    draw_finder(m, reserved, 0, SIZE - 7)
    draw_alignment(m, reserved, 22, 22)
    for i in range(8, SIZE - 8):
        set_module(m, reserved, i, 6, i % 2 == 0)
        set_module(m, reserved, 6, i, i % 2 == 0)
    set_module(m, reserved, 8, SIZE - 8, True)
    for i in range(9):
        if i != 6:
            reserved[8][i] = True
            reserved[i][8] = True
    for i in range(8):
        reserved[SIZE - 1 - i][8] = True
        reserved[8][SIZE - 1 - i] = True


def mask_bit(mask, x, y):
    if mask == 0:
        return (x + y) % 2 == 0
    if mask == 1:
        return y % 2 == 0
    if mask == 2:
        return x % 3 == 0
    if mask == 3:
        return (x + y) % 3 == 0
    if mask == 4:
        return (y // 2 + x // 3) % 2 == 0
    if mask == 5:
        return ((x * y) % 2 + (x * y) % 3) == 0
    if mask == 6:
        return (((x * y) % 2 + (x * y) % 3) % 2) == 0
    return (((x + y) % 2 + (x * y) % 3) % 2) == 0


def place_data(m, reserved, bits, mask):
    i = 0
    upward = True
    x = SIZE - 1
    while x > 0:
        if x == 6:
            x -= 1
        rows = range(SIZE - 1, -1, -1) if upward else range(SIZE)
        for y in rows:
            for xx in (x, x - 1):
                if not reserved[y][xx]:
                    bit = bits[i] if i < len(bits) else 0
                    set_module(m, reserved, xx, y, bit ^ mask_bit(mask, xx, y), False)
                    i += 1
        upward = not upward
        x -= 2


def format_bits(mask):
    data = (0b00 << 3) | mask
    rem = data << 10
    gen = 0x537
    for i in range(14, 9, -1):
        if rem & (1 << i):
            rem ^= gen << (i - 10)
    return ((data << 10) | rem) ^ 0x5412


def draw_format(m, reserved, mask):
    bits = format_bits(mask)
    coords1 = [(8, 0), (8, 1), (8, 2), (8, 3), (8, 4), (8, 5), (8, 7), (8, 8), (7, 8), (5, 8), (4, 8), (3, 8), (2, 8), (1, 8), (0, 8)]
    coords2 = [(SIZE - 1, 8), (SIZE - 2, 8), (SIZE - 3, 8), (SIZE - 4, 8), (SIZE - 5, 8), (SIZE - 6, 8), (SIZE - 7, 8), (8, SIZE - 8), (8, SIZE - 7), (8, SIZE - 6), (8, SIZE - 5), (8, SIZE - 4), (8, SIZE - 3), (8, SIZE - 2), (8, SIZE - 1)]
    for i, (x, y) in enumerate(coords1):
        set_module(m, reserved, x, y, (bits >> i) & 1)
    for i, (x, y) in enumerate(coords2):
        set_module(m, reserved, x, y, (bits >> i) & 1)


def penalty(m):
    score = 0
    for rows in (m, list(zip(*m))):
        for row in rows:
            run_color = row[0]
            run_len = 1
            for cell in row[1:]:
                if cell == run_color:
                    run_len += 1
                else:
                    if run_len >= 5:
                        score += 3 + run_len - 5
                    run_color = cell
                    run_len = 1
            if run_len >= 5:
                score += 3 + run_len - 5
    for y in range(SIZE - 1):
        for x in range(SIZE - 1):
            c = m[y][x]
            if m[y][x + 1] == c and m[y + 1][x] == c and m[y + 1][x + 1] == c:
                score += 3
    pattern = [True, False, True, True, True, False, True, False, False, False, False]
    rev = list(reversed(pattern))
    for rows in (m, list(zip(*m))):
        for row in rows:
            for i in range(len(row) - 10):
                seq = list(row[i:i + 11])
                if seq == pattern or seq == rev:
                    score += 40
    dark = sum(cell for row in m for cell in row)
    percent = dark * 100 // (SIZE * SIZE)
    score += abs(percent - 50) // 5 * 10
    return score


def build_matrix(mask):
    data = make_data()
    all_codewords = data + rs_ecc(data, ECC_CODEWORDS)
    bits = []
    for byte in all_codewords:
        bits += [(byte >> i) & 1 for i in range(7, -1, -1)]
    m, reserved = blank_matrix()
    draw_functions(m, reserved)
    place_data(m, reserved, bits, mask)
    draw_format(m, reserved, mask)
    for y in range(SIZE):
        for x in range(SIZE):
            if m[y][x] is None:
                m[y][x] = False
    return m


def render(m):
    scale = 18
    border = 4
    img_size = (SIZE + border * 2) * scale
    img = Image.new("RGB", (img_size, img_size), "white")
    draw = ImageDraw.Draw(img)
    for y, row in enumerate(m):
        for x, cell in enumerate(row):
            if cell:
                x0 = (x + border) * scale
                y0 = (y + border) * scale
                draw.rectangle([x0, y0, x0 + scale - 1, y0 + scale - 1], fill="black")
    img.save(OUT)


if __name__ == "__main__":
    matrices = [build_matrix(mask) for mask in range(8)]
    best = min(matrices, key=penalty)
    render(best)
    print(f"QR saved to {OUT}")
    print(URL)
