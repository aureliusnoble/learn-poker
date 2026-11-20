// Walkthroughs for the chapter "A raise and a caller". See js/walkthrough.js for what a step may carry.

const raise = (seat, to = 3) => [seat, 'raise', to];

export default [
  {
    id: 'sq-squeeze',
    chapter: 'squeeze',
    title: 'A raise and a caller',
    blurb: 'Two players are in before you. Re-raise them both, call along, or fold.',
    practice: { route: 'sq-drill', label: 'Practise: a raise and a caller' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'AQs' }, dealt: true },
        head: 'Ace-queen suited in the big blind',
        text: 'You are last to act before the flop. Watch what the others do.',
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'AQs' }, action: [raise('BTN'), ['SB', 'call']] },
        head: 'A raise, then a call',
        text: 'The button raises to 3bb and the small blind calls. With a raise and a caller in front of you, there are three plays.',
        rows: [['Fold', ''], ['Over-call', 'Call after someone else has called'], ['Squeeze', 'Re-raise them both']],
      },
      {
        head: 'Squeeze for value',
        text: [
          'Against a button raise, ace-queen suited is a value 3-bet. A caller in between does not change that.',
          'A player who just calls rarely has a big hand. They would have re-raised it.',
        ],
        callout: { kind: 'watch', text: 'Squeeze for value only. At these stakes players call re-raises too often for a bluff to work.' },
        play: 'Squeeze',
        expect: { by: 'squeeze', play: '3bet' },
      },
      {
        head: 'How big',
        text: 'Start with your normal 3-bet. From the big blind you are out of position: 3 times 3bb is 9bb. Then add 3bb for the caller.',
        callout: { kind: 'rule', text: 'A squeeze is your 3-bet plus 3bb for every caller.' },
        play: 'Squeeze to 12bb',
        whatIf: [
          {
            label: 'In position, with aces',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'AA' }, action: [raise('UTG'), ['MP', 'call']] },
            text: 'On the button the 3-bet is 3.5 times: 10.5bb. Add 3bb for the caller.',
            play: 'Squeeze to 13.5bb',
            expect: { by: 'squeeze', play: '3bet' },
          },
          {
            label: 'Two callers',
            spot: { players: 6, hero: { seat: 'BB', hand: 'AQs' }, action: [raise('CO'), ['BTN', 'call'], ['SB', 'call']] },
            text: 'Each caller adds 3bb: 9bb plus 6bb.',
            play: 'Squeeze to 15bb',
            expect: { by: 'squeeze', play: '3bet' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'JJ' }, action: [raise('UTG'), ['MP', 'call']] },
        head: 'The raiser still decides',
        text: 'Pick the squeezing range by who raised, exactly as for a 3-bet. Against UTG that is kings or better and ace-king suited. Jacks are not in it, but they are too good to fold.',
        play: 'Call 3bb',
        expect: { by: 'squeeze', play: 'call' },
        whatIf: [
          {
            label: 'The cutoff raised',
            spot: { players: 6, hero: { seat: 'BB', hand: 'JJ' }, action: [raise('CO'), ['BTN', 'call']] },
            text: 'Against a late raiser, jacks are a value hand. Out of position: 9bb plus 3bb.',
            play: 'Squeeze to 12bb',
            expect: { by: 'squeeze', play: '3bet' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: '76s' }, reads: { BTN: 'lag', SB: 'passive' }, action: [raise('BTN'), ['SB', 'call']] },
        head: 'Calling along',
        text: 'Seven-six suited is no value hand. But it costs 2bb more to see a flop, nobody can raise behind you, and the hand can make a straight or a flush against two players who make mistakes.',
        play: 'Call 2bb',
        expect: { by: 'squeeze', play: 'call' },
        rows: [['Over-call with', 'Pairs TT to 55, small suited aces, suited connectors, suited Broadway']],
        callout: { kind: 'watch', text: 'No offsuit hands. King-queen, ace-jack and ace-ten offsuit squeeze for value or fold.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '98s' }, reads: { BB: 'aggro3b' }, action: [raise('UTG'), ['MP', 'call']] },
        head: 'Look behind you',
        text: 'Nine-eight suited is an over-calling hand. But the big blind re-raises often, and a raise with two callers is their favourite target.',
        play: 'Fold',
        expect: { by: 'squeeze', play: 'fold' },
        whatIf: [
          {
            label: 'Passive blinds',
            spot: { players: 6, hero: { seat: 'BTN', hand: '98s' }, reads: { SB: 'passive', BB: 'passive' }, action: [raise('UTG'), ['MP', 'call']] },
            text: 'Nobody will re-raise, and more callers mean a bigger pot when you hit.',
            play: 'Call 3bb',
            expect: { by: 'squeeze', play: 'call' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KQo' }, action: [raise('MP'), ['CO', 'call']] },
        head: 'Your turn',
        ask: {
          q: 'King-queen offsuit on the button.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: 'Call 3bb' }, { id: '3bet', label: 'Squeeze' }],
          correct: 'fold',
          why: 'It is not a value hand against an MP raise, and offsuit hands never over-call. That leaves folding.',
        },
        expect: { by: 'squeeze', play: 'fold' },
      },
    ],
  },
];
