#!/usr/bin/env python3
"""Writes src/data/rigs/poses.js: the shape of the skeleton and its key poses, authored as points and
solved into bone angles; src/data/rigs/serpent-poses.js, the same for the serpent; and
src/render/own/poses.js, those that only one of them has, and what one of them does in his own way.

usage: tools/art/poses.py

Fighter-local units for a height of 200: x forward, y up, the floor at 0. A pose is the hip point, the
angles of torso and head (90 = up), then the points where the hands and the soles are. F is the limb near
the camera, B the far one. Knees only bend forward and elbows only backward, so no joint can look broken.

Shoulders and hips stand apart: F behind the spine, B before it, when the chest is open to the camera
(turn 1). As the body turns to show its side they close in (turn 0), and then cross (below 0): this is how
a punch gets its reach. A pose takes the most open turn from which hands and feet get where they must; a
last item {'arms': t, 'legs': t} asks for less. {'flip': True}: he turns his back. The points are then those of a man who
faces the other way: x forward is away from the opponent. {'over': True}: the far hand is behind him because it went over his
head, and it comes back the same way.

The serpent has arms and no legs. Where a foot would be, a pose of hers says what the tail does: a number, she stands on
her coil, and it is how much its column leans (-1 to 1); a point, the tail goes to it as a rod of her thickness would, with
the least bending, thick parts less than thin ones, and none of it in the floor; two points, round who stands at the
first one. {'air': True}: there is no floor. {'deep': d}: what the tail has too much of bows into the depth of the picture.
{'up': True}: she stands on her hands. {'weight': w}: how heavy it is, if not WEIGHT: let go, it lies flat.

A foot with y 0 is flat, and its heel comes up when the ankle cannot fold that much; in the air it hangs
from the shin. A third number is its pitch (toes up > 0), around the heel or the ball that is on the floor.
"""
import math, os
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TORSO, HEAD, ARM, LEG = 70, 30, (30, 34), (50, 36)
SHOULDER, HIP = (-8.5, 24), (0, 14)       # along and across the torso, chest open
ANKLE, BALL, HEEL = 14, 17, 5             # the ankle over the sole, the ball and the heel from under it
OPEN, CROSSED, STRETCH, FOLD = 0.8, -0.8, 0.995, 155
FLEX, POINT, HANG = 30, 50, -20           # ankle, degrees from the right angle: up, down, at rest in the air
STEP = 62

