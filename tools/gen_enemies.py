"""Generate crisp pixel-art sprite sheets (Idle, Attack, Hurt, Defeat) for all 22 enemies."""
import os
import sys
import math
sys.path.insert(0, os.path.dirname(__file__))
from png_writer import Canvas

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "assets", "sprites", "enemies")
OUTLINE = (20, 14, 24, 255)


def draw_enemy_pose(key, size, phase, mode):
    """Draw a 48x48 or 64x64 pixel-art enemy sprite frame."""
    c = Canvas(size, size)
    cx = size // 2
    cy = size // 2 + 2
    bob = -1 if (mode == "idle" and phase in (1, 2)) else 0
    lunge = 0
    if mode == "attack":
        lunge = -3 if phase == 0 else (4 if phase in (1, 2) else 1)
    elif mode == "hurt":
        lunge = -3
    cx += lunge
    cy += bob

    # Shadow
    c.ellipse(size // 2, size - 6, size // 4, 3, (0, 0, 0, 95))

    if key == "forest_goblin":
        skin, skin_s = (86, 152, 62, 255), (54, 102, 38, 255)
        tunic = (118, 74, 42, 255)
        c.rect(cx - 5, cy + 8, 4, 6, skin_s)
        c.rect(cx + 1, cy + 8, 4, 6, skin_s)
        c.rect(cx - 6, cy - 1, 12, 10, tunic)
        c.ellipse(cx, cy - 7, 6, 5, skin)
        # Pointy ears
        c.line(cx - 5, cy - 8, cx - 11, cy - 11, skin)
        c.line(cx - 5, cy - 7, cx - 10, cy - 9, skin_s)
        c.line(cx + 5, cy - 8, cx + 11, cy - 11, skin)
        c.line(cx + 5, cy - 7, cx + 10, cy - 9, skin_s)
        # Glowing yellow eyes
        c.rect(cx - 4, cy - 8, 2, 2, (255, 224, 64, 255))
        c.rect(cx + 2, cy - 8, 2, 2, (255, 224, 64, 255))
        # Wooden club
        club_x = cx - 9 if mode == "attack" and phase in (1, 2) else cx - 8
        c.line(club_x, cy + 3, club_x - 4, cy - 7, (132, 82, 44, 255))
        c.ellipse(club_x - 5, cy - 8, 3, 3, (96, 58, 30, 255))

    elif key in ("shadow_wolf", "mountain_wolf"):
        fur = (74, 66, 98, 255) if key == "shadow_wolf" else (188, 202, 222, 255)
        fur_s = (46, 38, 66, 255) if key == "shadow_wolf" else (128, 146, 174, 255)
        mane = (108, 72, 146, 255) if key == "shadow_wolf" else (228, 238, 252, 255)
        eye = (255, 78, 92, 255) if key == "shadow_wolf" else (88, 212, 255, 255)
        # Tail
        c.line(cx + 8, cy + 2, cx + 15, cy - 4 + (phase % 2), mane)
        c.line(cx + 9, cy + 3, cx + 16, cy - 2 + (phase % 2), fur)
        # Body & legs
        c.ellipse(cx + 2, cy + 3, 10, 6, fur)
        c.rect(cx - 6, cy + 7, 3, 7, fur_s)
        c.rect(cx + 5, cy + 7, 3, 7, fur_s)
        # Mane & head facing left
        c.ellipse(cx - 5, cy - 1, 7, 6, mane)
        c.ellipse(cx - 8, cy - 4, 6, 5, fur)
        c.rect(cx - 14, cy - 4, 6, 4, fur_s)  # snout
        c.px(cx - 14, cy - 4, (20, 14, 24, 255))  # nose
        # Ears
        c.line(cx - 7, cy - 9, cx - 5, cy - 14, fur)
        c.line(cx - 3, cy - 9, cx - 1, cy - 13, fur_s)
        c.rect(cx - 10, cy - 6, 2, 2, eye)
        if mode == "attack" and phase in (1, 2):
            c.px(cx - 13, cy - 1, (255, 255, 255, 255))
            c.px(cx - 11, cy - 1, (255, 255, 255, 255))

    elif key == "corrupted_treant":
        bark, bark_s = (92, 62, 42, 255), (56, 36, 24, 255)
        leaf, leaf_d = (44, 118, 48, 255), (28, 72, 34, 255)
        # Roots
        c.rect(cx - 9, cy + 9, 5, 6, bark_s)
        c.rect(cx + 4, cy + 9, 5, 6, bark_s)
        c.rect(cx - 2, cy + 10, 4, 5, bark)
        # Trunk
        c.rect(cx - 7, cy - 6, 14, 17, bark)
        c.rect(cx - 5, cy - 4, 10, 14, bark_s)
        # Branches/arms
        c.line(cx - 7, cy - 1, cx - 14, cy - 7 + (phase % 2), bark)
        c.line(cx + 7, cy - 1, cx + 14, cy - 6 - (phase % 2), bark)
        # Foliage crown
        c.ellipse(cx, cy - 11, 13, 6, leaf_d)
        c.ellipse(cx - 4, cy - 13, 8, 5, leaf)
        c.ellipse(cx + 5, cy - 12, 7, 4, leaf)
        # Glowing red-amber eyes
        c.rect(cx - 4, cy - 3, 2, 2, (255, 92, 54, 255))
        c.rect(cx + 2, cy - 3, 2, 2, (255, 92, 54, 255))
        c.rect(cx - 3, cy + 2, 6, 2, (196, 48, 64, 255))

    elif key in ("forest_guardian", "mountain_guardian"):
        is_mtn = key == "mountain_guardian"
        armor = (118, 132, 152, 255) if not is_mtn else (142, 168, 198, 255)
        armor_s = (68, 78, 96, 255) if not is_mtn else (82, 106, 136, 255)
        trim = (86, 186, 82, 255) if not is_mtn else (96, 220, 255, 255)
        glow = (140, 255, 110, 255) if not is_mtn else (110, 240, 255, 255)
        # Huge pauldrons & chestplate
        c.rect(cx - 10, cy + 10, 7, 11, armor_s)
        c.rect(cx + 3, cy + 10, 7, 11, armor_s)
        c.rect(cx - 13, cy - 6, 26, 17, armor)
        c.rect(cx - 10, cy - 4, 20, 13, armor_s)
        c.ellipse(cx - 14, cy - 4, 6, 6, armor)
        c.ellipse(cx + 14, cy - 4, 6, 6, armor)
        # Runic core
        c.ellipse(cx, cy + 2, 4, 4, trim)
        c.ellipse(cx, cy + 2, 2, 2, glow)
        # Great helm
        c.rect(cx - 7, cy - 18, 14, 12, armor)
        c.rect(cx - 5, cy - 16, 10, 8, armor_s)
        c.rect(cx - 4, cy - 12, 3, 2, glow)
        c.rect(cx + 1, cy - 12, 3, 2, glow)
        # Giant axe / hammer
        wx = cx - 18 if mode == "attack" and phase in (1, 2) else cx - 16
        c.line(wx, cy + 10, wx, cy - 14, (120, 80, 44, 255))
        c.rect(wx - 5, cy - 15, 9, 8, (186, 200, 224, 255))
        c.rect(wx - 5, cy - 15, 3, 8, trim)

    elif key == "river_serpent":
        scale, scale_s = (46, 126, 198, 255), (26, 76, 136, 255)
        belly = (128, 212, 232, 255)
        # S-curve coils
        for i in range(18):
            t = i / 17.0
            sx = int(cx - 8 + math.sin(t * 5.0 + phase * 0.5) * 9)
            sy = int(cy + 12 - t * 22)
            r = 4 if t < 0.7 else 3
            c.ellipse(sx, sy, r, r, scale_s if i % 2 else scale)
            c.px(sx, sy, belly)
        # Serpent head
        c.ellipse(cx - 6, cy - 10, 6, 5, scale)
        c.rect(cx - 13, cy - 10, 6, 3, scale_s)
        c.rect(cx - 9, cy - 12, 2, 2, (255, 220, 64, 255))
        # Fin crest
        c.line(cx - 3, cy - 14, cx + 2, cy - 18, (88, 224, 232, 255))

    elif key in ("water_wraith", "ice_wraith"):
        mist = (72, 168, 232, 235) if key == "water_wraith" else (144, 224, 252, 240)
        mist_d = (38, 98, 168, 215) if key == "water_wraith" else (78, 152, 216, 220)
        eye = (180, 255, 255, 255)
        # Wispy tail
        c.ellipse(cx, cy + 4, 8, 11, mist_d)
        c.ellipse(cx + (phase % 2), cy + 12, 4, 5, mist_d)
        # Hooded spectral body
        c.ellipse(cx, cy - 3, 9, 9, mist)
        c.ellipse(cx, cy - 9, 6, 7, mist_d)
        c.rect(cx - 4, cy - 10, 2, 2, eye)
        c.rect(cx + 2, cy - 10, 2, 2, eye)
        # Claws
        c.line(cx - 8, cy, cx - 14, cy + 3 - (phase % 2), mist)
        c.line(cx + 8, cy, cx + 14, cy + 3 + (phase % 2), mist)

    elif key == "giant_crab":
        shell, shell_s = (204, 62, 42, 255), (142, 36, 24, 255)
        # Legs
        for lx in (-10, -7, -4, 4, 7, 10):
            c.line(cx + lx, cy + 4, cx + lx + (2 if lx > 0 else -2), cy + 11, shell_s)
        # Shell
        c.ellipse(cx, cy + 1, 12, 7, shell)
        c.ellipse(cx, cy, 9, 5, (236, 94, 62, 255))
        # Claws
        snap = 2 if (mode == "attack" and phase in (1, 2)) else 0
        c.ellipse(cx - 13, cy - 5 - snap, 5, 4, shell)
        c.ellipse(cx + 13, cy - 5 - snap, 5, 4, shell)
        c.px(cx - 14, cy - 7 - snap, (255, 160, 120, 255))
        c.px(cx + 14, cy - 7 - snap, (255, 160, 120, 255))
        # Stalk eyes
        c.rect(cx - 4, cy - 6, 2, 2, (255, 240, 120, 255))
        c.rect(cx + 2, cy - 6, 2, 2, (255, 240, 120, 255))

    elif key == "stone_golem":
        rock, rock_s, rock_hi = (128, 112, 96, 255), (78, 68, 58, 255), (168, 150, 130, 255)
        # Legs & torso
        c.rect(cx - 9, cy + 6, 6, 9, rock_s)
        c.rect(cx + 3, cy + 6, 6, 9, rock_s)
        c.ellipse(cx, cy - 2, 12, 10, rock)
        c.ellipse(cx - 2, cy - 4, 8, 6, rock_hi)
        # Heavy boulder fists
        c.ellipse(cx - 14, cy + 2 + (phase % 2), 5, 6, rock_s)
        c.ellipse(cx + 14, cy + 2 - (phase % 2), 5, 6, rock_s)
        # Head & glowing amber eyes
        c.rect(cx - 6, cy - 14, 12, 8, rock)
        c.rect(cx - 4, cy - 11, 2, 2, (255, 188, 52, 255))
        c.rect(cx + 2, cy - 11, 2, 2, (255, 188, 52, 255))

    elif key == "cave_bat":
        fur, wing = (92, 62, 128, 255), (62, 38, 92, 255)
        flap = -4 if phase in (1, 2) else 3
        # Wings
        c.ellipse(cx - 10, cy - 2 + flap, 7, 4, wing)
        c.ellipse(cx + 10, cy - 2 + flap, 7, 4, wing)
        c.line(cx - 4, cy - 2, cx - 16, cy - 5 + flap, fur)
        c.line(cx + 4, cy - 2, cx + 16, cy - 5 + flap, fur)
        # Body & ears
        c.ellipse(cx, cy - 1, 5, 6, fur)
        c.line(cx - 3, cy - 6, cx - 5, cy - 12, fur)
        c.line(cx + 3, cy - 6, cx + 5, cy - 12, fur)
        c.px(cx - 2, cy - 3, (255, 80, 100, 255))
        c.px(cx + 2, cy - 3, (255, 80, 100, 255))

    elif key == "crystal_spider":
        body, leg = (76, 46, 112, 255), (48, 28, 76, 255)
        crys, crys_hi = (176, 86, 242, 255), (120, 232, 255, 255)
        for dy in (-4, 0, 4):
            c.line(cx - 5, cy + dy, cx - 15, cy + dy + (phase % 2) * 2 - 4, leg)
            c.line(cx + 5, cy + dy, cx + 15, cy + dy + (phase % 2) * 2 - 4, leg)
        c.ellipse(cx + 2, cy - 1, 7, 6, body)
        c.ellipse(cx - 5, cy + 2, 5, 4, leg)
        # Crystals on abdomen
        c.line(cx + 1, cy - 4, cx + 3, cy - 12, crys)
        c.line(cx + 5, cy - 3, cx + 9, cy - 10, crys_hi)
        c.px(cx - 7, cy + 1, (255, 84, 140, 255))
        c.px(cx - 4, cy + 1, (255, 84, 140, 255))

    elif key == "cave_troll":
        skin, skin_s = (86, 134, 68, 255), (54, 92, 42, 255)
        c.rect(cx - 9, cy + 7, 6, 8, skin_s)
        c.rect(cx + 3, cy + 7, 6, 8, skin_s)
        c.ellipse(cx, cy - 1, 11, 10, skin)
        c.rect(cx - 9, cy + 4, 18, 4, (112, 74, 42, 255))  # loincloth
        c.ellipse(cx, cy - 11, 7, 6, skin_s)
        c.rect(cx - 3, cy - 12, 2, 2, (255, 210, 64, 255))
        c.rect(cx + 1, cy - 12, 2, 2, (255, 210, 64, 255))
        # Huge club
        c.line(cx - 12, cy + 4, cx - 15, cy - 10, (124, 78, 42, 255))
        c.ellipse(cx - 16, cy - 11, 4, 4, (88, 52, 26, 255))

    elif key in ("royal_guard", "corrupted_knight", "shadow_knight"):
        is_rg = key == "royal_guard"
        is_sk = key == "shadow_knight"
        plate = (146, 158, 178, 255) if is_rg else (78, 66, 98, 255) if key == "corrupted_knight" else (44, 40, 58, 255)
        plate_s = (92, 102, 124, 255) if is_rg else (46, 38, 64, 255) if key == "corrupted_knight" else (24, 20, 34, 255)
        eye = (255, 190, 64, 255) if is_rg else (255, 68, 84, 255) if key == "corrupted_knight" else (188, 92, 255, 255)
        c.rect(cx - 5, cy + 7, 4, 7, plate_s)
        c.rect(cx + 1, cy + 7, 4, 7, plate_s)
        c.rect(cx - 7, cy - 3, 14, 11, plate)
        c.rect(cx - 5, cy - 1, 10, 7, plate_s)
        c.rect(cx - 5, cy - 12, 10, 9, plate)
        c.rect(cx - 3, cy - 8, 2, 2, eye)
        c.rect(cx + 1, cy - 8, 2, 2, eye)
        if is_rg:
            c.line(cx, cy - 12, cx, cy - 17, (196, 46, 54, 255))  # plume
        else:
            c.line(cx - 5, cy - 11, cx - 8, cy - 16, plate)  # horns
            c.line(cx + 5, cy - 11, cx + 8, cy - 16, plate)
        # Weapon
        c.line(cx - 9, cy + 6, cx - 12, cy - 10, (200, 214, 232, 255) if not is_sk else (156, 86, 224, 255))

    elif key == "dark_mage":
        robe, robe_s = (64, 34, 88, 255), (38, 18, 56, 255)
        c.ellipse(cx, cy + 4, 8, 10, robe)
        c.ellipse(cx, cy + 6, 5, 7, robe_s)
        c.ellipse(cx, cy - 7, 6, 7, robe)
        c.rect(cx - 3, cy - 8, 2, 2, (255, 72, 92, 255))
        c.rect(cx + 1, cy - 8, 2, 2, (255, 72, 92, 255))
        c.line(cx - 9, cy + 9, cx - 9, cy - 9, (108, 66, 40, 255))
        c.ellipse(cx - 9, cy - 10, 3, 3, (198, 64, 255, 255))

    elif key == "royal_commander":
        plate, trim = (104, 62, 128, 255), (232, 186, 68, 255)
        c.rect(cx - 9, cy + 10, 7, 11, (64, 38, 82, 255))
        c.rect(cx + 2, cy + 10, 7, 11, (64, 38, 82, 255))
        c.rect(cx - 12, cy - 6, 24, 17, plate)
        c.rect(cx - 10, cy - 4, 20, 4, trim)
        c.rect(cx - 6, cy - 17, 12, 11, plate)
        c.rect(cx - 6, cy - 18, 12, 2, trim)
        c.rect(cx - 3, cy - 12, 2, 2, (255, 84, 84, 255))
        c.rect(cx + 1, cy - 12, 2, 2, (255, 84, 84, 255))
        # Greatsword
        c.line(cx - 15, cy + 10, cx - 19, cy - 15, (226, 236, 252, 255))
        c.rect(cx - 18, cy + 6, 6, 2, trim)

    elif key == "dungeon_skeleton":
        bone, bone_s = (228, 224, 208, 255), (168, 162, 146, 255)
        c.rect(cx - 4, cy + 7, 2, 7, bone_s)
        c.rect(cx + 2, cy + 7, 2, 7, bone_s)
        c.rect(cx - 4, cy - 3, 8, 9, bone_s)
        c.line(cx - 4, cy - 1, cx + 4, cy - 1, bone)
        c.line(cx - 4, cy + 2, cx + 4, cy + 2, bone)
        c.ellipse(cx, cy - 9, 5, 5, bone)
        c.px(cx - 2, cy - 9, (255, 80, 80, 255))
        c.px(cx + 2, cy - 9, (255, 80, 80, 255))
        c.line(cx - 8, cy + 4, cx - 12, cy - 7, (176, 184, 198, 255))
        c.ellipse(cx + 7, cy + 1, 3, 5, (124, 88, 54, 255))

    elif key == "dungeon_warden":
        iron, iron_s = (78, 86, 102, 255), (44, 48, 62, 255)
        glow = (255, 118, 64, 255)
        c.rect(cx - 10, cy + 10, 7, 12, iron_s)
        c.rect(cx + 3, cy + 10, 7, 12, iron_s)
        c.rect(cx - 14, cy - 8, 28, 19, iron)
        c.rect(cx - 11, cy - 5, 22, 13, iron_s)
        c.rect(cx - 7, cy - 18, 14, 10, iron)
        c.rect(cx - 4, cy - 14, 3, 2, glow)
        c.rect(cx + 1, cy - 14, 3, 2, glow)
        # Chains & flail
        c.line(cx - 15, cy + 2, cx - 22, cy + 10, (148, 156, 174, 255))
        c.ellipse(cx - 23, cy + 11, 4, 4, iron)

    elif key == "fallen_king":
        cape, armor = (102, 34, 116, 255), (52, 48, 72, 255)
        gold = (238, 194, 72, 255)
        glow = (196, 108, 255, 255)
        # Flowing royal tattered cape
        c.ellipse(cx + 2, cy + 4, 15, 16, cape)
        c.rect(cx - 8, cy + 9, 6, 12, (34, 30, 48, 255))
        c.rect(cx + 2, cy + 9, 6, 12, (34, 30, 48, 255))
        c.rect(cx - 11, cy - 7, 22, 17, armor)
        c.rect(cx - 9, cy - 5, 18, 3, gold)
        # Skull/shadowed visage & Golden Crown
        c.ellipse(cx, cy - 14, 6, 6, (30, 26, 40, 255))
        c.rect(cx - 4, cy - 15, 2, 2, glow)
        c.rect(cx + 2, cy - 15, 2, 2, glow)
        c.rect(cx - 6, cy - 21, 12, 4, gold)
        c.px(cx - 5, cy - 23, gold)
        c.px(cx, cy - 24, (255, 236, 140, 255))
        c.px(cx + 5, cy - 23, gold)
        # Runeblade
        c.line(cx - 14, cy + 10, cx - 20, cy - 16, (168, 120, 255, 255))
        c.rect(cx - 17, cy + 6, 6, 2, gold)

    if mode == "hurt":
        for yy in range(c.h):
            for xx in range(c.w):
                p = c.get_px(xx, yy)
                if p[3] > 0:
                    c.px(xx, yy, (min(255, p[0] + 95), max(0, p[1] - 35), max(0, p[2] - 35), p[3]))
    elif mode == "defeat":
        # Dissolve upward with transparency
        alpha_mul = max(0.15, 1.0 - phase * 0.28)
        drop = phase * 3
        c2 = Canvas(size, size)
        c2.blit(c, 0, drop, alpha_mul=alpha_mul)
        c = c2

    c.outline(OUTLINE)
    return c


BOSSES = {"forest_guardian", "mountain_guardian", "royal_commander", "dungeon_warden", "fallen_king"}
ALL_ENEMIES = [
    "forest_goblin", "shadow_wolf", "corrupted_treant", "forest_guardian",
    "river_serpent", "water_wraith", "giant_crab",
    "mountain_wolf", "ice_wraith", "stone_golem", "mountain_guardian",
    "cave_bat", "crystal_spider", "cave_troll",
    "royal_guard", "corrupted_knight", "dark_mage", "royal_commander",
    "dungeon_skeleton", "shadow_knight", "dungeon_warden", "fallen_king",
]


def run():
    for key in ALL_ENEMIES:
        size = 64 if key in BOSSES else 48
        sheet = Canvas(size * 4, size * 4)
        for r_idx, mode in enumerate(("idle", "attack", "hurt", "defeat")):
            for c_idx in range(4):
                frame = draw_enemy_pose(key, size, c_idx, mode)
                sheet.blit(frame, c_idx * size, r_idx * size)
        sheet.save(os.path.join(OUT, f"{key}.png"))
    print(f"Generated {len(ALL_ENEMIES)} enemy sprite sheets.")


if __name__ == "__main__":
    run()
