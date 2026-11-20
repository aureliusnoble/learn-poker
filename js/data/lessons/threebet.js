// Walkthroughs for the chapter "3-betting". See js/walkthrough.js for what a step may carry.

const raise = (seat, to = 3) => [seat, 'raise', to];

export default [
  {
    id: 'tb-threebet',
    chapter: 'threebet',
    title: 'The 3-bet',
    blurb: 'Someone raises. When do you raise again, and how big?',
    practice: { route: 'tb-spots', label: 'Practise: play the spot' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [raise('CO')] },
        head: 'Count the bets',
        text: 'The blinds are the first bet. The cutoff\'s raise is the second. If you raise again, that is the third: a **3-bet**.',
        rows: [['1st bet', 'The blinds'], ['2nd', 'An opening raise'], ['3rd', 'A 3-bet'], ['4th', 'A 4-bet'], ['5th', 'All-in']],
      },
      {
        head: 'Your turn',
        text: 'You hold pocket queens. Only aces and kings beat you.',
        ask: {
          q: 'The cutoff has raised to 3bb.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: 'Call 3bb' }, { id: '3bet', label: '3-bet' }],
          correct: '3bet',
          why: 'When you are well ahead, you want more money in the pot. Queens are a 3-bet against anyone.',
        },
        callout: { kind: 'term', title: 'Value bet', text: 'A bet you make because worse hands will call it.' },
      },
      {
        head: 'How big',
        text: [
          'Size a 3-bet from their raise, not from the blinds.',
          'On the button you act after the cutoff for the rest of the hand. You are in position.',
        ],
        callout: { kind: 'rule', text: 'In position, 3.5 times their raise. Out of position, 3 times.' },
        play: '3-bet to 10.5bb',
        whatIf: [
          {
            label: 'You are in the big blind',
            spot: { players: 6, hero: { seat: 'BB', hand: 'QQ' }, action: [raise('CO')] },
            text: 'From the blinds you act first after the flop. Out of position, make it 3 times their raise.',
            play: '3-bet to 9bb',
          },
          {
            label: 'They raised to 2.5bb',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, action: [raise('CO', 2.5)] },
            text: 'A smaller raise, a smaller 3-bet: 3.5 × 2.5bb.',
            play: '3-bet to 8.75bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('CO')] },
        head: 'Who raised matters',
        text: [
          'Now you hold ace-queen offsuit against the same raise.',
          'The cutoff opens about one hand in five. Much of what calls your 3-bet is worse than ace-queen.',
        ],
        play: '3-bet to 10.5bb',
        callout: { kind: 'rule', text: 'A 3-bet is for value only if worse hands call it. The tighter the raiser, the fewer of your hands pass that test.' },
        whatIf: [
          {
            label: 'UTG raised',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('UTG')] },
            text: 'UTG opens fewer than one hand in ten. What continues against a 3-bet now beats ace-queen, so just call.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
          {
            label: 'MP raised',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AQo' }, action: [raise('MP')] },
            text: 'Still too tight a raiser. Against MP you 3-bet queens or better and ace-king suited.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
        ],
      },
      {
        head: 'One more pair per seat',
        text: 'The later the raiser, the wider your value 3-bets.',
        rows: [['UTG raises', 'KK+, AKs'], ['MP raises', 'QQ+, AKs'], ['CO or BTN raises', 'JJ+, AQ+, AJs']],
        callout: { kind: 'tip', text: 'Kings against UTG, queens against MP, jacks against the cutoff.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, reads: { CO: 'lag' }, notes: { CO: 'Opens a wide range' }, action: [raise('CO')] },
        head: 'A raiser who opens too many hands',
        text: 'This cutoff raises far more hands than most. Against a range that wide, king-queen suited is ahead often enough to 3-bet for value.',
        callout: { kind: 'term', title: 'Merged 3-bet', text: 'Adding good-but-not-great hands to your value 3-bets against a loose raiser.' },
        play: '3-bet to 10.5bb',
        whatIf: [
          {
            label: 'A tight raiser',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, reads: { MP: 'nit' }, notes: { MP: 'Opens few hands' }, action: [raise('MP')] },
            text: 'Against a tight range, king-queen suited is not ahead of what calls. It goes back to being a call.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'A4s' }, reads: { CO: 'tag' }, notes: { CO: 'Folds to 3-bets often' }, action: [raise('CO')] },
        head: 'The bluff',
        text: [
          'A 3-bet can also win because they fold. That is a bluff.',
          'Bluff with hands that can still make something when called: small suited aces, suited connectors, small pairs.',
        ],
        callout: { kind: 'watch', text: 'Use it rarely. A bluff only works on a player who folds, and at these stakes many do not.' },
        play: '3-bet to 10.5bb, now and then',
        whatIf: [
          {
            label: 'They never fold',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'A4s' }, reads: { CO: 'rec' }, notes: { CO: 'Rarely folds' }, action: [raise('CO')] },
            text: 'No fold, no bluff. Against this player, 3-bet for value only.',
            play: 'No 3-bet',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: 'JJ' }, action: [raise('BTN')] },
        head: 'Your turn',
        text: 'Jacks against a button raise are a value 3-bet.',
        ask: {
          q: 'You are in the small blind. How big?',
          options: [{ id: '7.5', label: '7.5bb' }, { id: '9', label: '9bb' }, { id: '10.5', label: '10.5bb' }, { id: '12', label: '12bb' }],
          correct: '9',
          why: 'The small blind acts first after the flop. Out of position, 3 times their raise.',
        },
      },
    ],
  },
  {
    id: 'tb-facing',
    chapter: 'threebet',
    title: 'When they 3-bet you',
    blurb: 'You raise and get re-raised. Fold, call or raise again?',
    practice: { route: 'tb-spots', label: 'Practise: play the spot' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, action: [raise('CO')] },
        head: 'You open queen-jack suited',
        text: 'Folded to you in the cutoff. A normal raise to 3bb.',
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QJs' }, reads: { BTN: 'nit' }, notes: { BTN: '3-bets only QQ+ and AKs' }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'The button re-raises',
        text: 'You face a 3-bet. You can fold, call, or raise again. Before you choose, ask one question.',
        callout: { kind: 'rule', title: 'The question', text: 'Do they 3-bet only their strong hands, or do they bluff as well?' },
      },
      {
        head: 'Strong hands only',
        text: 'This player 3-bets queens or better and ace-king suited, and nothing else. Queen-jack suited loses to every one of those hands.',
        callout: { kind: 'rule', text: 'Against strong hands only: fold when you are behind their range, raise again when you are ahead of it.' },
        play: 'Fold',
        whatIf: [
          {
            label: 'You hold kings',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, reads: { BTN: 'nit' }, notes: { BTN: '3-bets only QQ+ and AKs' }, action: [raise('CO'), raise('BTN', 10.5)] },
            text: 'Kings beat queens and ace-king. You are ahead of their range, so raise again for value.',
            play: '4-bet',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, reads: { BB: 'aggro3b' }, action: [raise('CO'), raise('BB', 9)] },
        head: 'A player who 3-bets a lot',
        text: [
          'This big blind re-raises often, bluffs included. Their range is much weaker.',
          'King-queen, a fold against the tight player, is now ahead often enough to call. You also act last after the flop.',
        ],
        play: 'Call 6bb',
        whatIf: [
          {
            label: 'You hold jacks',
            spot: { players: 6, hero: { seat: 'CO', hand: 'JJ' }, reads: { BB: 'aggro3b' }, action: [raise('CO'), raise('BB', 9)] },
            text: 'Against a range full of bluffs, jacks are well ahead. Raise again for value.',
            play: '4-bet',
          },
          {
            label: 'They 3-bet only premiums',
            spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, reads: { BB: 'nit' }, notes: { BB: '3-bets only premium hands' }, action: [raise('CO'), raise('BB', 9)] },
            text: 'Then king-queen is behind and often dominated. It folds.',
            play: 'Fold',
          },
        ],
      },
      {
        head: 'If it keeps happening',
        text: 'Some players in the blinds re-raise your late-seat opens again and again. Three fixes, easiest first.',
        rows: [
          ['Open fewer, stronger hands', 'A stronger range folds less'],
          ['Open to 2bb or 2.5bb from CO and BTN', 'Each raise risks less'],
          ['Call and 4-bet more against wide 3-bettors', 'Most of all in position'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJs' }, reads: { SB: 'aggro3b' }, action: [raise('BTN'), raise('SB', 9)] },
        head: 'Your turn',
        ask: {
          q: 'An aggressive 3-bettor in the small blind makes it 9bb.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: 'Call 6bb' }, { id: '4bet', label: '4-bet' }],
          correct: 'call',
          why: 'Against a wide 3-betting range, ace-jack moves from a fold to a call, and you have position.',
        },
      },
    ],
  },
  {
    id: 'tb-fourbet',
    chapter: 'threebet',
    title: '4-bets',
    blurb: 'Raising a 3-bet, and what to do when they raise yours.',
    practice: { route: 'sizes', label: 'Practise: size the raise' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KK' }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'You open, the button 3-bets',
        text: 'You hold kings. Raising again here is a **4-bet**.',
      },
      {
        head: 'For value, never as a bluff',
        text: 'At these stakes a player who 3-bets usually has a strong hand and is happy to get all the chips in. So 4-bet only hands that beat what they continue with.',
        callout: { kind: 'rule', title: 'The test', text: 'Will they put in more money with a worse hand?' },
        rows: [['Always', 'KK+'], ['Add against loose players', 'AK, QQ, JJ']],
        play: '4-bet',
      },
      {
        head: 'How big',
        text: 'A 4-bet is a little more than double their 3-bet. In the cutoff you act before the button after the flop, so you are out of position.',
        callout: { kind: 'rule', text: 'In position, 2 to 2.2 times their 3-bet. Out of position, 2.2 to 2.5 times.' },
        play: '4-bet to about 23bb to 26bb',
        whatIf: [
          {
            label: 'You are on the button',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KK' }, action: [raise('BTN'), raise('BB', 9)] },
            text: 'The big blind 3-bets to 9bb. You act last after the flop, so use the smaller multiple: 2 to 2.2 times 9bb.',
            play: '4-bet to about 18bb to 20bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'QQ' }, reads: { BTN: 'nit' }, notes: { BTN: '3-bets only premium hands' }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'Queens against a nit',
        text: 'A nit who 3-bets holds aces, kings, queens or ace-king. If you raise again, the hands you beat fold and the hands that beat you stay.',
        play: 'No 4-bet',
        whatIf: [
          {
            label: 'A loose player 3-bets',
            spot: { players: 6, hero: { seat: 'CO', hand: 'QQ' }, reads: { BTN: 'rec' }, notes: { BTN: 'Weak and loose' }, action: [raise('CO'), raise('BTN', 10.5)] },
            text: 'This player calls with worse. Now queens pass the test.',
            play: '4-bet',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { CO: 'nit' }, notes: { CO: 'Only 4-bets KK+' }, action: [raise('CO'), raise('BTN', 10.5), raise('CO', 24)] },
        head: 'When they 4-bet you',
        text: 'You 3-bet queens and the cutoff raises again. At the lowest stakes, many players 4-bet only aces and kings.',
        play: 'Fold',
        whatIf: [
          {
            label: 'They bluff with 4-bets',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'QQ' }, reads: { CO: 'lag' }, notes: { CO: '4-bets light, bluffs included' }, action: [raise('CO'), raise('BTN', 10.5), raise('CO', 24)] },
            text: 'With bluffs in their range, queens are too strong to fold.',
            play: 'Call, or go all-in',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'A5s' }, reads: { BTN: 'tag' }, notes: { BTN: '3-bets a strong range' }, action: [raise('CO'), raise('BTN', 10.5)] },
        head: 'Your turn',
        ask: {
          q: 'A5 suited made a good 3-bet bluff. Is it a 4-bet bluff here?',
          options: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }],
          correct: 'no',
          why: 'At these stakes you 4-bet for value only. A strong 3-betting range does not fold enough to bluff.',
        },
      },
    ],
  },
];