#  name          hip        torso head  handF        handB        footF       footB
POSES = {
    'idle':        ((0, 91),   82, 86, (38, 148),   (56, 158),   (-30, 0),   (24, 0)),
    'breath':      ((-1, 88),  80, 85, (37, 143),   (55, 152),   (-30, 0),   (24, 0)),
    # a step: A lands on F, passA stands on F while B swings by, B lands on B, passB stands on B.
    # The foot on the ground goes back from 31 to -31, STEP units of the rig, as the body goes forward.
    'walkA':       ((2, 91),   78, 85, (34, 147),   (60, 160),   (31, 0),    (-31, 0, -35)),
    'passA':       ((0, 96),   83, 87, (39, 152),   (55, 162),   (0, 0),     (2, 20)),
    'walkB':       ((2, 91),   78, 85, (44, 151),   (52, 156),   (-31, 0, -35), (31, 0)),
    'passB':       ((0, 96),   83, 87, (39, 152),   (55, 162),   (2, 20),    (0, 0)),
    'crouch':      ((-12, 36), 52, 62, (62, 92),    (78, 100),   (-22, 0),   (28, 0)),
    # a jump: off the floor with straight legs, gathered at the top, and down into the stance; `jumpDown`: out of a blow that rises
    'jumpUp':      ((0, 100),  88, 90, (28, 168),   (50, 176),   (-28, 0, -55), (18, 4, -45)),
    'jumpTop':     ((0, 95),   80, 86, (-34, 121),  (66, 163),   (-34, 25),  (6, 37)),
    'jumpDown':    ((0, 100),  84, 84, (-54, 142),  (66, 178),   (-18, 8),   (14, 6)),
    # arms
    'jab':         ((8, 90),   76, 82, (97, 150),   (48, 150),   (-30, 0),   (34, 0)),
    'jab2':        ((12, 88),  72, 78, (42, 140),   (105, 142),  (-32, 0),   (38, 0), {'arms': 0.6}),
    'cross':       ((16, 86),  66, 74, (115, 162),  (62, 136),   (-34, 0, -35), (42, 0)),
    'cjab':        ((-8, 36),  50, 60, (104, 68),   (66, 92),    (-20, 0),   (32, 0)),
    'straight':    ((18, 86),  66, 74, (116, 140),  (58, 132),   (-34, 0, -35), (42, 0)),
    'shove':       ((22, 84),  60, 72, (113, 132),  (114, 146),  (-38, 0, -35), (48, 0), {'arms': 0}), # both hands on his chest
    'cuppercut':   ((6, 62),   72, 80, (81, 162),   (30, 100),   (-30, 0),   (34, 0)),
    # legs
    'kick':        ((6, 92),   98, 92, (18, 136),   (44, 152),   (94, 74, 55), (-8, 0)),
    'kickH':       ((16, 92), 114, 104, (-34, 122), (24, 158),   (112, 104, 50), (-14, 0)),
    'kickM':       ((11, 92), 106, 98, (-8, 128),   (34, 155),   (104, 89, 52), (-11, 0)),
    'thrust':      ((26, 88), 126, 112, (-40, 112), (14, 152),   (122, 104, 48), (-8, 0)), # the whole body behind the hoof
    'ckick':       ((8, 40),   84, 82, (20, 66),    (60, 108),   (95, 18, 50), (6, 0)),
    'csweep':      ((24, 42), 114, 100, (-42, 50),  (32, 108),   (117, 18, 50), (22, 0)),
    'jair':        ((0, 100), 100, 96, (-66, 140),  (36, 160),   (72, 58),   (-6, 30)),
    'jairH':       ((0, 100),  78, 82, (-46, 142),  (50, 170),   (74, 38),   (6, 44)),
    # specials
    'cast':        ((14, 88),  72, 80, (87, 146),   (89, 158),   (-28, 0),   (40, 0), {'arms': 0}),
    'dash':        ((20, 80),  48, 62, (96, 110),   (120, 130),  (-42, 6),   (50, 0), {'arms': 0.2}),
    'glide':       ((6, 94),   82, 86, (-44, 150),  (84, 165),   (-18, 0),   (24, 0)),
    'rise':        ((0, 100),  90, 94, (-20, 222),  (30, 222),   (-8, 4),    (6, 8)),
    'uppercut':    ((4, 100),  86, 90, (34, 222),   (22, 120),   (-14, 6),   (14, 30)),
    # the carpenter. A tool makes the arm longer: the hand stops short, and the hammer ends where a fist would
    'tap':         ((12, 87),  72, 78, (88, 140),   (52, 134),   (-32, 0),   (38, 0)),
    'hook':        ((4, 62),   76, 82, (62, 140),   (28, 100),   (-30, 0),   (34, 0)),
    'sawUp':       ((4, 100),  86, 90, (34, 172),   (22, 120),   (-14, 6),   (14, 30)),
    # behind the plane on the floor; one knee down, the hammer on the nail in front of him
    'slide':       ((4, 47),   18, 40, (72, 20),    (78, 27),   (-66, 0, -76), (34, 0), {'arms': 0}),
    'drop':        ((-14, 52), 34, 12, (14, 38),    (50, 30),    (-48, 0, -64), (24, 0)),
    # In Croce, seen from the front: the near hand on the beam, both, then the feet off the floor. The hands do not move.
    'nail1':       ((0, 94),   91, 72, (-22, 98),   (80, 155),   (-14, 0),   (12, 0)),
    'nail2':       ((0, 94),   90, 66, (-80, 155),  (80, 155),   (-14, 0),   (12, 0)),
    'onCross':     ((0, 96),   90, 50, (-80, 155),  (80, 155),   (-3, 9, -45), (3, 9, -45)),
    # the donkey and the ox: the bray, head thrown back. The donkey: the ball he rolls in, up on one leg, both hooves behind him
    'bray':        ((14, 84),  62, 124, (-10, 108), (-2, 98),   (-32, 0),   (44, 0)),
    'roll':        ((-36, 34), 26, -62, (6, 24),    (14, 32),    (-12, 0),   (0, 0), {'arms': 0.2, 'legs': 0.2}),
    'rear':        ((14, 99),  88, 98, (66, 194),  (42, 212),   (-2, 0),    (48, 62)),
    'turnkick':    ((-28, 84), -16, 42, (26, 7),    (46, 7),     (-125, 94, -86), (-121, 74, -82), {'flip': True, 'legs': 0.3}),
    # the ox: horns first; a knee up, then the hoof on the floor; both hands low in front, and up with who is in them; the breath he took in
    # with his head back (the bray) comes out
    'gore':        ((4, 78),   14, -8, (66, 58),    (92, 70),    (-52, 0, -40), (30, 0), {'arms': 0.2}),
    'stomp':       ((10, 84),  70, 74, (-20, 96),   (62, 104),   (30, 0),    (-34, 0)),
    'knee':        ((-2, 98),  92, 90, (-24, 118),  (44, 142),   (36, 50),   (-14, 0)),
    'heave':       ((6, 92),   86, 116, (34, 202),  (58, 198),   (-36, 0),   (40, 0)),
    'offer':       ((6, 92),   86, 116, (50, 180),  (58, 198),   (-36, 0),   (40, 0)), # Gesù, for the loaves: up, and the near arm passes under his face, not before it
    'blow':        ((14, 84),  62, 60, (-10, 108), (-2, 98),    (-32, 0),   (44, 0)),
    'toss':        ((8, 78),   60, 74, (70, 112),   (84, 124),   (-36, 0),   (40, 0), {'arms': 0.2}),
    # judo: the leg goes past his and reaps it, all the way back; the sack over the head, and down with it; who is thrown goes on the back as the sack does, and off it
    'osoto':       ((18, 92),  98, 86, (66, 160),   (68, 142),   (110, 84, 28), (4, 0), {'arms': 0}),
    'reap':        ((22, 94),  40, 44, (88, 92),    (98, 84),   (-58, 92, -100), (32, 0), {'arms': 0}),
    'whirl':       ((-8, 90),  104, 92, (-70, 160),  (50, 150),   (-36, 0),   (22, 0)),
    'mace':        ((-8, 84),   67, 74, (80, 118),   (0, 101),    (-46, 0),   (36, 0)),
    'lug':         ((-4, 80),  45, 62, (18, 156),   (26, 150),   (-34, 0),   (32, 0)),
    # viet vo dao: a kick with a turn of the whole body; the legs round his neck, then on the hands, and away with him; the plank, and the sawdust blown off what is left of it
    'spinkick':    ((-39, 95), 46, 72, (19, 108),   (31, 124),   (-24, 0), (-125, 98, -104), {'flip': True}),
    'scissors':    ((14, 48),  166, 150, (-60, 7),  (-92, 88),   (96, 60, 60), (94, 80, 60)),
    'catapult':    ((12, 116), 250, 246, (-34, 7),  (2, 7),      (88, 142, 50), (80, 160, 54)),
    'plank':       ((-8, 90),  100, 92, (-44, 184),  (-36, 196),  (-36, 0),   (22, 0)),
    'crack':       ((2, 84),   66, 74, (69, 146),   (56, 146),   (-42, 0),   (44, 0)),
    'puff':        ((6, 90),   70, 68, (46, 150),   (24, 104),   (-32, 0),   (30, 0)),
    'super':       ((10, 88),  84, 88, (4, 208),    (50, 204),   (-30, 0),   (42, 0)),
    # the throw of everybody: both hands on his shoulders, then a turn of the hips; the donkey takes him by the clothes with his teeth, and up goes the head
    'grip':        ((8, 88),   74, 80, (76, 146),   (86, 156),   (-34, 0),   (40, 0), {'arms': 0.1}),
    'fling':       ((20, 82),  52, 60, (102, 104),  (114, 116),  (-40, 0, -40), (50, 0), {'arms': 0}),
    'nip':         ((6, 86),   52, 62, (-4, 112),   (8, 94),     (-58, 0, -45), (36, 0)),
    'jerk':        ((0, 95),  100, 116, (-58, 158), (44, 160),   (-8, 0),    (42, 52)),
    # the arts of Gesù. The round kick: the knee comes up, the hip turns over, the foot goes in at the belt, and the leg folds again: it is a low blow, and has to look like one
    'cock':        ((2, 96),  110, 100, (-46, 126), (34, 160),   (20, 84, -56), (-2, 0)),
    'mawashi':     ((22, 94), 128, 112, (-52, 96), (20, 154),    (115, 90, 30), (4, 0), {'legs': -0.6}),
    # both palms on him, one low and one high; and up he goes
    'bless':       ((10, 84),  74, 80, (79, 119),   (86, 158),    (-44, 0, -30), (42, 0), {'arms': 0.1}),
    'heal':        ((16, 93),  84, 108, (58, 204),  (70, 194),   (-34, 0, -50), (40, 0), {'arms': 0}),
    # the fish
    'fishBack':    ((-4, 90),  98, 92, (-22, 206),  (44, 158),   (-34, 0),   (22, 0)),
    'fishSlap':    ((10, 87),  74, 80, (77, 136),   (6, 118),    (-38, 0, -25), (42, 0), {'arms': 0}),
    'fishEnd':     ((16, 82),  62, 74, (70, 90),    (-8, 112),   (-42, 0, -35), (48, 0), {'arms': -0.5}),
    # the donkey: over on his hands, a hoof in the chest; his head back before the bite; the load from his back
    'dive':        ((-14, 98), -58, -85, (28, 8), (4, 8),  (-46, 0, -45), (8, 0)),
    'au':          ((12, 129), -84, -40, (44, 7),   (-2, 7),     (110, 88, 40), (-58, 222, -210)), # his far foot points up: a pitch past the quarter turn is counted from under it
    'batido':      ((10, 126), -80, -50, (42, 7),   (-4, 7),     (84, 62, 0),   (-70, 208, -200)),
    'coil':        ((-10, 88), 104, 122, (-46, 120), (12, 116),  (-36, 0),   (20, 0)),
    'laden':       ((-6, 86),  98, 92, (-46, 186),  (-26, 192),  (-36, 0),   (22, 0)),
    'unload':      ((0, 82),   70, 84, (62, 146),   (68, 152),   (-44, 0, -35), (38, 0), {'arms': 0.2}),
    'spill':       ((8, 72),   36, 40, (86, 78),    (92, 82),    (-50, 0, -45), (42, 0), {'arms': 0}),
    # hurt
    'hit':         ((-8, 90), 106, 118, (-2, 100),  (26, 120),   (-36, 0),   (16, 0)),
    'block':       ((-4, 90),  88, 86, (26, 178),   (34, 186),   (-34, 0),   (20, 0)),
    'crouchBlock': ((-12, 36), 55, 62, (58, 118),   (64, 126),   (-22, 0),   (28, 0)),
    'fall':        ((-10, 110), 155, 165, (-45, 165), (-20, 190), (60, 100), (70, 125)),
    'down':        ((-20, 24), 180, 180, (-20, 14), (-40, 40),   (72, 8, 75), (52, 6), {'arms': 0.25, 'legs': 0.25}),
    # getting up: up on the near hand, the near leg gathered over the floor so that it can go back; then on that knee, almost
    'propped':     ((-10, 38), 132, 114, (-42, 17), (10, 80),    (-4, 38, 0), (40, 0), {'legs': 0.6}),
    'getup':       ((-4, 64),  72, 78, (30, 72),    (52, 102),   (-37, 0, -50), (36, 0)),
    'dizzy':       ((0, 94),   94, 68, (-10, 97),   (22, 100),   (-20, 0),   (18, 0)),
    'dead':        ((-20, 24), 180, 180, (-20, 14), (-40, 40),   (72, 8, 75), (52, 6), {'arms': 0.25, 'legs': 0.25}),
    'win':         ((0, 96),   90, 92, (-36, 212),  (36, 212),   (-18, 0),   (18, 0)),
    # the ox, who does kyokushinkai. The low kick: the knee high and the heel at the thigh, the shin comes down on his leg, and the hoof lands beyond it
    'chamber':     ((-6, 97),  94, 82, (-42, 120),  (50, 160),   (38, 66, -30), (-12, 0), {'legs': 0}),
    'lowkick':     ((28, 84), 114, 94, (-42, 108),  (28, 152),   (106, 47, 18), (2, 0)),
    'stamp':       ((34, 74),  72, 74, (14, 88),    (66, 142),   (92, 0),    (-16, 0, -50)),
    # the cowbell on his fist: at his hip with the other hand before him, then the fist goes out as that hand comes back, and on through him
    'draw':        ((-14, 84), 104, 84, (-50, 116), (52, 150),   (-44, 0),   (22, 0)),
    'clang':       ((16, 82),  68, 80, (92, 146),   (8, 104),    (-40, 0, -30), (52, 0)),
    'through':     ((24, 80),  58, 70, (100, 92),   (22, 100),   (-40, 0, -40), (54, 0)),
    # his throw: both hands behind the neck, and the knee comes up as they pull him down on it
    'clinch':      ((14, 92),  62, 50, (90, 138),   (96, 134),   (26, 44, -40), (-6, 0), {'arms': 0}),
    'kneeUp':      ((30, 96), 102, 62, (62, 126),   (70, 132),   (72, 92, -28), (4, 0), {'arms': 0}),
}

