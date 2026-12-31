import json
import math

AROUND = 20
RADIUS = 14
PROFILE = [(5.5, 0), (9, 3), (12.5, 10), (13.8, 18), (12.5, 27), (8.5, 35), (6, 41), (6.2, 46), (8, 50)]

points = [
    [round(RADIUS + r * math.cos(2 * math.pi * step / AROUND), 2), round(RADIUS + r * math.sin(2 * math.pi * step / AROUND), 2), z]
    for r, z in PROFILE
    for step in range(AROUND)
]
quads = [
    corner
    for ring in range(len(PROFILE) - 1)
    for step in range(AROUND)
    for corner in (ring * AROUND + step, ring * AROUND + (step + 1) % AROUND, (ring + 1) * AROUND + (step + 1) % AROUND, (ring + 1) * AROUND + step)
]
base = len(points)
points.append([RADIUS, RADIUS, 0.4])
bottom = [corner for step in range(AROUND) for corner in (base, step, (step + 1) % AROUND)]
flat = [value for point in points for value in point]

print(json.dumps({"vase": {"name": "Vase with a band", "size": {"width": 2 * RADIUS, "depth": 2 * RADIUS, "height": 50}, "parts": [
    {"mesh": {"points": flat, "quads": quads, "triangles": bottom}, "color": "#2f6f8f", "lining": True, "prints": [
        {"image": "textures/band.svg", "at": [RADIUS, RADIUS, 12], "axis": [0, 0, 12], "from": [1, 0, 0], "turn": 360},
    ]},
]}}))
