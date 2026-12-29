import json

STEPS = 14
WIDTH = 90
LENGTH = 300
HEIGHT = 275

rise = HEIGHT / STEPS
going = LENGTH / STEPS
steps = [
    {"box": [WIDTH, going, 4], "position": [0, round(LENGTH - going * (step + 1), 3), round(rise * (step + 1) - 4, 3)], "texture": "wood", "color": "#b98a54"}
    for step in range(STEPS)
]
stringer = {"profile": [[0, HEIGHT], [0, HEIGHT - 20], [LENGTH, 0], [LENGTH, 20]], "y": [0, 3]}

print(json.dumps({"stairs": {"size": {"width": WIDTH, "depth": LENGTH, "height": HEIGHT}, "stairs": True, "parts": [*steps, stringer]}}))
