// 작품 상세 페이지: 이미지 갤러리
// - 사진을 누르면 전체 화면으로 열림
// - 위로 스와이프(또는 휠 아래, ↓ 키) = 다음 / 아래로 스와이프 = 이전
// - 마지막 장 다음은 첫 장으로, 첫 장 이전은 마지막 장으로 루프
const gallery = document.getElementById('gallery');
if (gallery) {
  const shots = [...document.querySelectorAll('.shot img')];
  const track = gallery.querySelector('.gallery-track');
  const count = gallery.querySelector('.gallery-count');
  const n = shots.length;
  let index = 0;
  let busy = false;

  if (n === 1) gallery.classList.add('single');

  const wrap = (i) => ((i % n) + n) % n;
  // 2026-12-11: 마우스 기기(웹)는 가로로, 터치 기기(모바일)는 세로로 넘김
  const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
  let horiz = mq.matches;
  const span = () => (horiz ? gallery.clientWidth : gallery.clientHeight);

  // 이전 · 현재 · 다음 세 장을 세로로 쌓아 두고 트랙을 움직임
  const slides = [-1, 0, 1].map((offset) => {
    const el = document.createElement('div');
    el.className = 'gallery-slide';
    el.dataset.offset = offset;
    const img = document.createElement('img');
    img.decoding = 'async';
    el.appendChild(img);
    track.appendChild(el);
    return img;
  });
  const layout = () => {
    track.querySelectorAll('.gallery-slide').forEach((el) => {
      const o = Number(el.dataset.offset) * 100;
      el.style.top = horiz ? '0' : `${o}%`;
      el.style.left = horiz ? `${o}%` : '0';
    });
  };
  layout();
  mq.addEventListener?.('change', () => { horiz = mq.matches; layout(); setY(0, false); });

  const render = () => {
    [-1, 0, 1].forEach((offset, k) => {
      const src = shots[wrap(index + offset)];
      if (slides[k].src !== src.src) slides[k].src = src.src;
      slides[k].alt = src.alt;
    });
    count.textContent = `${index + 1} / ${n}`;
    markThumb();
  };

  const setY = (px, animate) => {
    track.classList.toggle('animate', animate);
    track.style.transform = horiz ? `translate3d(${px}px, 0, 0)` : `translate3d(0, ${px}px, 0)`;
  };

  // dir: +1 다음, -1 이전
  const go = (dir) => {
    if (busy) return;
    if (n === 1) { setY(0, true); return; }
    busy = true;
    setY(-dir * span(), true);
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      track.removeEventListener('transitionend', done);
      index = wrap(index + dir);
      render();
      setY(0, false);
      busy = false;
    };
    track.addEventListener('transitionend', done);
    setTimeout(done, 450);   // transitionend가 안 오는 경우 대비
  };

  const open = (i) => {
    index = i;
    render();
    setY(0, false);
    gallery.hidden = false;
    document.body.classList.add('gallery-open');
    markThumb(true);
    gallery.querySelector('.gallery-close').focus({ preventScroll: true });
  };

  const close = () => {
    gallery.hidden = true;
    document.body.classList.remove('gallery-open');
    shots[index].scrollIntoView({ block: 'center' });
  };

  shots.forEach((img, i) => img.addEventListener('click', () => open(i)));
  gallery.querySelector('.gallery-close').addEventListener('click', close);

  // 하단 썸네일 바 (2026-12-11): 전체 사진을 작게, 지금 보는 사진은 살짝 크게. 누르면 바로 그 사진으로
  const strip = gallery.querySelector('.gallery-strip');
  // 2026-12-21: 사진 목록을 세 번 이어 붙여(…마지막 → 첫 장…) 루프가 눈에 보이게.
  //   지금 보는 사진은 항상 바 가운데. 이동이 끝나면 같은 모양의 가운데 묶음으로 몰래 되돌림
  const COPIES = 3;
  const thumbs = [];
  let pos = n;   // 지금 가운데에 둔 썸네일 칸 번호 (0 ~ 3n-1)
  if (strip) {
    for (let c = 0; c < COPIES; c++) {
      shots.forEach((s, i) => {
        const k = c * n + i;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'gallery-thumb';
        b.setAttribute('aria-label', `${i + 1} / ${n}`);
        if (c !== 1) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
        const t = document.createElement('img');
        t.src = s.dataset.mini || s.currentSrc || s.src; t.alt = ''; t.decoding = 'async';
        b.appendChild(t);
        b.addEventListener('click', () => {
          if (busy) return;
          if (i === index) { pos = k; markThumb(); return; }
          pos = k; index = i; render(); setY(0, false);
        });
        strip.appendChild(b);
        thumbs.push(b);
      });
    }
  }
  const center = (el) => el.offsetLeft + el.offsetWidth / 2;
  // 썸네일 바 부드러운 스크롤: 목표 위치로 매 프레임 조금씩 다가감 (휠·선택 모두)
  let stripTarget = 0, stripRAF = 0;
  const stripMax = () => strip.scrollWidth - strip.clientWidth;
  const recenter = () => {   // 양 끝 묶음에 와 있으면 가운데 묶음의 같은 사진으로 (화면상 변화 없음)
    if (pos >= n && pos < 2 * n) return;
    const mid = (pos % n) + n;
    const before = center(thumbs[pos]);
    strip.classList.add('no-anim');   // 바꿔치기할 때 확대/축소 애니메이션이 보이지 않게 (2026-12-22)
    thumbs[pos].classList.remove('active'); thumbs[mid].classList.add('active');
    strip.scrollLeft += center(thumbs[mid]) - before;
    void strip.offsetWidth; strip.classList.remove('no-anim');
    stripTarget = strip.scrollLeft;
    pos = mid;
  };
  // 2026-12-22: 딱딱 떨어지게 — 정해진 짧은 시간(0.22초) 안에 목표까지 이동하고 끝 (웹·모바일 같은 속도)
  let gFrom = 0, gStart = 0;
  const G_MS = 220;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const glide = (now) => {
    const t = Math.min(1, (now - gStart) / G_MS);
    strip.scrollLeft = gFrom + (stripTarget - gFrom) * ease(t);
    if (t >= 1) { strip.scrollLeft = stripTarget; stripRAF = 0; recenter(); return; }
    stripRAF = requestAnimationFrame(glide);
  };
  const glideTo = (x) => {
    stripTarget = Math.round(Math.max(0, Math.min(stripMax(), x)));
    gFrom = strip.scrollLeft; gStart = performance.now();
    if (!stripRAF) stripRAF = requestAnimationFrame(glide);
  };
  if (strip) strip.addEventListener('scroll', () => { if (!stripRAF) stripTarget = strip.scrollLeft; }, { passive: true });
  const markThumb = (instant) => {
    if (!thumbs.length) return;
    if (instant) pos = index + n;
    else if (pos % n !== index) {   // 지금 칸에서 가장 가까운 같은 사진 칸으로 (마지막 → 다음 묶음의 첫 장)
      let best = pos;
      for (let c = 0; c < COPIES; c++) {
        const k = c * n + index;
        if (best % n !== index || Math.abs(k - pos) < Math.abs(best - pos)) best = k;
      }
      pos = best;
    }
    thumbs.forEach((b, k) => b.classList.toggle('active', k === pos));   // 가운데 한 장만 강조
    if (gallery.hidden) return;
    const x = center(thumbs[pos]) - strip.clientWidth / 2;
    if (instant) { strip.scrollLeft = stripTarget = Math.max(0, Math.min(stripMax(), x)); }
    else glideTo(x);
  };

  // 키보드
  document.addEventListener('keydown', (e) => {
    if (gallery.hidden) return;
    if (e.key === 'Escape') close();
    else if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
    else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
  });

  // 마우스 휠 / 트랙패드: 한 번 굴릴 때 한 장
  let wheelLock = 0;
  gallery.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (strip && e.target.closest('.gallery-strip')) { glideTo((stripRAF ? stripTarget : strip.scrollLeft) + e.deltaY + e.deltaX); return; }
    const now = Date.now();
    if (Math.max(Math.abs(e.deltaX), Math.abs(e.deltaY)) < 12 || now < wheelLock) return;
    wheelLock = now + 650;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    go(d > 0 ? 1 : -1);
  }, { passive: false });

  // 터치 · 포인터 스와이프 (손가락을 따라 움직이다가 놓으면 넘김)
  let startY = null, startT = 0, dy = 0;
  gallery.addEventListener('pointerdown', (e) => {
    if (busy || e.target.closest('button, .gallery-strip')) return;
    startY = horiz ? e.clientX : e.clientY; startT = Date.now(); dy = 0;
    try { gallery.setPointerCapture(e.pointerId); } catch (_) {}
  });
  gallery.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    dy = (horiz ? e.clientX : e.clientY) - startY;
    setY(n === 1 ? dy * 0.3 : dy, false);
  });
  const end = () => {
    if (startY === null) return;
    const fast = Math.abs(dy) / Math.max(1, Date.now() - startT) > 0.5;
    startY = null;
    if (Math.abs(dy) > span() * 0.18 || (fast && Math.abs(dy) > 30)) {
      go(dy < 0 ? 1 : -1);      // 위(왼쪽)로 밀면 다음, 아래(오른쪽)로 밀면 이전
    } else {
      setY(0, true);            // 조금만 움직였으면 제자리로
    }
  };
  gallery.addEventListener('pointerup', end);
  gallery.addEventListener('pointercancel', end);
}