# The poses that one fighter alone has, by whose they are: src/render/own/poses.js, which comes with a fight and not with the first page.
OWN = {
    # Germano. `inhale`, `shout`: the breath and the shout, hands beside the mouth; `salute`, `brolly`: a fencer with an umbrella; `collar`, `tieCrack`: he takes his tie by the end, and cracks it over his head;
    # `fistUp`, `table`: a fist on a desk; `tirade`: a finger and a fist. His kick, at a chair (`windup`, `punt`), and what it does to his toes (`ouch`); his throw, by the lapels (`lapels`, `hoist`);
    # the end of his combo (`gather`, `poke`, `push`)
    'inhale':      ((-6, 92), 104, 114, (-42, 116), (-8, 108), (-34, 0), (22, 0)),
    'shout':       ((14, 86), 62, 60, (70, 158), (80, 170), (-36, 0, -30), (44, 0), {'arms': 0.2}),
    'salute':      ((-6, 92), 92, 88, (22, 164), (10, 100), (-30, 0), (18, 0)),
    'brolly':      ((6, 66), 72, 80, (82, 114), (-26, 152), (-52, 0, -56), (62, 0)),
    'collar':      ((-6, 88), 88, 74, (18, 128), (40, 108), (-34, 0), (20, 0)),
    'tieCrack':    ((6, 94), 84, 98, (45, 191), (-14, 112), (-28, 0, -40), (30, 0)),
    'fistUp':      ((-2, 95), 98, 88, (8, 214), (46, 146), (-32, 0), (24, 0)),
    'table':       ((8, 84), 56, 54, (74, 94), (12, 92), (-44, 0, -46), (40, 0)),
    'tirade':      ((12, 86), 68, 78, (102, 150), (38, 202), (-36, 0, -30), (44, 0)),
    'windup':      ((2, 94), 74, 84, (52, 150), (46, 120), (-62, 44, -100), (2, 0)),
    'punt':        ((10, 92), 116, 100, (-8, 128), (30, 176), (112, 88, 66), (-6, 0)),
    'ouch':        ((-6, 92), 52, 40, (40, 86), (48, 90), (42, 74, 10), (-8, 0), {'arms': 0.2}),
    'lapels':      ((10, 88), 80, 84, (62, 144), (70, 148), (-34, 0), (40, 0), {'arms': 0.1}),
    'hoist':       ((10, 95), 92, 98, (60, 174), (65, 180), (-24, 0, -40), (32, 0, -30), {'arms': 0.1}),
    'gather':      ((-10, 88), 98, 88, (-44, 168), (38, 146), (-40, 0), (22, 0)),
    'poke':        ((8, 86), 72, 80, (76, 138), (-18, 114), (-40, 0, -30), (44, 0)),
    'told':        ((-2, 96), 88, 94, (12, 108), (34, 214),   (-24, 0), (22, 0)),
    'floored':     ((-20, 24), 180, 180, (-34, 40), (-40, 40),   (72, 8, 75), (52, 6), {'arms': 0.25, 'legs': 0.25}),
    'push':        ((20, 82), 60, 70, (100, 146), (22, 104), (-42, 0, -45), (52, 0)),
    # Mario. `plucks`, `slings`: he leans to his near side, takes the clog off the foot that he lifts behind him, and throws it; `grasps`, `heaves`, `hurls`: a washing machine, behind him, over his head and away; `squats`, `leapUp`, `sitDown`, `sat`: up, and down on his
    # seat; `wide`, `squeeze`, `bump`: his arms are open, they shut, and his belly does the rest. His kick, with the sole (`knees`, `sole`), and how he puts it out like a cigarette (`stubs`); his
    # throw, a hug that turns (`embrace`, `waltz`, `letgo`); the end of his combo, the clog on the head (`plucks`, `raised`, `swat`, `pressed`). His belly has to go somewhere: he crouches with his back straight and
    # his knees apart (`squatted`, `squatGuard`, `dabs`), strikes up and kicks low from there (`scoops`; `coils`, `sweep`), treads on who is under him (`stamps`), and lies higher over the floor, on arms that are not in it and with his legs in the air (`flopped`)
    'slings':      ((16, 84), 62, 70, (88, 126), (-10, 108), (-40, 0, -40), (46, 0)),
    'grasps':      ((-6, 80), 104, 100, (-62, 92), (-44, 96), (-36, 0), (26, 0)),
    'heaves':      ((-4, 90), 102, 96, (-74, 196), (-6, 216), (-38, 0), (30, 0)),
    'hurls':       ((4, 88), 86, 88, (-62, 150), (86, 144), (-40, 0, -24), (42, 0)),
    'squats':      ((-12, 52), 62, 72, (-34, 84), (-22, 72), (-28, 0), (24, 0)),
    'leapUp':      ((0, 104), 82, 92, (-40, 212), (44, 204), (-14, 16), (18, 42)),
    'sitDown':     ((-6, 30), 98, 90, (-52, 116), (30, 128), (74, 22, 30), (66, 36, 30)),
    'sat':         ((-8, 16), 100, 90, (-52, 18), (56, 54), (78, 0), (72, 0)),
    'dabs':        ((-10, 48), 50, 62, (104, 68), (62, 104), (-26, 0), (46, 0)),
    'sweep':       ((24, 42), 114, 100, (-42, 50), (40, 116), (117, 18, 50), (22, 0)),
    'coils':       ((-4, 48), 86, 90, (-46, 60), (44, 110), (34, 20), (18, 0)),
    'scoops':      ((6, 62), 72, 86, (81, 162), (30, 100), (-30, 0), (34, 0)),
    'stamps':      ((0, 100), 78, 82, (-14, 104), (50, 170), (74, 38), (6, 44)),
    'squatted':    ((-14, 46), 74, 74, (56, 100), (72, 108), (-12, 0), (48, 0)),
    'squatGuard':  ((-14, 46), 74, 74, (54, 128), (60, 136), (-12, 0), (48, 0)),
    'flopped':     ((-20, 34), 180, 196, (-50, 62), (-40, 40), (30, 70), (14, 88), {'arms': 0.5, 'legs': 0.25}),
    'wide':        ((-4, 92), 94, 96, (-66, 146), (52, 178), (-36, 0), (28, 0)),
    'squeeze':     ((20, 86), 70, 72, (88, 144), (91, 152), (-32, 0, -40), (50, 0), {'arms': 0}),
    'bump':        ((26, 86), 106, 100, (-46, 128), (60, 178), (-26, 0, -38), (50, 0)),
    'knees':       ((-4, 93), 88, 80, (-34, 118), (46, 142), (42, 74, 20), (-2, 0)),
    'sole':        ((36, 88), 114, 98, (-36, 102), (58, 168), (134, 92, 88), (6, 0)),
    'stubs':       ((4, 89), 84, 66, (-8, 104), (30, 104), (48, 0, -24), (-14, 0)),
    'embrace':     ((12, 88), 72, 72, (86, 142), (90, 150), (-34, 0, -35), (44, 0), {'arms': 0}),
    'waltz':       ((2, 92), 88, 84, (62, 156), (64, 164), (-22, 0, -30), (26, 0), {'arms': 0}),
    'letgo':       ((16, 84), 62, 68, (84, 178), (100, 128), (-42, 0, -40), (46, 0)),
    'plucks':      ((2, 80), 118, 106, (-62, 104), (34, 150), (-74, 92), (18, 0)),
    'raised':      ((-8, 90), 98, 90, (-20, 206), (42, 142), (-42, 0), (24, 0)),
    'swat':        ((17, 85), 58, 60, (106, 142), (-14, 108), (-42, 0, -35), (48, 0)),
    'pressed':     ((18, 80), 54, 50, (110, 126), (-2, 102), (-42, 0, -40), (51, 0), {'arms': -0.5}),
    # Margherita, who stands with her feet apart. `panBack`, `panHits`, `panOn`: a pan, swung with both hands, the end of her combo; `legBack`, `atBall`, `legHigh`: her kick, as at a ball;
    # `collars`, `dangles`, `tosses`: her throw, with one hand; `calls`, `pointUp`: she looks up, and it comes; `turns`, `openHole`: a wheel in the air; `dips`, `flings`: from below, and up;
    # `sendCat`: there he is; `folds`, `burst`: all of it, on all sides; `skyward`: she has won, one fist up and her eyes after it, and the shoulder where the cat sits is still
    'panBack':     ((-10, 90), 100, 84, (-76, 103), (42, 138), (-40, 0), (28, 0)),
    'panHits':     ((14, 86), 68, 78, (66, 126), (58, 116), (-42, 0, -40), (48, 0)),
    'panOn':       ((18, 83), 60, 70, (68, 92), (60, 84), (-42, 0, -45), (52, 0)),
    'legBack':     ((4, 91), 68, 80, (56, 140), (-40, 128), (-60, 40, -95), (4, 0)),
    'atBall':      ((32, 90), 116, 94, (-52, 90), (46, 160), (133, 94, 55), (4, 0)),
    'legHigh':     ((16, 93), 108, 92, (-59, 106), (52, 152), (110, 142, 78), (0, 0, -25)),
    'collars':     ((8, 90), 82, 84, (-28, 106), (64, 172), (-36, 0), (40, 0)),
    'dangles':     ((0, 93), 94, 98, (-34, 106), (44, 206), (-34, 0), (34, 0)),
    'tosses':      ((2, 92), 84, 108, (-16, 104), (-50, 186), (-34, 0), (38, 0), {'over': True}),
    'calls':       ((-4, 82), 76, 66, (34, 78), (30, 92), (-38, 0), (30, 0)),
    'pointUp':     ((0, 94), 98, 118, (16, 220), (-34, 104), (-34, 0), (32, 0)),
    'turns':       ((4, 90), 82, 84, (58, 108), (56, 178), (-36, 0), (36, 0)),
    'openHole':    ((8, 89), 78, 82, (68, 166), (72, 108), (-36, 0), (40, 0)),
    'dips':        ((-4, 72), 62, 76, (10, 68), (-30, 100), (-38, 0), (30, 0)),
    'flings':      ((8, 97), 88, 104, (46, 180), (-28, 108), (-26, 0, -30), (30, 0)),
    'sendCat':     ((16, 72), 48, 74, (86, 74), (8, 92), (-46, 0, -52), (50, 0)),
    'folds':       ((-2, 70), 60, 48, (24, 100), (18, 88), (-34, 0), (32, 0)),
    'burst':       ((0, 88), 92, 102, (-64, 141), (66, 178), (-38, 0), (38, 0)),
    'skyward':     ((-2, 95), 91, 106, (11, 107), (42, 211), (-28, 0), (26, 0)),
    # Padre Pio, old and heavy, who is in no hurry. `prays`, `palms`: hands joined, and the light out of them; `splits`: he is one, and then he is two; `cuffBack`, `cuffs`: what the other one does, a slap
    # on the neck; `ascend`, `descends`: feet together, as he was painted; `sleeveBack`, `sows`: violets, out of a sleeve; `hoards`, `miracle`: all the light there is. His kick, for which he
    # lifts his habit (`hitches`, `sandal`); his throw, a hand on the head (`lays`, `presses`, `absolves`); the end of his combo, with the cord of his habit (`lasso`, `lashes`, `yanks`). On his back he has his hands on the rope (`rests`)
    'prays':       ((-4, 90), 92, 74, (30, 148), (36, 150), (-30, 0), (20, 0), {'arms': 0.2}),
    'palms':       ((12, 87), 74, 82, (80, 138), (84, 150), (-32, 0), (40, 0), {'arms': 0}),
    'splits':      ((0, 93), 94, 98, (-56, 132), (64, 146), (-34, 0), (34, 0)),
    'cuffBack':    ((-8, 90), 98, 88, (34, 122), (-46, 180), (-42, 0), (24, 0)),
    'cuffs':       ((6, 86), 76, 82, (-14, 108), (68, 148), (-42, 0, -34), (42, 0)),
    'ascend':      ((0, 100), 92, 104, (-64, 138), (66, 146), (-3, 6, -45), (4, 6, -45)),
    'descends':    ((0, 100), 90, 80, (-38, 122), (42, 126), (-3, 8, -40), (4, 8, -40)),
    'sleeveBack':  ((-6, 88), 86, 70, (-42, 112), (26, 112), (-34, 0), (22, 0)),
    'sows':        ((12, 84), 62, 58, (84, 100), (-14, 104), (-38, 0, -35), (46, 0)),
    'hoards':      ((-10, 80), 86, 82, (-46, 104), (-34, 110), (-44, 0), (28, 0)),
    'miracle':     ((18, 82), 68, 76, (98, 114), (101, 128), (-44, 0, -35), (52, 0), {'arms': 0}),
    'hitches':     ((-4, 92), 88, 76, (20, 104), (30, 110), (24, 62, -25), (-6, 0)),
    'sandal':      ((34, 89), 112, 96, (6, 106), (30, 112), (126, 90, 84), (4, 0)),
    'lays':        ((6, 92), 82, 92, (66, 196), (30, 146), (-32, 0), (38, 0)),
    'presses':     ((16, 80), 56, 58, (78, 98), (-2, 160), (-42, 0, -40), (50, 0)),
    'absolves':    ((0, 94), 94, 86, (48, 190), (20, 116), (-26, 0), (24, 0)),
    'lasso':       ((-6, 92), 96, 92, (34, 118), (2, 212), (-36, 0), (24, 0)),
    'lashes':      ((14, 86), 70, 80, (-14, 108), (72, 136), (-42, 0, -35), (48, 0)),
    'yanks':       ((-12, 88), 104, 92, (26, 116), (10, 126), (-44, 0), (20, 0)),
    'rests':       ((-20, 24), 180, 180, (-31, 42), (-35, 42), (72, 8, 75), (52, 6), {'arms': 0.25, 'legs': 0.25}),
}

