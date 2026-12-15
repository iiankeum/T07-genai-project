// 부품 전문가 채팅(껍데기 화면): 차량 확인 → 묻기 → 부품 카드 · 도면 위 자리 표시.
// 찾는 일은 전부 바깥 서비스가 한다. 화면은 서버(/api/assistant/parts/…)가 넘겨준 답만 그린다.
// 차량번호 · 소유자 성함 · 차대번호 · 답 · 도면은 브라우저 저장소에 넣지 않는다.

const VIN_IN = /(?<![A-Za-z0-9])[A-HJ-NPR-Za-hj-npr-z0-9]{17}(?![A-Za-z0-9])/;
const START_TRIES = 8; // 차 확인이 줄을 서 있으면 서버가 「기다림」으로 답한다 — 이만큼 다시 묻는다
const PLATE_TRIES = 4;
const PLATE_RE = /^(?:[가-힣]{2})?\d{2,3}[가-힣]\d{4}$/;
const OWNER_RE = /^[\p{L} ]{1,20}$/u;
const VEHICLE_HINT = '차대번호 17자리나 차량번호(예: 12가3456)를 넣어 주세요.';
const PLATE_DOWN = '지금은 차량번호로 찾을 수 없습니다. 차대번호를 넣어 주세요.';
const PLATE_LIMIT = '오늘 차량번호 조회를 다 썼습니다. 차대번호를 넣어 주세요.';

/** 입력이 차를 정하는 글(차대번호 또는 차량번호만)인가 — 이때는 골라 둔 보기를 앞에 붙이지 않는다. */
export function isVehicleInput(text) {
  const t = String(text || '').trim();
  return Boolean(findVin(t)) || PLATE_RE.test(t.replace(/[\s-]/g, ''));
}

/** 글에서 차대번호(17자리)를 찾는다. 없으면 null. */
export function findVin(text) {
  const found = String(text || '').match(VIN_IN);
  return found ? found[0].toUpperCase() : null;
}
/** 화면에 다시 보여 줄 때는 가운데를 가린다(화면 공유 · 녹화에 그대로 남지 않게). */
export function maskVin(vin) {
  return vin.slice(0, 3) + '******' + vin.slice(9);
}
/** 차대번호를 뺀 나머지 말(같이 적은 질문). 번호만 적었으면 ''. */
export function questionWithoutVin(text) {
  const rest = String(text || '').replace(VIN_IN, ' ').replace(/차대\s*번호\s*(는|가|은|:)?/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(입니다|이에요|예요|이요|요|이야|임)?[.,:;!?~\s]*$/.test(rest)) return ''; // 「…입니다.」처럼 번호만 알려 준 말
  return rest.replace(/[.,:;!?~\s]/g, '').length >= 2 ? rest : '';
}

/** 골라 둔 보기와 입력칸의 글을 한 번에 보낼 말로 — 고른 것이 앞, 적은 글이 뒤. 둘 다 없으면 ''. */
export function promptWithPicked(picked, text) {
  const chosen = (Array.isArray(picked) ? picked : []).map((x) => String(x || '').trim()).filter(Boolean);
  return [chosen.join(', '), String(text || '').trim()].filter(Boolean).join(' ');
}

/** 답에서 손님에게 묻는 문장만 뽑는다(질문 카드의 제목). 묻는 문장이 없으면 ''. */
export function questionIn(text) {
  const lines = String(text || '').split(/\n+|(?<=[.!?])\s+/).map((x) => x.replace(/^[\s\-•*\d.)]+/, '').replace(/\*\*/g, '').trim());
  const asked = lines.filter((x) => x.endsWith('?') && x.length >= 4);
  const last = asked[asked.length - 1] || '';
  return last.length <= 120 ? last : '';
}

