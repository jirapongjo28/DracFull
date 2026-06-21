// app.js — Dracula vs Van Helsing client
// Talks to the server over WebSocket. Server is authoritative for all
// game state; this file only renders state and sends action requests.

const SUIT_GLYPH_SPRITE = { bats: 'suit-bats', fangs: 'suit-fangs', roses: 'suit-roses', mist: 'suit-mist' };

let ws = null;
let mySlot = null;       // 'host' | 'guest'
let myRoomCode = null;
let latestState = null;  // last full game state received
let trumpDraft = ['bats', 'fangs', 'roses', 'mist']; // local draft order while setting trump
let selectedDrawnAction = null; // when choosing which lane to swap into
let lang = 'en'; // chosen once at the language screen, persists for the session

// ---------- Utility ----------

function $(id) { return document.getElementById(id); }
function show(id) { $(id).classList.remove('hide'); }
function hide(id) { $(id).classList.add('hide'); }
function tr(key) { return t(lang, key); } // shorthand using the i18n.js helper

function showScreen(name) {
  ['langScreen', 'joinScreen', 'lobbyScreen', 'trumpScreen', 'gameScreen', 'gameOverScreen'].forEach(s => {
    if (s === name) show(s); else hide(s);
  });
}

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}`;
}

function send(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  } else {
    toast(tr('notConnected'));
  }
}

// ---------- i18n application ----------

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = tr(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.setAttribute('placeholder', tr(el.getAttribute('data-i18n-placeholder')));
  });
  document.documentElement.lang = lang;
}

function localizedDistrictName(name) {
  const key = DISTRICT_KEY_BY_NAME[name];
  return key ? tr(key) : name;
}

function localizedSuitName(suit) {
  const key = SUIT_KEY[suit];
  return key ? tr(key) : suit;
}

// ---------- Sprite loading ----------

let spritesReady = false;

function loadSprites() {
  fetch('/sprites.svg')
    .then(r => r.text())
    .then(svgText => {
      $('spriteHost').innerHTML = svgText;
      spritesReady = true;
    })
    .catch(() => {
      // sprites are decorative-ish but core to card faces; if this fails,
      // the game still works, cards just show blank icons. Not fatal.
      spritesReady = true;
    });
}

// ---------- Language screen ----------

function chooseLang(chosen) {
  lang = chosen;
  applyI18n();
  renderCardPowerReference();
  showScreen('joinScreen');
}

$('pickLangEn').onclick = () => chooseLang('en');
$('pickLangTh').onclick = () => chooseLang('th');

loadSprites();

// ---------- Connection ----------

function setJoinStatus(state, text) {
  show('joinStatus');
  $('joinDot').className = 'dot ' + state;
  $('joinStatusText').textContent = text;
}

$('joinBtn').onclick = () => {
  const code = $('roomInput').value.trim().toUpperCase();
  if (!code || code.length < 3) {
    setJoinStatus('error', tr('enterRoomCodeError'));
    return;
  }
  myRoomCode = code;
  $('joinBtn').disabled = true;
  setJoinStatus('connecting', tr('connectingStatus'));

  ws = new WebSocket(wsUrl());

  ws.onopen = () => {
    send({ type: 'join', room: code });
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    handleMessage(msg);
  };

  ws.onclose = () => {
    setJoinStatus('error', tr('disconnectedStatus'));
    $('joinBtn').disabled = false;
  };

  ws.onerror = () => {
    setJoinStatus('error', tr('connectionError'));
  };
};

function handleMessage(msg) {
  if (msg.type === 'error') {
    toast(msg.message);
    if ($('joinBtn').disabled) $('joinBtn').disabled = false;
    return;
  }

  if (msg.type === 'joined') {
    mySlot = msg.slot;
    setJoinStatus('connecting', msg.roomSize === 2 ? tr('bothConnected') : tr('waitingOther'));
    return;
  }

  if (msg.type === 'peer-left') {
    toast(tr('peerDisconnected'));
    return;
  }

  if (msg.type === 'lobby') {
    setJoinStatus(msg.roomSize === 2 ? 'connected' : 'connecting',
      msg.roomSize === 2 ? tr('bothConnected') : tr('waitingOtherShort'));
    if (msg.roomSize === 2) {
      showScreen('lobbyScreen');
    }
    return;
  }

  if (msg.type === 'state') {
    latestState = msg.state;
    renderState(latestState);
    return;
  }
}

// ---------- Lobby: role pick ----------

$('pickDracula').onclick = () => {
  // whichever slot the clicking player is in becomes Dracula
  send({ type: 'choose-role', draculaIs: mySlot });
};
$('pickHelsing').onclick = () => {
  // clicking player becomes Van Helsing -> the OTHER slot becomes Dracula
  const otherSlot = mySlot === 'host' ? 'guest' : 'host';
  send({ type: 'choose-role', draculaIs: otherSlot });
};

// ---------- Trump setup ----------

function suitIconSpan(suit, sizeClass) {
  return `<svg class="inline-suit-icon ${sizeClass || ''}"><use href="#${SUIT_GLYPH_SPRITE[suit]}"></use></svg>`;
}

function renderTrumpList() {
  const list = $('trumpList');
  list.innerHTML = '';
  trumpDraft.forEach((suit, idx) => {
    const rank = idx + 1;
    const isTrump = idx === 3;
    const item = document.createElement('div');
    item.className = 'trump-item' + (isTrump ? ' is-trump' : '');
    item.innerHTML = `
      <div class="trump-rank">${rank}</div>
      <div class="suit-icon" style="color:var(--brass)">${suitIconSpan(suit)}</div>
      <div class="suit-name">${localizedSuitName(suit)}${isTrump ? tr('trumpLabel') : ''}</div>
      <div class="trump-moves">
        <button class="move-btn" data-dir="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button class="move-btn" data-dir="down" data-idx="${idx}" ${idx === 3 ? 'disabled' : ''}>↓</button>
      </div>
    `;
    list.appendChild(item);
  });

  list.querySelectorAll('.move-btn').forEach(btn => {
    btn.onclick = () => {
      const idx = parseInt(btn.dataset.idx, 10);
      const dir = btn.dataset.dir;
      const swapWith = dir === 'up' ? idx - 1 : idx + 1;
      if (swapWith < 0 || swapWith > 3) return;
      [trumpDraft[idx], trumpDraft[swapWith]] = [trumpDraft[swapWith], trumpDraft[idx]];
      renderTrumpList();
    };
  });
}

$('confirmTrumpBtn').onclick = () => {
  send({ type: 'set-trump', order: trumpDraft });
};

function renderTrumpScreen(state) {
  const myRole = state.myRole;
  if (myRole === 'dracula') {
    renderTrumpList();
    show('trumpList');
    show('confirmTrumpBtn');
    hide('trumpWaitNote');
    $('confirmTrumpBtn').disabled = false;
  } else {
    hide('trumpList');
    hide('confirmTrumpBtn');
    show('trumpWaitNote');
  }
}

// ---------- Main render ----------

function myGameRole(state) {
  return state.myRole; // 'dracula' or 'helsing'
}

function renderState(state) {
  // ---- Phase routing ----
  if (state.phase === 'trump-setup') {
    showScreen('trumpScreen');
    renderTrumpScreen(state);
    return;
  }

  if (state.phase === 'playing' || state.phase === 'round-resolve') {
    showScreen('gameScreen');
    renderGameScreen(state);
    return;
  }

  if (state.phase === 'game-over') {
    showScreen('gameOverScreen');
    renderGameOver(state);
    return;
  }

  // lobby or unknown -> still in lobby screen waiting for role pick
  if (state.phase === 'lobby') {
    showScreen('lobbyScreen');
  }
}

function renderGameScreen(state) {
  const myRole = myGameRole(state);
  const oppRole = myRole === 'dracula' ? 'helsing' : 'dracula';

  $('hpValue').textContent = state.draculaHP;
  $('roundValue').textContent = `${state.round} / ${state.maxRounds}`;
  $('deckCount').textContent = state.deckCount;
  $('discardCount').textContent = state.discardCount;

  $('myLabel').textContent = myRole === 'dracula' ? tr('youDashDracula') : tr('youDashHelsing');
  $('opponentLabel').textContent = oppRole === 'dracula' ? tr('oppDashDracula') : tr('oppDashHelsing');

  renderDistricts(state);
  renderRacks(state, myRole);
  renderTurnBanner(state, myRole);
  renderDrawnCardArea(state, myRole);
  renderActionButtons(state, myRole);
  renderLog(state);
  renderPendingModal(state, myRole);
  renderDeckTopReveal(state);
  renderDeckPiles(state);
  renderTrumpBadge(state);
}

// Track infection counts we've already rendered per district so we only
// trigger the flip animation on tokens that *just* became infected.
let lastInfectedCounts = null;

function renderDistricts(state) {
  const wrap = $('districtsList');
  const isFirstRender = lastInfectedCounts === null;
  if (isFirstRender) lastInfectedCounts = state.districts.map(() => 0);

  wrap.innerHTML = '';
  state.districts.forEach((d, i) => {
    const row = document.createElement('div');
    row.className = 'district';
    const prevInfected = lastInfectedCounts[i] || 0;

    let tokens = '';
    for (let h = 0; h < d.total; h++) {
      const infected = h < d.infected;
      const justFlipped = infected && h >= prevInfected && !isFirstRender;
      tokens += `
        <div class="human-token ${infected ? 'infected' : ''} ${justFlipped ? 'flip-now' : ''}">
          <div class="face face-alive"><svg><use href="#token-human"></use></svg></div>
          <div class="face face-infected"><svg><use href="#token-vampire"></use></svg></div>
        </div>`;
    }
    row.innerHTML = `
      <div class="district-name">${localizedDistrictName(d.name)}</div>
      <div class="district-humans">${tokens}</div>
      <div class="district-status">${d.infected}/${d.total}</div>
    `;
    wrap.appendChild(row);
    lastInfectedCounts[i] = d.infected;
  });

  // Trigger the flip transition on a delay so the browser registers the
  // starting state before animating (otherwise CSS transitions can't fire).
  requestAnimationFrame(() => {
    wrap.querySelectorAll('.human-token.flip-now').forEach(el => {
      el.classList.add('flipping');
    });
  });
}

function cardIsTrump(state, card) {
  if (!card || !state.trumpOrder || state.trumpOrder.length !== 4) return false;
  return state.trumpOrder[3] === card.suit;
}

function buildCardEl(card, state, opts) {
  opts = opts || {};
  const el = document.createElement('div');
  if (!card) {
    el.className = 'empty-lane';
    return el;
  }
  if (card.hidden) {
    el.className = 'card-back' + (opts.opponent ? ' opponent-card' : '');
    el.innerHTML = `<svg><use href="#${opts.opponent ? 'suit-bats' : 'suit-fangs'}"></use></svg>`;
    return el;
  }
  el.className = 'playing-card' + (cardIsTrump(state, card) ? ' trump-card' : '') + (opts.selectable ? ' selectable' : '') + (opts.selected ? ' selected' : '');
  el.setAttribute('data-suit', card.suit);
  el.innerHTML = `
    ${cardIsTrump(state, card) ? `<div class="ribbon">${tr('trumpLabel').replace(' — ', '')}</div>` : ''}
    <div class="pip top-left"><span class="pip-num">${card.value}</span><svg><use href="#${SUIT_GLYPH_SPRITE[card.suit]}"></use></svg></div>
    <div class="center-suit"><svg><use href="#${SUIT_GLYPH_SPRITE[card.suit]}"></use></svg></div>
    <div class="pip bottom-right"><span class="pip-num">${card.value}</span><svg><use href="#${SUIT_GLYPH_SPRITE[card.suit]}"></use></svg></div>
  `;
  return el;
}

function renderRacks(state, myRole) {
  const myRackWrap = $('myRack');
  const oppRackWrap = $('opponentRack');
  myRackWrap.innerHTML = '';
  oppRackWrap.innerHTML = '';

  const myCards = state.myRack;
  const oppCards = state.opponentRackHidden;
  const revealed = state.revealedOpponentCards || {};
  const knownByOpponent = new Set(state.myLanesKnownByOpponent || []);

  for (let i = 0; i < 5; i++) {
    // My rack lane — highlight if the OPPONENT currently knows this card
    const myLaneWrap = document.createElement('div');
    myLaneWrap.className = 'rack-lane';
    const myCardEl = buildCardEl(myCards[i], state, { selectable: false });
    if (knownByOpponent.has(i) && myCardEl.classList.contains('playing-card')) {
      myCardEl.classList.add('revealed-to-opponent');
      const badge = document.createElement('div');
      badge.className = 'reveal-badge opp';
      badge.textContent = '👁';
      myCardEl.appendChild(badge);
    }
    myLaneWrap.appendChild(myCardEl);
    myRackWrap.appendChild(myLaneWrap);

    // Opponent rack lane (hidden unless revealed via a power, tracked server-side per reveal events)
    const oppLaneWrap = document.createElement('div');
    oppLaneWrap.className = 'rack-lane';
    let oppCardData = oppCards[i];
    const iKnowThis = revealed[i] !== undefined;
    if (iKnowThis) oppCardData = revealed[i]; // a power revealed this specific card to us
    const oppCardEl = buildCardEl(oppCardData, state, { opponent: true });
    if (iKnowThis && oppCardEl.classList.contains('playing-card')) {
      oppCardEl.classList.add('revealed-to-me');
      const badge = document.createElement('div');
      badge.className = 'reveal-badge mine';
      badge.textContent = '👁';
      oppCardEl.appendChild(badge);
    }
    oppLaneWrap.appendChild(oppCardEl);
    oppRackWrap.appendChild(oppLaneWrap);
  }
}

function renderTurnBanner(state, myRole) {
  const banner = $('turnBanner');
  const isMyTurn = state.turn === myRole;
  banner.className = 'turn-banner ' + (isMyTurn ? 'my-turn' : 'their-turn');
  const roleName = state.turn === 'dracula' ? tr('draculaName') : tr('helsingName');
  if (isMyTurn) {
    banner.textContent = state.turnPhase === 'draw' ? tr('yourTurnDraw') : tr('yourTurnChoose');
  } else {
    banner.textContent = `${roleName}${tr('opponentTurn')}`;
  }
}

function renderDrawnCardArea(state, myRole) {
  const isMyTurn = state.turn === myRole;
  if (isMyTurn && state.turnPhase === 'choose' && state.drawnCard && !state.drawnCard.hidden) {
    show('drawnCardArea');
    $('drawnSlot').innerHTML = '';
    $('drawnSlot').appendChild(buildCardEl(state.drawnCard, state));
    $('drawnTitle').textContent = `${tr('youDrew')}${state.drawnCard.value} ${localizedSuitName(state.drawnCard.suit)}`;
    $('drawnDesc').textContent = tr('drawnHint');
  } else {
    hide('drawnCardArea');
  }
}

function renderActionButtons(state, myRole) {
  const isMyTurn = state.turn === myRole;
  const hasPending = !!state.pendingPower;

  if (!isMyTurn || hasPending) {
    $('mainActionRow').querySelectorAll('button').forEach(b => b.disabled = true);
    hide('discardActionRow');
    clearRackSelectability();
    setDeckTappable(false);
    return;
  }

  if (state.turnPhase === 'draw') {
    show('mainActionRow');
    hide('discardActionRow');
    $('endRoundBtn').disabled = state.discardCount < state.minDiscardsToEndRound;
    clearRackSelectability();
    setDeckTappable(true);
  } else if (state.turnPhase === 'choose') {
    hide('mainActionRow');
    show('discardActionRow');
    $('discardBtn').disabled = false;
    enableRackSwapSelection();
    setDeckTappable(false);
  }
}

function setDeckTappable(tappable) {
  const pile = $('deckPile');
  if (tappable) {
    pile.classList.add('tappable');
    pile.onclick = () => send({ type: 'draw-card' });
  } else {
    pile.classList.remove('tappable');
    pile.onclick = null;
  }
}

function clearRackSelectability() {
  $('myRack').querySelectorAll('.rack-lane').forEach(lane => {
    lane.onclick = null;
    lane.style.cursor = '';
  });
}

function enableRackSwapSelection() {
  const lanes = $('myRack').querySelectorAll('.rack-lane');
  lanes.forEach((lane, idx) => {
    lane.style.cursor = 'pointer';
    lane.onclick = () => {
      send({ type: 'swap-into-rack', laneIndex: idx });
    };
  });
}

$('discardBtn').onclick = () => send({ type: 'discard-drawn' });
$('endRoundBtn').onclick = () => send({ type: 'call-end-round' });

// ---------- Deck & discard pile visuals ----------

function renderDeckPiles(state) {
  const deckPile = $('deckPile');
  const discardPile = $('discardPileEl');

  deckPile.classList.toggle('empty', state.deckCount === 0);
  deckPile.innerHTML = '';
  // Show the real top card only when this player has an active deck-top peek;
  // otherwise show a card back.
  if (state.deckTopRevealed) {
    const el = buildCardEl(state.deckTopRevealed, state);
    el.classList.add('top-card');
    deckPile.appendChild(el);
  } else if (state.deckCount > 0) {
    const back = document.createElement('div');
    back.className = 'card-back top-card';
    back.innerHTML = `<svg><use href="#suit-bats"></use></svg>`;
    deckPile.appendChild(back);
  }

  discardPile.innerHTML = '';
  if (state.discardTop) {
    const el = buildCardEl(state.discardTop, state);
    el.classList.add('top-card');
    discardPile.appendChild(el);
  }
}

// ---------- Trump badge ----------

function renderTrumpBadge(state) {
  if (!state.trumpOrder || state.trumpOrder.length !== 4) return;
  const trumpSuit = state.trumpOrder[3];
  $('trumpBadgeIcon').innerHTML = `<use href="#${SUIT_GLYPH_SPRITE[trumpSuit]}"></use>`;
  $('trumpBadge').title = `${tr('setTrump')}: ${localizedSuitName(trumpSuit)}`;
}

// ---------- Event log ----------

let logVisible = false;
$('logToggle').onclick = () => {
  logVisible = !logVisible;
  if (logVisible) { show('logPanel'); $('logToggle').textContent = tr('hideLog'); }
  else { hide('logPanel'); $('logToggle').textContent = tr('showLog'); }
};

function renderLog(state) {
  const panel = $('logPanel');
  panel.innerHTML = '';
  state.log.slice().reverse().forEach(entry => {
    const d = document.createElement('div');
    d.textContent = entry.message;
    panel.appendChild(d);
  });
}

// ---------- Deck top reveal popup ----------

let lastShownDeckTopCardId = null;

function renderDeckTopReveal(state) {
  if (state.deckTopRevealed && state.deckTopRevealed.id !== lastShownDeckTopCardId) {
    lastShownDeckTopCardId = state.deckTopRevealed.id;
    const card = state.deckTopRevealed;
    toast(`${tr('peekedDeckTop')}${card.value} ${localizedSuitName(card.suit)}`);
  }
  if (!state.deckTopRevealed) {
    lastShownDeckTopCardId = null;
  }
}

// ---------- Pending power modal ----------

function powerInfo(power) {
  const map = {
    'reveal-own': { titleKey: 'powerRevealOwnTitle', descKey: 'powerRevealOwnDesc' },
    'reveal-opponent': { titleKey: 'powerRevealOppTitle', descKey: 'powerRevealOppDesc' },
    'swap-own': { titleKey: 'powerSwapOwnTitle', descKey: 'powerSwapOwnDesc' },
    'swap-with-opponent': { titleKey: 'powerSwapOppTitle', descKey: 'powerSwapOppDesc' },
    'reorder-trump': { titleKey: 'powerReorderTitle', descKey: 'powerReorderDesc' },
  };
  const entry = map[power];
  return { title: tr(entry.titleKey), desc: tr(entry.descKey) };
}

function miniCardLabel(card) {
  if (!card) return '—';
  return `${card.value} ${suitIconSpan(card.suit)}`;
}

let swapOwnFirstPick = null;

function renderPendingModal(state, myRole) {
  const pending = state.pendingPower;
  if (!pending || pending.role !== myRole) {
    hide('modalOverlay');
    swapOwnFirstPick = null;
    return;
  }

  show('modalOverlay');
  const box = $('modalBox');
  const info = powerInfo(pending.power);

  if (pending.power === 'reorder-trump') {
    box.innerHTML = `
      <div class="modal-title">${info.title}</div>
      <div class="modal-desc">${info.desc}</div>
      <div class="trump-list" id="modalTrumpList"></div>
      <button class="btn btn-blood" id="modalTrumpConfirm" style="margin-top:8px;">${tr('confirmNewTrump')}</button>
    `;
    renderModalTrumpList();
    $('modalTrumpConfirm').onclick = () => {
      send({ type: 'resolve-reorder-trump', order: trumpDraft });
    };
    return;
  }

  if (pending.power === 'swap-own') {
    box.innerHTML = `
      <div class="modal-title">${info.title}</div>
      <div class="modal-desc">${info.desc}</div>
      <div class="modal-grid" id="modalLaneGrid"></div>
    `;
    const grid = $('modalLaneGrid');
    state.myRack.forEach((card, idx) => {
      const btn = document.createElement('div');
      btn.className = 'modal-lane-btn' + (swapOwnFirstPick === idx ? ' selected' : '');
      btn.innerHTML = `<div class="dname">${localizedDistrictName(state.districtNames[idx])}</div><div style="font-size:1.1rem;">${miniCardLabel(card)}</div>`;
      btn.onclick = () => {
        if (swapOwnFirstPick === null) {
          swapOwnFirstPick = idx;
          renderPendingModal(state, myRole);
        } else if (swapOwnFirstPick === idx) {
          swapOwnFirstPick = null;
          renderPendingModal(state, myRole);
        } else {
          send({ type: 'resolve-swap-own', laneA: swapOwnFirstPick, laneB: idx });
          swapOwnFirstPick = null;
        }
      };
      grid.appendChild(btn);
    });
    return;
  }

  // reveal-own, reveal-opponent, swap-with-opponent: single lane pick
  box.innerHTML = `
    <div class="modal-title">${info.title}</div>
    <div class="modal-desc">${info.desc}</div>
    <div class="modal-grid" id="modalLaneGrid"></div>
  `;
  const grid = $('modalLaneGrid');

  // Lanes already known to the relevant viewer can't be re-targeted (matches server-side guard).
  const knownByOpponent = new Set(state.myLanesKnownByOpponent || []);
  const knownByMe = new Set(Object.keys(state.revealedOpponentCards || {}).map(Number));

  state.districtNames.forEach((name, idx) => {
    const btn = document.createElement('div');
    let disabled = false;
    let cardLabel;

    if (pending.power === 'reveal-own') {
      disabled = knownByOpponent.has(idx);
      cardLabel = miniCardLabel(state.myRack[idx]);
    } else if (pending.power === 'reveal-opponent') {
      disabled = knownByMe.has(idx);
      cardLabel = '🂠';
    } else {
      // swap-with-opponent: no restriction
      cardLabel = miniCardLabel(state.myRack[idx]);
    }

    btn.className = 'modal-lane-btn' + (disabled ? ' disabled' : '');
    btn.innerHTML = `<div class="dname">${localizedDistrictName(name)}</div><div style="font-size:1.1rem;">${cardLabel}</div>${disabled ? '<div style="font-size:0.55rem; color:var(--brass-dim); margin-top:2px;">👁</div>' : ''}`;
    if (!disabled) {
      btn.onclick = () => {
        if (pending.power === 'reveal-own') send({ type: 'resolve-reveal-own', laneIndex: idx });
        else if (pending.power === 'reveal-opponent') send({ type: 'resolve-reveal-opponent', laneIndex: idx });
        else if (pending.power === 'swap-with-opponent') send({ type: 'resolve-swap-opponent', laneIndex: idx });
      };
    }
    grid.appendChild(btn);
  });
}

function renderModalTrumpList() {
  const list = $('modalTrumpList');
  list.innerHTML = '';
  trumpDraft.forEach((suit, idx) => {
    const rank = idx + 1;
    const isTrump = idx === 3;
    const item = document.createElement('div');
    item.className = 'trump-item' + (isTrump ? ' is-trump' : '');
    item.innerHTML = `
      <div class="trump-rank">${rank}</div>
      <div class="suit-icon" style="color:var(--brass)">${suitIconSpan(suit)}</div>
      <div class="suit-name">${localizedSuitName(suit)}${isTrump ? tr('trumpLabel') : ''}</div>
      <div class="trump-moves">
        <button class="move-btn" data-dir="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button class="move-btn" data-dir="down" data-idx="${idx}" ${idx === 3 ? 'disabled' : ''}>↓</button>
      </div>
    `;
    list.appendChild(item);
  });
  list.querySelectorAll('.move-btn').forEach(btn => {
    btn.onclick = () => {
      const idx = parseInt(btn.dataset.idx, 10);
      const dir = btn.dataset.dir;
      const swapWith = dir === 'up' ? idx - 1 : idx + 1;
      if (swapWith < 0 || swapWith > 3) return;
      [trumpDraft[idx], trumpDraft[swapWith]] = [trumpDraft[swapWith], trumpDraft[idx]];
      renderModalTrumpList();
    };
  });
}

// ---------- Game over ----------

function renderGameOver(state) {
  const iWon = state.winner === state.myRole;
  $('gameOverIcon').textContent = state.winner === 'dracula' ? '🦇' : '🗡';
  $('gameOverTitle').textContent = (state.winner === 'dracula' ? tr('draculaWins') : tr('helsingWins')) + (iWon ? tr('victorySuffix') : tr('defeatSuffix'));
  $('gameOverReason').textContent = state.winReason || '';
}

$('rematchBtn').onclick = () => {
  send({ type: 'new-game' });
};

// ---------- Card power reference panel ----------

function renderCardPowerReference() {
  const list = $('refList');
  list.innerHTML = '';
  for (let value = 1; value <= 8; value++) {
    const item = document.createElement('div');
    item.className = 'ref-item';
    item.innerHTML = `
      <div class="ref-num">${value}</div>
      <div class="ref-desc">${tr(POWER_STRING_KEY[value])}</div>
    `;
    list.appendChild(item);
  }
}

$('refToggleBtn').onclick = () => { renderCardPowerReference(); show('refOverlay'); };
$('refCloseBtn').onclick = () => hide('refOverlay');
$('refOverlay').onclick = (e) => { if (e.target.id === 'refOverlay') hide('refOverlay'); };

// ---------- Rules panel ----------

function renderRulesPanel() {
  const list = $('rulesList');
  const sections = [
    ['rulesGoalTitle', [tr('rulesGoalDracula'), tr('rulesGoalHelsing')]],
    ['rulesTurnTitle', [tr('rulesTurnText')]],
    ['rulesRoundEndTitle', [tr('rulesRoundEndText')]],
    ['rulesResolveTitle', [tr('rulesResolveText')]],
    ['rulesRevealTitle', [tr('rulesRevealText')]],
  ];
  list.innerHTML = sections.map(([titleKey, paragraphs]) => `
    <div style="margin-bottom:16px;">
      <div style="font-size:0.8rem; color:var(--brass); letter-spacing:0.5px; margin-bottom:6px; text-transform:uppercase;">${tr(titleKey)}</div>
      ${paragraphs.map(p => `<div style="font-size:0.78rem; color:var(--parchment-dim); line-height:1.55; margin-bottom:6px;">${p}</div>`).join('')}
    </div>
  `).join('');
}

$('rulesToggleBtn').onclick = () => { renderRulesPanel(); show('rulesOverlay'); };
$('rulesCloseBtn').onclick = () => hide('rulesOverlay');
$('rulesOverlay').onclick = (e) => { if (e.target.id === 'rulesOverlay') hide('rulesOverlay'); };