# What one of them does as all do, but with his hands somewhere else: name of the pose, the near hand and the far one, None where everybody has it. Trunk, legs and the turn of the shoulders are those of the pose.
WAYS = {
    # Gesù fights Wing Chun. His hands never leave the line before him: the far one ahead, as high as his chin, the near one by its elbow; both elbows are down, under the shoulder and under the hand,
    # and stay there when he jumps, blocks or kicks. The wide sleeves hang from them. With an elbow up and the hand under it, or over it, a sleeve is the jib of a crane.
    # Out of a blow that rises he comes down with both hands still up (`jumpDown`): on the way to his guard they would pass before his face.
    'gesu': {
        'idle': ((42, 144), (81, 155)), 'breath': ((41, 139), (80, 150)), 'walkA': ((38, 143), (84, 157)), 'passA': ((43, 148), (80, 159)), 'walkB': ((48, 147), (82, 153)), 'passB': ((43, 148), (80, 159)),
        'crouch': ((60, 84), (91, 89)), 'block': ((36, 168), (62, 178)), 'crouchBlock': ((58, 108), (84, 102)),
        'jumpUp': ((34, 158), (72, 166)), 'jumpTop': ((34, 142), (80, 161)), 'jumpDown': ((-30, 221), (47, 217)),
        'cjab': ((98, 66), None), 'kick': (None, (54, 158)), 'cock': ((8, 140), (44, 164)), 'mawashi': ((8, 132), (40, 162)), 'ckick': (None, (74, 112)), 'csweep': ((20, 92), (56, 116)), 'jair': ((10, 140), (52, 166)), 'jairH': ((36, 148), (74, 166)),
        'glide': ((44, 146), None), 'fishBack': (None, (56, 156)), 'fishSlap': (None, (52, 136)), 'fishEnd': (None, (58, 126)),
    },
}

