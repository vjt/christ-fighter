# The balance: who wins, and how often

Measured on 2026-12-23, with the data and the computer of the commit that adds this page. Whoever changes a blow, a life or how the
computer plays measures again and writes the new numbers here.

## Every pair

Two computers of the same level (PARROCO), 2000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|           | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | all |
|-----------|------:|-----:|---------:|---------:|----:|--------:|----:|
| Babbo     |       |   57 |       42 |       57 |  52 |      44 |  50 |
| Gesù      |    43 |      |       48 |       58 |  55 |      49 |  51 |
| Giuseppe  |    58 |   52 |          |       57 |  45 |      49 |  52 |
| Asinello  |    43 |   42 |       43 |          |  51 |      50 |  46 |
| Bue       |    48 |   45 |       55 |       49 |     |      49 |  49 |
| Madonna   |    56 |   51 |       51 |       50 |  51 |         |  52 |

The rule: no pair beyond 60 to 40. The widest are Babbo Natale against San Giuseppe, at 42, and Gesù against L'Asinello, at 58.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 1000                      # 1000 seeds, each from both sides: 2000 matches a pair
    gh workflow run balance.yml -f args='1000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time. 1200 matches for
each opponent and level, with all six fighters in the hands of the program. The number is how often the program wins, out of 100.

| opponent | CHIERICHETTO | PARROCO | INQUISITORE |
|----------|-------------:|--------:|------------:|
| Asinello |          100 |    98   |         1   |
| Gesù     |          100 |    93.5 |         1   |
| Babbo    |          100 |    84   |         2   |
| Giuseppe |          100 |    81.5 |         2   |
| Bue      |          100 |    80.5 |         0   |
| Madonna  |          100 |    77   |         1   |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least (`LADDER_ORDER` in `src/data/roster.js`).

## One button again and again

One input and nothing else, every 4, 6 or 12 ticks, standing still or walking at the opponent, against INQUISITORE: 240 matches for each input, 40 against each of the six.
A cell moves by 9 points at most from one measure to another (95 of 100 times). The number is how many of 100 the one button wins, the best of the three rhythms and
the two ways; "before" is the computer that guarded late, did not see a long blow and never struck back.

| input again and again                        | before | now |
|----------------------------------------------|-------:|----:|
| L'Asinello, Raglio                           |    100 |  45 |
| L'Asinello, Rotolata                         |    100 |  15 |
| La Madonna, Strisciata                       |    100 |   0 |
| La Madonna, the sweep                        |     68 |   3 |
| La Madonna, the strong kick                  |     63 |   3 |
| La Madonna, Spire                            |     49 |  17 |
| Gesù, the quick kick from below, walking     |     68 |  12 |
| Gesù, the quick kick, walking                |     54 |   0 |
| San Giuseppe, the special forward            |     62 |   0 |
| Il Bue, Scornata                             |     60 |   0 |
| Il Bue, Zoccolata                            |     71 |  75 |

No other input gets beyond 43. The rule: none beyond 50. **Zoccolata does not keep it**, nor did it before: the four who have a move of their own against what is thrown press it
nine times of ten where the press is lost, on the floor or in the middle of a blow, and then they do not guard either; the other two are hit in the middle of their own long blows.