// PROJECT 메뉴
// 마우스 기기: CSS :hover로 펼침. 공연/영화에 마우스가 있는 동안 헤더 아래 여백을
//   제목 줄 높이만큼 벌려서 썸네일과 겹치지 않게 함 (평소·PROJECT만 올렸을 땐 좁게)
// 터치 기기: PROJECT 탭 → 공연/영화, 공연 탭 → 제목 목록, 한 번 더 탭 → 공연 페이지로 이동
const menu = document.querySelector('.menu');
if (menu) {
  const btn = menu.querySelector('.menu-btn');
  const cats = menu.querySelectorAll('.menu-cat');
  const subs = menu.querySelectorAll('.menu-sub');
  const header = document.querySelector('.site-header');
  const isTouch = () => window.matchMedia('(hover: none)').matches;

  // 제목 줄 높이 재기 (숨겨진 상태에서도 잴 수 있게 잠깐 보이지 않게 펼쳐서)
  const subHeight = (sub) => {
    const shown = getComputedStyle(sub).display !== 'none';
    if (!shown) { sub.style.visibility = 'hidden'; sub.style.display = 'flex'; }
    const h = sub.offsetHeight;
    if (!shown) { sub.style.display = ''; sub.style.visibility = ''; }
    return h;
  };

  // 마우스: 카테고리를 오갈 때 높이가 출렁이지 않게 가장 긴 제목 줄 기준
  const reserveForHover = () => Math.max(0, ...[...subs].map(subHeight));

  const expand = (px) => {
    header.style.setProperty('--menu-reserve', `${px}px`);
    header.classList.add('menu-active');
    // 2026-12-22: 페이지 위쪽에서 조금 내려온 상태면 제목 줄이 썸네일을 가림 → 맨 위로 부드럽게 올려 썸네일이 밀려 보이게
    if (window.scrollY > 0 && window.scrollY < 240) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const collapse = () => header.classList.remove('menu-active');

  // 공연/영화에 마우스를 올렸을 때만 벌어짐 (PROJECT만 올렸을 땐 그대로)
  // 공연 ↔ 영화 사이를 지날 때 잠깐 닫혔다 열리는 깜빡임을 막으려고 닫기를 살짝 늦춤
  // 2026-12-08: 마우스가 잠깐 벗어나도 0.35초 동안은 열린 채로 유지(.hold) → 제목 줄로 옮겨 가기 쉽게
  let collapseTimer = null;
  const openFor = (cat) => {
    clearTimeout(collapseTimer);
    if (cat) {
      cats.forEach((c) => c.classList.toggle('hold', c === cat));
      menu.classList.add('hold');
    }
    expand(reserveForHover());
  };
  const closeSoon = () => {
    clearTimeout(collapseTimer);
    collapseTimer = setTimeout(() => {
      if (menu.querySelector('.menu-cat:hover')) return;   // 그사이 다시 올라와 있으면 유지
      cats.forEach((c) => c.classList.remove('hold'));
      menu.classList.remove('hold');
      collapse();
    }, 350);
  };
  // 2026-12-09: 영화 → 영화 제목으로 대각선으로 내려가다 옆의 '공연'을 스치면 제목이 공연 것으로 바뀌어 사라지던 문제
  //   → 이미 다른 카테고리가 열려 있고 마우스가 아래로 내려가는 중이면 0.3초 기다렸다가, 그때도 그 위에 있을 때만 바꿈
  let lastY = 0, dy = 0, switchTimer = null;
  menu.addEventListener('mousemove', (e) => { dy = e.clientY - lastY; lastY = e.clientY; });
  cats.forEach((cat) => {
    cat.addEventListener('mouseenter', () => {
      if (isTouch()) return;
      clearTimeout(switchTimer);
      const held = menu.querySelector('.menu-cat.hold');
      if (held && held !== cat && dy > 0) {
        clearTimeout(collapseTimer);
        switchTimer = setTimeout(() => { if (cat.matches(':hover')) openFor(cat); }, 300);
      } else {
        openFor(cat);
      }
    });
    cat.addEventListener('mouseleave', () => { if (!isTouch()) closeSoon(); });
    cat.addEventListener('focusin', () => { if (!isTouch()) openFor(); });
    cat.addEventListener('focusout', (e) => { if (!isTouch() && !cat.contains(e.relatedTarget)) closeSoon(); });
  });

  // 터치: 펼친 카테고리의 제목 목록 높이만큼
  const syncTouch = () => {
    const sub = menu.querySelector('.menu-cat.open .menu-sub');
    if (sub) expand(sub.offsetHeight); else collapse();
  };

  const setOpen = (open) => {
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (!open) cats.forEach((c) => c.classList.remove('open'));
    if (isTouch()) syncTouch();
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!menu.classList.contains('open'));
  });

  cats.forEach((cat) => {
    cat.querySelector('.cat-link').addEventListener('click', (e) => {
      if (!isTouch() || cat.classList.contains('open')) return; // 두 번째 탭은 이동
      e.preventDefault();
      cats.forEach((c) => c.classList.toggle('open', c === cat));
      syncTouch();
    });
  });

  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
}

