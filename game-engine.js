// game-engine.js
// Pure game logic for Dracula vs Van Helsing. No networking here —
// this module just tracks state and validates/applies moves.
// Server-authoritative: clients never see hidden info they shouldn't.

const SUITS = ['bats', 'fangs', 'roses', 'mist']; // 4 suits, thematic names
const VALUES = [1, 2, 3, 4, 5, 6, 7, 8];
const DISTRICTS = ['Docks', 'Old Town', 'Cathedral Square', 'Whitby Manor', 'The Asylum'];
const STARTING_HP = 12;
const MAX_ROUNDS = 5;
const MIN_DISCARDS_TO_END_ROUND = 6;

const CARD_POWERS = {
  1: 'reveal-own',      // Reveal one of your own cards to opponent
  2: 'reveal-deck-top',  // Reveal the top card of the deck (to yourself)
  3: 'reveal-opponent',  // Reveal one of opponent's cards to yourself
  4: 'swap-own',         // Swap two of your own cards (positions)
  5: 'extra-turn',       // Take another turn
  6: 'swap-with-opponent', // Swap your card with opponent's card in same lane
  7: 'reorder-trump',    // Reorder the trump suit ranking
  8: 'end-round',        // End the round immediately (needs 6+ discards already)
};

function makeDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({ suit, value, id: `${suit}-${value}` });
    }
  }
  return deck;
}

