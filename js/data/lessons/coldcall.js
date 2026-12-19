// Walkthroughs for the chapter "Calling a raise". See js/walkthrough.js for what a step may carry.
//
// Four lessons, each followed on the chapter's path by its own drill:
//   call-gap      the gap, the three zones, the chart against UTG   -> Call, 3-bet or fold, against UTG
//   call-later    MP and the cutoff, one pair below the ladder       -> Call, 3-bet or fold, every raiser
//   call-reads    the players change the answer                      -> Read the table
//   call-setmine  small pairs and the 15-times rule                  -> Set mine or fold
// The charts, the checks and the rules are read from the chapter's data, so a
// lesson cannot say something the drills mark wrong.
// No example here is a card in the "Read the table" or set-mining decks, except
// the first hand, which the deck leaves out.
import { CALL_CHARTS, CRITERIA, SET_CRITERIA, SET_MINING, RULES } from '../coldcall.js';
import { LADDER_CARD } from '../cards.js';

const raise = (seat, to = 3) => [seat, 'raise', to];
const call = (seat) => [seat, 'call'];
const at = (seat, hand, action, more = {}) => ({ players: 6, hero: { seat, hand }, action, ...more });

// A calling chart as a lesson shows it: the calls lit, the 3-bets beside them.
const chartOf = (id) => {
  const c = CALL_CHARTS.find((x) => x.id === id);
  return { lit: [...c.gap, ...c.weaker], also: c.value3bet };
};

const THREE_BETTOR = { reads: { BTN: 'aggro3b' }, notes: { BTN: 'Raises a lot: 3-bets often' } };
const PASSIVE_4BB = { reads: { MP: 'passive' }, notes: { MP: 'Calls a lot: raises only 6% of hands' } };
const LOOSE_TABLE = { reads: { CO: 'lag', SB: 'rec', BB: 'rec' }, notes: { CO: 'Opens many hands', SB: 'Calls a lot', BB: 'Calls a lot' } };
const FEW_3BETS = { reads: { BTN: 'nit' }, notes: { BTN: '3-bets few hands' }, stacks: { BTN: 80 } };

