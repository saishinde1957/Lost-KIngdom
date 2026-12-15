"""Generate crisp 16-bit pixel-art player sprite sheets, NPC sprites, and portraits."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from png_writer import Canvas

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "assets")

OUTLINE = (20, 14, 24, 255)
SKIN = (242, 198, 158, 255)
SKIN_SHADE = (206, 154, 114, 255)
SKIN_HIGH = (255, 224, 192, 255)
EYE_DARK = (26, 20, 32, 255)
EYE_WHITE = (245, 245, 252, 255)
GOLD = (232, 186, 68, 255)
GOLD_SHADE = (176, 126, 34, 255)
GOLD_LIGHT = (255, 232, 140, 255)
LEATHER = (118, 72, 42, 255)
LEATHER_DARK = (76, 44, 24, 255)
BOOT = (62, 42, 34, 255)


def draw_char_frame(cls, direction, frame_idx, mode="walk"):
    """Draw a 32x32 pixel-art character frame matching the master visual reference."""
    c = Canvas(32, 32)
    bob = 0
    leg_l = 0
    leg_r = 0
    arm_swing = 0
    atk_phase = 0

    if mode == "walk":
        if frame_idx == 1:
            bob = -1
            leg_l = -1
            leg_r = 1
            arm_swing = 1
        elif frame_idx == 3:
            bob = -1
            leg_l = 1
            leg_r = -1
            arm_swing = -1
    elif mode == "battle_idle":
        bob = -1 if frame_idx in (1, 2) else 0
    elif mode == "attack":
        atk_phase = frame_idx  # 0 windup, 1 strike, 2 impact, 3 recover
        if atk_phase == 0:
            bob = 1
        elif atk_phase in (1, 2):
            bob = -1
    elif mode == "hurt":
        bob = 1
    elif mode == "death":
        pass

    # Special handling for death frames
    if mode == "death":
        cape_col = (178, 36, 44, 255) if cls == "warrior" else (46, 78, 168, 255) if cls == "mage" else (46, 114, 58, 255)
        body_col = (138, 152, 174, 255) if cls == "warrior" else (44, 78, 168, 255) if cls == "mage" else (46, 116, 58, 255)
        hair_col = (140, 78, 42, 255) if cls == "warrior" else (224, 228, 240, 255) if cls == "mage" else (168, 106, 56, 255)
        if frame_idx == 0:
            return draw_char_frame(cls, "right", 0, "hurt")
        elif frame_idx == 1:
            # Staggered / kneeling
            c.ellipse(16, 29, 7, 2, (0, 0, 0, 90))
            c.rect(10, 23, 12, 5, BOOT)
            c.rect(11, 16, 10, 8, body_col)
            c.rect(10, 17, 3, 9, cape_col)
            c.rect(12, 9, 8, 7, SKIN)
            c.rect(11, 7, 10, 4, hair_col)
            c.px(14, 13, EYE_DARK)
            c.px(18, 13, EYE_DARK)
            c.outline(OUTLINE)
            return c
        else:
            # Fallen defeated pose
            y_off = 20 if frame_idx == 2 else 22
            c.ellipse(16, 28, 11, 2, (0, 0, 0, 80))
            c.rect(4, y_off + 2, 5, 4, BOOT)
            c.rect(8, y_off, 11, 6, body_col)
            c.rect(7, y_off + 4, 13, 3, cape_col)
            c.rect(19, y_off - 1, 7, 6, SKIN)
            c.rect(21, y_off - 2, 6, 4, hair_col)
            c.px(21, y_off + 2, EYE_DARK)
            c.outline(OUTLINE)
            return c

    cx = 15
    if mode == "attack" and atk_phase in (1, 2):
        cx = 17
    elif mode == "hurt":
        cx = 13

    # Palette by class
    if cls == "warrior":
        hair = (140, 78, 42, 255)
        hair_hi = (178, 108, 60, 255)
        body = (138, 152, 174, 255)
        body_shade = (88, 98, 118, 255)
        body_hi = (196, 210, 232, 255)
        accent = (188, 38, 46, 255)
        accent_dark = (128, 22, 30, 255)
    elif cls == "mage":
        hair = (224, 228, 240, 255)
        hair_hi = (248, 250, 255, 255)
        body = (44, 78, 168, 255)
        body_shade = (26, 48, 114, 255)
        body_hi = (78, 122, 218, 255)
        accent = GOLD
        accent_dark = GOLD_SHADE
    else:  # archer
        hair = (168, 106, 56, 255)
        hair_hi = (206, 142, 82, 255)
        body = (46, 116, 58, 255)
        body_shade = (28, 76, 38, 255)
        body_hi = (78, 156, 88, 255)
        accent = LEATHER
        accent_dark = LEATHER_DARK

    hy = 5 + bob  # head top
    ty = 14 + bob  # torso top

    # Shadow under feet
    c.ellipse(cx, 29, 6, 2, (0, 0, 0, 90))

    # Cape / Cloak behind body
    if cls == "warrior":
        if direction == "up":
            c.rect(cx - 6, ty, 12, 12, accent)
            c.rect(cx - 5, ty + 1, 10, 10, accent_dark)
        elif direction == "left":
            c.rect(cx + 2, ty + 1, 5, 11, accent)
            c.rect(cx + 4, ty + 2, 3, 9, accent_dark)
        elif direction == "right":
            c.rect(cx - 7, ty + 1, 5, 11, accent)
            c.rect(cx - 7, ty + 2, 3, 9, accent_dark)
        else:
            c.rect(cx - 6, ty + 1, 2, 10, accent)
            c.rect(cx + 4, ty + 1, 2, 10, accent)
    elif cls == "mage":
        if direction == "up":
            c.rect(cx - 6, hy + 2, 12, 19, body)
            c.rect(cx - 5, hy + 4, 10, 16, body_shade)
        elif direction == "right":
            c.rect(cx - 6, ty, 4, 12, body_shade)
        elif direction == "left":
            c.rect(cx + 2, ty, 4, 12, body_shade)

    # Legs / Boots
    if cls == "mage":
        # Flowing robe bottom
        c.rect(cx - 5, ty + 7, 10, 6, body)
        c.rect(cx - 4, ty + 7, 8, 5, body_shade)
        c.rect(cx - 5, ty + 12, 10, 1, GOLD)
        c.rect(cx - 3 + leg_l, 27, 2, 2, BOOT)
        c.rect(cx + 1 + leg_r, 27, 2, 2, BOOT)
    else:
        c.rect(cx - 4, ty + 7, 3, 5 + max(0, leg_l), body_shade if cls == "warrior" else LEATHER_DARK)
        c.rect(cx + 1, ty + 7, 3, 5 + max(0, leg_r), body_shade if cls == "warrior" else LEATHER_DARK)
        c.rect(cx - 4, 25 + leg_l, 3, 3, BOOT)
        c.rect(cx + 1, 25 + leg_r, 3, 3, BOOT)

    # Torso
    c.rect(cx - 5, ty, 10, 8, body)
    c.rect(cx - 4, ty + 1, 8, 3, body_hi)
    c.rect(cx - 5, ty + 5, 10, 2, LEATHER_DARK)
    c.rect(cx - 1, ty + 5, 2, 2, GOLD)  # belt buckle

    if cls == "warrior":
        # Shoulder pauldrons
        c.rect(cx - 7, ty - 1, 3, 4, body_hi)
        c.rect(cx + 4, ty - 1, 3, 4, body_hi)
        c.px(cx - 6, ty, GOLD)
        c.px(cx + 5, ty, GOLD)
    elif cls == "mage":
        # Gold robe trim
        c.rect(cx - 1, ty, 2, 8, GOLD)
    elif cls == "archer":
        # Quiver on back
        if direction in ("up", "left", "right"):
            qx = cx - 6 if direction == "right" else cx + 3 if direction == "left" else cx + 2
            c.rect(qx, ty - 2, 3, 7, LEATHER)
            c.px(qx + 1, ty - 3, (220, 220, 230, 255))

    # Head
    c.rect(cx - 4, hy + 2, 8, 7, SKIN)
    c.rect(cx - 4, hy + 7, 8, 2, SKIN_SHADE)

    if direction == "down":
        # Eyes
        c.px(cx - 2, hy + 5, EYE_DARK)
        c.px(cx + 2, hy + 5, EYE_DARK)
        c.px(cx - 2, hy + 4, EYE_WHITE)
        c.px(cx + 2, hy + 4, EYE_WHITE)
    elif direction == "left":
        c.px(cx - 3, hy + 5, EYE_DARK)
        c.px(cx - 3, hy + 4, EYE_WHITE)
    elif direction == "right":
        c.px(cx + 2, hy + 5, EYE_DARK)
        c.px(cx + 2, hy + 4, EYE_WHITE)

    # Hair / Hood
    if cls == "warrior":
        c.rect(cx - 5, hy, 10, 3, hair)
        c.rect(cx - 4, hy - 1, 8, 2, hair_hi)
        c.px(cx - 5, hy + 3, hair)
        c.px(cx + 4, hy + 3, hair)
        if direction == "up":
            c.rect(cx - 4, hy + 2, 8, 6, hair)
    elif cls == "mage":
        # Blue hood framing silver hair
        c.rect(cx - 5, hy - 1, 10, 4, body)
        c.rect(cx - 5, hy + 2, 2, 6, body)
        c.rect(cx + 3, hy + 2, 2, 6, body)
        c.rect(cx - 4, hy, 8, 1, GOLD)
        if direction != "up":
            c.rect(cx - 3, hy + 2, 6, 2, hair)
            c.px(cx - 3, hy + 4, hair_hi)
            c.px(cx + 2, hy + 4, hair_hi)
        else:
            c.rect(cx - 5, hy + 1, 10, 8, body)
    elif cls == "archer":
        # Green hood
        c.rect(cx - 5, hy - 1, 10, 4, body)
        c.rect(cx - 5, hy + 2, 2, 5, body)
        c.rect(cx + 3, hy + 2, 2, 5, body)
        if direction != "up":
            c.rect(cx - 3, hy + 2, 6, 2, hair)
        else:
            c.rect(cx - 5, hy + 1, 10, 7, body)

    # Arms & Weapons
    if cls == "warrior":
        # Sword
        if mode == "attack":
            if atk_phase == 0:
                c.line(cx - 5, ty, cx - 9, ty - 6, (210, 224, 240, 255))
                c.px(cx - 5, ty + 1, GOLD)
            elif atk_phase == 1:
                c.line(cx + 5, ty + 2, cx + 13, ty - 2, (235, 245, 255, 255))
                c.line(cx + 5, ty + 3, cx + 12, ty + 1, (160, 210, 255, 255))
                c.px(cx + 5, ty + 2, GOLD)
            elif atk_phase == 2:
                # Slash arc
                for a in range(-4, 5):
                    c.px(cx + 10 + (2 if abs(a) < 3 else 0), ty + a, (200, 236, 255, 255))
                c.line(cx + 5, ty + 3, cx + 12, ty + 6, (220, 232, 246, 255))
            else:
                c.line(cx + 5, ty + 4, cx + 9, ty - 1, (210, 224, 240, 255))
        else:
            sx = cx + 5 if direction in ("down", "right") else cx - 6
            c.rect(cx - 6, ty + 1 + arm_swing, 2, 5, body)
            c.rect(cx + 4, ty + 1 - arm_swing, 2, 5, body)
            if direction != "up":
                c.line(sx, ty + 4, sx + (3 if direction == "right" else -3 if direction == "left" else 1), ty - 3, (220, 232, 246, 255))
                c.px(sx, ty + 3, GOLD)
    elif cls == "mage":
        # Arcane staff
        if mode == "attack":
            c.line(cx + 6, ty + 8, cx + 8, ty - 5, LEATHER)
            orb_col = (110, 200, 255, 255) if atk_phase != 1 else (255, 160, 60, 255)
            c.ellipse(cx + 8, ty - 6, 2.5, 2.5, orb_col)
            if atk_phase in (1, 2):
                c.ellipse(cx + 12, ty - 4, 2, 2, (255, 210, 90, 255))
        else:
            sx = cx + 6 if direction != "left" else cx - 7
            c.line(sx, ty + 9, sx, ty - 4, LEATHER)
            c.ellipse(sx, ty - 5, 2, 2, (96, 196, 255, 255))
            c.px(sx, ty - 5, (220, 248, 255, 255))
    elif cls == "archer":
        # Bow
        if mode == "attack":
            bx = cx + 7
            c.line(bx, ty - 3, bx + 2, ty + 2, LEATHER)
            c.line(bx + 2, ty + 2, bx, ty + 7, LEATHER)
            c.line(bx, ty - 3, bx, ty + 7, (220, 220, 210, 255))
            if atk_phase in (1, 2):
                c.line(bx + 1, ty + 2, bx + 8, ty + 2, (240, 220, 140, 255))
                c.px(bx + 8, ty + 2, (255, 255, 255, 255))
        else:
            bx = cx + 5 if direction != "left" else cx - 6
            c.line(bx, ty - 1, bx + (2 if direction != "left" else -2), ty + 3, LEATHER)
            c.line(bx + (2 if direction != "left" else -2), ty + 3, bx, ty + 7, LEATHER)

    if mode == "hurt":
        # Reddish flash tint
        for yy in range(c.h):
            for xx in range(c.w):
                p = c.get_px(xx, yy)
                if p[3] > 0:
                    c.px(xx, yy, (min(255, p[0] + 70), max(0, p[1] - 40), max(0, p[2] - 40), p[3]))

    c.outline(OUTLINE)
    return c


def build_player_sheet(cls):
    sheet = Canvas(128, 256)
    rows = [
        ("down", "walk"),
        ("up", "walk"),
        ("left", "walk"),
        ("right", "walk"),
        ("right", "battle_idle"),
        ("right", "attack"),
        ("right", "hurt"),
        ("right", "death"),
    ]
    for r_idx, (direction, mode) in enumerate(rows):
        count = 2 if mode == "hurt" else 4
        for c_idx in range(count):
            frame = draw_char_frame(cls, direction, c_idx, mode)
            sheet.blit(frame, c_idx * 32, r_idx * 32)
            if mode == "hurt" and c_idx == 1:
                # Duplicate frame 2/3 or white flash on col 1
                pass
    sheet.save(os.path.join(OUT, "sprites", "players", f"{cls}.png"))


def draw_portrait(kind, palette):
    """Draw a rich 64x64 pixel-art RPG portrait matching the reference style."""
    c = Canvas(64, 64, (20, 28, 48, 255))
    # Subtle vignette background
    for y in range(64):
        for x in range(64):
            dist = ((x - 32) ** 2 + (y - 32) ** 2) ** 0.5
            shade = max(0, int(18 - dist * 0.45))
            c.px(x, y, (20 + shade, 28 + shade, 48 + shade * 2, 255))

    skin = palette.get("skin", SKIN)
    skin_s = palette.get("skin_s", SKIN_SHADE)
    hair = palette["hair"]
    hair_hi = palette["hair_hi"]
    robe = palette["robe"]
    robe_s = palette["robe_s"]
    trim = palette.get("trim", GOLD)
    hood = palette.get("hood", False)
    beard = palette.get("beard", False)
    spirit = palette.get("spirit", False)

    # Shoulders / cloak
    c.ellipse(32, 58, 24, 16, robe)
    c.ellipse(32, 60, 20, 12, robe_s)
    c.rect(28, 42, 8, 12, skin_s)
    if trim:
        c.line(18, 52, 32, 62, trim)
        c.line(46, 52, 32, 62, trim)

    if hood:
        c.ellipse(32, 28, 20, 21, robe)
        c.ellipse(32, 30, 16, 17, robe_s)
        if trim:
            c.ellipse(32, 29, 17, 18, (0, 0, 0, 0))
            for a in range(180, 360, 8):
                import math
                px = int(32 + math.cos(math.radians(a)) * 17)
                py = int(28 + math.sin(math.radians(a)) * 18)
                c.px(px, py, trim)

    # Face
    c.ellipse(32, 30, 12, 14, skin)
    c.ellipse(32, 36, 10, 7, skin_s)
    c.ellipse(32, 29, 10, 10, skin)

    # Eyes & brows
    eye_col = (140, 240, 255, 255) if spirit else (40, 30, 44, 255)
    c.rect(24, 28, 4, 3, EYE_WHITE)
    c.rect(36, 28, 4, 3, EYE_WHITE)
    c.rect(25, 28, 2, 3, eye_col)
    c.rect(37, 28, 2, 3, eye_col)
    c.line(23, 26, 28, 26, hair)
    c.line(36, 26, 41, 26, hair)

    # Nose & mouth
    c.px(32, 32, skin_s)
    c.px(32, 33, skin_s)
    c.line(29, 37, 35, 37, (166, 98, 84, 255))

    # Hair
    if not hood:
        c.ellipse(32, 18, 14, 7, hair)
        c.ellipse(32, 16, 11, 5, hair_hi)
        c.rect(19, 18, 4, 14, hair)
        c.rect(41, 18, 4, 14, hair)
        # Spikes for warrior
        if kind == "warrior":
            for sx in (22, 27, 32, 37, 42):
                c.line(sx, 12, sx + 2, 17, hair_hi)
    else:
        c.rect(22, 19, 20, 4, hair)
        c.rect(20, 22, 4, 14, hair_hi)
        c.rect(40, 22, 4, 14, hair_hi)

    if beard:
        c.ellipse(32, 40, 10, 8, hair)
        c.ellipse(32, 42, 7, 7, hair_hi)

    if palette.get("helm"):
        c.rect(20, 14, 24, 8, (150, 164, 188, 255))
        c.rect(22, 15, 20, 3, (200, 214, 236, 255))
        c.rect(30, 16, 4, 12, (110, 122, 144, 255))

    if palette.get("hat"):
        c.ellipse(32, 16, 18, 4, LEATHER)
        c.rect(23, 10, 18, 7, LEATHER_DARK)
        c.rect(23, 15, 18, 2, GOLD)

    # Gold border around portrait
    c.rect(0, 0, 64, 2, GOLD)
    c.rect(0, 62, 64, 2, GOLD)
    c.rect(0, 0, 2, 64, GOLD)
    c.rect(62, 0, 2, 64, GOLD)
    c.px(2, 2, GOLD_LIGHT)
    c.px(61, 2, GOLD_LIGHT)
    c.px(2, 61, GOLD_LIGHT)
    c.px(61, 61, GOLD_LIGHT)
    c.save(os.path.join(OUT, "portraits", f"{kind}.png"))


NPCS = {
    "village_elder": {"hair": (215, 218, 228, 255), "hair_hi": (245, 248, 255, 255), "robe": (64, 86, 156, 255), "robe_s": (40, 56, 108, 255), "beard": True},
    "blacksmith": {"hair": (62, 44, 34, 255), "hair_hi": (96, 70, 54, 255), "robe": (118, 66, 38, 255), "robe_s": (74, 40, 22, 255), "beard": True, "skin": (224, 174, 134, 255)},
    "merchant": {"hair": (118, 74, 42, 255), "hair_hi": (156, 104, 62, 255), "robe": (46, 128, 78, 255), "robe_s": (28, 86, 50, 255), "hat": True},
    "village_guard": {"hair": (90, 60, 40, 255), "hair_hi": (120, 80, 56, 255), "robe": (118, 132, 156, 255), "robe_s": (74, 86, 108, 255), "helm": True},
    "lost_ranger": {"hair": (128, 82, 46, 255), "hair_hi": (164, 112, 68, 255), "robe": (44, 104, 54, 255), "robe_s": (26, 68, 34, 255), "hood": True},
    "fisherman": {"hair": (146, 108, 74, 255), "hair_hi": (188, 144, 104, 255), "robe": (54, 108, 158, 255), "robe_s": (34, 72, 112, 255), "hat": True},
    "mountain_hermit": {"hair": (228, 232, 242, 255), "hair_hi": (250, 252, 255, 255), "robe": (132, 114, 96, 255), "robe_s": (88, 74, 60, 255), "beard": True, "hood": True},
    "treasure_hunter": {"hair": (88, 52, 34, 255), "hair_hi": (126, 78, 52, 255), "robe": (148, 92, 42, 255), "robe_s": (98, 58, 24, 255), "hat": True},
    "royal_spirit": {"hair": (176, 236, 255, 255), "hair_hi": (225, 250, 255, 255), "robe": (78, 168, 214, 255), "robe_s": (42, 108, 156, 255), "skin": (182, 232, 248, 255), "skin_s": (128, 190, 220, 255), "spirit": True},
    "royal_librarian": {"hair": (188, 180, 198, 255), "hair_hi": (224, 216, 234, 255), "robe": (108, 54, 138, 255), "robe_s": (68, 32, 92, 255)},
    "prisoner_spirit": {"hair": (160, 188, 236, 255), "hair_hi": (210, 228, 255, 255), "robe": (96, 98, 148, 255), "robe_s": (58, 58, 98, 255), "skin": (170, 186, 224, 255), "skin_s": (118, 134, 178, 255), "spirit": True},
}


def build_npc_sheet(key, pal):
    sheet = Canvas(64, 32)
    for f in range(2):
        c = Canvas(32, 32)
        bob = -1 if f == 1 else 0
        c.ellipse(16, 29, 6, 2, (0, 0, 0, 90))
        robe = pal["robe"]
        robe_s = pal["robe_s"]
        skin = pal.get("skin", SKIN)
        hair = pal["hair"]
        c.rect(11, 15 + bob, 10, 13, robe)
        c.rect(12, 16 + bob, 8, 11, robe_s)
        c.rect(12, 26 + bob, 8, 2, GOLD)
        c.rect(12, 7 + bob, 8, 8, skin)
        c.px(14, 11 + bob, EYE_DARK)
        c.px(18, 11 + bob, EYE_DARK)
        if pal.get("hood"):
            c.rect(11, 5 + bob, 10, 5, robe)
            c.rect(11, 8 + bob, 2, 6, robe)
            c.rect(19, 8 + bob, 2, 6, robe)
        else:
            c.rect(11, 5 + bob, 10, 4, hair)
        if pal.get("beard"):
            c.rect(13, 13 + bob, 6, 4, hair)
        if pal.get("helm"):
            c.rect(11, 5 + bob, 10, 5, (164, 176, 198, 255))
        if pal.get("hat"):
            c.rect(9, 6 + bob, 14, 2, LEATHER)
            c.rect(12, 3 + bob, 8, 3, LEATHER_DARK)
        c.outline(OUTLINE)
        if pal.get("spirit"):
            # Slight ghostly translucency
            for yy in range(32):
                for xx in range(32):
                    p = c.get_px(xx, yy)
                    if p[3] > 0:
                        c.px(xx, yy, (p[0], p[1], p[2], min(p[3], 205)))
        sheet.blit(c, f * 32, 0)
    sheet.save(os.path.join(OUT, "sprites", "npcs", f"{key}.png"))


def run():
    for cls in ("warrior", "mage", "archer"):
        build_player_sheet(cls)

    draw_portrait("warrior", {
        "hair": (140, 78, 42, 255), "hair_hi": (188, 114, 64, 255),
        "robe": (138, 152, 174, 255), "robe_s": (88, 98, 118, 255),
        "trim": (188, 38, 46, 255),
    })
    draw_portrait("mage", {
        "hair": (224, 228, 242, 255), "hair_hi": (250, 252, 255, 255),
        "robe": (44, 78, 168, 255), "robe_s": (26, 48, 114, 255),
        "hood": True, "trim": GOLD,
    })
    draw_portrait("archer", {
        "hair": (168, 106, 56, 255), "hair_hi": (208, 144, 84, 255),
        "robe": (46, 116, 58, 255), "robe_s": (28, 76, 38, 255),
        "hood": True, "trim": LEATHER,
    })

    for npc_key, pal in NPCS.items():
        build_npc_sheet(npc_key, pal)
        draw_portrait(npc_key, pal)

    print("Generated player & NPC sprites and portraits.")


if __name__ == "__main__":
    run()