# The tail: bones of the same length, and how thick it is at the hip and at the end of each, as in her picture.
BONE, THICK = 28, (54, 58, 44, 31, 27, 21, 17, 13, 7)
WEIGHT = 0.0004                           # of a unit of tail a unit over the floor, against its bending
TILT = 0.32                               # how much of the depth of the floor is seen as height
# hands at the height of the humanoid's, weak: her reach is the tail. Boxes in rig units are those of madonna.js / 1.025.
SERPENT = {
    'idle':        ((0, 91),   82, 86, (38, 148),   (56, 158),   0),
    'breath':      ((-1, 88),  80, 85, (37, 143),   (55, 152),   0),
    # the column swings from side to side as she goes: she slithers
    'walkA':       ((2, 90),   79, 85, (34, 147),   (58, 158),   1),
    'passA':       ((0, 93),   83, 87, (38, 151),   (55, 161),   0),
    'walkB':       ((-2, 90),  81, 86, (42, 150),   (54, 156),   -1),
    'passB':       ((0, 93),   83, 87, (38, 151),   (55, 161),   0),
    'crouch':      ((-10, 32), 52, 62, (56, 86),    (70, 96),    0),
    'jumpUp':      ((0, 100),  88, 90, (28, 168),   (50, 176),   0),
    'jumpTop':     ((0, 100),  80, 86, (-34, 126),  (62, 166),   0),
    'jumpDown':    ((0, 100),  84, 84, (-54, 142),  (62, 176),   0),
    # hands and mouth
    'slap':        ((8, 88),   76, 82, (88, 142),   (44, 150),   0),
    'slap2':       ((12, 86),  72, 78, (38, 138),   (94, 136),   0.4),
    'backhand':    ((16, 85),  66, 74, (103, 152),  (50, 130),   0.6),
    'cjab':        ((-2, 32),  52, 60, (84, 58),    (64, 84),    0.4),
    'cuppercut':   ((6, 58),   74, 82, (74, 140),   (28, 96),    0.4),
    'spit':        ((12, 86),  70, 22, (-8, 104),   (10, 98),    0.4),
    # the tail
    'tailJab':     ((0, 52),   108, 98, (-62, 74),  (36, 118),   (157, 66), {'deep': 40, 'arms': 0.46}),
    'ctail':       ((-10, 34), 74, 80, (22, 66),    (46, 92),    (156, 15), {'deep': 50}),
    'csweep':      ((4, 34),  104, 96, (-52, 48),   (34, 90),    (194, 17), {'deep': 30}),
    'tailUp':      ((-14, 48), 156, 112, (-92, 28),  (-72, 24),   (66, 200), {'up': True}),
    'jair':        ((0, 100), 100, 96, (-60, 144),  (36, 160),   (92, 40), {'air': True, 'deep': 40}),
    'jairH':       ((0, 100), 104, 98, (-54, 136),  (40, 158),   (112, 24), {'air': True, 'deep': 30}),
    # specials
    'slither':     ((-24, 27), 10, 26, (72, 15),    (88, 19),    (-200, 6), {'arms': 0.2, 'deep': 30, 'weight': 0.01}),
    'squeeze':     ((-8, 62),   84, 74, (-52, 150),  (46, 176),   ((92, 72), (92, 110))),
    'super':       ((16, 42),  100, 84, (-26, 148), (56, 154),   (204, 104), {'deep': 20}),
    # hurt
    'hit':         ((-8, 88), 106, 118, (-2, 98),   (26, 118),   -0.6),
    'block':       ((-4, 88),  88, 86, (26, 176),   (34, 184),   0),
    'crouchBlock': ((-10, 32), 52, 62, (54, 108),   (60, 116),   0),
    'fall':        ((-10, 110), 155, 165, (-45, 165), (-20, 190), (150, 130), {'air': True, 'deep': 40}),
    'down':        ((-20, 27), 180, 180, (-20, 14), (-40, 40),   (180, 5), {'arms': 0.25, 'deep': 30, 'weight': 0.01}),
    'propped':     ((-14, 34), 132, 114, (-42, 21), (10, 76),    (180, 5), {'deep': 30, 'weight': 0.01}),
    'getup':       ((-4, 52),  70, 78, (30, 60),    (52, 92),    0),
    'dizzy':       ((0, 90),   94, 68, (-10, 95),   (22, 98),    0.6),
    'dead':        ((-20, 27), 180, 180, (-20, 14), (-40, 40),   (180, 5), {'arms': 0.25, 'deep': 30, 'weight': 0.01}),
    'win':         ((0, 97),   90, 92, (-36, 212),  (36, 212),   0),
    # kung fu, the way of the snake. Her strong kick: low, the tail gathered behind her; it goes round her and across him, and on up
    'cocked':      ((-6, 52),  64, 80, (40, 104),   (62, 116),   (-128, 84), {'deep': 50}),
    'lash':        ((30, 44),  108, 94, (-28, 140), (82, 126),   (194, 104), {'deep': 30, 'near': 22, 'weight': 0.0015}),
    'lashUp':      ((14, 50),  94, 88, (-40, 150), (64, 132),   (150, 112), {'deep': 40, 'near': 18, 'weight': 0.008}),
    # the rosary is a nunchaku: it whirls over her head, and out with her arm
    'whirl':       ((-8, 86),  92, 84, (-56, 168),  (52, 146),   -0.5),
    'flail':       ((12, 87),  78, 80, (46, 150),   (-34, 122),  0.6),
    'follow':      ((16, 86),  74, 78, (36, 104),   (-32, 128),  0.6),
    # her throw: she is on him, and her tail round him from the belly to the feet; then it shuts
    'mount':       ((50, 116),  98, 70, (-40, 178),  (79, 169),  ('wound', 90, 32, 22)),
    'crush':       ((50, 94),   88, 66, (84, 128),   (72, 120),   ('wound', 90, 26, 23.5)),
}


