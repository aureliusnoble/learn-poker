// Walkthroughs for the chapter "The blinds". See js/walkthrough.js for what a step may carry.

const raise = (seat, to = 3) => [seat, 'raise', to];

export default [
  {
    id: 'bl-steal',
    chapter: 'blinds',
    title: 'Stealing the blinds',
    blurb: 'Raising from late position to win the blinds without a fight.',
    practice: { route: 'bl-steal', label: 'Practise: steal the blinds' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'K7s' } },
        head: 'Folded to you on the button',
        text: 'Only the two blinds are left. A raise from here can win their 1.5bb without seeing a flop.',
        callout: { kind: 'term', title: 'Steal', text: 'Raising first from the cutoff, button or small blind, hoping the blinds fold.' },
      },
      {
        head: 'What you risk, what you win',
        text: 'You put in 3bb to win 1.5bb. How often must the blinds fold for that to break even?',
        callout: { kind: 'rule', title: 'Break-even', text: 'Risk ÷ (risk + reward). Here 3 ÷ (3 + 1.5) = 67%.' },
      },
      {
        head: 'Risk less',
        text: 'A smaller raise wins the same blinds and has to work less often.',
        rows: [['3bb steal', 'Must work 66.7% of the time'], ['2.5bb steal', '62.5%'], ['2bb steal', '57.1%']],
        callout: { kind: 'tip', text: 'A steal has to work about two times in three.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'K7s' }, reads: { SB: 'nit', BB: 'nit' }, notes: { SB: 'Folds to 80% of steals', BB: 'Folds to 80% of steals' } },
        head: 'Two players have to fold',
        text: [
          'Each blind folds 80% of the time. For both to fold, multiply: 0.8 × 0.8 = 64%.',
          'A 2.5bb steal needs 62.5%. This one makes money on the folds alone.',
        ],
        play: 'Raise to 2bb or 2.5bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'T8o' }, reads: { SB: 'nit', BB: 'nit' }, notes: { SB: 'Folds to 80% of steals', BB: 'Folds to 80% of steals' } },
        head: 'Against tight blinds, steal wider',
        text: 'Ten-eight offsuit is not in your usual button range. Against blinds that fold this often, it does not have to be a good hand. It only has to make them fold.',
        play: 'Raise to 2bb or 2.5bb',
        expect: { by: 'steal', play: 'open' },
        whatIf: [
          {
            label: 'A calling station in the big blind',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'T8o' }, reads: { SB: 'nit', BB: 'station' } },
            text: 'The big blind will not fold two times in three. Drop the hands at the bottom of your range.',
            play: 'Fold',
            expect: { by: 'steal', play: 'fold' },
          },
          {
            label: 'You know nothing about them',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'T8o' } },
            text: 'With no read, keep to your default range.',
            play: 'Fold',
            expect: { by: 'steal', play: 'fold' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'AJs' }, reads: { SB: 'tag', BB: 'rec' }, notes: { SB: 'Defends the blind well' } },
        head: 'Some hands want a call',
        text: 'Not every button raise is a steal. About the top 10% of hands, the ones you would open under the gun, are glad to be called. Raise them whoever is in the blinds.',
        rows: [['Wants a call', '77+, A9s+, KTs+, QTs+, AJo+, KQo'], ['The rest of your range', 'Hopes they fold']],
        play: 'Raise to 3bb',
        expect: { by: 'steal', play: 'open' },
      },
      {
        head: 'And when they call anyway',
        text: 'You act last on every later round. The blinds, playing out of position, make more mistakes than you do.',
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: '65s' } },
        head: 'Your turn',
        ask: {
          q: 'Six-five suited, folded to you in the cutoff. You know nothing about the blinds.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'open', label: 'Raise' }],
          correct: 'fold',
          why: 'Six-five suited is only in the wider range. Open it once you know the blinds fold a lot.',
        },
        expect: { by: 'steal', play: 'fold' },
      },
    ],
  },
  {
    id: 'bl-defend',
    chapter: 'blinds',
    title: 'Defending your blind',
    blurb: 'Someone raises from late position and you have a blind in the pot.',
    practice: { route: 'bl-defend', label: 'Practise: defend your blind' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BB', hand: '22' }, action: [raise('BTN')] },
        head: 'The button raises, you are in the big blind',
        text: 'The small blind folds. You hold pocket twos and already have 1bb in the pot.',
        callout: { kind: 'rule', title: 'The goal', text: 'Everyone loses money in the blinds over time. Aim to lose as little as you can.' },
      },
      {
        head: 'The price',
        text: [
          'Calling costs 2bb more, for a pot that will hold 6.5bb.',
          '2 ÷ 6.5 = 31%. If you win more than 31% of the time, the call pays.',
        ],
        callout: { kind: 'term', title: 'Pot odds', text: 'The call, divided by the pot after you call. It is how often you need to win.' },
      },
      {
        head: 'Why not call with everything',
        text: 'At that price almost any two cards qualify. But you act first on every later round, and a hand played out of position wins less than its share.',
        callout: { kind: 'why', text: 'So you defend a range that is ahead of the raiser, not every hand that gets the price.' },
      },
      {
        head: 'The big blind calls wide',
        text: 'Nobody can raise behind you, and you get the best price at the table. Small pairs, suited aces and suited connectors all call.',
        play: 'Call 2bb',
        expect: { by: 'defend', play: 'call' },
        whatIf: [
          {
            label: 'You are in the small blind',
            spot: { players: 6, hero: { seat: 'SB', hand: '22' }, action: [raise('BTN')] },
            text: 'The big blind is still to act. They can re-raise, or call and leave you first to act against two players. From here, call only medium pairs and Broadway hands.',
            play: 'Fold',
            expect: { by: 'defend', play: 'fold' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: 'AQo' }, action: [raise('CO')] },
        head: 'Re-raise your best hands',
        text: 'From either blind, 3-bet jacks or better, ace-jack suited or better, and ace-queen or better. You are out of position, so make it 3 times their raise.',
        play: '3-bet to 9bb',
        expect: { by: 'defend', play: '3bet' },
      },
      {
        head: 'The two ranges',
        text: 'The same value hands from both blinds. The calls are what differ.',
        rows: [
          ['3-bet from either blind', 'JJ+, AJs+, AQo+'],
          ['Small blind calls', 'TT to 77, and Broadway hands'],
          ['Big blind calls', 'Those, plus small pairs, suited aces, suited connectors'],
        ],
        callout: { kind: 'term', title: 'Broadway', text: 'Any card ten or higher. A Broadway hand is two of them.' },
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: 'KTo' }, action: [raise('BTN')] },
        head: 'Your turn',
        ask: {
          q: 'King-ten offsuit in the small blind.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: 'Call 2.5bb' }, { id: '3bet', label: '3-bet' }],
          correct: 'call',
          why: 'King-ten is a Broadway hand: two cards ten or higher. It is in the small blind\'s calling range.',
        },
        expect: { by: 'defend', play: 'call' },
      },
    ],
  },
];
