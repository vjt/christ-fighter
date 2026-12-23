# The balance: who wins, and how often

Measured on 2026-12-23, with the data and the computer of the commit that adds this page. Whoever changes a blow, a life or how the
computer plays measures again and writes the new numbers here.

## Every pair

Two computers of the same level (PARROCO), 4000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|           | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | all |
|-----------|------:|-----:|---------:|---------:|----:|--------:|----:|
| Babbo     |       |   55 |       41 |       53 |  49 |      42 |  48 |
| Gesù      |    45 |      |       50 |       52 |  56 |      49 |  50 |
| Giuseppe  |    59 |   50 |          |       54 |  40 |      47 |  50 |
| Asinello  |    47 |   48 |       46 |          |  56 |      55 |  50 |
| Bue       |    51 |   44 |       60 |       44 |     |      56 |  51 |
| Madonna   |    58 |   51 |       53 |       45 |  44 |         |  50 |

The rule: no pair beyond 60 to 40. The widest is San Giuseppe against Il Bue, at 40: it stands on the edge, because Il Bue runs through the hammer. Then Babbo Natale against San Giuseppe, at 41.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 2000                      # 2000 seeds, each from both sides: 4000 matches a pair
    gh workflow run balance.yml -f args='2000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time. 1200 matches for
each opponent and level, with all six fighters in the hands of the program. The number is how often the program wins, out of 100.

| opponent | CHIERICHETTO | PARROCO | INQUISITORE |
|----------|-------------:|--------:|------------:|
| Asinello |          100 |    97.5 |         1.5 |
| Gesù     |          100 |    94   |         1   |
| Babbo    |          100 |    85   |         1.5 |
| Giuseppe |          100 |    86   |         3.5 |
| Bue      |          100 |    78   |         0   |
| Madonna  |          100 |    77.5 |         2   |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least (`LADDER_ORDER` in `src/data/roster.js`). Babbo Natale and San Giuseppe are
one point apart, which is less than one measure differs from another, so they keep their places.

## One button again and again

One input and nothing else, every 4, 6 or 12 ticks, standing still or walking at the opponent, against INQUISITORE: 240 matches for each input, 40 against each of the six.
A cell moves by 9 points at most from one measure to another (95 of 100 times). The number is how many of 100 the one button wins, the best of the three rhythms and
the two ways; "before" is the computer that guarded late, did not see a long blow and never struck back.

| input again and again                        | before | now |
|----------------------------------------------|-------:|----:|
| San Giuseppe, the hammer                     |     40 |  48 |
| Il Bue, his breath                           |     41 |  45 |
| L'Asinello, Raglio                           |    100 |  23 |
| L'Asinello, Rotolata                         |    100 |  15 |
| La Madonna, Strisciata                       |    100 |   0 |
| La Madonna, the sweep                        |     68 |   3 |
| La Madonna, the strong kick                  |     63 |   8 |
| La Madonna, Spire                            |     49 |  18 |
| Gesù, the quick kick from below, walking     |     68 |  11 |
| Gesù, the quick kick, walking                |     54 |   1 |
| San Giuseppe, the special forward            |     62 |   0 |
| Il Bue, Scornata                             |     60 |   1 |
| Il Bue, Zoccolata                            |     71 |   1 |

No other input gets beyond 33. The rule: none beyond 50, and it is a mean of six: some of them lose nearly every match to one thing thrown again and again, and the others
none. Gesù and San Giuseppe, who have no move of their own against what flies high, lose so to presents, fishes, hammers and spit, and L'Asinello to the breath of Il Bue.
