# The balance: who wins, and how often

Measured on 2026-12-22, with the data and the computer of the commit that adds this page. Whoever changes a blow, a life or how the
computer plays measures again and writes the new numbers here.

## Every pair

Two computers of the same level (PARROCO), 2000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|           | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | all |
|-----------|------:|-----:|---------:|---------:|----:|--------:|----:|
| Babbo     |       |   56 |       47 |       60 |  57 |      46 |  53 |
| Gesù      |    44 |      |       49 |       52 |  54 |      41 |  48 |
| Giuseppe  |    53 |   51 |          |       44 |  44 |      49 |  48 |
| Asinello  |    40 |   48 |       56 |          |  58 |      57 |  52 |
| Bue       |    43 |   46 |       57 |       42 |     |      56 |  49 |
| Madonna   |    54 |   59 |       51 |       43 |  44 |         |  50 |

The rule: no pair beyond 60 to 40. The widest is Babbo Natale against L'Asinello, at 60.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 1000                      # 1000 seeds, each from both sides: 2000 matches a pair
    gh workflow run balance.yml -f args='1000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time. 1200 matches for
each opponent and level, with all six fighters in the hands of the program. The number is how often the program wins, out of 100.

| opponent | CHIERICHETTO | PARROCO | INQUISITORE |
|----------|-------------:|--------:|------------:|
| Asinello |          100 |    97.5 |        21   |
| Gesù     |          100 |    93   |        13.5 |
| Babbo    |          100 |    83.5 |        14   |
| Bue      |          100 |    79   |        10   |
| Giuseppe |          100 |    76.5 |        16   |
| Madonna  |          100 |    69.5 |        12   |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least. Il Bue and San Giuseppe are level there (2.5 points apart, and
the noise of such a difference is about 3): of two that are level, the harder one on INQUISITORE comes later. So: Asinello, Gesù, Babbo,
Giuseppe, Bue, Madonna (`LADDER_ORDER` in `src/data/roster.js`).