// 한 / 영 전환 (선택은 이 브라우저에 기억)
document.querySelectorAll('.lang-switch button').forEach((b) => {
  b.addEventListener('click', () => {
    const lang = b.dataset.lang;
    const root = document.documentElement;
    root.classList.toggle('lang-en', lang === 'en');
    root.lang = lang;
    document.title = lang === 'en' ? root.dataset.titleEn : root.dataset.titleKo;
    try { localStorage.setItem('lang', lang); } catch (_) {}
  });
});

// QR: 현재 페이지의 공개 주소를 QR 코드로 (라이브러리는 처음 누를 때만 불러옴)
const qr = document.getElementById('qr');
const qrBtn = document.querySelector('.qr-btn');
if (qr && qrBtn) {
  const SITE_URL = 'https://yeonjaebae.github.io';
  const LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
  const codeBox = qr.querySelector('.qr-code');
  let libPromise = null;

  // 로컬 미리보기에서도 항상 실제 공개 주소로 만듦
  const publicUrl = () => {
    let path = location.pathname.replace(/index\.html$/, '');
    return SITE_URL + path;
  };

  const loadLib = () => libPromise || (libPromise = new Promise((resolve, reject) => {
    if (window.qrcode) return resolve(window.qrcode);
    const sc = document.createElement('script');
    sc.src = LIB;
    sc.onload = () => resolve(window.qrcode);
    sc.onerror = () => { libPromise = null; reject(new Error('QR library failed to load')); };
    document.head.appendChild(sc);
  }));

  const openQr = async () => {
    const url = publicUrl();
    qr.querySelector('.qr-url').textContent = url.replace(/^https:\/\//, '');
    qr.hidden = false;
    document.body.classList.add('qr-open');
    codeBox.textContent = '…';
    try {
      const make = await loadLib();
      const code = make(0, 'M');
      code.addData(url);
      code.make();
      const svg = code.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
      codeBox.innerHTML = svg;
      // 저장용: 여백 포함, 흰 바탕 SVG
      const dl = code.createSvgTag({ cellSize: 10, margin: 4 });
      const a = qr.querySelector('.qr-download');
      a.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dl.replace('<svg ', '<svg style="background:#fff" '));
      const name = (location.pathname.split('/').pop() || 'home').replace('.html', '') || 'home';
      a.download = `qr-${name}.svg`;
    } catch (_) {
      codeBox.textContent = 'QR을 불러오지 못했습니다 / QR unavailable';
    }
  };

  const closeQr = () => {
    qr.hidden = true;
    document.body.classList.remove('qr-open');
    qrBtn.focus({ preventScroll: true });
  };

  qrBtn.addEventListener('click', openQr);
  qr.querySelector('.qr-close').addEventListener('click', closeQr);
  qr.addEventListener('click', (e) => { if (e.target === qr) closeQr(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !qr.hidden) closeQr(); });

  const copyBtn = qr.querySelector('.qr-copy');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(publicUrl());
      copyBtn.classList.add('done');
      const prev = copyBtn.innerHTML;
      copyBtn.innerHTML = '<span class="ko">복사됨</span><span class="en" lang="en">Copied</span>';
      setTimeout(() => { copyBtn.innerHTML = prev; }, 1500);
    } catch (_) {}
  });
}

