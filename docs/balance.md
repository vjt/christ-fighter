# The balance: who wins, and how often

Measured on 2026-12-25, and Margherita and Padre Pio on 2026-12-27, with the data and the computer of the commit that brings them; what is played against a person, and what is played at INQUISITORE,
again on 2026-12-27, with all ten; what Margherita and Padre Pio do there against one button again and again on 2026-12-28, when the two learned to go at a thrower. Whoever changes a blow, a life or how the computer plays measures again and writes the new
numbers here.

## Every pair

Two computers of the same level (PARROCO), 4000 matches a pair, half from each side. The number is how often the one on the left of the row
beats the one at the top of the column, out of 100. An even pair moves by 2 points either way from one measure to another.

|            | Babbo | Gesù | Giuseppe | Asinello | Bue | Madonna | Germano | Mario | Margherita | Padre Pio | all |
|------------|------:|-----:|---------:|---------:|----:|--------:|--------:|------:|-----------:||----------:|----:|
| Babbo      |       |   55 |       41 |       53 |  49 |      42 |      42 |    42 |         43 |        37 |  45 |
| Gesù       |    45 |      |       50 |       52 |  56 |      49 |      53 |    49 |         43 |        60 |  51 |
| Giuseppe   |    59 |   50 |          |       54 |  40 |      47 |      48 |    43 |         47 |        46 |  48 |
| Asinello   |    47 |   48 |       46 |          |  56 |      55 |      51 |    58 |         56 |        57 |  53 |
| Bue        |    51 |   44 |       60 |       44 |     |      56 |      49 |    56 |         42 |        58 |  51 |
| Madonna    |    58 |   51 |       53 |       45 |  44 |         |      51 |    52 |         57 |        68 |  53 |
| Germano    |    58 |   47 |       52 |       49 |  51 |      49 |         |    52 |         55 |        51 |  52 |
| Mario      |    58 |   51 |       57 |       42 |  44 |      48 |      48 |       |         59 |        57 |  52 |
| Margherita |    57 |   57 |       53 |       44 |  58 |      43 |      45 |    41 |            |        40 |  49 |
| Padre Pio  |    63 |   40 |       54 |       43 |  42 |      32 |      49 |    43 |         60 |           |  47 |

The rule: no pair beyond 60 to 40. Two of Padre Pio's are beyond it: La Madonna beats him 68 times, and he beats Babbo Natale 63 times; Gesù, who beats him 60 times, is on the edge. As a mean he stands at 47, and against himself at 50. Of the others the widest is San Giuseppe against Il Bue, at 40: it stands on the edge, because Il Bue runs through the hammer. Then Babbo Natale against San Giuseppe, at 41. The widest of Germano's is Babbo Natale, whom he beats 58 times, and so it is of Mario's, with L'Asinello, who beats him as often. Margherita's are Padre Pio, who beats her 60 times, and Mario, 59; as a mean she stands in the middle.

**These are two computers of the same level.** Between two people the pairs may be others: a person does not play as the computer does, and
nobody has measured people yet.

    node tools/balance.mjs 2000                      # 2000 seeds, each from both sides: 4000 matches a pair
    gh workflow run balance.yml -f args='2000'       # the same in CI

## Against a person

Not people but programs that press buttons as they come, one in any direction and one that goes at the opponent half of the time, with all ten fighters in the hands of the
program. The number is how often the program wins, out of 100. For each opponent 1200 matches a level; on PARROCO 16,000, because many are near each other.

| opponent   | CHIERICHETTO | PARROCO | INQUISITORE |
|------------|-------------:|--------:|------------:|
| Asinello   |          100 |    97   |         0.5 |
| Gesù       |          100 |    92   |         1   |
| Babbo      |          100 |    79   |         1   |
| Giuseppe   |          100 |    80   |         2   |
| Mario      |          100 |    72   |         1   |
| Bue        |          100 |    70   |         0   |
| Madonna    |          100 |    72.5 |         1   |
| Germano    |          100 |    69   |         1   |
| Margherita |          100 |    53   |         0.5 |
| Padre Pio  |          100 |    38   |         0   |