def rod(hip, spine, tip, floor, deep, up, weight, near=0):
    """The tail from the hip to the tip, going on from the spine: the least bending, see above. `deep`: what is too long of
    it bows away from the camera, by about so many degrees, and not up. `near`: how much nearer to it than she is the tip ends. Returns the end of each bone, from the hip."""
    n = len(THICK) - 1
    stiff = np.sqrt(np.array(THICK[:-1]) / THICK[0])
    stiff[0] = 0.5  # at the hip she bends as a woman does
    lie = np.array(THICK[1:]) / 2
    s = math.radians(spine - 180)

    def ways(v):
        a, b = v[:n], v[n:]
        return np.stack([np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)])

    def ends(v):
        return np.array([[hip[0]], [hip[1]], [0]]) + BONE * np.cumsum(ways(v), 1)

    def off(v, hard):
        d, (x, y, z) = ways(v), ends(v)
        bend = stiff * np.diff(np.concatenate([[[math.cos(s)], [math.sin(s)], [0]], d], 1), axis=1)
        sunk = np.maximum(0, lie - y) if floor else 0 * y
        down = weight * lie * (y - lie) if floor else 0 * y  # and it is heavy: what can lie on the floor does
        return np.concatenate([bend.ravel(), down, hard * np.array([x[-1] - tip[0], y[-1] - tip[1], z[-1] + near]), hard * sunk])
    to = math.atan2(tip[1] - hip[1], tip[0] - hip[0])
    v = np.concatenate([np.linspace(s, to, n + 1)[1:], math.radians(deep) * np.cos(np.linspace(0, math.pi, n))])
    free = np.arange(2 * n if deep else n)
    for hard in (0.003, 0.01, 0.03, 0.1, 0.3, 1):
        damp = 1e-3
        for _ in range(200):
            e = off(v, hard)
            jac = np.stack([(off(v + 1e-6 * np.eye(2 * n)[k], hard) - e) / 1e-6 for k in free], 1)
            step = np.zeros(2 * n)
            step[free] = np.linalg.solve(jac.T @ jac + damp * np.eye(len(free)), -jac.T @ e)
            if (off(v + step, hard) ** 2).sum() < (e ** 2).sum():
                v, damp = v + step, max(damp / 3, 1e-9)
                if abs(step).max() < 1e-7:
                    break
            else:
                damp *= 4
    x, y, z = ends(v)
    if math.hypot(x[-1] - tip[0], y[-1] - tip[1]) > 1:
        raise ValueError(f'the tail ends at {x[-1]:.0f}, {y[-1]:.0f}, not at {tip}')
    if floor and not up and abs((y - lie).min()) > 2:
        raise ValueError(f'the tail is {(y - lie).min():.1f} over the floor')
    z = z * (1 if near or z.sum() > 0 else -1)  # it bends as much to one side as to the other
    return [[round(float(q), 1) for q in p] for p in zip(x - hip[0], y - hip[1], z)]


