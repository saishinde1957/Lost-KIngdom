"""Generate pixel-art world tilesets, buildings, interactive objects, UI icons, and battle backgrounds."""
import os
import sys
import math
import random
sys.path.insert(0, os.path.dirname(__file__))
from png_writer import Canvas

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "assets")
OUTLINE = (20, 14, 24, 255)
GOLD = (232, 186, 68, 255)
GOLD_D = (164, 118, 32, 255)
GOLD_L = (255, 232, 148, 255)


def hash2(x, y, seed=17):
    n = (x * 374761393 + y * 668265263 + seed * 1442695041) & 0x7FFFFFFF
    n = (n ^ (n >> 13)) * 1274126177
    return ((n ^ (n >> 16)) & 0xFF) / 255.0


def fill_textured(c, tx, ty, base, shades, seed=1):
    for y in range(32):
        for x in range(32):
            v = hash2(x + tx * 3, y + ty * 5, seed)
            col = base
            if v < 0.16:
                col = shades[0]
            elif v > 0.84 and len(shades) > 1:
                col = shades[1]
            c.px(tx * 32 + x, ty * 32 + y, col)


def generate_tileset():
    # 16 columns x 8 rows of 32x32 tiles = 512x256
    # Tile indices (row * 16 + col):
    # Row 0: Meadow & Village
    #  0: grass_1, 1: grass_flower, 2: dirt_path, 3: cobble, 4: plaza_stone, 5: wood_plank, 6: bush_tile, 7: fence
    # Row 1: Forest
    # 16: forest_grass, 17: forest_moss, 18: forest_path, 19: tree_wall (solid), 20: shrub_wall, 21: shrine_floor
    # Row 2: River
    # 32: water_1, 33: water_2, 34: river_sand, 35: bridge_wood, 36: waterfall_tile, 37: stone_bank
    # Row 3: Mountains
    # 48: mtn_snow_grass, 49: mtn_stone_path, 50: mtn_cliff_wall, 51: mtn_snowdrift, 52: mtn_ice
    # Row 4: Cave
    # 64: cave_floor, 65: cave_pebble, 66: cave_wall, 67: cave_crystal_floor
    # Row 5: Castle
    # 80: castle_marble, 81: castle_carpet_v, 82: castle_carpet_h, 83: castle_wall, 84: castle_pillar
    # Row 6: Dungeon
    # 96: dungeon_floor, 97: dungeon_cracked, 98: dungeon_grate, 99: dungeon_wall, 100: dungeon_rune_floor
    c = Canvas(512, 256)

    # Row 0: Meadow / Village
    fill_textured(c, 0, 0, (74, 138, 56, 255), [(62, 120, 46, 255), (90, 158, 68, 255)], 1)
    fill_textured(c, 1, 0, (74, 138, 56, 255), [(62, 120, 46, 255), (92, 160, 70, 255)], 2)
    for fx, fy, fc in ((8, 9, (255, 224, 96, 255)), (22, 14, (240, 120, 140, 255)), (14, 24, (240, 245, 255, 255))):
        c.px(32 + fx, fy, fc)
        c.px(32 + fx + 1, fy, fc)
        c.px(32 + fx, fy + 1, (90, 180, 60, 255))
    fill_textured(c, 2, 0, (148, 112, 74, 255), [(126, 92, 58, 255), (168, 130, 88, 255)], 3)
    # Cobblestone
    fill_textured(c, 3, 0, (108, 110, 118, 255), [(84, 86, 94, 255), (128, 132, 142, 255)], 4)
    for by in range(0, 32, 8):
        for bx in range(0, 32, 10):
            ox = 4 if (by // 8) % 2 else 0
            c.rect(3 * 32 + (bx + ox) % 24, by + 1, 8, 6, (124, 126, 136, 255))
            c.rect(3 * 32 + (bx + ox) % 24, by + 6, 8, 1, (74, 76, 86, 255))
    # Plaza stone
    fill_textured(c, 4, 0, (146, 144, 140, 255), [(122, 120, 116, 255), (168, 166, 160, 255)], 5)
    c.rect(4 * 32, 0, 32, 1, (98, 96, 92, 255))
    c.rect(4 * 32, 0, 1, 32, (98, 96, 92, 255))
    # Wood plank
    fill_textured(c, 5, 0, (128, 86, 48, 255), [(104, 68, 36, 255), (146, 100, 58, 255)], 6)
    for py in (7, 15, 23, 31):
        c.rect(5 * 32, py, 32, 1, (76, 48, 24, 255))

    # Row 1: Forest
    fill_textured(c, 0, 1, (48, 104, 46, 255), [(38, 86, 36, 255), (64, 124, 58, 255)], 11)
    fill_textured(c, 1, 1, (56, 118, 50, 255), [(42, 92, 38, 255), (86, 146, 68, 255)], 12)
    fill_textured(c, 2, 1, (108, 84, 54, 255), [(88, 66, 42, 255), (126, 100, 66, 255)], 13)
    # Dense tree canopy wall tile (col 3, row 1 = index 19)
    fill_textured(c, 3, 1, (26, 64, 30, 255), [(18, 46, 22, 255), (36, 86, 42, 255)], 14)
    c.ellipse(3 * 32 + 16, 32 + 16, 14, 13, (34, 92, 42, 255))
    c.ellipse(3 * 32 + 14, 32 + 12, 10, 8, (54, 126, 56, 255))
    c.ellipse(3 * 32 + 12, 32 + 10, 5, 4, (84, 156, 76, 255))
    # Shrub wall (20)
    fill_textured(c, 4, 1, (48, 104, 46, 255), [(38, 86, 36, 255)], 15)
    c.ellipse(4 * 32 + 16, 32 + 18, 12, 10, (28, 76, 32, 255))
    c.ellipse(4 * 32 + 15, 32 + 15, 9, 7, (48, 114, 52, 255))
    # Shrine stone floor (21)
    fill_textured(c, 5, 1, (98, 112, 104, 255), [(76, 88, 82, 255), (122, 138, 126, 255)], 16)
    c.rect(5 * 32 + 4, 32 + 4, 24, 24, (112, 146, 124, 255))
    c.rect(5 * 32 + 8, 32 + 8, 16, 16, (78, 122, 98, 255))

    # Row 2: River
    for f in range(2):
        fill_textured(c, f, 2, (42, 116, 192, 255), [(32, 94, 166, 255), (62, 142, 218, 255)], 20 + f)
        for wy in range(4, 30, 7):
            wx = (wy * 3 + f * 6) % 20
            c.line(f * 32 + wx, 64 + wy, f * 32 + wx + 7, 64 + wy, (148, 214, 252, 255))
    fill_textured(c, 2, 2, (186, 164, 114, 255), [(158, 138, 92, 255), (208, 186, 134, 255)], 22)
    # Bridge wood (35)
    fill_textured(c, 3, 2, (132, 86, 46, 255), [(104, 66, 34, 255), (154, 104, 58, 255)], 23)
    for px in range(0, 32, 6):
        c.rect(3 * 32 + px, 64, 1, 32, (74, 44, 22, 255))
    c.rect(3 * 32, 64, 32, 3, (94, 58, 30, 255))
    c.rect(3 * 32, 64 + 29, 32, 3, (94, 58, 30, 255))
    # River stone bank (37)
    fill_textured(c, 5, 2, (98, 106, 114, 255), [(74, 82, 90, 255), (124, 132, 140, 255)], 24)

    # Row 3: Mountains
    fill_textured(c, 0, 3, (118, 136, 128, 255), [(94, 112, 106, 255), (144, 164, 158, 255)], 30)
    fill_textured(c, 1, 3, (112, 108, 106, 255), [(88, 84, 84, 255), (138, 134, 132, 255)], 31)
    # Cliff wall (50)
    fill_textured(c, 2, 3, (82, 86, 98, 255), [(56, 60, 72, 255), (108, 114, 128, 255)], 32)
    c.rect(2 * 32, 96, 32, 6, (218, 232, 246, 255))  # snow cap
    c.line(2 * 32 + 4, 96 + 10, 2 * 32 + 12, 96 + 24, (44, 48, 58, 255))
    c.line(2 * 32 + 20, 96 + 8, 2 * 32 + 26, 96 + 28, (44, 48, 58, 255))
    # Snowdrift (51)
    fill_textured(c, 3, 3, (216, 230, 244, 255), [(188, 206, 226, 255), (240, 248, 255, 255)], 33)
    # Ice patch (52)
    fill_textured(c, 4, 3, (148, 212, 242, 255), [(116, 186, 224, 255), (200, 242, 255, 255)], 34)

    # Row 4: Cave
    fill_textured(c, 0, 4, (56, 52, 68, 255), [(42, 38, 52, 255), (72, 66, 86, 255)], 40)
    fill_textured(c, 1, 4, (64, 58, 76, 255), [(46, 42, 56, 255), (84, 78, 98, 255)], 41)
    # Cave rock wall (66)
    fill_textured(c, 2, 4, (36, 32, 46, 255), [(24, 20, 32, 255), (52, 46, 64, 255)], 42)
    c.ellipse(2 * 32 + 16, 128 + 16, 13, 11, (48, 42, 60, 255))
    c.ellipse(2 * 32 + 14, 128 + 13, 8, 6, (66, 58, 80, 255))
    # Cave crystal floor (67)
    fill_textured(c, 3, 4, (58, 54, 76, 255), [(44, 40, 60, 255), (96, 88, 136, 255)], 43)
    c.px(3 * 32 + 10, 128 + 12, (160, 112, 255, 255))
    c.px(3 * 32 + 22, 128 + 20, (112, 224, 255, 255))

    # Row 5: Castle
    # Marble tile (80)
    fill_textured(c, 0, 5, (164, 168, 178, 255), [(142, 146, 158, 255), (186, 190, 200, 255)], 50)
    c.rect(0, 160, 32, 1, (112, 116, 128, 255))
    c.rect(0, 160, 1, 32, (112, 116, 128, 255))
    c.rect(16, 160, 1, 32, (132, 136, 148, 255))
    c.rect(0, 176, 32, 1, (132, 136, 148, 255))
    # Royal carpet vertical (81)
    c.rect(1 * 32, 160, 32, 32, (148, 32, 44, 255))
    c.rect(1 * 32 + 2, 160, 2, 32, GOLD)
    c.rect(1 * 32 + 28, 160, 2, 32, GOLD)
    # Royal carpet horizontal (82)
    c.rect(2 * 32, 160, 32, 32, (148, 32, 44, 255))
    c.rect(2 * 32, 162, 32, 2, GOLD)
    c.rect(2 * 32, 188, 32, 2, GOLD)
    # Castle stone wall (83)
    fill_textured(c, 3, 5, (86, 92, 108, 255), [(66, 72, 86, 255), (108, 114, 132, 255)], 53)
    for wy in (0, 16):
        c.rect(3 * 32, 160 + wy, 32, 2, (48, 52, 64, 255))
    c.rect(3 * 32 + 15, 160, 2, 16, (48, 52, 64, 255))

    # Row 6: Dungeon
    fill_textured(c, 0, 6, (52, 54, 66, 255), [(38, 40, 50, 255), (68, 70, 84, 255)], 60)
    c.rect(0, 192, 32, 1, (28, 30, 38, 255))
    c.rect(0, 192, 1, 32, (28, 30, 38, 255))
    # Cracked (97)
    fill_textured(c, 1, 6, (48, 50, 62, 255), [(34, 36, 46, 255)], 61)
    c.line(1 * 32 + 6, 198, 1 * 32 + 18, 210, (22, 24, 30, 255))
    c.line(1 * 32 + 18, 210, 1 * 32 + 24, 220, (22, 24, 30, 255))
    # Grate (98)
    fill_textured(c, 2, 6, (28, 30, 38, 255), [(20, 22, 28, 255)], 62)
    for gx in range(4, 30, 6):
        c.rect(2 * 32 + gx, 194, 2, 28, (88, 94, 110, 255))
    for gy in range(4, 30, 8):
        c.rect(2 * 32 + 2, 192 + gy, 28, 2, (88, 94, 110, 255))
    # Dungeon wall (99)
    fill_textured(c, 3, 6, (40, 40, 52, 255), [(26, 26, 36, 255), (56, 56, 72, 255)], 63)
    for wy in (0, 10, 20):
        c.rect(3 * 32, 192 + wy, 32, 2, (20, 20, 28, 255))
    # Dungeon rune floor (100)
    fill_textured(c, 4, 6, (48, 44, 68, 255), [(34, 30, 50, 255)], 64)
    c.rect(4 * 32 + 6, 192 + 6, 20, 20, (98, 66, 168, 255))
    c.rect(4 * 32 + 10, 192 + 10, 12, 12, (48, 44, 68, 255))
    c.px(4 * 32 + 16, 192 + 16, (180, 130, 255, 255))

    # Extrude each 32x32 tile by 1px on all sides (margin=1, spacing=2 => 544x272)
    # to completely eliminate WebGL subpixel tile seams at any camera zoom.
    extruded = Canvas(16 * 34, 8 * 34)
    for row in range(8):
        for col in range(16):
            sx0 = col * 32
            sy0 = row * 32
            dx0 = col * 34 + 1
            dy0 = row * 34 + 1
            for y in range(32):
                for x in range(32):
                    extruded.px(dx0 + x, dy0 + y, c.get_px(sx0 + x, sy0 + y))
            for x in range(32):
                extruded.px(dx0 + x, dy0 - 1, c.get_px(sx0 + x, sy0))
                extruded.px(dx0 + x, dy0 + 32, c.get_px(sx0 + x, sy0 + 31))
            for y in range(32):
                extruded.px(dx0 - 1, dy0 + y, c.get_px(sx0, sy0 + y))
                extruded.px(dx0 + 32, dy0 + y, c.get_px(sx0 + 31, sy0 + y))
            extruded.px(dx0 - 1, dy0 - 1, c.get_px(sx0, sy0))
            extruded.px(dx0 + 32, dy0 - 1, c.get_px(sx0 + 31, sy0))
            extruded.px(dx0 - 1, dy0 + 32, c.get_px(sx0, sy0 + 31))
            extruded.px(dx0 + 32, dy0 + 32, c.get_px(sx0 + 31, sy0 + 31))

    extruded.save(os.path.join(OUT, "tilesets", "world_tileset.png"))


def draw_building(kind):
    if kind == "building_castle":
        c = Canvas(96, 80)
        wall, wall_s = (134, 142, 162, 255), (92, 98, 118, 255)
        roof, roof_s = (54, 88, 162, 255), (34, 58, 118, 255)
        c.rect(8, 28, 80, 48, wall)
        c.rect(12, 32, 72, 42, wall_s)
        # Side towers
        c.rect(4, 18, 20, 58, wall)
        c.rect(72, 18, 20, 58, wall)
        c.rect(32, 8, 32, 68, wall)
        # Conical roofs
        for tx, tw in ((2, 24), (70, 24), (30, 36)):
            for ry in range(14):
                w = max(2, int(tw * (ry + 1) / 14))
                c.rect(tx + (tw - w) // 2, (4 if tw == 36 else 10) + ry, w, 1, roof if ry % 2 == 0 else roof_s)
        # Pennants & Gate
        c.rect(47, 0, 2, 6, GOLD)
        c.rect(49, 0, 6, 3, (196, 42, 54, 255))
        c.rect(38, 48, 20, 28, (54, 38, 28, 255))
        c.rect(40, 50, 16, 26, (76, 52, 36, 255))
        # Glowing windows
        for wx, wy in ((12, 32), (80, 32), (46, 26)):
            c.rect(wx, wy, 4, 8, (255, 212, 98, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(OUT, "sprites", "objects", f"{kind}.png"))
        return

    c = Canvas(64, 64)
    wall = (218, 198, 164, 255) if kind != "building_forge" else (142, 136, 134, 255)
    timber = (98, 62, 36, 255)
    roof_map = {
        "building_house": ((176, 74, 46, 255), (128, 48, 28, 255)),
        "building_shop": ((46, 118, 86, 255), (28, 78, 56, 255)),
        "building_forge": ((86, 78, 86, 255), (54, 48, 56, 255)),
        "building_inn": ((156, 52, 62, 255), (108, 32, 40, 255)),
    }
    roof, roof_s = roof_map[kind]
    c.ellipse(32, 59, 28, 4, (0, 0, 0, 75))
    c.rect(10, 28, 44, 30, wall)
    c.rect(10, 28, 44, 3, timber)
    c.rect(10, 28, 3, 30, timber)
    c.rect(51, 28, 3, 30, timber)
    c.rect(30, 28, 3, 30, timber)
    # Pitched roof
    for ry in range(20):
        w = 24 + ry * 2
        c.rect(32 - w // 2, 10 + ry, w, 1, roof if ry % 3 != 0 else roof_s)
    # Chimney
    c.rect(44, 8, 7, 14, (118, 68, 54, 255))
    if kind == "building_forge":
        c.ellipse(47, 5, 3, 3, (220, 224, 232, 180))
    # Door & warm glowing windows
    c.rect(26, 40, 12, 18, (108, 64, 36, 255))
    c.px(35, 49, GOLD)
    c.rect(16, 36, 8, 8, (255, 210, 102, 255))
    c.rect(40, 36, 8, 8, (255, 210, 102, 255))
    if kind == "building_shop":
        # Awning
        for ax in range(12, 52, 4):
            c.rect(ax, 30, 2, 4, (230, 230, 230, 255) if (ax // 4) % 2 else (196, 44, 52, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(OUT, "sprites", "objects", f"{kind}.png"))


def draw_objects():
    obj_dir = os.path.join(OUT, "sprites", "objects")

    # Trees (Oak & Pine 48x56)
    for tname, pine in (("tree_oak", False), ("tree_pine", True)):
        c = Canvas(48, 56)
        c.ellipse(24, 51, 14, 4, (0, 0, 0, 85))
        c.rect(19, 32, 10, 20, (102, 66, 38, 255))
        c.rect(21, 34, 4, 17, (128, 86, 52, 255))
        if not pine:
            c.ellipse(24, 24, 18, 16, (32, 86, 38, 255))
            c.ellipse(22, 19, 14, 12, (48, 122, 54, 255))
            c.ellipse(18, 14, 8, 7, (78, 156, 74, 255))
        else:
            for tier in range(3):
                y0 = 6 + tier * 10
                for ry in range(14):
                    w = 4 + ry * 2
                    c.rect(24 - w // 2, y0 + ry, w, 1, (32, 88, 52, 255) if ry < 10 else (22, 62, 36, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, f"{tname}.png"))

    # Chests
    for cname, royal, opened in (
        ("chest_closed", False, False), ("chest_open", False, True),
        ("royal_chest_closed", True, False), ("royal_chest_open", True, True),
    ):
        c = Canvas(32, 32)
        c.ellipse(16, 27, 10, 3, (0, 0, 0, 85))
        wood = (138, 84, 42, 255) if not royal else (106, 46, 134, 255)
        trim = GOLD if royal else (188, 164, 96, 255)
        c.rect(6, 14, 20, 12, wood)
        c.rect(6, 14, 20, 2, trim)
        c.rect(14, 15, 4, 4, trim)
        if opened:
            c.rect(6, 8, 20, 6, (44, 28, 18, 255))
            c.rect(8, 12, 16, 3, (255, 224, 96, 255))
        else:
            c.rect(6, 9, 20, 6, wood)
            c.rect(6, 9, 20, 2, trim)
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, f"{cname}.png"))

    # Well
    c = Canvas(32, 32)
    c.ellipse(16, 26, 11, 4, (0, 0, 0, 80))
    c.ellipse(16, 22, 10, 6, (124, 128, 136, 255))
    c.ellipse(16, 19, 8, 4, (44, 108, 178, 255))
    c.rect(7, 8, 3, 14, (112, 72, 40, 255))
    c.rect(22, 8, 3, 14, (112, 72, 40, 255))
    c.rect(5, 4, 22, 5, (148, 66, 44, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "well.png"))

    # Footprints
    c = Canvas(32, 32)
    for fx, fy in ((8, 20), (14, 14), (20, 8)):
        c.ellipse(fx, fy, 3, 2, (62, 44, 34, 190))
        c.ellipse(fx + 2, fy + 3, 3, 2, (62, 44, 34, 190))
    c.save(os.path.join(obj_dir, "footprints.png"))

    # Pedestal / Letter / Camp / Frozen Camp / Ore Vein / Crystal Cluster
    c = Canvas(32, 32)
    c.rect(10, 12, 12, 16, (128, 128, 138, 255))
    c.rect(8, 8, 16, 5, (164, 164, 174, 255))
    c.rect(11, 5, 10, 5, (242, 228, 188, 255))
    c.px(16, 7, (196, 44, 52, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "pedestal_letter.png"))

    for cname, frozen in (("camp", False), ("frozen_camp", True)):
        c = Canvas(32, 32)
        tent = (168, 118, 66, 255) if not frozen else (164, 204, 228, 255)
        c.ellipse(16, 26, 12, 4, (0, 0, 0, 80))
        for ry in range(14):
            w = 4 + ry * 2
            c.rect(16 - w // 2, 10 + ry, w, 1, tent)
        c.rect(14, 18, 4, 6, (44, 32, 26, 255))
        c.ellipse(25, 24, 3, 3, (255, 152, 48, 255) if not frozen else (140, 212, 255, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, f"{cname}.png"))

    c = Canvas(32, 32)
    c.ellipse(16, 20, 11, 8, (104, 108, 118, 255))
    c.ellipse(14, 17, 7, 5, (134, 138, 148, 255))
    for ox, oy in ((11, 16), (19, 19), (15, 22)):
        c.rect(ox, oy, 3, 3, (196, 218, 242, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "ore_vein.png"))

    c = Canvas(32, 32)
    c.ellipse(16, 25, 10, 4, (0, 0, 0, 80))
    for cx0, h, col in ((10, 12, (148, 86, 242, 255)), (16, 18, (112, 224, 255, 255)), (21, 14, (196, 112, 255, 255))):
        c.rect(cx0 - 2, 24 - h, 5, h, col)
        c.px(cx0, 23 - h, (240, 252, 255, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "crystal_cluster.png"))

    # Ancient Tree (48x48)
    c = Canvas(48, 48)
    c.ellipse(24, 42, 16, 5, (0, 0, 0, 85))
    c.rect(16, 22, 16, 20, (96, 62, 38, 255))
    c.ellipse(24, 34, 5, 6, (28, 20, 22, 255))  # hollow
    c.ellipse(24, 14, 18, 12, (46, 122, 54, 255))
    c.ellipse(20, 11, 11, 8, (74, 158, 76, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "ancient_tree.png"))

    # Rune Stones (48x32)
    for lit in (False, True):
        c = Canvas(48, 32)
        for rx in (10, 24, 38):
            c.rect(rx - 4, 8, 8, 18, (112, 118, 132, 255))
            c.rect(rx - 2, 12, 4, 10, (98, 234, 255, 255) if lit else (64, 72, 86, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, "rune_stones_lit.png" if lit else "rune_stones.png"))

    # Waterfall (64x48)
    c = Canvas(64, 48)
    c.rect(8, 0, 48, 42, (62, 146, 224, 255))
    for sx in range(12, 54, 6):
        c.rect(sx, 2, 2, 36, (164, 224, 255, 255))
    c.ellipse(32, 42, 26, 6, (216, 244, 255, 230))
    c.save(os.path.join(obj_dir, "waterfall.png"))

    # Bridges
    for broken in (True, False):
        c = Canvas(48, 32)
        c.rect(0, 4, 48, 24, (132, 86, 46, 255))
        for px in range(0, 48, 6):
            if broken and 18 <= px <= 28:
                continue
            c.rect(px, 4, 5, 24, (154, 104, 58, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, "bridge_broken.png" if broken else "bridge_restored.png"))

    # Ancient Door / Cracked Wall
    c = Canvas(48, 48)
    c.rect(6, 4, 36, 42, (108, 114, 128, 255))
    c.rect(12, 10, 24, 36, (68, 76, 94, 255))
    c.ellipse(24, 24, 6, 6, (96, 214, 255, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "ancient_door.png"))

    c = Canvas(48, 32)
    c.rect(4, 2, 40, 28, (64, 58, 78, 255))
    c.line(20, 4, 26, 16, (22, 18, 28, 255))
    c.line(26, 16, 18, 28, (22, 18, 28, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "cracked_wall.png"))

    # Castle Props: Bookshelf, Armour Stand, Throne, Royal Seal
    c = Canvas(32, 48)
    c.rect(4, 4, 24, 40, (112, 68, 38, 255))
    for sy in (10, 20, 30):
        c.rect(6, sy, 20, 8, (48, 28, 18, 255))
        for bx in range(7, 24, 4):
            c.rect(bx, sy + 1, 3, 6, (188, 56, 62, 255) if bx % 8 == 7 else (56, 118, 188, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "bookshelf.png"))

    c = Canvas(32, 48)
    c.rect(14, 8, 4, 34, (108, 70, 38, 255))
    c.rect(9, 14, 14, 12, (158, 172, 196, 255))
    c.rect(12, 5, 8, 8, (182, 196, 218, 255))
    c.rect(10, 38, 12, 4, (118, 76, 42, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "armour_stand.png"))

    c = Canvas(48, 48)
    c.rect(12, 4, 24, 38, GOLD_D)
    c.rect(15, 8, 18, 24, (162, 32, 44, 255))
    c.rect(10, 26, 28, 16, GOLD)
    c.rect(14, 28, 20, 10, (186, 42, 54, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "throne.png"))

    c = Canvas(48, 48)
    c.ellipse(24, 24, 18, 18, (64, 44, 116, 230))
    c.ellipse(24, 24, 13, 13, GOLD)
    c.ellipse(24, 24, 9, 9, (116, 196, 255, 255))
    c.save(os.path.join(obj_dir, "royal_seal.png"))

    # Dungeon Altars & Portal Gates
    for lit in (False, True):
        c = Canvas(48, 48)
        c.rect(8, 20, 32, 20, (88, 92, 112, 255))
        c.rect(12, 14, 24, 8, (124, 128, 148, 255))
        for gx, gc in ((15, (86, 216, 98, 255)), (24, (86, 186, 255, 255)), (33, (255, 168, 76, 255))):
            c.ellipse(gx, 12, 3, 3, gc if lit else (56, 58, 72, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, "relic_altar_lit.png" if lit else "relic_altar.png"))

    c = Canvas(48, 48)
    c.ellipse(24, 24, 18, 18, (88, 42, 138, 240))
    c.ellipse(24, 24, 11, 11, (226, 116, 255, 255))
    c.ellipse(24, 24, 5, 5, (255, 238, 178, 255))
    c.save(os.path.join(obj_dir, "heart_seal.png"))

    for locked in (False, True):
        c = Canvas(48, 48)
        c.rect(8, 6, 32, 38, (96, 102, 118, 255))
        c.rect(13, 11, 22, 33, (34, 26, 44, 255) if locked else (68, 178, 238, 210))
        if locked:
            for gx in range(16, 34, 4):
                c.rect(gx, 11, 2, 33, (148, 156, 174, 255))
            c.rect(20, 22, 8, 8, GOLD)
        c.outline(OUTLINE)
        c.save(os.path.join(obj_dir, "portal_locked.png" if locked else "portal_gate.png"))

    # Bush, Rock, Torch
    c = Canvas(32, 32)
    c.ellipse(16, 18, 11, 9, (34, 92, 42, 255))
    c.ellipse(14, 15, 8, 6, (56, 132, 62, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "bush.png"))

    c = Canvas(32, 32)
    c.ellipse(16, 19, 10, 8, (108, 112, 124, 255))
    c.ellipse(14, 16, 6, 4, (148, 152, 164, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "rock.png"))

    c = Canvas(32, 32)
    c.rect(14, 14, 4, 14, (108, 68, 38, 255))
    c.ellipse(16, 11, 4, 5, (255, 148, 42, 255))
    c.ellipse(16, 12, 2, 3, (255, 232, 120, 255))
    c.outline(OUTLINE)
    c.save(os.path.join(obj_dir, "torch.png"))


def draw_icons():
    ui_dir = os.path.join(OUT, "ui")

    def icon_canvas():
        return Canvas(24, 24)

    # Potions
    for name, col, hi in (("health_potion", (212, 46, 56, 255), (255, 142, 148, 255)), ("mana_potion", (48, 118, 224, 255), (146, 206, 255, 255))):
        c = icon_canvas()
        c.rect(10, 4, 4, 3, (164, 124, 78, 255))
        c.rect(9, 7, 6, 3, (196, 220, 240, 255))
        c.ellipse(12, 15, 6, 6, col)
        c.ellipse(10, 13, 2, 2, hi)
        c.outline(OUTLINE)
        c.save(os.path.join(ui_dir, f"{name}.png"))

    # Gold coin
    c = icon_canvas()
    c.ellipse(12, 12, 7, 7, GOLD)
    c.ellipse(12, 12, 5, 5, GOLD_L)
    c.rect(11, 9, 2, 6, GOLD_D)
    c.outline(OUTLINE)
    c.save(os.path.join(ui_dir, "gold.png"))

    # Swords (iron_sword, legendary_sword)
    for name, blade, hilt in (("iron_sword", (196, 208, 224, 255), GOLD), ("legendary_sword", (134, 224, 255, 255), (255, 218, 92, 255))):
        c = icon_canvas()
        c.line(6, 18, 18, 6, blade)
        c.line(7, 18, 18, 7, (240, 250, 255, 255))
        c.line(6, 14, 10, 18, hilt)
        c.line(4, 20, 7, 17, (118, 72, 42, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(ui_dir, f"{name}.png"))

    # Royal Armour
    c = icon_canvas()
    c.rect(6, 6, 12, 13, (132, 146, 174, 255))
    c.rect(4, 6, 4, 5, GOLD)
    c.rect(16, 6, 4, 5, GOLD)
    c.rect(10, 10, 4, 6, GOLD)
    c.outline(OUTLINE)
    c.save(os.path.join(ui_dir, "royal_armour.png"))

    # Relics & Quest Items
    relics = {
        "forest_sigil": (76, 198, 86, 255),
        "river_crystal": (74, 198, 248, 255),
        "mountain_core": (244, 152, 64, 255),
        "castle_key": GOLD,
        "royal_crest": (196, 76, 224, 255),
        "wardens_seal": (224, 88, 64, 255),
        "heart_of_eternity": (255, 134, 224, 255),
        "iron_ore": (162, 172, 188, 255),
        "rare_crystal": (182, 108, 255, 255),
        "herb": (84, 186, 78, 255),
    }
    for rname, rcol in relics.items():
        c = icon_canvas()
        if rname == "castle_key":
            c.ellipse(8, 12, 4, 4, GOLD)
            c.rect(11, 11, 9, 2, GOLD)
            c.rect(17, 13, 2, 3, GOLD_D)
        else:
            c.ellipse(12, 12, 6, 7, rcol)
            c.ellipse(10, 10, 2, 3, (245, 250, 255, 255))
        c.outline(OUTLINE)
        c.save(os.path.join(ui_dir, f"{rname}.png"))


def draw_backgrounds():
    bg_dir = os.path.join(OUT, "backgrounds")
    themes = {
        "bg_title": ((16, 22, 48, 255), (48, 42, 92, 255), (34, 64, 52, 255), True),
        "bg_forest": ((24, 56, 78, 255), (46, 98, 84, 255), (42, 94, 44, 255), False),
        "bg_river": ((34, 86, 138, 255), (78, 146, 196, 255), (56, 118, 168, 255), False),
        "bg_mountains": ((36, 56, 94, 255), (96, 132, 178, 255), (98, 106, 120, 255), False),
        "bg_cave": ((18, 16, 30, 255), (38, 32, 58, 255), (48, 44, 62, 255), False),
        "bg_castle": ((26, 28, 52, 255), (54, 58, 92, 255), (118, 122, 136, 255), False),
        "bg_dungeon": ((14, 14, 24, 255), (32, 26, 44, 255), (44, 44, 58, 255), False),
    }
    for name, (sky_top, sky_bot, ground, is_title) in themes.items():
        c = Canvas(480, 270)
        # Sky gradient
        for y in range(175):
            t = y / 175.0
            r = int(sky_top[0] * (1 - t) + sky_bot[0] * t)
            g = int(sky_top[1] * (1 - t) + sky_bot[1] * t)
            b = int(sky_top[2] * (1 - t) + sky_bot[2] * t)
            c.rect(0, y, 480, 1, (r, g, b, 255))

        # Stars / particles in twilight/cave/mountains (not underground dungeon)
        rng = random.Random(hash(name))
        if name in ("bg_title", "bg_cave", "bg_mountains"):
            for _ in range(70):
                sx = rng.randint(0, 479)
                sy = rng.randint(4, 150)
                col = (255, 242, 196, 220) if name != "bg_cave" else (164, 118, 255, 210)
                c.px(sx, sy, col)
        elif name == "bg_dungeon":
            # Underground dungeon stone brick wall pattern
            for by in range(0, 175, 16):
                c.rect(0, by, 480, 1, (18, 18, 26, 255))
                off = 18 if (by // 16) % 2 else 0
                for bx in range(off, 480, 36):
                    c.rect(bx, by, 1, 16, (18, 18, 26, 255))

        # Distant mountains / forested ridge silhouette
        for x in range(480):
            h = int(26 * math.sin(x * 0.015) + 14 * math.cos(x * 0.045) + 5 * math.sin(x * 0.14)) + 132
            col_ridge = (sky_bot[0] // 2 + 10, sky_bot[1] // 2 + 16, sky_bot[2] // 2 + 24, 255)
            c.rect(x, h, 1, 175 - h, col_ridge)
            if name in ("bg_forest", "bg_river", "bg_title"):
                # Pine silhouettes along the ridge
                if x % 11 < 6:
                    c.rect(x, h - 6 + (x % 3), 1, 7, (max(8, col_ridge[0] - 8), max(12, col_ridge[1] - 6), max(14, col_ridge[2] - 8), 255))

        if is_title or name == "bg_castle":
            # Castle silhouette on hill
            c.rect(190, 82, 100, 75, (32, 34, 58, 255))
            c.rect(200, 56, 22, 100, (38, 40, 68, 255))
            c.rect(258, 56, 22, 100, (38, 40, 68, 255))
            c.rect(226, 38, 28, 118, (44, 46, 78, 255))
            # Pointed spires
            for sx0, sw0, sy0 in ((198, 26, 56), (256, 26, 56), (223, 34, 38)):
                for ry in range(18):
                    w = max(2, int(sw0 * (18 - ry) / 18))
                    c.rect(sx0 + (sw0 - w) // 2, sy0 - ry, w, 1, (54, 72, 128, 255))
            for wy in (68, 92, 116):
                c.rect(208, wy, 5, 7, (255, 206, 98, 255))
                c.rect(266, wy, 5, 7, (255, 206, 98, 255))
            c.rect(237, 54, 6, 10, (255, 218, 118, 255))

        # Textured ground plane with dirt battle clearing & grass tufts
        for y in range(175, 270):
            t = (y - 175) / 95.0
            for x in range(480):
                n = hash2(x // 2, y // 2, 77)
                r = max(0, int(ground[0] * (1 - t * 0.22) + (n - 0.5) * 18))
                g = max(0, int(ground[1] * (1 - t * 0.22) + (n - 0.5) * 18))
                b = max(0, int(ground[2] * (1 - t * 0.22) + (n - 0.5) * 18))
                c.px(x, y, (min(255, r), min(255, g), min(255, b), 255))

        # Horizon shrubs / foliage line
        if name in ("bg_forest", "bg_river", "bg_title"):
            for bx in range(0, 480, 14):
                bh = 10 + int(6 * math.sin(bx * 0.21))
                c.ellipse(bx, 174, 12, bh, (26, 68, 32, 255))
                c.ellipse(bx - 2, 171, 8, max(4, bh - 3), (42, 98, 46, 255))

        # Biome accents
        if name == "bg_forest":
            # Soft dirt clearing for battle
            c.ellipse(240, 222, 170, 26, (92, 76, 52, 160))
            # Detailed multi-clustered pixel trees on flanks
            for tx, scale in ((34, 1.0), (88, 0.85), (392, 0.85), (446, 1.0)):
                th = int(76 * scale)
                c.rect(tx - 7, 185 - th // 2, 14, th // 2 + 12, (78, 50, 30, 255))
                c.rect(tx - 4, 185 - th // 2, 5, th // 2 + 10, (104, 68, 42, 255))
                for ox, oy, rx, ry, col in (
                    (-14, -18, 22, 18, (24, 68, 30, 255)),
                    (14, -16, 22, 18, (24, 68, 30, 255)),
                    (0, -32, 26, 22, (34, 92, 42, 255)),
                    (-10, -24, 18, 14, (48, 120, 54, 255)),
                    (8, -28, 16, 13, (64, 142, 66, 255)),
                ):
                    c.ellipse(tx + int(ox * scale), 145 + int(oy * scale), int(rx * scale), int(ry * scale), col)
            # Grass tufts
            for gx, gy in ((60, 210), (140, 240), (320, 236), (410, 208), (240, 252)):
                c.line(gx, gy, gx - 3, gy - 5, (72, 148, 62, 255))
                c.line(gx, gy, gx + 1, gy - 6, (94, 172, 76, 255))
                c.line(gx, gy, gx + 4, gy - 4, (72, 148, 62, 255))
        elif name == "bg_river":
            c.rect(0, 182, 480, 38, (44, 118, 194, 255))
            c.rect(0, 182, 480, 4, (132, 188, 224, 255))
            for wx in range(10, 470, 28):
                c.line(wx, 198 + (wx % 7), wx + 16, 198 + (wx % 7), (156, 224, 255, 255))
        elif name == "bg_mountains":
            # Snow peaks
            for px0 in (70, 200, 340, 430):
                for ry in range(42):
                    c.rect(px0 - ry, 92 + ry, ry * 2, 1, (220, 234, 248, 255) if ry < 14 else (106, 116, 136, 255))
        elif name == "bg_dungeon":
            for px in (40, 140, 340, 440):
                c.rect(px - 10, 10, 20, 170, (32, 32, 44, 255))
                c.rect(px - 7, 10, 5, 170, (46, 46, 62, 255))
                c.ellipse(px, 95, 6, 8, (255, 148, 48, 230))
                c.ellipse(px, 95, 3, 4, (255, 232, 140, 255))
        elif name == "bg_cave":
            for sx in range(30, 470, 52):
                for ry in range(36):
                    w = max(1, (36 - ry) // 3)
                    c.rect(sx - w // 2, ry, w, 1, (32, 28, 44, 255))
                c.rect(sx - 3, 152, 6, 24, (156, 98, 242, 220))
                c.rect(sx + 2, 160, 4, 16, (108, 212, 255, 220))

        c.save(os.path.join(bg_dir, f"{name}.png"))


def run():
    generate_tileset()
    for b in ("building_house", "building_shop", "building_forge", "building_inn", "building_castle"):
        draw_building(b)
    draw_objects()
    draw_icons()
    draw_backgrounds()
    print("Generated tileset, buildings, objects, icons, and backgrounds.")


if __name__ == "__main__":
    run()