The *Scala Santa* follows the column of PARROCO, from who loses most to who loses least (`LADDER_ORDER` in `src/data/roster.js`), and who has a place on it keeps it: Babbo Natale before San Giuseppe,
Il Bue before La Madonna, Germano after them. Mario came when these had theirs. He loses less than San Giuseppe and more than Il Bue, and stands between them; La Madonna is less than two points from him. Margherita comes after them, and Padre Pio, who loses least of all by 15 points, is the last.
A program that presses buttons as they come does little with her, and with him: with her in its hands too the numbers of the eight on PARROCO were 1 to 5 points lower than without her, and with him too those of the nine are up to 4 lower than without him.

## One button again and again

One input and nothing else, every 4, 6 or 12 ticks, standing still or walking at the opponent, against INQUISITORE: 400 matches for each input, 40 against each of the ten.
A cell moves by 8 points at most from one measure to another (95 of 100 times). The number is how many of 100 the one button wins, the best of the three rhythms and
the two ways; "before" is the computer that guarded late, did not see a long blow and never struck back.

| input again and again                        | before | now |
|----------------------------------------------|-------:|----:|
| San Giuseppe, the hammer                     |     40 |   1 |
| Il Bue, his breath                           |     41 |  28 |
| L'Asinello, Raglio                           |    100 |  22 |
| L'Asinello, Rotolata                         |    100 |   9 |
| La Madonna, Strisciata                       |    100 |   0 |
| La Madonna, the sweep                        |     68 |   3 |
| La Madonna, the strong kick                  |     63 |   4 |
| La Madonna, Spire                            |     49 |  12 |
| Gesù, the quick kick from below, walking     |     68 |   8 |
| Gesù, the quick kick, walking                |     54 |   0 |
| San Giuseppe, the special forward            |     62 |   0 |
| Il Bue, Scornata                             |     60 |   1 |
| Il Bue, Zoccolata                            |     71 |   2 |
| Babbo Natale, the present                    |      – |   7 |
| Germano, the shout                           |      – |   5 |
| Germano, the fist on the table               |      – |   1 |
| Gesù, the fishes                             |      – |   5 |
| Mario, the clog                              |      – |   2 |
| Mario, the washing machine                   |      – |   0 |
| Margherita, Cometa                           |      – |  13 |
| Margherita, Meteora                          |      – |   0 |
| Margherita, Zampata, the cat                 |      – |   0 |
| Margherita, Buco nero                        |      – |   0 |
| Padre Pio, Stimmate, the light               |      – |   0 |
| Padre Pio, Bilocazione                       |      – |   0 |
| Padre Pio, Levitazione                       |      – |   0 |
| Padre Pio, Profumo di viole                  |      – |   0 |

No other input gets beyond 7. The rule: none beyond 50, and it is a mean of ten: some of them lose nearly every match to one input again and again, and the others none. So L'Asinello and
San Giuseppe lose to the breath of Il Bue, which is a cloud that stays where it is, San Giuseppe to Rotolata, and La Madonna to her own Spire.
What is thrown is another matter. On INQUISITORE who has no move of his own against it, or is too late for it, walks at who throws it, and guards when it gets to him (`closesPct` in
`src/ai/levels.js`). Near him he strikes only while it is still in his hands, if his quick punch gets there first. Mario guards nothing of it: his Carisma takes half of it away, and he does
not flinch, as long as he stands or walks. So he walks through it, or jumps over what runs along the floor if he is in time, and begins nothing else. And nobody answers with a move that
strikes nobody, as the chimney of Babbo Natale, if the next one can be there before he is himself again. A super has no next one: it empties the bar.
San Giuseppe, whose quick punch is the slowest, still loses up to half of the matches to presents. The Cometa of Margherita leaves her hands before anybody can touch her, so no quick punch stops it:
San Giuseppe loses seven matches of ten to it, Babbo Natale and Germano three. Who likes to stay far (`stays`, `throws`) forgets it as long as he goes at a thrower: Padre Pio
went back between one throw and the next, and lost nearly nine matches of ten to the fishes of Gesù, to the shout of Germano and to the presents. Now he loses 50, 45 and 38 of 100. It is still
more than the others, because he goes back to his distance after each throw that he has not seen, one of five. Nobody else loses more than one of ten to anything that is thrown.