// 모바일: 디자인 노트·시놉시스를 웹과 같은 줄바꿈으로 — 가장 긴 줄이 화면에 들어올 때까지 글씨 크기를 줄임 (2026-12-22)
//   시작 크기 = 웹 크기의 0.8배, 필요하면 더 작게
(function () {
  const notes = [...document.querySelectorAll('.work-head .note')];
  if (!notes.length) return;
  const fit = () => {
    const mobile = window.matchMedia('(max-width: 560px)').matches;
    notes.forEach((n) => {
      n.style.fontSize = '';
      if (!mobile) return;
      const web = n.classList.contains('synopsis') ? 12.5 : 13.5;   // 웹 글씨 크기(px)
      let size = web * 0.8;
      n.style.fontSize = size + 'px';
      while (n.scrollWidth > n.clientWidth + 1 && size > 7) {
        size -= 0.25;
        n.style.fontSize = size + 'px';
      }
    });
  };
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 100); });
})();

// 모바일 작품 제목: 한 줄(또는 정해 둔 줄바꿈)로 보이게 글씨를 줄임, 최소 15px — 그래도 넘치면 원래대로 접힘 (2026-12-22)
(function () {
  const h = document.querySelector('.work-head h1');
  if (!h) return;
  const fit = () => {
    h.classList.remove('fit1'); h.style.fontSize = '';
    if (!window.matchMedia('(max-width: 560px)').matches) return;
    h.classList.add('fit1');
    let size = parseFloat(getComputedStyle(h).fontSize);
    while (h.scrollWidth > h.clientWidth + 1 && size > 15) { size -= 0.5; h.style.fontSize = size + 'px'; }
    if (h.scrollWidth > h.clientWidth + 1) { h.classList.remove('fit1'); h.style.fontSize = ''; }
  };
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 100); });
})();