export default [
  {
    id: 'call-gap',
    chapter: 'coldcall',
    title: 'When to call',
    blurb: 'Someone raises before you. Which hands are worth a call?',
    // A line under the lesson where its seat or its pot cannot happen at your table (js/players.js).
    notes: { 5: 'Middle position and cutoff raise.', 4: 'Cutoff raises, button calls.' },
    practice: { route: 'call-drill', label: 'Call, 3-bet or fold', params: { filter: 'UTG' } },
    steps: [
      {
        spot: at('MP', 'AQs', [raise('UTG')]),
        head: 'UTG raises. You hold ace-queen suited',
        text: 'You would raise this hand yourself. But UTG has raised first, to 3bb.',
        callout: { kind: 'term', title: 'Cold call', text: 'Calling a raise when nobody has called before you is **cold-calling**.' },
      },
      {
        head: 'A raise sets a higher bar',
        text: 'UTG acts first, with five players still to come, so they raise only a short list of strong hands. Your hand has to do well against that list.',
        callout: { kind: 'rule', title: 'The gap', text: 'You need a better hand to call a raise than to make one.' },
      },
      {
        head: 'Three zones',
        text: 'You met the three zones in chapter 3, which covered the top one. This chapter is the other two: call, or fold?',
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
          why: 'Ace-queen suited wins a little over half the time against the hands UTG raises: enough to call, not enough to 3-bet.',
        },
        after: at('MP', 'AQs', [raise('UTG'), call('MP')]),
        play: 'Call 3bb',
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
          why: 'When you pair your king, UTG often has king-jack, king-queen or ace-king, and you lose a big pot.',
        },
        play: 'Fold',
        expect: { by: 'call', play: 'fold' },
      },
      {
        head: 'Dominated',
        text: 'King-ten against king-queen is **dominated**: you share a card with a better hand, and their other card beats yours. Dominated hands fold to an early raise.',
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
        text: 'The three zones on the chart: green hands call, the blue corner 3-bets, the rest fold. The suited connectors that call stop at nine-eight.',
      },
      {
        chart: chartOf('UTG'),
        head: 'Read the pairs',
        text: 'The pairs run down the diagonal. Kings and aces are blue: they 3-bet.',
        ask: {
          q: 'Which is the lowest pair that calls a UTG raise?',
          options: [
            { id: '22', label: 'Twos', why: 'Twos and threes are not green. Against UTG they fold.' },
            { id: '44', label: 'Fours' },
            { id: '77', label: 'Sevens', why: 'Look further down the diagonal: sixes, fives and fours are green too.' },
          ],
          correct: '44',
          why: 'Against UTG the pairs that call run from queens down to fours. Threes and twos fold.',
        },
      },
      {
        spot: at('CO', 'JJ', [raise('UTG')]),
        head: 'Your turn',
        ask: {
          q: 'UTG raises to 3bb. You hold pocket jacks in the cutoff. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Jacks are too strong to fold to one raise.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet', why: `Remember ${LADDER_CARD.title.toLowerCase().replace('k-q-j', 'K-Q-J')}: against UTG you need kings or better.` },
          ],
          correct: 'call',
          why: 'Against UTG you 3-bet kings or better. Jacks are in the middle zone: too good to fold, not enough to 3-bet.',
        },
        after: at('CO', 'JJ', [raise('UTG'), call('CO')]),
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
    ],
  },
  {
    id: 'call-later',
    chapter: 'coldcall',
    title: 'Later raisers',
    blurb: 'The later the raiser sits, the more hands you call.',
    practice: { route: 'call-drill', label: 'Call, 3-bet or fold', params: { filter: 'ALL' } },
    steps: [
      {
        spot: at('BTN', 'KTs', [raise('CO')]),
        head: 'The cutoff raises',
        text: 'King-ten suited folded to a UTG raise: too many of UTG\'s hands dominate it. The cutoff raises more than twice as many hands as UTG.',
        ask: {
          q: 'The cutoff raises to 3bb. What do you do with king-ten suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Right against UTG. The cutoff raises many more hands, and far fewer of them dominate you.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet', why: 'King-ten suited is still not ahead of the hands that call a 3-bet.' },
          ],
          correct: 'call',
          why: 'Far fewer of the cutoff\'s hands dominate you, so king-ten suited is now good enough to call.',
        },
        after: at('BTN', 'KTs', [raise('CO'), call('BTN')]),
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
      {
        chart: chartOf('MP'),
        head: 'MP raises',
        text: 'MP sits between UTG and the cutoff, and raises a few more hands than UTG does.',
        ask: {
          q: 'Against an MP raise, do you call with more hands than against UTG, or fewer?',
          options: [
            { id: 'more', label: 'More hands' },
            { id: 'fewer', label: 'Fewer hands', why: 'A later raiser has more hands, and weaker ones. More of your hands do well against them, not fewer.' },
          ],
          correct: 'more',
          why: 'The later the raiser, the more hands you call. Against MP every pair below queens calls, down to twos.',
        },
      },
      {
        chart: chartOf('CO'),
        head: 'The cutoff on the chart',
        text: 'The cutoff raises more hands again, so you call more again. And more of your hands are strong enough to 3-bet.',
        ask: {
          q: 'Read the chart. Which pairs call a cutoff raise?',
          options: [
            { id: 'utg', label: 'QQ to 44', why: 'That is the answer against UTG. Against the cutoff, queens and jacks are blue: they 3-bet.' },
            { id: 'mp', label: 'JJ to 22', why: 'That is the answer against MP. Against the cutoff, jacks 3-bet.' },
            { id: 'co', label: 'TT to 22' },
          ],
          correct: 'co',
          why: 'Against the cutoff you 3-bet jacks or better, so the calls start one pair below, at tens.',
        },
      },
      {
        table: false,
        head: LADDER_CARD.title,
        text: 'The ladder from chapter 3 sets the top zone here too. It is the lowest pair that 3-bets.',
        rows: LADDER_CARD.rows,
      },
      {
        table: false,
        head: 'Call one pair below',
        text: 'The pairs that call start one rung below the ladder.',
        rows: [['UTG raises', 'Queens down to fours'], ['MP raises', 'Jacks down to twos'], ['Cutoff raises', 'Tens down to twos']],
      },
      {
        table: false,
        head: 'Where the suited connectors stop',
        text: 'The second edge to remember. The later the raiser, the lower the suited connectors you call with.',
        rows: [['UTG raises', '98 suited'], ['MP raises', '76 suited'], ['Cutoff raises', '54 suited']],
      },
      {
        spot: at('BTN', '65s', [raise('MP')]),
        head: 'Just below the edge',
        ask: {
          q: 'MP raises to 3bb. You hold six-five suited on the button. What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'Against MP the suited connectors that call stop at seven-six. Six-five is one below.' },
            { id: '3bet', label: '3-bet', why: 'A 3-bet is for the top zone. Six-five suited is not good enough to call.' },
          ],
          correct: 'fold',
          why: 'Against MP the suited connectors stop at seven-six. Six-five suited calls only a cutoff raise.',
        },
        play: 'Fold',
        expect: { by: 'call', play: 'fold' },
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
          why: 'The ladder: against the cutoff, jacks or better 3-bet. In position that is 3 times the raise: 9bb.',
        },
        after: at('BTN', 'JJ', [raise('CO'), raise('BTN', 9)]),
        play: '3-bet to 9bb',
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
        text: 'UTG raises, and you hold ten-nine suited in the cutoff. The charts are for players you have no read on. With no read, follow the chart: ten-nine suited calls.',
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
      {
        spot: at('CO', 'T9s', [raise('UTG')], THREE_BETTOR),
        head: 'Look behind you',
        text: 'The same hand, and now you have one read. The button, who acts after you, raises a lot: they 3-bet often.',
        ask: {
          q: 'UTG has raised to 3bb. What do you do with ten-nine suited now?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'The button will often 3-bet, and ten-nine suited cannot carry on.' },
            { id: '3bet', label: '3-bet', why: 'Ten-nine suited is not strong enough to 3-bet a UTG raise for value.' },
          ],
          correct: 'fold',
          why: 'Call, get 3-bet, fold: you lose 3bb for nothing.',
        },
        play: 'Fold',
        base: 'The button 3-bets often',
        whatIf: [
          {
            label: 'UTG folds a lot to 3-bets',
            head: 'One other way out',
            spot: at('CO', 'T9s', [raise('UTG')], { reads: { BTN: 'aggro3b' }, notes: { BTN: 'Raises a lot: 3-bets often', UTG: 'Folds a lot to 3-bets' } }),
            text: 'This UTG folds a lot to 3-bets, so you can 3-bet as a bluff instead of folding (chapter 3).',
            play: '3-bet to 9bb',
          },
        ],
      },
      {
        spot: at('CO', 'AQs', [raise('UTG')], THREE_BETTOR),
        head: 'A stronger hand, the same table',
        text: 'The button still 3-bets often. This time you hold ace-queen suited.',
        ask: {
          q: 'UTG has raised to 3bb. What do you do with ace-queen suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Ten-nine suited folds here because it cannot carry on against a 3-bet. Ace-queen suited can.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet', why: 'Against UTG you 3-bet kings or better and ace-king suited.' },
          ],
          correct: 'call',
          why: 'Ace-queen suited is strong enough to carry on if the button 3-bets, so it still calls.',
        },
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
      {
        table: false,
        head: 'A 3-bettor behind you',
        text: 'A call is only worth making if you get to see the flop. Chapters 5 and 6 use the same rule for a raiser still to act.',
        callout: { kind: 'rule', text: RULES.threeBettor },
      },
      {
        spot: at('BTN', 'T8s', [raise('CO')], LOOSE_TABLE),
        head: 'Players who call a lot behind you',
        text: 'Ten-eight suited is not on the chart against a cutoff raise. But read the lines under the table.',
        ask: {
          q: 'The cutoff raises to 3bb. What do you do with ten-eight suited?',
          options: [
            { id: 'fold', label: 'Fold', why: 'With no reads, yes. This table gives three reasons to call.' },
            { id: 'call', label: 'Call 3bb' },
            { id: '3bet', label: '3-bet', why: 'Ten-eight suited is nowhere near strong enough to 3-bet for value.' },
          ],
          correct: 'call',
          why: 'Three reasons: the raiser opens many hands, you act last, and the blinds will probably call too and make a bigger pot.',
        },
        play: 'Call 3bb',
        base: 'A raiser who opens many hands',
        whatIf: [
          {
            label: 'No reads on anyone',
            head: 'With no reads, fold',
            spot: at('BTN', 'T8s', [raise('CO')]),
            text: 'With no reads nothing makes it a call: ten-eight suited is not on the chart against a cutoff raise.',
            play: 'Fold',
            expect: { by: 'call', play: 'fold' },
          },
        ],
      },
      {
        table: false,
        head: 'Hands for a crowd',
        text: 'The hands to add at a table like that are the ones that play well against several players: suited connectors, suited cards one apart, small pairs and suited aces.',
      },
      {
        spot: at('BTN', '98s', [raise('MP', 4)], PASSIVE_4BB),
        head: 'Read the size of the raise',
        text: 'MP calls a lot and rarely raises. Now they raise, and to 4bb. That is a short list of very strong hands.',
        ask: {
          q: 'What do you do with nine-eight suited on the button?',
          options: [
            { id: 'fold', label: 'Fold', why: 'Nine-eight suited never called because it was ahead. It calls to win a big pot, and a very strong hand pays one.' },
            { id: 'call', label: 'Call 4bb' },
            { id: '3bet', label: '3-bet', why: 'Against hands this strong, a 3-bet is only called or raised by better.' },
          ],
          correct: 'call',
          why: 'Nine-eight suited calls to win a big pot, and a player holding aces pays off a straight or a flush.',
        },
        play: 'Call 4bb',
      },
      {
        spot: at('BTN', 'AQo', [raise('MP', 4)], PASSIVE_4BB),
        head: 'A hand that needs to be ahead',
        text: 'The same big raise from the same player. Ace-queen offsuit calls an ordinary MP raise because it is ahead.',
        ask: {
          q: 'What do you do with ace-queen offsuit this time?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 4bb', why: 'It called before because it was ahead. Against hands this strong it is behind.' },
            { id: '3bet', label: '3-bet', why: 'Against hands this strong, a 3-bet is only called or raised by better.' },
          ],
          correct: 'fold',
          why: 'Against hands this strong, ace-queen offsuit is behind, and it rarely makes a hand that wins a big pot.',
        },
        play: 'Fold',
      },
      {
        table: false,
        head: 'Five checks before you call',
        text: 'Start from the chart. Then run down the list.',
        rows: CRITERIA.map((c) => [c.name, c.ask]),
      },
      {
        spot: at('CO', '76s', [raise('MP')], THREE_BETTOR),
        head: 'Your turn',
        ask: {
          q: 'MP raises to 3bb. Seven-six suited is on the chart against MP, but the button 3-bets often. What do you do?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'The chart knows nothing about the button. Seven-six suited cannot carry on against a 3-bet.' },
            { id: '3bet', label: '3-bet', why: 'Nothing here says MP folds a lot to 3-bets.' },
          ],
          correct: 'fold',
          why: 'Check the players behind: against a likely 3-bet, seven-six suited folds.',
        },
        play: 'Fold',
      },
    ],
  },
  {
    id: 'call-setmine',
    chapter: 'coldcall',
    title: 'Set mining',
    blurb: 'Calling with a small pair, hoping to flop three of a kind.',
    practice: { route: 'call-sets', label: 'Set mine or fold' },
    steps: [
      {
        spot: at('BTN', '44', [raise('UTG')]),
        head: 'UTG raises. You hold pocket fours',
        text: 'Fours are not ahead of the hands UTG raises. You call for the implied odds: flop a third four, and you can win a big pot.',
        callout: { kind: 'term', title: 'Set', text: 'Three of a kind made with a pair in your hand. Calling with a small pair to flop one is **set mining**.' },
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
        text: `You pay 3bb every time, and most times you lose it. To be safe, the book rounds 1 in ${SET_MINING.hitOneIn} up to 1 in ${SET_MINING.breakEvenMultiple}.`,
        ask: {
          q: 'How much must one hit win for the calls to break even?',
          options: [
            { id: '9', label: '9bb', why: 'That pays for three calls. You miss about eight times for every hit.' },
            { id: '27', label: '27bb' },
            { id: '100', label: '100bb', why: 'More than it needs. One hit has to pay for nine calls of 3bb.' },
          ],
          correct: '27',
          why: `One hit has to pay for ${SET_MINING.breakEvenMultiple} calls: ${SET_MINING.breakEvenMultiple} times 3bb is 27bb.`,
        },
      },
      {
        table: false,
        head: 'The rule asks for more',
        text: 'That only breaks even, and you will not win a whole stack every time you hit. So the book asks for more.',
        callout: { kind: 'rule', title: `${SET_MINING.ruleMultiple} times the call`, text: `Call for a set only if there is at least ${SET_MINING.ruleMultiple} times the call to win. A 3bb call needs 45bb.` },
      },
      {
        spot: at('BTN', '44', [raise('UTG')], { stacks: { UTG: 100 } }),
        head: 'First check: the stacks',
        text: 'You can only win what the smaller stack holds. You and UTG both started with 100bb, so the 45bb is there to win.',
        callout: { kind: 'term', title: 'Effective stack', text: 'The smaller of your stack and theirs. It is the most you can win from them.' },
        play: 'Call 3bb',
      },
      {
        spot: at('BTN', '44', [raise('UTG')], { stacks: { UTG: 25 } }),
        head: 'A short-stacked raiser',
        text: 'A new hand. This UTG started with only 25bb.',
        ask: {
          q: 'UTG raises to 3bb. What do you do with pocket fours?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'You have 100bb, but you can only win what UTG has: 25bb.' },
          ],
          correct: 'fold',
          why: 'The most you can win is 25bb, and a 3bb call needs 45bb.',
        },
        play: 'Fold',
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
          why: 'A bigger call needs more to win: 15 times 4bb is 60bb, and MP has only 50bb.',
        },
        play: 'Fold',
      },
      {
        spot: at('BTN', '44', [raise('UTG')], { reads: { UTG: 'tag' }, notes: { UTG: 'Opens few hands' }, stacks: { UTG: 100 } }),
        head: 'Then check the player',
        text: 'Deep stacks are not enough. The money goes in only if your opponent has a hand worth paying with. This UTG opens few hands, so the raise is strong.',
        play: 'Call 3bb',
        base: 'One raiser',
        whatIf: [
          {
            label: 'MP calls too',
            head: 'A raise and a call',
            spot: at('BTN', '44', [raise('UTG'), call('MP')], { reads: { UTG: 'tag' }, notes: { UTG: 'Opens few hands' }, stacks: { UTG: 100, MP: 60 } }),
            text: 'This is the book\'s own hand: with 45bb to win from the raiser and from the caller, it calls. Its usual list behind a raise and a call folds fours: chapter 6 has it.',
            play: 'Call 3bb',
          },
        ],
      },
      {
        spot: at('BTN', '44', [raise('UTG')], { reads: { UTG: 'maniac' }, notes: { UTG: 'Raises a lot, weak hands too' }, stacks: { UTG: 100 } }),
        head: 'A raiser who raises a lot',
        text: 'A different UTG. This one raises a lot, with weak hands too, and keeps betting after the flop.',
        ask: {
          q: 'UTG raises to 3bb. Both of you have 100bb. What do you do with pocket fours?',
          options: [
            { id: 'fold', label: 'Fold', why: 'A weak hand is a mark against, but this player bluffs and overplays one pair. A set still gets paid.' },
            { id: 'call', label: 'Call 3bb' },
          ],
          correct: 'call',
          why: 'A weak range is a mark against. But a player who bluffs and overplays one pair still pays off a set.',
        },
        play: 'Call 3bb',
      },
      {
        table: false,
        head: 'Short of 15 times',
        text: 'Sometimes there is less than 15 times the call to win, but more than the 9 times that breaks even.',
        callout: { kind: 'rule', title: 'Between 9 and 15 times', text: SET_MINING.between },
      },
      {
        spot: at('CO', '55', [raise('CO'), raise('BTN', 9)], FEW_3BETS),
        head: 'A 3-bet from a player who 3-bets few hands',
        text: 'You raise with fives, and the button 3-bets to 9bb. Calling costs 6bb, and there is 80bb to win: about 13 times the call.',
        ask: {
          q: '13 times the call is short of 15 and past 9. What do you do?',
          options: [
            { id: 'fold', label: 'Fold', why: 'By 15 times alone, yes. Past 9 times, the book calls against a player who 3-bets few hands.' },
            { id: 'call', label: 'Call 6bb' },
          ],
          correct: 'call',
          why: 'This player has aces, kings, queens or ace-king and will not let go of them. That hand pays off a set.',
        },
        play: 'Call 6bb',
        base: '3-bets few hands',
        whatIf: [
          {
            label: 'Raises a lot',
            head: 'Not against this player',
            spot: at('CO', '55', [raise('CO'), raise('BTN', 9)], { reads: { BTN: 'aggro3b' }, notes: { BTN: 'Raises a lot: 3-bets often' }, stacks: { BTN: 80 } }),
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
      },
      {
        table: false,
        head: 'The chart comes first',
        text: SET_MINING.chartFirst.replace(/^The chart comes first\. /, ''),
      },
      {
        // No `stacks` here: the readout would print the effective stack, which is the question.
        spot: { players: 6, hero: { seat: 'BTN', hand: '33', stack: 40 }, action: [raise('MP')] },
        head: 'Your turn',
        ask: {
          q: 'MP raises to 3bb and has 100bb. You started the hand with 40bb. What do you do with pocket threes?',
          options: [
            { id: 'fold', label: 'Fold' },
            { id: 'call', label: 'Call 3bb', why: 'You can only win what you can match: your own 40bb. A 3bb call needs 45bb.' },
          ],
          correct: 'fold',
          why: 'The smaller stack is yours: 40bb. A 3bb call needs 15 times 3bb, which is 45bb.',
        },
        play: 'Fold',
      },
    ],
  },
];
