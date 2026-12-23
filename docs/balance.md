# The balance: who wins, and how often

Measured on 2026-12-23, with the data and the computer of the commit that adds this page. Whoever changes a blow, a life or how the
computer plays measures again and writes the new numbers here.

## Every pair

Two computers of the same level (PARROCO), 2000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|           | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | all |
|-----------|------:|-----:|---------:|---------:|----:|--------:|----:|
| Babbo     |       |   56 |       45 |       58 |  49 |      43 |  50 |
| Gesù      |    44 |      |       48 |       54 |  56 |      41 |  49 |
| Giuseppe  |    55 |   52 |          |       46 |  43 |      49 |  49 |
| Asinello  |    42 |   46 |       54 |          |  54 |      57 |  51 |
| Bue       |    51 |   44 |       57 |       46 |     |      51 |  50 |
| Madonna   |    57 |   59 |       51 |       43 |  49 |         |  52 |

The rule: no pair beyond 60 to 40. The widest is Gesù against La Madonna, at 41.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 1000                      # 1000 seeds, each from both sides: 2000 matches a pair
    gh workflow run balance.yml -f args='1000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time. 1200 matches for
each opponent and level, with all six fighters in the hands of the program. The number is how often the program wins, out of 100.

| opponent | CHIERICHETTO | PARROCO | INQUISITORE |
|----------|-------------:|--------:|------------:|
| Asinello |          100 |    96.5 |        15.5 |
| Gesù     |          100 |    94   |        16.5 |
| Babbo    |          100 |    85.5 |        21.5 |
| Bue      |          100 |    85   |        13.5 |
| Giuseppe |          100 |    81.5 |        14   |
| Madonna  |          100 |    72   |        11   |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least: Asinello, Gesù, Babbo, Giuseppe, Bue, Madonna (`LADDER_ORDER` in
`src/data/roster.js`). One pair does not agree with it any more: San Giuseppe is now harder than Il Bue, by 3.5 points on 2400 matches each, where the noise is 2.
They stay as they are, because the roads of the map (`src/app/map.js`) are drawn for this order: the other one needs a road from the workshop to the chest, and
Babbo Natale and Gesù would walk one of theirs twice. On INQUISITORE the two are level.
