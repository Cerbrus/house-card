import json

STEPS = 14
WIDTH = 90
LENGTH = 300
HEIGHT = 275

rise = HEIGHT / STEPS
going = LENGTH / STEPS
steps = [
    {"box": [WIDTH, going, 4], "position": [0, LENGTH / 2 - going * (step + 0.5), round(rise * (step + 1) - 4, 3)], "texture": "wood", "color": "#b98a54"}
    for step in range(STEPS)
]
stringer = {"profile": [[-LENGTH / 2, HEIGHT], [-LENGTH / 2, HEIGHT - 20], [LENGTH / 2, 0], [LENGTH / 2, 20]], "y": [-WIDTH / 2, -WIDTH / 2 + 3]}

print(json.dumps({"stairs": {"size": {"width": WIDTH, "depth": LENGTH, "height": HEIGHT}, "parts": [*steps, stringer]}}))
