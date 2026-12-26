# The balance: who wins, and how often

Measured on 2026-12-25, with the data and the computer of the commit that adds this page; what is played at INQUISITORE again on 2026-12-27,
when the computer changed there and nowhere else. Whoever changes a blow, a life or how the computer plays measures again and writes the new
numbers here.

## Every pair

Two computers of the same level (PARROCO), 4000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|           | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | Germano | Mario | all |
|-----------|------:|-----:|---------:|---------:|----:|--------:|--------:|------:|----:|
| Babbo     |       |   55 |       41 |       53 |  49 |      42 |      42 |    42 |  46 |
| Gesù      |    45 |      |       50 |       52 |  56 |      49 |      53 |    49 |  51 |
| Giuseppe  |    59 |   50 |          |       54 |  40 |      47 |      48 |    43 |  49 |
| Asinello  |    47 |   48 |       46 |          |  56 |      55 |      51 |    58 |  52 |
| Bue       |    51 |   44 |       60 |       44 |     |      56 |      49 |    56 |  51 |
| Madonna   |    58 |   51 |       53 |       45 |  44 |         |      51 |    52 |  51 |
| Germano   |    58 |   47 |       52 |       49 |  51 |      49 |         |    52 |  51 |
| Mario     |    58 |   51 |       57 |       42 |  44 |      48 |      48 |       |  50 |

The rule: no pair beyond 60 to 40. The widest is San Giuseppe against Il Bue, at 40: it stands on the edge, because Il Bue runs through the hammer. Then Babbo Natale against San Giuseppe, at 41. The widest of Germano's is Babbo Natale, whom he beats 58 times, and so it is of Mario's, with L'Asinello, who beats him as often.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 2000                      # 2000 seeds, each from both sides: 4000 matches a pair
    gh workflow run balance.yml -f args='2000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time, with all eight fighters in the hands of the
program. The number is how often the program wins, out of 100. For each opponent 1200 matches a level; on PARROCO 4000 for L'Asinello and Gesù, and 16,000 for the others, who are near each other.

| opponent | CHIERICHETTO | PARROCO | INQUISITORE |
|----------|-------------:|--------:|------------:|
| Asinello |          100 |    98   |         1   |
| Gesù     |          100 |    94.5 |         1   |
| Babbo    |          100 |    83.5 |         1.5 |
| Giuseppe |          100 |    86.5 |         2   |
| Mario    |          100 |    79   |         1   |
| Bue      |          100 |    76   |         0.5 |
| Madonna  |          100 |    80   |         1.5 |
| Germano  |          100 |    76   |         1.5 |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least (`LADDER_ORDER` in `src/data/roster.js`), and who has a place on it keeps it: Babbo Natale before San Giuseppe,
Il Bue before La Madonna, Germano last. Mario came when these had theirs. He loses less than San Giuseppe and more than Il Bue, and stands between them; La Madonna is one point from him.

## One button again and again

One input and nothing else, every 4, 6 or 12 ticks, standing still or walking at the opponent, against INQUISITORE: 320 matches for each input, 40 against each of the eight.
A cell moves by 8 points at most from one measure to another (95 of 100 times). The number is how many of 100 the one button wins, the best of the three rhythms and
the two ways; "before" is the computer that guarded late, did not see a long blow and never struck back.

| input again and again                        | before | now |
|----------------------------------------------|-------:|----:|
| San Giuseppe, the hammer                     |     40 |   0 |
| Il Bue, his breath                           |     41 |  33 |
| L'Asinello, Raglio                           |    100 |  27 |
| L'Asinello, Rotolata                         |    100 |  11 |
| La Madonna, Strisciata                       |    100 |   0 |
| La Madonna, the sweep                        |     68 |   3 |
| La Madonna, the strong kick                  |     63 |   4 |
| La Madonna, Spire                            |     49 |  14 |
| Gesù, the quick kick from below, walking     |     68 |   9 |
| Gesù, the quick kick, walking                |     54 |   0 |
| San Giuseppe, the special forward            |     62 |   0 |
| Il Bue, Scornata                             |     60 |   1 |
| Il Bue, Zoccolata                            |     71 |   1 |
| Babbo Natale, the present                    |      – |   6 |
| Germano, the shout                           |      – |   0 |
| Germano, the fist on the table               |      – |   1 |
| Gesù, the fishes                             |      – |   0 |
| Mario, the clog                              |      – |   1 |
| Mario, the washing machine                   |      – |   0 |

No other input gets beyond 8. The rule: none beyond 50, and it is a mean of eight: some of them lose nearly every match to one input again and again, and the others none. So L'Asinello and
San Giuseppe lose to the breath of Il Bue, which is a cloud that stays where it is, San Giuseppe to Rotolata, and La Madonna to her own Spire.
What is thrown is another matter. On INQUISITORE who has no move of his own against it, or is too late for it, walks at who throws it, and guards when it gets to him (`closesPct` in
`src/ai/levels.js`). Near him he strikes only while it is still in his hands, if his quick punch gets there first. Mario guards nothing of it: his Carisma takes half of it away, and he does
not flinch, as long as he stands or walks. So he walks through it, or jumps over what runs along the floor if he is in time, and begins nothing else. And nobody answers with a move that
strikes nobody, as the chimney of Babbo Natale, if the next one can be there before he is himself again. A super has no next one: it empties the bar.
San Giuseppe, whose quick punch is the slowest, still loses up to half of the matches to presents. Nobody else loses more than one of ten to anything that is thrown.

### Margherita

4000 matches a pair on PARROCO: how often she beats each of them, out of 100. The mean is 50, she against herself 51.

| Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | Germano | Mario |
|------:|-----:|---------:|---------:|----:|--------:|--------:|------:|
|    56 |   57 |       54 |       44 |  58 |      44 |      43 |    41 |

Against her a person who presses buttons as they come wins 58 of 100 on PARROCO (16,000 matches) and 100 on CHIERICHETTO (1200): less than against anybody else, Germano among them (76).
