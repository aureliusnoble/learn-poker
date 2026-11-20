// Walkthroughs for the chapter "Limpers". See js/walkthrough.js for what a step may carry.

export default [
  {
    id: 'limp-raise',
    chapter: 'limp',
    title: 'Raising a limper',
    blurb: 'Someone just calls the big blind. Make them pay to play.',
    practice: { route: 'limp-drill', label: 'Practise: limpers in front' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [['UTG', 'limp']] },
        head: 'UTG just calls the big blind',
        text: 'Calling the big blind instead of raising is a **limp**. At these stakes, only weak players limp in first.',
      },
      {
        head: 'Why raise them',
        text: 'Most of your profit comes from weak players. A raise here does three things.',
        rows: [
          ['Gets you one-on-one', 'The others fold and you play the weak player alone'],
          ['Gives you the lead', 'You act last, with the better hand'],
          ['Often wins at once', 'Everyone folds and you take the pot'],
        ],
        callout: { kind: 'term', title: 'Isolation raise', text: 'A raise made to play a limper one-on-one.' },
      },
      {
        head: 'Your turn',
        text: 'Most limpers call a raise with almost anything. So raise hands good enough to win when the cards are turned over, not hands that need a fold.',
        ask: {
          q: 'Ace-jack offsuit on the button.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'limp', label: 'Limp 1bb' }, { id: 'iso', label: 'Raise' }],
          correct: 'iso',
          why: 'Ace-jack is in the default range for raising a limper.',
        },
        rows: [['Raise by default', '88+, AJs+, KJs+, QJs, AJo+, KJo+']],
        expect: { by: 'limp', play: 'iso' },
      },
      {
        head: 'How big',
        text: 'Start at 3bb. Add 1bb for the limper.',
        callout: { kind: 'rule', text: '3bb, plus 1bb for each limper, plus 1bb if you are out of position.' },
        play: 'Raise to 4bb',
        whatIf: [
          {
            label: 'Two limpers',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AJo' }, action: [['UTG', 'limp'], ['MP', 'limp']] },
            text: 'One more limper, one more big blind.',
            play: 'Raise to 5bb',
            expect: { by: 'limp', play: 'iso' },
          },
          {
            label: 'You are in the small blind',
            spot: { players: 6, hero: { seat: 'SB', hand: 'AJo' }, action: [['BTN', 'limp']] },
            text: 'You will act first after the flop. Out of position, add another big blind: 3 + 1 + 1.',
            play: 'Raise to 5bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, reads: { MP: 'weaktight' }, notes: { MP: 'Plays 12% of hands, raises 6%, folds to most flop bets' }, action: [['MP', 'limp']] },
        head: 'Who limped?',
        text: 'This limper plays few hands and gives up when the flop misses. Against a player who folds this much, you can raise more hands than the default.',
        play: 'Raise to 4bb',
        expect: { by: 'limp', play: 'iso' },
        whatIf: [
          {
            label: 'A calling station limps',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KTs' }, reads: { MP: 'station' }, action: [['MP', 'limp']] },
            text: 'This one never folds. King-ten suited is no longer a clear raise: raise it or limp behind. With a weaker hand such as 87 suited, just limp.',
            play: 'Raise, or limp',
          },
        ],
      },
      {
        head: 'Telling them apart',
        text: 'Look at two numbers: how many hands a player plays, and how many they raise. A big gap between the two is a limper.',
        rows: [['Weak-tight', 'Plays about 15%, raises 6%'], ['Weak-loose', 'Plays about 50%, raises 8%']],
        callout: { kind: 'tip', text: 'Tight limper: raise more hands. Loose limper: raise stronger hands, and raise bigger.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'T9s' }, action: [['UTG', 'limp'], ['MP', 'limp'], ['CO', 'limp']] },
        head: 'More limpers, stronger hand',
        text: [
          'Three players have limped. If each folds to a raise 65% of the time, all three fold only 27% of the time.',
          'So you will usually be playing a crowd. Raise big cards and strong pairs. With ten-nine suited, take the cheap flop.',
        ],
        play: 'Limp 1bb',
        expect: { by: 'limp', play: 'limp' },
        whatIf: [
          {
            label: 'You hold ace-queen',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [['UTG', 'limp'], ['MP', 'limp'], ['CO', 'limp']] },
            text: 'Big cards keep their value against a crowd. 3bb plus 1bb for each of the three limpers.',
            play: 'Raise to 6bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'JJ' }, action: [['CO', 'limp']] },
        head: 'Your turn',
        text: 'The cutoff limps, the others fold, and you hold jacks in the big blind.',
        ask: {
          q: 'How big do you raise?',
          options: [{ id: '3', label: '3bb' }, { id: '4', label: '4bb' }, { id: '5', label: '5bb' }, { id: '6', label: '6bb' }],
          correct: '5',
          why: '3bb, plus 1bb for the limper, plus 1bb because the big blind acts first after the flop.',
        },
      },
    ],
  },
  {
    id: 'limp-behind',
    chapter: 'limp',
    title: 'Limping behind',
    blurb: 'When calling the big blind is the right play.',
    practice: { route: 'limp-drill', label: 'Practise: limpers in front' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '44' }, action: [['UTG', 'limp'], ['MP', 'limp']] },
        head: 'Two limpers, and you hold fours',
        text: 'Being the first to limp is a mistake. Limping **behind** players who have already limped is a different thing.',
      },
      {
        head: 'Why not raise',
        text: [
          'Two limpers rarely both fold, and fours seldom win without improving.',
          'But for 1bb you see a flop in position. If a four comes, you can win a big pot from players who call too much.',
        ],
        play: 'Limp 1bb',
        expect: { by: 'limp', play: 'limp' },
      },
      {
        head: 'The hands to limp with',
        text: 'Hands that are weak now but can make something big: three of a kind, a flush, a straight.',
        rows: [['Pairs', '77 down to 22'], ['Suited aces', 'A9s down to A2s'], ['Suited connectors and gappers', 'Down to 54s']],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: '76s' }, reads: { BTN: 'isoraiser' }, action: [['UTG', 'limp']] },
        head: 'Look behind you',
        text: 'The button raises limpers often. Limp here and you will probably face a raise with a weak hand.',
        callout: { kind: 'watch', text: 'Never limp into a raiser. Raise your better hands yourself and fold the rest.' },
        play: 'Fold, or raise',
        whatIf: [
          {
            label: 'Nobody aggressive behind',
            spot: { players: 6, hero: { seat: 'CO', hand: '76s' }, action: [['UTG', 'limp']] },
            text: 'With quiet players behind you, limp along.',
            play: 'Limp 1bb',
            expect: { by: 'limp', play: 'limp' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '76s' }, stacks: { MP: 24 }, action: [['MP', 'limp']] },
        head: 'A short stack limps',
        text: 'This limper has only 24bb and can push all of it in over your raise. Raise only hands you would be glad to call that with: ace-jack or better, nines or better.',
        play: 'Limp, or fold',
        expect: { by: 'limp', play: 'limp' },
        whatIf: [
          {
            label: 'You hold ace-queen',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, stacks: { MP: 24 }, action: [['MP', 'limp']] },
            text: 'A hand you are happy to get all-in with. Raise the normal size.',
            play: 'Raise to 4bb',
            expect: { by: 'limp', play: 'iso' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'J9s', stack: 98 }, reads: { UTG: 'passive', MP: 'passive', BB: 'passive' }, stacks: { UTG: 80, MP: 48, BB: 170 }, action: [['UTG', 'limp'], ['MP', 'limp']] },
        head: 'Your turn',
        ask: {
          q: 'Two passive players limp. Another passive player is in the big blind.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'limp', label: 'Limp 1bb' }, { id: 'iso', label: 'Raise' }],
          correct: 'limp',
          why: 'Nobody is likely to raise behind you, and jack-nine suited can make a big hand. In the book this hand flopped two pair and won a 227bb pot.',
        },
        expect: { by: 'limp', play: 'limp' },
      },
    ],
  },
];
