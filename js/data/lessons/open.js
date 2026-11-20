// Walkthroughs for the chapter "Opening ranges". See js/walkthrough.js for what a step may carry.

export default [
  {
    id: 'open-first',
    chapter: 'open',
    title: 'Opening the pot',
    blurb: 'Everyone folds to you. Raise or fold?',
    practice: { route: 'open-drill', label: 'Practise: raise or fold' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'K9s' }, dealt: true },
        head: 'King-nine suited in the cutoff',
        text: 'The cards are out and nobody has acted. Your decision depends on what happens before it reaches you.',
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'K9s' } },
        head: 'Everyone before you folds',
        text: 'Two players fold. Nobody has put in more than the blinds, so the pot is **unopened** and you can be the first to raise.',
        callout: { kind: 'rule', title: 'Raise or fold', text: 'When you are first in, never just call the big blind. Raise, or fold.' },
      },
      {
        head: 'Your turn',
        ask: {
          q: 'K9 suited, folded to you in the cutoff.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'raise', label: 'Raise' }],
          correct: 'raise',
          why: 'From the cutoff you open K9 suited and every better suited king.',
        },
        play: 'Raise to 3bb',
        callout: { kind: 'rule', title: 'One size', text: 'Every opening raise is three big blinds, whatever you hold.' },
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: { players: 6, hero: { seat: 'UTG', hand: 'K9s' } },
        head: 'The same hand under the gun',
        text: [
          'Now you are first to act, with five players still to come. Any one of them could hold something better.',
          'So you open fewer hands from here. Under the gun, the weakest suited king you raise is KJ.',
        ],
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
        whatIf: [
          {
            label: 'Middle position',
            spot: { players: 6, hero: { seat: 'MP', hand: 'K9s' } },
            text: 'One fewer player behind you, and one more hand: MP opens KT suited. K9 suited still folds.',
            play: 'Fold',
            expect: { by: 'open', play: 'fold' },
          },
          {
            label: 'The button',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'K9s' } },
            text: 'Only the two blinds are left to act. The button opens suited kings down to K7.',
            play: 'Raise to 3bb',
            expect: { by: 'open', play: 'raise' },
          },
        ],
      },
      {
        head: 'Learn the edges, not the hands',
        text: 'You do not need to memorise 169 hands. For each kind of hand, learn the weakest one you open from each seat. Everything stronger plays.',
        rows: [['Under the gun', 'KJs or better'], ['Middle position', 'KTs or better'], ['Cutoff', 'K9s or better'], ['Button', 'K7s or better']],
        callout: { kind: 'tip', text: 'Suited kings drop one rank a seat: KJ, KT, K9, then K7 on the button.' },
      },
      {
        spot: { players: 6, hero: { seat: 'UTG', hand: 'ATo' } },
        head: 'Suited is worth more',
        text: 'Two cards of one suit can make a flush. Two of different suits cannot. So an offsuit hand has to be stronger to play: under the gun you need AJ.',
        play: 'Fold',
        expect: { by: 'open', play: 'fold' },
        whatIf: [
          {
            label: 'Ace-ten suited',
            spot: { players: 6, hero: { seat: 'UTG', hand: 'ATs' } },
            text: 'The same two ranks in one suit are good enough.',
            play: 'Raise to 3bb',
            expect: { by: 'open', play: 'raise' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: 'A9o' } },
        head: 'The small blind copies the cutoff',
        text: 'When everyone folds to you in the small blind, only the big blind is left. Open the same hands you would open from the cutoff.',
        play: 'Raise to 3bb',
        expect: { by: 'open', play: 'raise' },
      },
      {
        spot: { players: 5, hero: { seat: 'MP', hand: 'A9s' } },
        head: 'Your turn',
        text: 'A five-handed table. There is no UTG seat, so you are first to act in middle position.',
        ask: {
          q: 'Ace-nine suited.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'raise', label: 'Raise' }],
          correct: 'raise',
          why: 'MP opens ace-nine suited or better. The range belongs to the seat, however many players are at the table.',
        },
        expect: { by: 'open', play: 'raise' },
      },
    ],
  },
];