export function createPartsExpert({ api, notify, element, button, redraw }) {
  let room = null;      // { sid, car, callId } — 화면을 옮겨도 같은 차로 이어 묻는다(callId: 차를 확인한 통화)
  let vehicleLookup = null; // 진행 중인 차량 확인은 시작한 대화에 묶는다.
  let followUp = null;  // 마지막 답의 보기 단추 · 이어 찾을 부품 { choices, multi, next, picked }
  const images = new Set();
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  window.addEventListener('pagehide', () => {
    for (const url of images) URL.revokeObjectURL(url);
    images.clear();
  });

  async function openRoom(input) {
    for (let i = 0; i < START_TRIES; i++) {
      const started = await api.post('/api/assistant/parts/start', input);
      if (started.state === 'ready') return { sid: started.sid, car: started.car };
      await sleep(1500);
    }
    throw new Error('차를 확인하는 데 시간이 걸리고 있습니다. 잠시 뒤 차대번호를 다시 넣어 주세요.');
  }

  /** 한 차례 묻고 답을 기다린다. 기다리는 동안 저쪽이 지금 하는 일을 한 줄로 보여 준다. */
  async function ask(c, sid, payload) {
    let done = false;
    void (async () => {
      while (!done) {
        await sleep(2500);
        if (done) return;
        try {
          const { steps } = await api.get('/api/assistant/parts/progress', { sid });
          const last = steps[steps.length - 1];
          if (last && !done) { c.busyText = last; redraw(c); }
        } catch { /* 진행 표시는 없어도 된다 */ }
      }
    })();
    try {
      return await api.post('/api/assistant/parts/send', { sid, ...payload });
    } finally {
      done = true;
    }
  }

  function acceptRoom(c, started, question) {
    room = { ...started, callId: c.callId || null };
    c.partsCarNoted = room.sid;
    c.partsWaiting = '';
    c.messages.push({ text: (room.car ? room.car + ' 차량을 확인했습니다.' : '차를 확인했습니다.') + (question ? '' : ' 어떤 부품을 찾을까요?') });
    c.busyText = '';
    redraw(c);
  }

  async function answerQuestion(c, question, auto = false) {
    const askedRoom = room;
    noteOtherCallCar(c);
    try {
      const answer = await ask(c, askedRoom.sid, auto ? { auto: true } : { message: question, callId: c.callId });
      const notes = [
        answer.handoff && '이 건은 부품 담당자의 확인이 필요합니다.',
        answer.fluids.length && '오일류(' + answer.fluids.join(', ') + ')는 차량 설명서 기준 규격으로 따로 확인해 주세요.',
      ].filter(Boolean);
      c.messages.push({ text: [answer.message, ...notes].join('\n'), partsAnswer: { sid: askedRoom.sid, parts: answer.parts } });
      if (room === askedRoom) {
        followUp = { choices: answer.choices, multi: answer.multi && answer.choices.length > 1, next: answer.next, picked: [], question: questionIn(answer.message), fresh: true };
      }
    } catch (error) {
      if (error?.code === 'parts_room_gone' && room === askedRoom) room = null;
      c.messages.push({ text: error?.message || '부품 전문가에게 묻지 못했습니다. 잠시 뒤 다시 해 주세요.' });
    }
  }

  function endPlate(c, message) {
    vehicleLookup = null;
    c.messages.push({ text: message });
  }

  async function runPlateAction(lookup, busyText, action) {
    const { c } = lookup;
    if (vehicleLookup !== lookup || c.busy) return;
    c.busy = true;
    c.busyText = busyText;
    redraw(c);
    try {
      await action();
    } catch (error) {
      if (vehicleLookup !== lookup) return;
      if (lookup.step === 'owner' && ['bad_owner', 'bad_agree'].includes(error?.code)) {
        lookup.error = '소유자 성함과 동의를 확인해 주세요.';
      } else {
        endPlate(c, error?.code === 'parts_expert_limit' ? PLATE_LIMIT
          : error?.code === 'bad_token' ? error.message
          : error?.status === 429 ? '잠시 뒤 다시 해 주세요.' : PLATE_DOWN);
      }
    } finally {
      c.busy = false;
      c.busyText = '';
      redraw(c);
    }
  }

  async function lookUpPlate(lookup, request) {
    const { c, plate } = lookup;
    const checkingOwner = 'owner' in request;
    await runPlateAction(lookup, checkingOwner ? '소유자 확인 중…' : '차량번호로 차를 확인하고 있습니다…', async () => {
      let answer;
      for (let i = 0; i < PLATE_TRIES; i++) {
        if (vehicleLookup !== lookup) return;
        answer = await api.post('/api/assistant/parts/plate', request);
        if (vehicleLookup !== lookup) return;
        if (answer?.state !== 'wait') break;
        if (answer.token) request = { plate, token: answer.token };
        if (i + 1 < PLATE_TRIES) await sleep(2500);
      }
      if (answer?.vehicle && answer.token) {
        Object.assign(lookup, { step: 'confirm', vehicle: answer.vehicle, token: answer.token, fresh: true });
      } else if (answer?.cars?.length && answer.ref) {
        Object.assign(lookup, { step: 'pick', cars: answer.cars, ref: answer.ref, fresh: true });
      } else if (answer?.need === 'owner' || answer?.result === 'mismatch') {
        const error = answer.result === 'mismatch' ? '성함이 등록 정보와 맞지 않습니다. 다시 확인해 주세요.' : '';
        Object.assign(lookup, { step: 'owner', error, fresh: lookup.step !== 'owner' });
      } else {
        endPlate(c, answer?.result === 'notfound'
          ? '이 차량번호로 차를 찾지 못했습니다. 차대번호 17자리를 넣어 주세요.'
          : answer?.result === 'limit' ? PLATE_LIMIT : PLATE_DOWN);
      }
    });
  }

  async function confirmPlate(lookup) {
    const { c, token } = lookup;
    await runPlateAction(lookup, '확인한 차량으로 상담을 열고 있습니다…', async () => {
      const started = await openRoom({ token });
      if (vehicleLookup !== lookup) return;
      vehicleLookup = null;
      const question = c.partsWaiting || '';
      acceptRoom(c, started, question);
      if (question) await answerQuestion(c, question);
    });
  }

  async function send(c, prompt, { auto = false } = {}) {
    if (!c || c.busy || !prompt) return;
    const vin = auto ? null : findVin(prompt);
    const plate = auto || vin ? '' : prompt.replace(/[\s-]/g, '');
    if (PLATE_RE.test(plate)) {
      room = followUp = null;
      vehicleLookup = { c, plate };
      c.messages.push({ user: true, text: '차량번호로 찾기' });
      return lookUpPlate(vehicleLookup, { plate });
    }
    if (!vin && vehicleLookup?.c === c) {
      // 차량 확인 카드가 떠 있는 동안 입력창에 친 글은 보내지 않는다(성함을 잘못 쳐도 대화 · 바깥 서비스로 가지 않게).
      c.messages.push({ text: '위 카드에서 차량 확인을 먼저 마쳐 주세요.' });
      redraw(c);
      return;
    }
    c.messages.push({ user: true, text: vin ? prompt.replace(VIN_IN, maskVin(vin)) : prompt });
    c.busy = true;
    c.busyText = '';
    followUp = null;
    redraw(c);
    try {
      let question = prompt;
      if (vin) {
        room = null;
        const lookup = vehicleLookup = { c };
        c.busyText = '차대번호로 차를 확인하고 있습니다…';
        redraw(c);
        let started;
        try {
          started = await openRoom({ vin });
        } catch (error) {
          if (vehicleLookup !== lookup) return;
          vehicleLookup = null;
          throw error;
        }
        if (vehicleLookup !== lookup) return;
        vehicleLookup = null;
        question = questionWithoutVin(prompt) || c.partsWaiting || '';
        acceptRoom(c, started, question);
        if (!question) return;
      } else if (!room) {
        c.partsWaiting = prompt;
        c.messages.push({ text: VEHICLE_HINT });
        return;
      }
      await answerQuestion(c, question, auto);
    } catch (error) {
      c.messages.push({ text: error?.message || '부품 전문가에게 묻지 못했습니다. 잠시 뒤 다시 해 주세요.' });
    } finally {
      c.busy = false;
      c.busyText = '';
      redraw(c);
    }
  }

  async function loadFigure(c, sid, part) {
    part.loading = true;
    redraw(c);
    try {
      const query = '?sid=' + encodeURIComponent(sid) + '&no=' + encodeURIComponent(part.no);
      const [place, picture] = await Promise.all([
        api.get('/api/assistant/parts/figure' + query),
        fetch(api.url('/api/assistant/parts/figure.png' + query), { credentials: 'same-origin' }),
      ]);
      if (!picture.ok) throw new Error('이 부품의 도면을 열 수 없습니다.');
      part.imageUrl = URL.createObjectURL(await picture.blob());
      images.add(part.imageUrl);
      part.place = place;
    } catch (error) {
      part.figureError = error?.code === 'parts_room_gone' ? '상담이 닫혀 도면을 열 수 없습니다. 차대번호를 다시 넣어 주세요.' : '이 부품의 도면을 열 수 없습니다.';
    } finally {
      part.loading = false;
      redraw(c);
    }
  }

  function figureFrame(part, tag = 'button') {
    const frame = element(tag, 'parts-fig-frame');
    if (tag === 'button') { frame.type = 'button'; frame.title = '크게 보기'; }
    const img = element('img', 'parts-fig-img');
    img.alt = part.no + ' 도면';
    img.src = part.imageUrl;
    frame.append(img);
    for (const mark of part.place.marks) {
      const box = element('span', 'parts-fig-mark');
      box.style.left = mark.x + '%';
      box.style.top = mark.y + '%';
      box.style.width = mark.w + '%';
      box.style.height = mark.h + '%';
      frame.append(box);
    }
    return frame;
  }

  function openLarge(part) {
    const overlay = element('div', 'parts-fig-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', part.no + ' 도면 크게 보기');
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    overlay.onclick = close;
    overlay.append(figureFrame(part, 'div'));
    document.addEventListener('keydown', onKey);
    document.body.append(overlay);
  }

  /** 답에 딸린 부품 카드(품번 · 품명 · 참고 가격 · 메모)와 도면을 메시지 아래에 붙인다. */
  function renderAnswer(node, message, c) {
    const { sid, parts } = message.partsAnswer;
    for (const part of parts) {
      const card = element('div', 'ai-action-card');
      card.append(element('div', 'ai-action-head', part.no + (part.name ? ' · ' + part.name : '')));
      const lines = [part.price ? '참고 가격 ' + part.price.toLocaleString('ko-KR') + '원' : '', part.note].filter(Boolean).join('\n');
      if (lines) card.append(element('div', 'ai-action-body', lines));
      const foot = element('div', 'ai-action-foot');
      foot.append(button('품번 복사', async () => {
        try { await navigator.clipboard.writeText(part.no); notify('품번을 복사했습니다.'); }
        catch { notify('품번을 선택해 복사해 주세요.'); }
      }, 'wds-btn wds-btn-outlined wds-btn-sm'));
      if (part.figure) {
        const toggle = button(part.loading ? '도면 여는 중…' : part.open ? '도면 닫기' : '도면에서 위치 보기', () => {
          part.open = !part.open;
          if (part.open && !part.place && !part.figureError) void loadFigure(c, sid, part);
          else redraw(c);
        }, 'wds-btn wds-btn-primary wds-btn-sm');
        toggle.disabled = Boolean(part.loading);
        foot.append(toggle);
      }
      card.append(foot);
      if (part.open && part.figureError) card.append(element('div', 'parts-fig-note', part.figureError));
      if (part.open && part.place && part.imageUrl) {
        const frame = figureFrame(part);
        frame.onclick = () => openLarge(part);
        const wrap = element('div', 'parts-fig');
        wrap.append(frame);
        if (!part.place.marks.length) wrap.append(element('div', 'parts-fig-note', '이 도면에서는 자리 표시를 찾지 못했습니다.'));
        card.append(wrap);
      }
      node.append(card);
    }
  }

  /** 다른 통화에서 확인한 차로 찾을 때, 이 화면에서 한 번 어느 차인지 알린다. */
  function noteOtherCallCar(c) {
    if (!room || !c.callId || room.callId === c.callId || c.partsCarNoted === room.sid) return false;
    c.partsCarNoted = room.sid;
    c.messages.push({ text: '앞 통화에서 확인한 ' + (room.car || '차') + ' 차량으로 찾습니다. 이 통화 손님 차가 다르면 「다른 차대번호로」를 누르고 새 차대번호를 넣어 주세요.' });
    return true;
  }

  function askCard(state, heading) {
    const card = element('section', 'ask-card' + (state.fresh ? ' is-new' : ''));
    state.fresh = false; // 떠오르는 움직임은 처음 한 번만(고를 때마다 다시 그린다)
    card.setAttribute('aria-labelledby', 'askCardTitle');
    const title = element('h3', 'ask-card-title', heading);
    title.id = 'askCardTitle';
    card.append(title);
    return card;
  }

  function plateCard(lookup) {
    const { c, plate, step } = lookup;
    if (step === 'confirm') {
      const { name, built } = lookup.vehicle;
      const card = askCard(lookup, [name, built].filter(Boolean).join(' · ') + ' 맞나요?');
      const list = element('div', 'ask-card-list');
      list.append(
        button('맞아요', () => confirmPlate(lookup), 'ask-option'),
        button('아니에요', () => {
          if (vehicleLookup !== lookup || c.busy) return;
          endPlate(c, '차대번호 17자리를 넣어 주세요.');
          redraw(c);
        }, 'ask-option'),
      );
      card.append(list);
      return card;
    }
    if (step === 'pick') {
      const card = askCard(lookup, '어느 차량인지 골라 주세요');
      const list = element('div', 'ask-card-list');
      lookup.cars.forEach((car, pick) => {
        list.append(button([car.name, car.built, car.kind].filter(Boolean).join(' · '),
          () => lookUpPlate(lookup, { plate, ref: lookup.ref, pick }), 'ask-option'));
      });
      card.append(list);
      return card;
    }
    if (step !== 'owner') return null;

    const card = askCard(lookup, '소유자 확인');
    const list = element('div', 'ask-card-list');
    const ownerLabel = element('label', 'ask-card-hint', '소유자 성함');
    const input = element('input', 'ask-option ask-card-owner-input');
    input.type = 'text';
    input.maxLength = 20;
    input.autocomplete = 'off';
    // 다른 일(도면 받기 등)로 화면을 다시 그려도 적던 성함 · 동의가 남게 한다(이 탭 메모리에만 · 찾기를 누르면 비운다).
    input.value = lookup.draft || '';
    input.onfocus = () => { lookup.focused = true; };
    input.onblur = () => { lookup.focused = false; };
    if (lookup.focused) setTimeout(() => input.focus());
    ownerLabel.append(input);
    const consent = element('label', 'ask-card-hint ask-card-consent');
    const agree = element('input', '');
    agree.type = 'checkbox';
    agree.checked = Boolean(lookup.agreed);
    consent.append(agree, element('span', '', '입력한 차량번호와 소유자 성함은 차량 확인에만 쓰고 저장하지 않습니다. 이 내용에 동의합니다.'));
    list.append(ownerLabel, consent);
    if (lookup.error) {
      const error = element('p', 'ask-card-hint', lookup.error);
      error.setAttribute('role', 'status');
      list.append(error);
    }
    const go = button('찾기', () => {
      const owner = input.value.trim();
      if (!agree.checked || !OWNER_RE.test(owner)) return;
      input.value = lookup.draft = '';
      return lookUpPlate(lookup, { plate, owner, agree: true });
    }, 'wds-btn wds-btn-primary ask-card-go');
    const updateGo = () => {
      lookup.draft = input.value; lookup.agreed = agree.checked;
      go.disabled = !agree.checked || !OWNER_RE.test(input.value.trim());
    };
    updateGo();
    input.oninput = agree.onchange = updateGo;
    input.onkeydown = (event) => {
      if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229 && !go.disabled) go.click();
    };
    card.append(list, go);
    return card;
  }

  /** 부품 전문가가 되물은 것: 입력창 위로 떠오르는 질문 카드. 보기가 없으면 null. */
  function questionCard(c) {
    if (c.busy) return null;
    if (vehicleLookup?.c === c) return plateCard(vehicleLookup);
    const f = room ? followUp : null;
    if (!f?.choices.length) return null;
    const card = askCard(f, f.question || '어느 것인지 골라 주세요');
    card.append(element('p', 'ask-card-hint', f.multi ? '해당하는 것을 모두 고른 뒤 아래 단추를 눌러 주세요.' : '하나를 누르면 바로 이어서 찾습니다.'));
    const list = element('div', 'ask-card-list');
    for (const choice of f.choices) {
      const picked = f.picked.includes(choice);
      const option = button('', () => {
        if (!f.multi) return void send(c, choice);
        f.picked = picked ? f.picked.filter((x) => x !== choice) : [...f.picked, choice];
        redraw(c);
        [...document.querySelectorAll('.ask-option')][f.choices.indexOf(choice)]?.focus();
      }, 'ask-option' + (picked ? ' is-picked' : ''));
      if (f.multi) option.setAttribute('aria-pressed', String(picked));
      const mark = element('span', 'ask-option-mark' + (f.multi ? ' is-box' : ''));
      mark.setAttribute('aria-hidden', 'true');
      option.append(element('span', 'ask-option-text', choice), mark);
      list.append(option);
    }
    card.append(list);
    if (f.multi) {
      const go = button(f.picked.length ? '고른 ' + f.picked.length + '개로 찾기' : '먼저 골라 주세요', () => send(c, f.picked.join(', ')), 'wds-btn wds-btn-primary ask-card-go');
      go.disabled = !f.picked.length;
      card.append(go);
    }
    card.append(element('p', 'ask-card-foot', '보기에 없으면 아래 칸에 직접 적어 주세요.'));
    return card;
  }

  /** 입력창 위 단추: 이어 찾기 · 통화 화면의 바로 묻기 · 차 바꾸기. 되묻는 보기는 questionCard 가 그린다. */
  function chips(c) {
    if (vehicleLookup?.c === c) return [];
    const out = [];
    const f = room ? followUp : null;
    if (f?.choices.length) {
      // 질문 카드가 떠 있다
    } else if (f?.next.length) {
      out.push(button('이어서 찾기: ' + f.next.join(', '), () => send(c, '이어서 찾기: ' + f.next.join(', '), { auto: true })));
    } else if (c.callId) {
      out.push(button('이 통화에서 주문한 부품 번호와 도면 찾기', () => send(c, '이 통화에서 주문한 부품 번호와 도면을 찾아 주세요')));
    }
    if (room) {
      out.push(button('다른 차대번호로', () => {
        room = null;
        followUp = null;
        c.messages.push({ text: '새 차대번호 17자리를 넣어 주세요.' });
        redraw(c);
      }));
    }
    return out;
  }

  return {
    send,
    chips,
    questionCard,
    renderAnswer,
    /** 여러 개 고르기에서 골라 둔 보기 — 보내기 단추 · Enter 로도 보낼 수 있게 채팅창이 읽어 간다. */
    picked: () => (room && followUp?.multi ? followUp.picked.slice() : []),
    placeholder: (c) => {
      if (vehicleLookup && vehicleLookup.c === c && vehicleLookup.step) return '카드에서 확인하거나 새 번호를 넣어 주세요';
      const n = room && followUp?.multi ? followUp.picked.length : 0;
      if (n) return '고른 ' + n + '개 보내기: Enter 또는 보내기 단추 (덧붙일 말을 적어도 됩니다)';
      return room ? (room.car ? room.car + ' · ' : '') + '찾을 부품을 말씀해 주세요 (예: 워터펌프)' : VEHICLE_HINT;
    },
    /** 이 모드로 처음 들어온 화면에 한 번만 안내를 남긴다. */
    enter(c) {
      if (!c) return;
      if (c.partsHint) {
        if (noteOtherCallCar(c)) redraw(c);
        return;
      }
      c.partsHint = true;
      if (noteOtherCallCar(c)) return;
      c.messages.push({ text: room
        ? (room.car || '확인한 차') + ' 차량으로 이어서 찾습니다. 찾을 부품을 말씀해 주세요.'
        : VEHICLE_HINT });
    },
  };
}