def wound(hip, x, wide, deep):
    """The tail round who stands at x while she sits on him: across his front first, and down to the floor, closer as he gets
    thinner. `wide`, `deep`: from his middle to that of the tail. How often it goes round comes from its length."""
    def walk(turns, floor):
        ends, t = [(*hip, 0.0)], 0
        while len(ends) < len(THICK) and t < 1:
            t = min(1, t + 0.002)
            a, thin = math.pi * (1 + 2 * turns * t), 1 - 0.65 * t
            r = x - hip[0] + (wide - x + hip[0]) * min(1, 4 * turns * t)  # it leaves her hip, and is on him after a quarter
            p = (x + thin * r * math.cos(a), hip[1] + (floor - hip[1]) * t, thin * deep * math.sin(a))
            if math.dist(p, ends[-1]) >= BONE:
                ends.append(p)
        return ends
    floor = 0
    for _ in range(12):  # to where its lowest point is on the line she stands on (planted)
        few, many = 0.2, 3
        for _ in range(12):
            turns = (few + many) / 2
            few, many = (few, turns) if len(walk(turns, floor)) == len(THICK) else (turns, many)
        ends = walk(many, floor)
        floor -= min(p[1] + TILT * p[2] - thick / 2 for p, thick in zip(ends, THICK))
    return [[round(p[0] - hip[0], 1), round(p[1] - hip[1], 1), round(p[2], 1)] for p in ends[1:]]


def planted(hip, spine, tip, asked):
    """The same, and where it touches the floor it is drawn on the line she stands on. What is farther away is drawn higher
    (TILT): a tail that bows away and touches the floor only there would hang over her shadow. So all of her stands nearer
    by as much. Her hip and the tip stay where they are in the picture."""
    floor, up, near, nearer = not asked.get('air'), asked.get('up'), asked.get('near', 0), 0
    for _ in range(40):
        ends = rod((hip[0], hip[1] + nearer), spine, (tip[0], tip[1] + TILT * near + nearer), floor, asked.get('deep', 0), up, asked.get('weight', WEIGHT), near)
        touch = min(zip([[0, 0, 0], *ends], THICK), key=lambda e: e[0][1] - e[1] / 2)[0]  # it may be the hip
        if not floor or up or abs(TILT * touch[2] - nearer) < 0.1:
            return ends
        nearer = (nearer + TILT * touch[2]) / 2
    raise ValueError(f'the tail touches the floor {touch[2]:.0f} away')


def ik(start, end, lens, bend):
    """Angles of the two bones from start to end, or None. bend +1: the second bone turns counterclockwise."""
    dx, dy = end[0] - start[0], end[1] - start[1]
    d, (a, b) = math.hypot(dx, dy), lens
    if d > STRETCH * (a + b) or d <= abs(a - b):
        return None
    base = math.degrees(math.atan2(dy, dx))
    first = math.degrees(math.acos((a * a + d * d - b * b) / (2 * a * d)))
    flex = 180 - math.degrees(math.acos((a * a + b * b - d * d) / (2 * a * b)))
    if flex > FOLD:
        return None
    u = base - bend * first
    # one turn for all poses, cut up and behind the head (arms) or behind the back (legs): poses blend
    # through the angles between them, so the cut is where no limb passes
    lo = -225 if bend > 0 else -240
    u = (u - lo) % 360 + lo
    return u, u + bend * flex


def leg(hip, foot):
    """Angles of thigh, shin and foot (ankle to ball), or None."""
    x, y, *asked = foot
    low, high = -math.degrees(math.asin(min(1, y / BALL))), math.degrees(math.asin(min(1, y / HEEL)))
    shin = -90
    for _ in range(20):  # the foot moves the ankle, the ankle turns the shin, the shin turns the foot
        square = (shin + 90 + 180) % 360 - 180
        p = asked[0] if asked else min(max(square + (HANG if y else 0), low), high)
        if not asked:
            p = min(max(p, square - POINT), square + FLEX)
        cos, sin = math.cos(math.radians(p)), math.sin(math.radians(p))
        sx, sy = x, y
        for limit, over, r in ((low, p < low, BALL), (high, p > high, -HEEL)):
            if over:  # it turns around the point that is on the floor
                sx += r * (math.cos(math.radians(limit)) - cos)
                sy += r * (math.sin(math.radians(limit)) - sin)
        two = ik(hip, (sx - ANKLE * sin, sy + ANKLE * cos), LEG, -1)
        if not two:
            return None
        shin = two[1]
    a = p - math.degrees(math.atan2(ANKLE, BALL))
    return (*two, a + 360 * round((shin + 45 - a) / 360))


def attach(center, torso, at, turn):
    """The joint of a limb: `at` along and across the torso, across closed by the turn."""
    ux, uy = math.cos(math.radians(torso)), math.sin(math.radians(torso))
    return center[0] + at[0] * ux + at[1] * turn * uy, center[1] + at[0] * uy - at[1] * turn * ux


