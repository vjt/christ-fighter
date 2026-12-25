# The balance: who wins, and how often

Measured on 2026-12-25, with the data and the computer of the commit that adds this page. Whoever changes a blow, a life or how the
computer plays measures again and writes the new numbers here.

## Every pair

Two computers of the same level (PARROCO), 4000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|           | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | Germano | all |
|-----------|------:|-----:|---------:|---------:|----:|--------:|--------:|----:|
| Babbo     |       |   55 |       41 |       53 |  49 |      42 |      42 |  47 |
| Gesù      |    45 |      |       50 |       52 |  56 |      49 |      53 |  51 |
| Giuseppe  |    59 |   50 |          |       54 |  40 |      47 |      48 |  50 |
| Asinello  |    47 |   48 |       46 |          |  56 |      55 |      51 |  51 |
| Bue       |    51 |   44 |       60 |       44 |     |      56 |      49 |  51 |
| Madonna   |    58 |   51 |       53 |       45 |  44 |         |      51 |  50 |
| Germano   |    58 |   47 |       52 |       49 |  51 |      49 |         |  51 |

The rule: no pair beyond 60 to 40. The widest is San Giuseppe against Il Bue, at 40: it stands on the edge, because Il Bue runs through the hammer. Then Babbo Natale against San Giuseppe, at 41. The widest of Germano's is Babbo Natale, whom he beats 58 times.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 2000                      # 2000 seeds, each from both sides: 4000 matches a pair
    gh workflow run balance.yml -f args='2000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time. 1200 matches for
each opponent and level, with all seven fighters in the hands of the program. The number is how often the program wins, out of 100.

| opponent | CHIERICHETTO | PARROCO | INQUISITORE |
|----------|-------------:|--------:|------------:|
| Asinello |          100 |    97.5 |         1   |
| Gesù     |          100 |    93   |         1.5 |
| Babbo    |          100 |    85   |         1.5 |
| Giuseppe |          100 |    86   |         3   |
| Bue      |          100 |    77   |         0   |
| Madonna  |          100 |    77   |         1.5 |
| Germano  |          100 |    74.5 |         1.5 |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least (`LADDER_ORDER` in `src/data/roster.js`). Babbo Natale and San Giuseppe are
one point apart, which is less than one measure differs from another, and Il Bue and La Madonna are level, so they keep their places. Germano loses least, and is the last rung.

## One button again and again

One input and nothing else, every 4, 6 or 12 ticks, standing still or walking at the opponent, against INQUISITORE: 280 matches for each input, 40 against each of the seven.
A cell moves by 8 points at most from one measure to another (95 of 100 times). The number is how many of 100 the one button wins, the best of the three rhythms and
the two ways; "before" is the computer that guarded late, did not see a long blow and never struck back.

| input again and again                        | before | now |
|----------------------------------------------|-------:|----:|
| San Giuseppe, the hammer                     |     40 |  29 |
| Il Bue, his breath                           |     41 |  37 |
| L'Asinello, Raglio                           |    100 |  20 |
| L'Asinello, Rotolata                         |    100 |  13 |
| La Madonna, Strisciata                       |    100 |   0 |
| La Madonna, the sweep                        |     68 |   3 |
| La Madonna, the strong kick                  |     63 |   5 |
| La Madonna, Spire                            |     49 |  16 |
| Gesù, the quick kick from below, walking     |     68 |  10 |
| Gesù, the quick kick, walking                |     54 |   0 |
| San Giuseppe, the special forward            |     62 |   0 |
| Il Bue, Scornata                             |     60 |   1 |
| Il Bue, Zoccolata                            |     71 |   1 |
| Babbo Natale, the present                    |      – |  33 |
| Germano, the shout                           |      – |  15 |
| Germano, the fist on the table               |      – |   9 |

No other input gets beyond 14. The rule: none beyond 50, and it is a mean of seven: some of them lose nearly every match to one thing thrown again and again, and the others
none. Gesù, San Giuseppe and Germano have no move of their own against what flies high: on INQUISITORE they walk at who throws it, and guard when it gets to them (`closesPct` in
`src/ai/levels.js`). Gesù, who walks 11 a tick, loses to none of these more than 35 times. San Giuseppe and Germano walk 7: both still lose nearly every match to presents, and San
Giuseppe to the shout, too. The breath of Il Bue is a cloud that stays where it is, and this is not for it: L'Asinello loses every match to it, and San Giuseppe nearly every one.
