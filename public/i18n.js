// i18n.js — Dracula vs Van Helsing
// All user-facing strings in Thai and English. Language is chosen once
// at the start screen and stored for the session (no mid-game switch).

const I18N = {
  en: {
    gameTitle: 'Dracula vs Van Helsing',
    settingPlace: 'Whitby, 1897',
    tagline: 'A Duel of Cards',

    // Language select
    chooseLanguage: 'Choose Your Language',
    languageNote: 'You can\'t change this once the game begins.',

    // Join screen
    joinPanelLabel: 'Enter the Same Room Code on Both Phones',
    roomPlaceholder: 'ROOM CODE',
    enterRoom: 'Enter the Room',
    joinSlowNote: 'First time may take 30–50 seconds while the server wakes up.',
    idleStatus: 'Idle',
    connectingStatus: 'Connecting to server…',
    bothConnected: 'Both phones connected!',
    waitingOther: 'Joined. Waiting for the other phone…',
    waitingOtherShort: 'Waiting for the other phone…',
    disconnectedStatus: 'Disconnected from server',
    connectionError: 'Connection error — check your link and try again',
    enterRoomCodeError: 'Enter a room code (3+ characters)',
    peerDisconnected: '⚠️ The other phone disconnected. Waiting for them to rejoin the same room…',

    // Lobby / role pick
    bothConnectedEyebrow: 'Both Phones Connected',
    chooseSide: 'Choose Your Side',
    oneWillHunt: 'One Will Hunt',
    draculaName: 'Dracula',
    draculaDesc: 'Turn the people of Whitby. Survive five rounds.',
    helsingName: 'Van Helsing',
    helsingDesc: 'Hunt the Count. Drain his life to zero.',
    lobbyNote: 'Either player picks a side — the other is assigned automatically.',

    // Trump setup
    round1Setup: 'Round 1 Setup',
    setTrump: 'Set the Trump Suit',
    rankSuits: 'Rank the Four Suits',
    trumpHint: 'Top suit is trump — it beats every other suit, regardless of number.',
    confirmTrump: 'Confirm Trump Order',
    waitingForTrump: 'Waiting for your opponent to set the trump order…',
    trumpLabel: ' — Trump',

    // Suits
    suitBats: 'Bats',
    suitFangs: 'Fangs',
    suitRoses: 'Roses',
    suitMist: 'Mist',

    // Main game
    draculaHP: 'Dracula HP',
    roundLabel: 'Round',
    cityOfWhitby: 'The City of Whitby',
    yourTurnDraw: 'Your turn — draw a card',
    yourTurnChoose: 'Your turn — choose what to do with the drawn card',
    opponentTurn: "'s turn…",
    you: 'You',
    opponent: 'Opponent',
    youDashDracula: 'You — Dracula',
    youDashHelsing: 'You — Van Helsing',
    oppDashDracula: 'Opponent — Dracula',
    oppDashHelsing: 'Opponent — Van Helsing',
    youDrew: 'You drew: ',
    drawnHint: 'Discard it to trigger its power, or tap a card in your rack below to swap it in (the replaced card\'s power triggers instead).',
    drawCard: 'Draw Card',
    endRound: 'End Round',
    discardIt: 'Discard It',
    showLog: 'Show event log ▾',
    hideLog: 'Hide event log ▴',
    notConnected: 'Not connected — try rejoining the room.',
    drawPileLabel: 'Draw Pile',
    discardPileLabel: 'Discard',
    tapDeckToDraw: 'Tap the deck to draw a card',

    // Rules panel
    rulesTitle: 'How to Play',
    rulesGoalTitle: 'The Goal',
    rulesGoalDracula: 'Dracula wins by turning all 4 people in any one district into vampires, or by surviving all 5 rounds.',
    rulesGoalHelsing: 'Van Helsing wins by reducing Dracula\'s HP to 0.',
    rulesTurnTitle: 'Your Turn',
    rulesTurnText: 'Draw a card, then either discard it (using its power), or swap it into one of your 5 rack lanes — the card you replace gets discarded and its power triggers instead.',
    rulesRoundEndTitle: 'Ending a Round',
    rulesRoundEndText: 'Once at least 6 cards have been discarded, a player may end the round instead of drawing. The opponent gets exactly one final turn, then the round resolves.',
    rulesResolveTitle: 'Resolving a Round',
    rulesResolveText: 'Each of the 5 rack lanes is compared between both players. Trump suit beats any non-trump card regardless of number. Otherwise, the higher number wins. If Dracula wins a lane, a person in that district turns into a vampire. If Van Helsing wins, Dracula loses 1 HP.',
    rulesRevealTitle: 'About Revealed Cards',
    rulesRevealText: 'Once a card is revealed (by power 1 or 3), that information stays valid until the card in that lane changes — you can\'t use a reveal power on the same already-known lane again.',

    // Card power reference panel
    cardPowers: 'Card Powers',
    power1: 'Reveal one of your own cards to your opponent',
    power2: 'Peek at the top card of the deck',
    power3: "Peek at one of your opponent's cards",
    power4: 'Swap two of your own cards',
    power5: 'Take another turn',
    power6: "Swap your card with your opponent's in the same lane",
    power7: 'Reorder the trump suits',
    power8: 'End the round immediately (needs 6+ cards discarded)',

    // Pending power modal
    powerRevealOwnTitle: 'Reveal Your Card',
    powerRevealOwnDesc: 'Tap one of your own rack cards to reveal it to your opponent.',
    powerRevealOppTitle: "Peek at Their Card",
    powerRevealOppDesc: "Tap a lane to secretly view the opponent's card there.",
    powerSwapOwnTitle: 'Swap Two of Your Cards',
    powerSwapOwnDesc: 'Tap two of your own rack cards to swap their positions.',
    powerSwapOppTitle: 'Swap With Opponent',
    powerSwapOppDesc: "Tap a lane — your card and the opponent's card in that lane will trade places.",
    powerReorderTitle: 'Reorder the Trump Suits',
    powerReorderDesc: 'Set a new trump ranking for the rest of the game.',
    confirmNewTrump: 'Confirm New Trump Order',

    // Toasts / misc
    peekedDeckTop: 'You peeked at the top of the deck: ',

    // Game over
    draculaWins: 'Dracula Wins',
    helsingWins: 'Van Helsing Wins',
    victorySuffix: ' — Victory!',
    defeatSuffix: ' — Defeat',
    playAgain: 'Play Again',

    // Districts
    districtDocks: 'Docks',
    districtOldTown: 'Old Town',
    districtCathedral: 'Cathedral Square',
    districtManor: 'Whitby Manor',
    districtAsylum: 'The Asylum',
  },

  th: {
    gameTitle: 'แดร็กคูล่า ปะทะ แวน เฮลซิง',
    settingPlace: 'วิตบี้ ปี 1897',
    tagline: 'ศึกไพ่แห่งรัตติกาล',

    chooseLanguage: 'เลือกภาษาของคุณ',
    languageNote: 'ไม่สามารถเปลี่ยนได้หลังเริ่มเกม',

    joinPanelLabel: 'ใส่รหัสห้องเดียวกันทั้งสองเครื่อง',
    roomPlaceholder: 'รหัสห้อง',
    enterRoom: 'เข้าสู่ห้อง',
    joinSlowNote: 'ครั้งแรกอาจใช้เวลา 30–50 วินาทีระหว่างเซิร์ฟเวอร์เริ่มทำงาน',
    idleStatus: 'ว่าง',
    connectingStatus: 'กำลังเชื่อมต่อเซิร์ฟเวอร์…',
    bothConnected: 'ทั้งสองเครื่องเชื่อมต่อแล้ว!',
    waitingOther: 'เข้าร่วมแล้ว กำลังรออีกเครื่อง…',
    waitingOtherShort: 'กำลังรออีกเครื่อง…',
    disconnectedStatus: 'การเชื่อมต่อกับเซิร์ฟเวอร์ขาดหาย',
    connectionError: 'เชื่อมต่อผิดพลาด — ตรวจสอบลิงก์แล้วลองใหม่',
    enterRoomCodeError: 'กรุณาใส่รหัสห้อง (3 ตัวอักษรขึ้นไป)',
    peerDisconnected: '⚠️ อีกเครื่องหลุดการเชื่อมต่อ กำลังรอให้กลับเข้าห้องเดิม…',

    bothConnectedEyebrow: 'ทั้งสองเครื่องเชื่อมต่อแล้ว',
    chooseSide: 'เลือกฝ่ายของคุณ',
    oneWillHunt: 'หนึ่งคือนักล่า หนึ่งคือเหยื่อ',
    draculaName: 'แดร็กคูล่า',
    draculaDesc: 'เปลี่ยนชาววิตบี้ให้เป็นพวกพ้อง อยู่รอดให้ครบห้ารอบ',
    helsingName: 'แวน เฮลซิง',
    helsingDesc: 'ล่าท่านเคานต์ ลดพลังชีวิตเขาให้เหลือศูนย์',
    lobbyNote: 'ใครเลือกก่อนก็ได้ — อีกฝ่ายจะถูกกำหนดให้อัตโนมัติ',

    round1Setup: 'ตั้งค่ารอบที่ 1',
    setTrump: 'กำหนดชุดไพ่ตัดสิน (Trump)',
    rankSuits: 'จัดอันดับทั้งสี่ชุดไพ่',
    trumpHint: 'ชุดไพ่อันดับบนสุดคือ Trump — ชนะทุกชุดไพ่อื่นไม่ว่าตัวเลขจะเท่าไหร่',
    confirmTrump: 'ยืนยันลำดับ Trump',
    waitingForTrump: 'กำลังรอคู่ต่อสู้กำหนดลำดับ Trump…',
    trumpLabel: ' — ไพ่เอก',

    suitBats: 'ค้างคาว',
    suitFangs: 'เขี้ยว',
    suitRoses: 'กุหลาบ',
    suitMist: 'หมอก',

    draculaHP: 'พลังชีวิตแดร็กคูล่า',
    roundLabel: 'รอบที่',
    cityOfWhitby: 'เมืองวิตบี้',
    yourTurnDraw: 'ตาคุณ — จั่วไพ่',
    yourTurnChoose: 'ตาคุณ — เลือกว่าจะทำอะไรกับไพ่ที่จั่ว',
    opponentTurn: 'กำลังเล่น…',
    you: 'คุณ',
    opponent: 'คู่ต่อสู้',
    youDashDracula: 'คุณ — แดร็กคูล่า',
    youDashHelsing: 'คุณ — แวน เฮลซิง',
    oppDashDracula: 'คู่ต่อสู้ — แดร็กคูล่า',
    oppDashHelsing: 'คู่ต่อสู้ — แวน เฮลซิง',
    youDrew: 'คุณจั่วได้: ',
    drawnHint: 'ทิ้งไพ่เพื่อใช้พลังของมัน หรือแตะไพ่ในแร็คด้านล่างเพื่อสลับเข้าไป (พลังของไพ่ที่ถูกทิ้งจะทำงานแทน)',
    drawCard: 'จั่วไพ่',
    endRound: 'จบรอบ',
    discardIt: 'ทิ้งไพ่นี้',
    showLog: 'แสดงประวัติเหตุการณ์ ▾',
    hideLog: 'ซ่อนประวัติเหตุการณ์ ▴',
    notConnected: 'ไม่ได้เชื่อมต่อ — ลองเข้าห้องใหม่อีกครั้ง',
    drawPileLabel: 'กองจั่ว',
    discardPileLabel: 'กองทิ้ง',
    tapDeckToDraw: 'แตะกองไพ่เพื่อจั่ว',

    rulesTitle: 'วิธีเล่น',
    rulesGoalTitle: 'เป้าหมาย',
    rulesGoalDracula: 'แดร็กคูล่าชนะถ้าเปลี่ยนมนุษย์ครบ 4 คนในเขตใดเขตหนึ่ง หรืออยู่รอดจนจบรอบที่ 5',
    rulesGoalHelsing: 'แวน เฮลซิงชนะถ้าลดพลังชีวิตแดร็กคูล่าให้เหลือ 0',
    rulesTurnTitle: 'ตาของคุณ',
    rulesTurnText: 'จั่วไพ่หนึ่งใบ จากนั้นเลือกทิ้งไพ่นั้น (ใช้พลังของมัน) หรือสลับเข้าไปในแร็ค 1 ใน 5 ช่อง — ไพ่ที่ถูกแทนที่จะถูกทิ้งและใช้พลังของมันแทน',
    rulesRoundEndTitle: 'การจบรอบ',
    rulesRoundEndText: 'เมื่อมีไพ่ถูกทิ้งอย่างน้อย 6 ใบแล้ว ผู้เล่นสามารถเลือกจบรอบแทนการจั่วไพ่ คู่ต่อสู้จะได้เล่นอีกหนึ่งตาสุดท้าย จากนั้นรอบจะถูกตัดสิน',
    rulesResolveTitle: 'การตัดสินรอบ',
    rulesResolveText: 'เปรียบเทียบไพ่ทั้ง 5 ช่องของทั้งสองฝ่าย ไพ่ชุด Trump ชนะไพ่ชุดอื่นเสมอไม่ว่าตัวเลขจะเท่าไหร่ นอกจากนั้นตัวเลขสูงกว่าชนะ ถ้าแดร็กคูล่าชนะเขตนั้น มนุษย์หนึ่งคนในเขตจะกลายเป็นแวมไพร์ ถ้าแวน เฮลซิงชนะ แดร็กคูล่าเสียพลังชีวิต 1 หน่วย',
    rulesRevealTitle: 'เกี่ยวกับการ์ดที่ถูกเผย',
    rulesRevealText: 'เมื่อการ์ดถูกเผยแล้ว (จากพลังเลข 1 หรือ 3) ข้อมูลนั้นจะยังถูกต้องจนกว่าการ์ดในช่องนั้นจะเปลี่ยน — ไม่สามารถใช้พลังเผยซ้ำกับช่องที่รู้แล้วได้',

    cardPowers: 'พลังของไพ่แต่ละเลข',
    power1: 'เผยไพ่ของตัวเองหนึ่งใบให้คู่ต่อสู้เห็น',
    power2: 'แอบดูไพ่บนสุดของกอง',
    power3: 'แอบดูไพ่ของคู่ต่อสู้หนึ่งใบ',
    power4: 'สลับไพ่ของตัวเองสองใบ',
    power5: 'เล่นซ้ำอีกตา',
    power6: 'สลับไพ่กับคู่ต่อสู้ในเขตเดียวกัน',
    power7: 'จัดลำดับ Trump ใหม่',
    power8: 'จบรอบทันที (ต้องมีไพ่ทิ้งแล้ว 6 ใบขึ้นไป)',

    powerRevealOwnTitle: 'เผยไพ่ของคุณ',
    powerRevealOwnDesc: 'แตะไพ่ของคุณหนึ่งใบเพื่อเผยให้คู่ต่อสู้เห็น',
    powerRevealOppTitle: 'แอบดูไพ่คู่ต่อสู้',
    powerRevealOppDesc: 'แตะเขตที่ต้องการเพื่อแอบดูไพ่ของคู่ต่อสู้ในเขตนั้น',
    powerSwapOwnTitle: 'สลับไพ่ของคุณสองใบ',
    powerSwapOwnDesc: 'แตะไพ่ของคุณสองใบเพื่อสลับตำแหน่งกัน',
    powerSwapOppTitle: 'สลับไพ่กับคู่ต่อสู้',
    powerSwapOppDesc: 'แตะเขตที่ต้องการ — ไพ่ของคุณกับคู่ต่อสู้ในเขตนั้นจะสลับกัน',
    powerReorderTitle: 'จัดลำดับ Trump ใหม่',
    powerReorderDesc: 'กำหนดลำดับ Trump ใหม่สำหรับช่วงที่เหลือของเกม',
    confirmNewTrump: 'ยืนยันลำดับ Trump ใหม่',

    peekedDeckTop: 'คุณแอบดูไพ่บนสุดของกอง: ',

    draculaWins: 'แดร็กคูล่าชนะ',
    helsingWins: 'แวน เฮลซิงชนะ',
    victorySuffix: ' — ชัยชนะ!',
    defeatSuffix: ' — พ่ายแพ้',
    playAgain: 'เล่นอีกครั้ง',

    districtDocks: 'ท่าเรือ',
    districtOldTown: 'เมืองเก่า',
    districtCathedral: 'จัตุรัสมหาวิหาร',
    districtManor: 'คฤหาสน์วิตบี้',
    districtAsylum: 'โรงพยาบาลบ้า',
  }
};

// Card value -> power id, used to look up the right power-N string key
const POWER_STRING_KEY = {
  1: 'power1', 2: 'power2', 3: 'power3', 4: 'power4',
  5: 'power5', 6: 'power6', 7: 'power7', 8: 'power8',
};

// District name (English, as sent by the server/engine) -> translation key.
// The server always sends English district names; the client maps them
// to the localized label for display.
const DISTRICT_KEY_BY_NAME = {
  'Docks': 'districtDocks',
  'Old Town': 'districtOldTown',
  'Cathedral Square': 'districtCathedral',
  'Whitby Manor': 'districtManor',
  'The Asylum': 'districtAsylum',
};

const SUIT_KEY = { bats: 'suitBats', fangs: 'suitFangs', roses: 'suitRoses', mist: 'suitMist' };

function t(lang, key) {
  const dict = I18N[lang] || I18N.en;
  return dict[key] !== undefined ? dict[key] : (I18N.en[key] !== undefined ? I18N.en[key] : key);
}