def serpent(name, hip, torso, head, hf, hb, tail, asked={}):
    """One pose of the serpent, as in src/data/rigs/serpent.js."""
    p = solve(name, hip, torso, head, hf, hb, None, None, asked)
    if not isinstance(tail, tuple):
        lies = f"{{ mode: 'coil', sway: {tail:g} }}"
    elif tail[0] == 'wound':
        lies = f"{{ mode: 'shape', at: [{tail[1]}, 0], ends: {wound(hip, *tail[1:])} }}"
    elif isinstance(tail[0], tuple):
        lies = f"{{ mode: 'wrap', at: {list(tail[0])}, top: {tail[1][1]} }}"
    else:
        ends = planted(hip, torso, tail, asked)
        free = ', free: true' if asked.get('air') or asked.get('up') else ''  # it is not what she stands on
        lies = f"{{ mode: 'shape', ends: {ends}{free} }}"
    return f"p({hip[0]}, {hip[1] - 100}, {p['arms']:g}, [{', '.join(f'{x:g}' for x in p['angles'])}], {lies})"


def solve(name, hip, torso, head, hf, hb, ff, fb, asked={}):
    """One pose: { hip, arms, legs, angles }. Without feet, one of the serpent."""
    t = math.radians(torso)
    neck = (hip[0] + TORSO * math.cos(t), hip[1] + TORSO * math.sin(t))
    sh = lambda side, turn: attach(neck, torso, (SHOULDER[0], side * SHOULDER[1]), turn)
    hp = lambda side, turn: attach(hip, torso, (HIP[0], side * HIP[1]), turn)
    pairs = {'arms': lambda c: (ik(sh(-1, c), hf, ARM, 1), ik(sh(1, c), hb, ARM, 1)),
             'legs': lambda c: (leg(hp(-1, c), ff), leg(hp(1, c), fb))}
    if ff is None:
        del pairs['legs']
    out = {'hip': hip}
    angles = [torso, head]
    for what, both in pairs.items():
        turns = [asked[what]] if what in asked else [round(OPEN - i * 0.02, 2) for i in range(int((OPEN - CROSSED) / 0.02) + 1)]
        good = next((c for c in turns if None not in both(c)), None)
        if good is None:
            f, b = (sum(r is not None for r in side) for side in zip(*map(both, turns)))
            raise ValueError(f'{name}: no turn of the {what} lets both get there (F alone {f}, B alone {b} of {len(turns)})')
        out[what] = good
        for i, side in enumerate(both(good)):
            angles += [a + 360 for a in side] if what == 'arms' and i and asked.get('over') else side
    out['angles'] = [round(a, 1) for a in angles]
    out['flip'] = asked.get('flip', False)
    return out


def table(poses, bad):
    """The rows of these poses, in the order in which humanoid.js reads them; what cannot be solved goes into `bad`."""
    rows = []
    for name, spec in poses.items():
        try:
            p = solve(name, *spec)
        except ValueError as e:
            bad.append(str(e))
            continue
        row = f"p({p['hip'][0]}, {p['hip'][1] - 100}, {p['arms']:g}, {p['legs']:g}, {', '.join(f'{x:g}' for x in p['angles'])})"
        rows.append(f"  {name}: " + (f'{{ ...{row}, flip: true }},' if p['flip'] else f'{row},'))
    return rows


def ways(his, bad):
    """The angles of his arms in each pose of WAYS: armF_u, armF_l, armB_u, armB_l."""
    rows = []
    for name, hands in his.items():
        spec = [*POSES[name][:7]]
        was = solve(name, *POSES[name])
        for i, at in zip((3, 4), hands):
            spec[i] = at or spec[i]
        try:
            rows.append(f"{name}: [{', '.join(f'{x:g}' for x in solve(name, *spec, {'arms': was['arms'], 'legs': was['legs']})['angles'][2:6])}]")
        except ValueError as e:
            bad.append(str(e))
    return rows


def write_own(rows, his):
    with open(f'{ROOT}/src/render/own/poses.js', 'w') as f:
        f.write("// Generated by tools/art/poses.py. Do not edit: change the points there. The rows are as those of data/rigs/poses.js.\n"
                "export const ownPoses = (p) => ({\n" + '\n'.join(rows) + '\n});\n'
                "// What one of them does as all do, but with his arms in another way: armF_u, armF_l, armB_u, armB_l.\n"
                "export const WAYS = {\n" + ''.join(f"  {who}: {{\n    " + ',\n    '.join(', '.join(r[i:i + 5]) for i in range(0, len(r), 5)) + ',\n  },\n' for who, r in his.items()) + '};\n')


def main():
    bad = []
    rows, own = (table(which, bad) for which in (POSES, OWN))
    his = {who: ways(which, bad) for who, which in WAYS.items()}
    hers = []
    for name, spec in SERPENT.items():
        try:
            hers.append(f"  {name}: {serpent(name, *spec)},")
        except ValueError as e:
            bad.append(f'serpent {name}: {e}')
    print('\n'.join(rows + own + hers))
    if bad:
        raise SystemExit('\n'.join(bad))
    with open(f'{ROOT}/src/data/rigs/serpent-poses.js', 'w') as f:
        f.write("// Generated by tools/art/poses.py. Do not edit: change the points there.\n"
                f"export const TAIL = {{ bone: {BONE}, thick: {list(THICK)}, tilt: {TILT} }};\n"
                "// Hip offset from (0, 100); the turn of the shoulders; the angles of torso, head, armF_u, armF_l, armB_u, armB_l;\n"
                "// what the tail does (src/render/tail.js).\n"
                "export const posesOf = (p) => ({\n" + '\n'.join(hers) + '\n});\n')
    with open(f'{ROOT}/src/data/rigs/poses.js', 'w') as f:
        f.write("// Generated by tools/art/poses.py. Do not edit: change the points there.\n"
                "// The bones, in units for a height of 200. Shoulder and hip: along and across the torso.\n"
                f"export const SHAPE = {{ torso: {TORSO}, head: {HEAD}, arm: {list(ARM)}, leg: {list(LEG)},\n"
                f"  shoulder: {list(SHOULDER)}, hip: {list(HIP)}, foot: {{ len: {math.hypot(ANKLE, BALL):.4f}, ankle: {ANKLE}, ball: {BALL}, heel: {HEEL} }} }};\n"
                "// STEP: how far the body travels in one step of the walk.\n"
                f"export const STEP = {STEP};\n"
                "// Hip offset from (0, 100); the turn of the shoulders and of the hips (1 open, 0 side on); then the\n"
                "// angles of torso, head, armF_u, armF_l, armB_u, armB_l, legF_u, legF_l, footF, legB_u, legB_l, footB.\n"
                "// `flip`: he turns his back.\n"
                "export const posesOf = (p) => ({\n" + '\n'.join(rows) + '\n});\n')
    write_own(own, his)


if __name__ == '__main__':
    main()