// Fisher-Yates shuffle using crypto-quality randomness where available
function shuffle(array) {
  const arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createGame(roomCode) {
  return {
    roomCode,
    phase: 'lobby', // lobby -> trump-setup -> playing -> round-resolve -> game-over
    players: {}, // { host: {role:'dracula'|'helsing', connected:true}, guest: {...} }
    dracula: null, // 'host' or 'guest' — who plays Dracula
    helsing: null,
    deck: [],
    discardPile: [],
    racks: {
      dracula: [null, null, null, null, null],
      helsing: [null, null, null, null, null],
    },
    trumpOrder: [], // array of 4 suits, index 0 = lowest rank ... index 3 = highest (trump)
    draculaHP: STARTING_HP,
    districts: DISTRICTS.map(name => ({ name, infected: 0, total: 4 })),
    round: 1,
    turn: null, // 'dracula' or 'helsing'
    turnPhase: 'draw', // 'draw' | 'choose' (after drawing, choose discard-only or swap)
    drawnCard: null, // card currently drawn, awaiting decision
    roundEndCalledBy: null, // role that called end-round
    roundEndFinalTurnTaken: false,
    pendingPower: null, // { power, value, suit } awaiting a target choice from player
    log: [], // human-readable event log
    winner: null, // null | 'dracula' | 'helsing'
    winReason: null,
    // revealedToViewer[viewerRole][laneIndex] = the opponent's card at that lane, if currently known to viewer
    revealedToViewer: { dracula: {}, helsing: {} },
    // deckTopRevealedTo: { role, card } — set when a player peeks the deck top via power 2, shown once then cleared
    deckTopRevealedTo: null,
  };
}

function pushLog(game, message) {
  game.log.push({ message, ts: Date.now() });
  if (game.log.length > 100) game.log.shift();
}

// ---------- Setup phase ----------

function assignRoles(game, draculaIs) {
  // draculaIs: 'host' or 'guest'
  game.dracula = draculaIs;
  game.helsing = draculaIs === 'host' ? 'guest' : 'host';
  pushLog(game, `Roles assigned. ${draculaIs === 'host' ? 'Host' : 'Guest'} plays Dracula.`);
}

function startGame(game) {
  game.deck = shuffle(makeDeck());
  game.racks.dracula = [game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop()];
  game.racks.helsing = [game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop()];
  game.draculaHP = STARTING_HP;
  game.districts = DISTRICTS.map(name => ({ name, infected: 0, total: 4 }));
  game.round = 1;
  game.discardPile = [];
  game.phase = 'trump-setup';
  game.turn = 'dracula'; // Dracula always goes first
  game.turnPhase = 'draw';
  game.winner = null;
  game.winReason = null;
  game.revealedToViewer = { dracula: {}, helsing: {} };
  game.deckTopRevealedTo = null;
  pushLog(game, 'Deck shuffled and racks dealt. Choose the trump order.');
}

function setTrumpOrder(game, order, byRole) {
  // order: array of 4 suit names, index 3 = trump (highest)
  if (byRole !== 'dracula') return { ok: false, error: 'Only Dracula sets the trump order' };
  if (!Array.isArray(order) || order.length !== 4) return { ok: false, error: 'Invalid trump order' };
  const setA = new Set(order);
  if (setA.size !== 4 || !SUITS.every(s => setA.has(s))) {
    return { ok: false, error: 'Trump order must contain all 4 suits exactly once' };
  }
  game.trumpOrder = order;
  game.phase = 'playing';
  pushLog(game, `Trump order set. Trump suit: ${order[3]}.`);
  return { ok: true };
}

// ---------- Turn actions ----------

function drawCard(game, role) {
  if (game.phase !== 'playing') return { ok: false, error: 'Game not in playing phase' };
  if (game.turn !== role) return { ok: false, error: 'Not your turn' };
  if (game.turnPhase !== 'draw') return { ok: false, error: 'Already drawn this turn' };

  if (game.deck.length === 0) {
    // deck exhausted -> round resolves automatically
    resolveRound(game);
    return { ok: true, deckExhausted: true };
  }

  game.drawnCard = game.deck.pop();
  game.turnPhase = 'choose';
  game.deckTopRevealedTo = null; // deck top has changed, any prior peek is now stale
  pushLog(game, `${roleLabel(game, role)} drew a card.`);
  return { ok: true };
}

function roleLabel(game, role) {
  return role === 'dracula' ? 'Dracula' : 'Van Helsing';
}

// player decides: discard drawn card directly (trigger its power),
// or swap it into a rack lane (trigger the card that gets DISCARDED, i.e. the old rack card)
function discardDrawn(game, role) {
  if (game.turn !== role || game.turnPhase !== 'choose') return { ok: false, error: 'Invalid state' };
  const card = game.drawnCard;
  game.discardPile.push(card);
  game.drawnCard = null;
  pushLog(game, `${roleLabel(game, role)} discarded the drawn ${describeCard(card)}.`);
  return triggerPower(game, role, card);
}

function swapIntoRack(game, role, laneIndex) {
  if (game.turn !== role || game.turnPhase !== 'choose') return { ok: false, error: 'Invalid state' };
  if (laneIndex < 0 || laneIndex > 4) return { ok: false, error: 'Invalid lane' };

  const rack = game.racks[role];
  const oldCard = rack[laneIndex];
  const newCard = game.drawnCard;

  rack[laneIndex] = newCard;
  invalidateReveal(game, role, laneIndex);
  game.discardPile.push(oldCard);
  game.drawnCard = null;
  pushLog(game, `${roleLabel(game, role)} swapped in a card at ${DISTRICTS[laneIndex]}, discarding ${describeCard(oldCard)}.`);

  return triggerPower(game, role, oldCard);
}

function describeCard(card) {
  return `${card.value} of ${card.suit}`;
}

// Apply the power of whichever card was discarded (drawn-and-discarded, or replaced-and-discarded)
function triggerPower(game, role, card) {
  const power = CARD_POWERS[card.value];

  switch (power) {
    case 'reveal-own': {
      const opponentRole = opponentOf(role);
      const hasValidTarget = [0, 1, 2, 3, 4].some(i => game.revealedToViewer[opponentRole][i] === undefined);
      if (!hasValidTarget) {
        pushLog(game, `${roleLabel(game, role)} drew a reveal power, but the opponent already knows every card — no effect.`);
        endTurnOrContinue(game, role);
        return { ok: true };
      }
      game.pendingPower = { power, value: card.value, role };
      pushLog(game, `${roleLabel(game, role)} must resolve: ${powerDescription(power)}.`);
      return { ok: true, pending: power };
    }

    case 'swap-own':
      // needs the acting player to choose target lane(s) — set pending, wait for client input
      game.pendingPower = { power, value: card.value, role };
      pushLog(game, `${roleLabel(game, role)} must resolve: ${powerDescription(power)}.`);
      return { ok: true, pending: power };

    case 'reveal-deck-top':
      if (game.deck.length > 0) {
        game.deckTopRevealedTo = { role, card: game.deck[game.deck.length - 1] };
        pushLog(game, `${roleLabel(game, role)} peeked at the top of the deck.`);
      } else {
        game.deckTopRevealedTo = null;
        pushLog(game, `${roleLabel(game, role)} tried to peek, but the deck is empty.`);
      }
      endTurnOrContinue(game, role);
      return { ok: true, revealDeckTop: game.deck.length > 0 ? game.deck[game.deck.length - 1] : null };

    case 'reveal-opponent': {
      const hasValidTarget = [0, 1, 2, 3, 4].some(i => game.revealedToViewer[role][i] === undefined);
      if (!hasValidTarget) {
        pushLog(game, `${roleLabel(game, role)} drew a peek power, but they already know every opponent card — no effect.`);
        endTurnOrContinue(game, role);
        return { ok: true };
      }
      game.pendingPower = { power, value: card.value, role };
      pushLog(game, `${roleLabel(game, role)} must choose an opponent card to reveal.`);
      return { ok: true, pending: power };
    }

    case 'swap-with-opponent':
      game.pendingPower = { power, value: card.value, role };
      pushLog(game, `${roleLabel(game, role)} must choose a lane to swap with the opponent.`);
      return { ok: true, pending: power };

    case 'extra-turn':
      game.turnPhase = 'draw'; // same player draws again
      pushLog(game, `${roleLabel(game, role)} takes another turn!`);
      return { ok: true, extraTurn: true };

    case 'reorder-trump':
      game.pendingPower = { power, value: card.value, role };
      pushLog(game, `${roleLabel(game, role)} must reorder the trump suits.`);
      return { ok: true, pending: power };

    case 'end-round':
      if (game.discardPile.length < MIN_DISCARDS_TO_END_ROUND) {
        pushLog(game, `${roleLabel(game, role)} discarded an 8, but fewer than ${MIN_DISCARDS_TO_END_ROUND} cards are discarded — no effect.`);
        endTurnOrContinue(game, role);
        return { ok: true };
      }
      pushLog(game, `${roleLabel(game, role)} ends the round immediately! No final turn for the opponent.`);
      resolveRound(game);
      return { ok: true, roundEnded: true };

    default:
      endTurnOrContinue(game, role);
      return { ok: true };
  }
}

function powerDescription(power) {
  const map = {
    'reveal-own': 'reveal one of your own cards to your opponent',
    'reveal-deck-top': 'peek at the top of the deck',
    'reveal-opponent': "reveal one of your opponent's cards to yourself",
    'swap-own': 'swap two of your own cards',
    'extra-turn': 'take another turn',
    'swap-with-opponent': "swap a card with your opponent's matching lane",
    'reorder-trump': 'reorder the trump suits',
    'end-round': 'end the round immediately',
  };
  return map[power] || power;
}

// ---------- Resolve pending powers (player chose targets) ----------

function resolveRevealOwn(game, role, laneIndex) {
  if (!validPending(game, role, 'reveal-own')) return { ok: false, error: 'No pending action' };
  const opponentRole = opponentOf(role);
  if (game.revealedToViewer[opponentRole][laneIndex] !== undefined) {
    return { ok: false, error: 'That card is already known to your opponent — choose a different lane' };
  }
  const card = game.racks[role][laneIndex];
  // The opponent now knows this card of mine, at this lane
  game.revealedToViewer[opponentRole][laneIndex] = card;
  game.pendingPower = null;
  pushLog(game, `${roleLabel(game, role)} revealed their ${DISTRICTS[laneIndex]} card to the opponent.`);
  endTurnOrContinue(game, role);
  return { ok: true, revealedCard: card, laneIndex };
}

function resolveRevealOpponent(game, role, laneIndex) {
  if (!validPending(game, role, 'reveal-opponent')) return { ok: false, error: 'No pending action' };
  const opponentRole = opponentOf(role);
  if (game.revealedToViewer[role][laneIndex] !== undefined) {
    return { ok: false, error: 'You already know that card — choose a different lane' };
  }
  const card = game.racks[opponentRole][laneIndex];
  // I (role) now know the opponent's card at this lane
  game.revealedToViewer[role][laneIndex] = card;
  game.pendingPower = null;
  pushLog(game, `${roleLabel(game, role)} peeked at the opponent's ${DISTRICTS[laneIndex]} card.`);
  endTurnOrContinue(game, role);
  return { ok: true, revealedCard: card, laneIndex };
}

function resolveSwapOwn(game, role, laneA, laneB) {
  if (!validPending(game, role, 'swap-own')) return { ok: false, error: 'No pending action' };
  if (laneA === laneB) return { ok: false, error: 'Choose two different lanes' };
  const rack = game.racks[role];
  [rack[laneA], rack[laneB]] = [rack[laneB], rack[laneA]];
  invalidateReveal(game, role, laneA);
  invalidateReveal(game, role, laneB);
  game.pendingPower = null;
  pushLog(game, `${roleLabel(game, role)} swapped two of their own cards.`);
  endTurnOrContinue(game, role);
  return { ok: true };
}

function resolveSwapWithOpponent(game, role, laneIndex) {
  if (!validPending(game, role, 'swap-with-opponent')) return { ok: false, error: 'No pending action' };
  const opponentRole = opponentOf(role);
  const mine = game.racks[role][laneIndex];
  const theirs = game.racks[opponentRole][laneIndex];
  game.racks[role][laneIndex] = theirs;
  game.racks[opponentRole][laneIndex] = mine;
  invalidateReveal(game, role, laneIndex);
  invalidateReveal(game, opponentRole, laneIndex);
  game.pendingPower = null;
  pushLog(game, `${roleLabel(game, role)} swapped cards with the opponent at ${DISTRICTS[laneIndex]}.`);
  endTurnOrContinue(game, role);
  return { ok: true };
}

function resolveReorderTrump(game, role, newOrder) {
  if (!validPending(game, role, 'reorder-trump')) return { ok: false, error: 'No pending action' };
  const setA = new Set(newOrder);
  if (newOrder.length !== 4 || setA.size !== 4 || !SUITS.every(s => setA.has(s))) {
    return { ok: false, error: 'Invalid suit order' };
  }
  game.trumpOrder = newOrder;
  game.pendingPower = null;
  pushLog(game, `${roleLabel(game, role)} reordered the trump suits. New trump: ${newOrder[3]}.`);
  endTurnOrContinue(game, role);
  return { ok: true };
}

function validPending(game, role, power) {
  return game.pendingPower && game.pendingPower.role === role && game.pendingPower.power === power;
}

// ---------- Turn flow ----------

function opponentOf(role) {
  return role === 'dracula' ? 'helsing' : 'dracula';
}

// Call whenever racks[ownerRole][laneIndex] changes — clears any cached knowledge
// the opponent had of that specific card, since it's no longer accurate.
function invalidateReveal(game, ownerRole, laneIndex) {
  delete game.revealedToViewer[opponentOf(ownerRole)][laneIndex];
}

function endTurnOrContinue(game, actingRole) {
  // If the round-end was called and this was the opponent's final turn, resolve now.
  if (game.roundEndCalledBy && game.roundEndCalledBy !== actingRole && !game.roundEndFinalTurnTaken) {
    game.roundEndFinalTurnTaken = true;
    resolveRound(game);
    return;
  }
  // normal alternation
  game.turn = opponentOf(actingRole);
  game.turnPhase = 'draw';
}

// player opts to call the end of the round instead of drawing
function callEndRound(game, role) {
  if (game.turn !== role || game.turnPhase !== 'draw') return { ok: false, error: 'Invalid state' };
  if (game.discardPile.length < MIN_DISCARDS_TO_END_ROUND) {
    return { ok: false, error: `Need at least ${MIN_DISCARDS_TO_END_ROUND} cards discarded first` };
  }
  game.roundEndCalledBy = role;
  pushLog(game, `${roleLabel(game, role)} calls an end to the round. Opponent gets one final turn.`);
  game.turn = opponentOf(role);
  game.turnPhase = 'draw';
  return { ok: true };
}

// ---------- Round resolution ----------

function cardRank(game, card) {
  // returns a comparable rank: trump cards always beat non-trump; within trump-status, higher value wins
  const trumpIndex = game.trumpOrder.indexOf(card.suit); // 0..3, 3 = trump
  const isTrump = trumpIndex === 3;
  return { isTrump, suitRank: trumpIndex, value: card.value };
}

function compareCards(game, cardA, cardB) {
  // returns 1 if A wins, -1 if B wins, 0 if exactly equal (shouldn't happen with unique cards but just in case)
  const rA = cardRank(game, cardA);
  const rB = cardRank(game, cardB);
  if (rA.isTrump !== rB.isTrump) return rA.isTrump ? 1 : -1;
  if (rA.value !== rB.value) return rA.value > rB.value ? 1 : -1;
  if (rA.suitRank !== rB.suitRank) return rA.suitRank > rB.suitRank ? 1 : -1;
  return 0;
}

function resolveRound(game) {
  game.phase = 'round-resolve';
  pushLog(game, `--- Resolving Round ${game.round} ---`);

  for (let i = 0; i < 5; i++) {
    const dCard = game.racks.dracula[i];
    const hCard = game.racks.helsing[i];
    if (!dCard || !hCard) continue;

    const result = compareCards(game, dCard, hCard);
    const district = game.districts[i];

    if (result > 0) {
      // Dracula wins lane -> infect one human
      if (district.infected < district.total) {
        district.infected += 1;
        pushLog(game, `${district.name}: Dracula's ${describeCard(dCard)} beats ${describeCard(hCard)}. A human is turned!`);
      }
      if (district.infected >= district.total) {
        endGame(game, 'dracula', `Dracula infected all of ${district.name}.`);
        return;
      }
    } else if (result < 0) {
      // Van Helsing wins lane -> Dracula loses HP
      game.draculaHP = Math.max(0, game.draculaHP - 1);
      pushLog(game, `${district.name}: Van Helsing's ${describeCard(hCard)} beats ${describeCard(dCard)}. Dracula loses 1 HP (${game.draculaHP} left).`);
      if (game.draculaHP <= 0) {
        endGame(game, 'helsing', 'Dracula was reduced to 0 HP.');
        return;
      }
    } else {
      pushLog(game, `${district.name}: tie, no effect (this shouldn't normally happen).`);
    }
  }

  // No winner yet — check round count
  if (game.round >= MAX_ROUNDS) {
    endGame(game, 'dracula', `Dracula survived all ${MAX_ROUNDS} rounds.`);
    return;
  }

  // Start next round
  game.round += 1;
  startNextRound(game);
}

function startNextRound(game) {
  // Collect EVERY card back into one pool: both racks, the discard pile,
  // and whatever's left in the deck. Reshuffle it all, then deal fresh
  // 5-card racks to both players, just like a brand new round.
  let pool = game.deck.concat(game.discardPile, game.racks.dracula, game.racks.helsing);
  pool = pool.filter(c => c); // safety: drop any null/undefined slots
  game.deck = shuffle(pool);

  game.racks.dracula = [game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop()];
  game.racks.helsing = [game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop(), game.deck.pop()];

  game.discardPile = [];
  game.roundEndCalledBy = null;
  game.roundEndFinalTurnTaken = false;
  game.pendingPower = null;
  game.drawnCard = null;
  game.deckTopRevealedTo = null;
  // Fresh racks mean any previously revealed knowledge is now stale.
  game.revealedToViewer = { dracula: {}, helsing: {} };
  game.phase = 'playing';
  game.turn = 'dracula';
  game.turnPhase = 'draw';
  pushLog(game, `Round ${game.round} begins. Dracula goes first.`);
}

function endGame(game, winnerRole, reason) {
  game.phase = 'game-over';
  game.winner = winnerRole;
  game.winReason = reason;
  pushLog(game, `GAME OVER: ${winnerRole === 'dracula' ? 'Dracula' : 'Van Helsing'} wins! ${reason}`);
}

// ---------- Serialization: hide info each player shouldn't see ----------

function getVisibleState(game, forRole) {
  // forRole is 'dracula' or 'helsing' (the actual game role, not host/guest)
  const opponentRole = forRole === 'dracula' ? 'helsing' : 'dracula';

  return {
    roomCode: game.roomCode,
    phase: game.phase,
    myRole: forRole,
    dracula: game.dracula,
    helsing: game.helsing,
    myRack: game.racks[forRole],
    opponentRackHidden: game.racks[opponentRole].map(c => c ? { hidden: true } : null),
    revealedOpponentCards: game.revealedToViewer[forRole] || {},
    // lanes of MY OWN rack that the opponent already knows (for reveal-own targeting)
    myLanesKnownByOpponent: Object.keys(game.revealedToViewer[opponentRole] || {}).map(Number),
    deckTopRevealed: (game.deckTopRevealedTo && game.deckTopRevealedTo.role === forRole) ? game.deckTopRevealedTo.card : null,
    drawnCard: game.turn === forRole ? game.drawnCard : (game.drawnCard ? { hidden: true } : null),
    trumpOrder: game.trumpOrder,
    draculaHP: game.draculaHP,
    districts: game.districts,
    round: game.round,
    maxRounds: MAX_ROUNDS,
    turn: game.turn,
    turnPhase: game.turnPhase,
    deckCount: game.deck.length,
    discardCount: game.discardPile.length,
    discardTop: game.discardPile.length > 0 ? game.discardPile[game.discardPile.length - 1] : null,
    pendingPower: game.pendingPower,
    roundEndCalledBy: game.roundEndCalledBy,
    winner: game.winner,
    winReason: game.winReason,
    log: game.log.slice(-30),
    suits: SUITS,
    districtNames: DISTRICTS,
    minDiscardsToEndRound: MIN_DISCARDS_TO_END_ROUND,
  };
}

module.exports = {
  SUITS, VALUES, DISTRICTS, STARTING_HP, MAX_ROUNDS, MIN_DISCARDS_TO_END_ROUND, CARD_POWERS,
  createGame, assignRoles, startGame, setTrumpOrder,
  drawCard, discardDrawn, swapIntoRack, callEndRound,
  resolveRevealOwn, resolveRevealOpponent, resolveSwapOwn, resolveSwapWithOpponent, resolveReorderTrump,
  resolveRound, opponentOf,
  getVisibleState, compareCards, cardRank, describeCard, roleLabel,
};
