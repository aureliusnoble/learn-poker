// Walkthroughs for the chapter "Calling a raise". See js/walkthrough.js for what a step may carry.
//
// Three lessons, each followed by its own drill: the charts ("Call, 3-bet or
// fold"), the players ("Read the table") and small pairs ("Set-mining
// practice"). The charts, the checks and the rules are read from the chapter's
// data, so a lesson cannot say something the drills mark wrong.
// No example here is a card in the "Read the table" or set-mining decks, except
// the first hand, which the deck leaves out.
import { CALL_CHARTS, CRITERIA, SET_CRITERIA, SET_MINING, RULES } from '../coldcall.js';

const raise = (seat, to = 3) => [seat, 'raise', to];
const call = (seat) => [seat, 'call'];
const at = (seat, hand, action, more = {}) => ({ players: 6, hero: { seat, hand }, action, ...more });

// A calling chart as a lesson shows it: the calls lit, the 3-bets beside them.
const chartOf = (id) => {
  const c = CALL_CHARTS.find((x) => x.id === id);
  return { lit: [...c.gap, ...c.weaker], also: c.value3bet };
};

const PASSIVE_4BB = { reads: { MP: 'passive' }, notes: { MP: 'Rarely raises: 6% of hands' } };

export default [
  {
    id: 'call-gap',
    chapter: 'coldcall',
    title: 'When to call',
    blurb: 'Someone raises before you. Which hands are worth a call?',
    practice: { route: 'call-drill', label: 'Call, 3-bet or fold' },
    steps: [
      {
        spot: at('MP', 'AQs', [raise('UTG')]),
        head: 'UTG raises. You hold ace-queen suited',
        text: [
          'Ace-queen suited is a hand you would raise yourself. But UTG has raised first, to 3bb. Now you can fold, call or 3-bet.',
          'Calling a raise when nobody has called before you is **cold-calling**.',
        ],
      },
      {
        head: 'A raise sets a higher bar',
        text: 'UTG is first to act, with five players still to come. Players raise from that seat with only a short list of strong hands. Your hand now has to do well against that list.',
        callout: { kind: 'rule', title: 'The gap', text: 'You need a better hand to call a raise than to make one.' },
      },
      {
        head: 'Three zones',
        text: 'Against a raise, every hand you hold falls into one of three zones.',
        rows: [['Your strongest hands', '3-bet'], ['Good, but not strong enough to 3-bet', 'Call'], ['Everything else', 'Fold']],
      },
      {
        head: 'Which zone is this hand in?',
        ask: {
          q: 'UTG has raised to 3bb. What do you do with ace-queen suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Too tight. Ace-queen suited is ahead of the hands UTG raises.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet', why: 'Too much. After a 3-bet, UTG folds the hands you beat and carries on with the hands that beat you.' },
          ],
          correct: 'call',
          why: 'Ace-queen suited wins a little over half the time against the hands UTG raises. That is enough to call. It is not enough to 3-bet for value.',
        },
        after: at('MP', 'AQs', [raise('UTG'), call('MP')]),
        expect: { by: 'call', play: 'call' },
      },
      {
        spot: at('BTN', 'KTs', [raise('UTG')]),
        head: 'A hand that looks playable',
        text: 'A new hand. UTG raises again, and you hold king-ten suited on the button. From the button you would raise it yourself.',
        ask: {
          q: 'What do you do with king-ten suited against a UTG raise?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'King-ten suited is behind the hands UTG raises. When you pair the king, UTG often has a better king.' },
            { id: '3bet', label: '3-bet', why: 'A 3-bet is for your strongest hands. This one is not good enough to call.' },
          ],
          correct: 'fold',
          why: 'When you pair your king, UTG often has king-jack, king-queen or ace-king, and you lose a big pot. King-ten suited is **dominated**.',
        },
        callout: { kind: 'term', title: 'Dominated', text: 'You share a card with a better hand, and their other card beats yours.' },
        expect: { by: 'call', play: 'fold' },
        base: 'UTG raises',
        whatIf: [
          {
            label: 'The cutoff raises',
            head: 'Against the cutoff it is a call',
            spot: at('BTN', 'KTs', [raise('CO')]),
            text: 'The cutoff raises more than twice as many hands as UTG, so far fewer of them dominate you. King-ten suited is still not ahead, but now it is good enough to call. The next step says why.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
        ],
      },
      {
        spot: at('BTN', 'T9s', [raise('UTG')]),
        head: 'Two reasons to call',
        text: 'Ten-nine suited is not ahead of the hands UTG raises. It calls for a second reason: when it makes a straight or a flush, it can win a big pot.',
        callout: { kind: 'term', title: 'Implied odds', text: 'The extra money you win on later rounds when your hand hits.' },
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
      {
        chart: chartOf('UTG'),
        head: 'What calls a UTG raise',
        text: [
          'The three zones on the chart: green hands call, the blue corner 3-bets, the rest fold.',
          'Remember two edges. The pairs that call run from queens down to fours. The suited connectors stop at nine-eight.',
        ],
      },
      {
        chart: chartOf('MP'),
        head: 'MP raises instead',
        text: 'MP raises a few more hands than UTG does.',
        ask: {
          q: 'Against an MP raise, do you call with more hands or fewer?',
          options: [
            { id: 'more', label: 'More hands' },
            { id: 'fewer', label: 'Fewer hands', why: 'A later raiser has more hands, and weaker ones. More of your hands do well against them, not fewer.' },
          ],
          correct: 'more',
          why: 'The later the raiser, the more hands you call. Against MP every pair below queens calls, down to twos, and the suited connectors run down to seven-six.',
        },
      },
      {
        chart: chartOf('CO'),
        head: 'The cutoff raises',
        text: 'The cutoff raises more hands again, so you call more again.',
        ask: {
          q: 'Read the chart. Which pairs call a cutoff raise?',
          options: [
            { id: 'utg', label: 'QQ to 44', why: 'That is the answer against UTG. Against the cutoff, queens and jacks are blue: they 3-bet.' },
            { id: 'mp', label: 'JJ to 22', why: 'That is the answer against MP. Against the cutoff, jacks 3-bet.' },
            { id: 'co', label: 'TT to 22' },
          ],
          correct: 'co',
          why: 'Against the cutoff you 3-bet jacks or better, so the calls start one pair below, at tens. The suited connectors now run down to five-four.',
        },
        callout: { kind: 'tip', text: 'Call one pair below your 3-bets. UTG: 3-bet kings or better, call queens down. MP: 3-bet queens or better, call jacks down. Cutoff: 3-bet jacks or better, call tens down.' },
      },
      {
        spot: at('BTN', 'JJ', [raise('CO')]),
        head: 'Your turn',
        ask: {
          q: 'The cutoff raises to 3bb. You hold pocket jacks on the button. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Jacks are far too strong to fold to a cutoff raise.' },
            { id: 'call', label: 'Call 3bb', why: 'Against UTG or MP, jacks call. Against the cutoff they are strong enough to 3-bet.' },
            { id: '3bet', label: '3-bet' },
          ],
          correct: '3bet',
          why: 'Against the cutoff you 3-bet jacks or better for value, and call one pair below: tens down to twos. On the button you are in position, so the 3-bet is 3.5 times the raise: 10.5bb.',
        },
        after: at('BTN', 'JJ', [raise('CO'), raise('BTN', 10.5)]),
        expect: { by: 'call', play: '3bet' },
      },
    ],
  },
  {
    id: 'call-reads',
    chapter: 'coldcall',
    title: 'The five checks',
    blurb: 'The chart is where you start. The players at the table can change the answer.',
    practice: { route: 'call-spots', label: 'Read the table' },
    steps: [
      {
        spot: at('CO', 'T9s', [raise('UTG')]),
        head: 'The chart is where you start',
        text: [
          'UTG raises, and you hold ten-nine suited in the cutoff.',
          'The charts are for a table you know nothing about. With no **reads** (things you know about the players), follow the chart: ten-nine suited calls.',
        ],
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
      {
        spot: at('CO', 'T9s', [raise('UTG')], { reads: { BTN: 'aggro3b' } }),
        head: 'Look behind you',
        text: 'The same hand, and now you know one thing. The button, who acts after you, 3-bets often.',
        ask: {
          q: 'UTG has raised to 3bb. What do you do with ten-nine suited now?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'The button will often 3-bet. Ten-nine suited cannot carry on against that, and your 3bb is gone.' },
            { id: '3bet', label: '3-bet', why: 'Ten-nine suited is not strong enough to 3-bet a UTG raise for value.' },
          ],
          correct: 'fold',
          why: `Call, get 3-bet, fold: you lose 3bb for nothing. ${RULES.threeBettor}`,
        },
        base: 'The button 3-bets often',
        whatIf: [
          {
            label: 'You hold ace-queen suited',
            head: 'A hand that can carry on',
            spot: at('CO', 'AQs', [raise('UTG')], { reads: { BTN: 'aggro3b' } }),
            text: 'Ace-queen suited is strong enough to carry on if the button 3-bets, so you can still call. So are jacks.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
          {
            label: 'UTG folds to 3-bets often',
            head: 'One other way out',
            spot: at('CO', 'T9s', [raise('UTG')], { reads: { BTN: 'aggro3b' }, notes: { UTG: 'Folds to 3-bets often' } }),
            text: 'Calling is still out with the 3-bettor behind. But this UTG folds to 3-bets often, so you can 3-bet as a bluff instead of folding. Without that read, fold.',
            play: '3-bet to 10.5bb',
          },
        ],
      },
      {
        spot: at('BTN', 'T8s', [raise('CO')], { reads: { CO: 'lag', SB: 'rec', BB: 'rec' }, notes: { CO: 'Raises too many hands', SB: 'Calls too much', BB: 'Calls too much' } }),
        head: 'Weak players behind you',
        ask: {
          q: 'Ten-eight suited is not on the chart against a cutoff raise. But look at the players. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'With no reads, yes. But this table gives you three reasons to call.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet', why: 'Ten-eight suited is nowhere near strong enough to 3-bet for value.' },
          ],
          correct: 'call',
          why: 'Three things make it a call. The raiser plays too many hands. You act last. And the two weak players in the blinds will probably call too, so there is a bigger pot to win.',
        },
        callout: { kind: 'why', text: 'The hands to add at a table like this are the ones that play well in a crowd: suited connectors and one-gappers, small pairs, suited aces.' },
        base: 'A loose raiser, weak blinds',
        whatIf: [
          {
            label: 'No reads on anyone',
            head: 'With no reads, fold',
            spot: at('BTN', 'T8s', [raise('CO')]),
            text: 'Take the reads away and nothing is left to make it a call. Ten-eight suited is not on the chart against a cutoff raise.',
            play: 'Fold',
            expect: { by: 'call', play: 'fold' },
          },
        ],
      },
      {
        spot: at('BTN', '98s', [raise('MP', 4)], PASSIVE_4BB),
        head: 'Read the size of the raise',
        text: 'A passive player who rarely raises makes it 4bb. That is a short list of very strong hands. Nothing you call with is ahead of it.',
        ask: {
          q: 'What do you do with nine-eight suited on the button?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Nine-eight suited never called because it was ahead. It calls to win a big pot, and a very strong hand pays one.' },
            { id: 'call', label: 'Call 4bb' },
            { id: '3bet', label: '3-bet', why: 'Against hands this strong, a 3-bet is only called or raised by better.' },
          ],
          correct: 'call',
          why: 'Nine-eight suited makes straights and flushes, and a player holding aces pays you off when you make one. You also act last. Call, as long as nobody in the blinds 3-bets often.',
        },
        base: 'You hold nine-eight suited',
        whatIf: [
          {
            label: 'You hold ace-queen offsuit',
            head: 'A hand that needs to be ahead',
            spot: at('BTN', 'AQo', [raise('MP', 4)], PASSIVE_4BB),
            text: 'Ace-queen offsuit calls an ordinary MP raise because it is ahead. Against hands this strong it is behind, and it rarely makes a hand that wins a big pot. With no reason left to call, fold.',
            play: 'Fold',
          },
        ],
      },
      {
        table: false,
        head: 'Five checks before you call',
        text: 'Start from the chart. Then run down the list.',
        rows: CRITERIA.map((c) => [c.name, c.ask]),
      },
      {
        spot: at('CO', '76s', [raise('MP')], { reads: { BTN: 'aggro3b' } }),
        head: 'Your turn',
        ask: {
          q: 'MP raises to 3bb. Seven-six suited is on the chart against MP, but the button 3-bets often. What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'The chart says call, but the chart knows nothing about the button. Seven-six suited cannot carry on against a 3-bet.' },
            { id: '3bet', label: '3-bet', why: 'Nothing here says MP folds to 3-bets often, so a bluff has no reason behind it.' },
          ],
          correct: 'fold',
          why: `This is the check on players behind. ${RULES.threeBettor} Seven-six suited is not one of those hands.`,
        },
      },
    ],
  },
  {
    id: 'call-setmine',
    chapter: 'coldcall',
    title: 'Set mining',
    blurb: 'Calling with a small pair, hoping to flop three of a kind.',
    practice: { route: 'call-sets', label: 'Set-mining practice' },
    steps: [
      {
        spot: at('BTN', '44', [raise('UTG')]),
        head: 'UTG raises. You hold pocket fours',
        text: 'Fours are not ahead of the hands UTG raises. You call for the implied odds: flop a third four, and you can win a big pot from a strong hand.',
        callout: { kind: 'term', title: 'Set', text: 'Three of a kind made with a pair in your hand. Calling with a small pair (twos to fives) to flop one is **set mining**.' },
      },
      {
        table: false,
        head: 'How often you hit',
        text: `You flop a set about 1 time in ${SET_MINING.hitOneIn}. The other times you have a small pair on a board of bigger cards, and you usually fold to a bet.`,
        rows: [['In every 17 flops', '2 sets, 15 misses']],
      },
      {
        table: false,
        head: 'What one hit must win',
        text: [
          `You pay 3bb every time, and most times you lose it. To be safe, the book rounds 1 in ${SET_MINING.hitOneIn} up to 1 in 9: one hit has to pay for ${SET_MINING.breakEvenMultiple} calls.`,
          'That only breaks even, and you will not win a whole stack every time you hit. So the book asks for more.',
        ],
        rows: [['Break even', `${SET_MINING.breakEvenMultiple} times the call: 27bb`], ['The rule', `${SET_MINING.ruleMultiple} times the call: 45bb`]],
        callout: { kind: 'rule', title: `${SET_MINING.ruleMultiple} times the call`, text: `Call for a set only if there is at least ${SET_MINING.ruleMultiple} times the call to win. A 3bb call needs 45bb.` },
      },
      {
        spot: at('BTN', '44', [raise('UTG')], { stacks: { UTG: 100 } }),
        head: 'First check: the stacks',
        text: 'You can only win what the smaller stack holds. You and UTG both started with 100bb, so the 45bb is there to win.',
        callout: { kind: 'term', title: 'Effective stack', text: 'The smaller of your stack and theirs. It is the most you can win from them.' },
        play: 'Call 3bb',
        base: 'Both have 100bb',
        whatIf: [
          {
            label: 'UTG has 25bb',
            head: 'A short-stacked raiser',
            spot: at('BTN', '44', [raise('UTG')], { stacks: { UTG: 25 } }),
            text: 'UTG started the hand with 25bb, so 25bb is the most you can win. A 3bb call needs 45bb. Fold.',
            play: 'Fold',
          },
          {
            label: 'You have 25bb',
            head: 'You are the short stack',
            spot: { players: 6, hero: { seat: 'BTN', hand: '44', stack: 25 }, stacks: { UTG: 100 }, action: [raise('UTG')] },
            text: 'Now the smaller stack is yours. You can only win what you can match: 25bb. A 3bb call needs 45bb. Fold.',
            play: 'Fold',
          },
        ],
      },
      {
        spot: at('CO', '55', [raise('MP', 4)], { stacks: { MP: 50 } }),
        head: 'A bigger raise',
        ask: {
          q: 'MP raises to 4bb and started with 50bb. You have 100bb. What do you do with pocket fives?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 4bb', why: 'Against a 3bb raise, 50bb would be enough. This call is 4bb, and 15 times 4bb is 60bb.' },
          ],
          correct: 'fold',
          why: 'A bigger call needs more to win: 15 times 4bb is 60bb. The most you can win is the 50bb MP started with. Fold.',
        },
      },
      {
        spot: at('BTN', '44', [raise('UTG')], { reads: { UTG: 'tag' }, stacks: { UTG: 100 } }),
        head: 'Then check the player',
        text: 'Deep stacks are not enough. The money only goes in if your opponent has a hand worth paying with, and is the kind of player who pays. A UTG raise from a tight player is a strong hand.',
        play: 'Call 3bb',
        base: 'A tight player raises',
        whatIf: [
          {
            label: 'A maniac raises',
            head: 'A maniac raises',
            spot: at('BTN', '44', [raise('UTG')], { reads: { UTG: 'maniac' }, stacks: { UTG: 100 } }),
            text: 'A maniac often has a weak hand, which is a mark against. But a maniac bluffs and overplays one pair, so a set still gets paid.',
            play: 'Call 3bb',
          },
          {
            label: 'MP calls too',
            head: 'A raise and a call',
            spot: at('BTN', '44', [raise('UTG'), call('MP')], { reads: { UTG: 'tag' }, stacks: { UTG: 100, MP: 60 } }),
            text: 'With two opponents, check each stack: is there 45bb to win from the raiser, and from the caller? Here there is. A second player is one more who can pay off a set.',
            play: 'Call 3bb',
          },
        ],
      },
      {
        table: false,
        head: 'Short of 15 times',
        text: [
          'Sometimes there is less than 15 times the call to win, but more than the 9 times that breaks even.',
          'In that gap the book calls against one kind of player only.',
        ],
        callout: { kind: 'rule', title: 'Between 9 and 15 times', text: SET_MINING.between },
      },
      {
        spot: at('CO', '55', [raise('CO'), raise('BTN', 10.5)], { reads: { BTN: 'nit' }, stacks: { BTN: 100 } }),
        head: 'A nit 3-bets your raise',
        text: 'You raise with fives, and a nit on the button 3-bets to 10.5bb. Calling costs 7.5bb. There is 100bb to win: about 13 times the call.',
        ask: {
          q: '13 times the call is short of 15 and past 9. What do you do against the nit?',
          options: [
            { id: 'fold', label: 'Fold', why: 'By 15 times alone, yes. But past 9 times, a nit who has 3-bet is the one player the book calls against.' },
            { id: 'call', label: 'Call 7.5bb' },
          ],
          correct: 'call',
          why: 'A nit who 3-bets has aces, kings, queens or ace-king, and will not let go of them. That is the very strong hand that pays off a set.',
        },
        base: 'A nit 3-bets',
        whatIf: [
          {
            label: 'An aggressive 3-bettor',
            head: 'Not against this player',
            spot: at('CO', '55', [raise('CO'), raise('BTN', 10.5)], { reads: { BTN: 'aggro3b' }, stacks: { BTN: 100 } }),
            text: 'This player 3-bets often, bluffs included. Many of those hands cannot pay off a set. Short of 15 times the call, fold.',
            play: 'Fold',
          },
        ],
      },
      {
        table: false,
        head: 'Three checks, in order',
        text: 'Before you call with a small pair, make three checks.',
        rows: SET_CRITERIA.map((c) => [c.name, c.ask]),
        callout: { kind: 'watch', text: SET_MINING.chartFirst },
      },
      {
        // No `stacks` here: the readout would print the effective stack, which is the question.
        spot: { players: 6, hero: { seat: 'BTN', hand: '33', stack: 40 }, action: [raise('MP')] },
        head: 'Your turn',
        ask: {
          q: 'MP raises to 3bb and has 100bb. You started the hand with 40bb. What do you do with pocket threes?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'MP has plenty, but you can only win what you can match: your own 40bb. A 3bb call needs 45bb.' },
          ],
          correct: 'fold',
          why: 'The most you can win is the smaller stack, and here that is yours: 40bb. A 3bb call needs 15 times 3bb, which is 45bb. Fold.',
        },
      },
    ],
  },
];
