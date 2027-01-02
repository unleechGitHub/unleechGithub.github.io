// StandOff: Enchanted: small enhancements. Everything works as plain links without this file.

// Click tracking, ready for a cookie-free counter and silent without one. track() hands an event to whichever of
// GoatCounter, Plausible or Umami the page loads (none does yet: Cloudflare Web Analytics, which counts visits, has
// no events). Events: a Google Play button pressed (play/<where>: header, hero, gameplay, final), the gameplay video
// played with sound, a trailer opened (trailer/<YouTube id>), and the gameplay and final sections reached once a visit.
function track(name, label) {
  const path = label ? `${name}/${label}` : name;
  try {
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title: path, event: true });
    else if (window.plausible) window.plausible(name, label ? { props: { where: label } } : undefined);
    else if (window.umami && window.umami.track) window.umami.track(name, label ? { where: label } : undefined);
  } catch (error) { /* a blocked or missing counter never breaks the page */ }
}
document.querySelectorAll('[data-cta]').forEach((link) => link.addEventListener('click', () => track('play', link.dataset.cta)));
document.querySelectorAll('a[data-video]').forEach((link) => link.addEventListener('click', () => track('trailer', link.dataset.video)));
if ('IntersectionObserver' in window) {
  [['#gameplay', 'reached-gameplay'], ['#join', 'reached-final']].forEach(([selector, name]) => {
    const section = document.querySelector(selector);
    if (!section) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { track(name); seen.disconnect(); }
    }, { rootMargin: '0px 0px -50% 0px' });   // its top has passed the middle of the screen (it can be taller than one)
    seen.observe(section);
  });
}

// Trailers: each preview is a link to YouTube. With JavaScript, pressing it opens the privacy-enhanced player
// large, in a viewer over the page (Escape, the close button or a click outside closes it and stops the video);
// without <dialog> support the preview is swapped for the player in place. Nothing loads from YouTube until a
// visitor asks for it.
const player = document.querySelector('.video-viewer');
const playerFrame = (link) => {
  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`;
  frame.title = link.dataset.title || 'Trailer';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  return frame;
};
if (player && typeof player.showModal === 'function') {
  const box = player.querySelector('.video-box');
  let opener = null;
  player.querySelector('.viewer-close').addEventListener('click', () => player.close());
  player.addEventListener('click', (event) => { if (event.target === player) player.close(); });
  player.addEventListener('close', () => {
    box.replaceChildren();          // stops the video
    if (opener) opener.focus();
  });
  document.querySelectorAll('a[data-video]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) return; // new tab: let it open
      event.preventDefault();
      opener = link;
      player.setAttribute('aria-label', link.dataset.title || 'Video');
      const frame = playerFrame(link);
      box.replaceChildren(frame);
      player.showModal();
      // Focus on the close button, not inside the player: a key pressed inside YouTube's frame never reaches the
      // page, so Escape could not close the viewer.
      player.querySelector('.viewer-close').focus();
    });
  });
} else document.querySelectorAll('a[data-video]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) return; // new tab: let it open
    event.preventDefault();
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`;
    frame.title = link.dataset.title || 'Trailer';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    // The link becomes a plain frame holding the player, so focus and screen readers land on the video.
    const holder = document.createElement('div');
    holder.className = 'trailer-frame';
    holder.appendChild(frame);
    link.replaceWith(holder);
    frame.focus();
  });
});

// Screenshots: one large picture at a time in a strip that scrolls sideways (a swipe, the arrows, the arrow keys or the
// small pictures below). Pressing one opens it full screen, in a strip of its own. Without JavaScript the strip still
// scrolls and each picture links to its full-size file.
const strip = (track, onMove) => {
  const slides = [...track.children];
  if (track.end) track.end.abort();                // made again on the same track (full screen): the old one lets go
  const signal = (track.end = new AbortController()).signal;
  const arrow = (side, text, label) => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = `shot-arrow shot-${side}`; button.textContent = text; button.setAttribute('aria-label', label);
    track.after(button);
    return button;
  };
  const middle = (slide) => slide.offsetLeft + slide.offsetWidth / 2 - track.clientWidth / 2;
  const index = () => slides.reduce((best, slide, i) => (Math.abs(middle(slide) - track.scrollLeft) < Math.abs(middle(slides[best]) - track.scrollLeft) ? i : best), 0);
  let at = -1, target = null, check = 0;          // target: where a press is heading, so quick presses add up
  // The next picture glides in; one further away appears at once. A glide the browser drops is finished by hand.
  const go = (i, smooth = true) => {
    const to = Math.max(0, Math.min(slides.length - 1, i)), glide = smooth && !calmMotion() && Math.abs(to - index()) <= 1;
    target = to;
    track.scrollTo({ left: middle(slides[to]), behavior: glide ? 'smooth' : 'instant' });
    if (!glide) { moved(); slides[to].animate([{ opacity: .3 }, { opacity: 1 }], { duration: calmMotion() ? 0 : 260 }); }
    clearTimeout(check);
    check = setTimeout(() => { if (target === to && index() !== to) track.scrollTo({ left: middle(slides[to]), behavior: 'instant' }); target = null; moved(); }, 900);
  };
  const back = arrow('back', '\u2039', 'Previous screenshot'), next = arrow('next', '\u203a', 'Next screenshot');
  const moved = () => {
    if (!track.clientWidth) return;                // closed: nothing to measure, so the last picture stays known
    const now = index();
    if (now === at) return;
    at = now;
    back.disabled = at === 0; next.disabled = at === slides.length - 1;
    slides.forEach((slide, i) => slide.classList.toggle('on', i === at));
    if (onMove) onMove(at);
  };
  const step = (by) => go((target === null ? index() : target) + by);
  back.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  track.addEventListener('scroll', moved, { passive: true, signal });
  for (const hand of ['pointerdown', 'wheel']) track.addEventListener(hand, () => { target = null; }, { passive: true, signal });
  window.addEventListener('resize', () => { if (track.clientWidth) go(Math.max(0, at), false); }, { signal });
  moved();
  return { go, step, shown: () => Math.max(0, at) };
};
// Each strip holds every picture twice: sideways and upright (data-tall). It opens the way the device is held; the
// Sideways / Upright switch, where there is one, shows the other set.
const viewer = document.querySelector('.viewer'), upright = window.matchMedia('(max-width: 640px) and (orientation: portrait)');
const viewerTrack = viewer && typeof viewer.showModal === 'function' ? viewer.querySelector('.viewer-track') : null;
const keys = (view) => (event) => {
  const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (by) { event.preventDefault(); view().step(by); }
};
let full = null, closed = null;                    // the full-screen strip, and what to do when it shuts
document.querySelectorAll('.shots').forEach((box) => {
  const shots = box.querySelector('.gallery'), links = [...shots.querySelectorAll('a')], thumbs = document.createElement('div');
  thumbs.className = 'shot-thumbs';
  links.forEach((link, i) => {
    const button = document.createElement('button');
    button.type = 'button'; button.setAttribute('aria-label', `Picture ${i + 1}: ${link.nextElementSibling.textContent}`);
    button.innerHTML = `<img src="${link.querySelector('img').getAttribute('src')}" alt="" width="800" height="450" loading="lazy">`;
    button.addEventListener('click', () => page.go(i));
    thumbs.appendChild(button);
  });
  box.appendChild(thumbs);
  const page = strip(shots, (at) => [...thumbs.children].forEach((button, i) => button.toggleAttribute('aria-current', i === at)));
  shots.addEventListener('keydown', keys(() => page));

  let tall = upright.matches, chosen = false;
  const buttons = [...document.querySelectorAll(`[data-turns="${box.id}"] button`)];
  const turn = (to) => {
    const at = page.shown();
    tall = to;
    box.classList.toggle('upright', tall); box.classList.toggle('sideways', !tall);
    links.forEach((link) => { link.querySelector('source').media = tall ? 'all' : 'not all'; });
    buttons.forEach((button) => button.setAttribute('aria-pressed', String((button.dataset.way === 'upright') === tall)));
    page.go(at, false);
  };
  buttons.forEach((button) => { button.parentNode.hidden = false; button.addEventListener('click', () => { chosen = true; turn(button.dataset.way === 'upright'); }); });
  upright.addEventListener('change', () => { if (!chosen) turn(upright.matches); });
  turn(tall);

  if (!viewerTrack) return;
  const open = (i) => {
    viewerTrack.innerHTML = links.map((link) => `<li><img src="${tall ? link.dataset.tall : link.getAttribute('href')}" alt="${link.querySelector('img').alt}" width="${tall ? 1080 : 1600}" height="${tall ? 1920 : 900}" loading="lazy"><p>${link.nextElementSibling.textContent}</p></li>`).join('');
    viewer.querySelectorAll('.shot-arrow').forEach((arrow) => arrow.remove());
    viewer.showModal();
    full = strip(viewerTrack);
    full.go(i, false);
    // Closing returns to the picture last looked at.
    closed = () => { const now = full.shown(); page.go(now, false); links[now].focus({ preventScroll: true }); };
    viewer.querySelector('.viewer-close').focus();
  };
  links.forEach((link, i) => link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) return;
    event.preventDefault();
    open(i);
  }));
});
if (viewerTrack) {
  // Done at once for a press or Escape; a phone's Back arrives as the close event.
  const settle = () => { const then = closed; closed = null; if (then) then(); };
  const shut = () => { viewer.close(); settle(); };
  viewer.addEventListener('keydown', keys(() => full));
  viewer.querySelector('.viewer-close').addEventListener('click', shut);
  viewer.addEventListener('click', (event) => { if (event.target === viewer || event.target.matches('.viewer-track, .viewer-track li')) shut(); });
  viewer.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); shut(); } });
  viewer.addEventListener('close', () => { if (!viewer.open) settle(); });
}

// Duelists: each emblem is a still picture (light to load). Hovering, focusing or tapping a card swaps in its
// animated version, as the emblem moves in the game; leaving puts the still back. Never under reduced motion.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.duelist').forEach((card) => {
  const image = card.querySelector('img[data-motion]');
  if (!image) return;
  const still = image.getAttribute('src');
  const play = () => { if (!calm.matches) { image.src = image.dataset.motion; card.classList.add('playing'); } };
  const stop = () => { image.src = still; card.classList.remove('playing'); };
  // A mouse hovers; a finger taps to start and taps again to stop; the keyboard focuses.
  card.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') play(); });
  card.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') stop(); });
  card.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') (card.classList.contains('playing') ? stop() : play());
  });
  card.addEventListener('focus', () => { if (card.matches(':focus-visible')) play(); });
  card.addEventListener('blur', stop);
});

// The gameplay video in the hero (self-hosted, 19.2 s, a loop). Without JavaScript it is a plain video with controls
// that loads nothing until played. With it: on a wide screen, unless the visitor prefers reduced motion or saves data,
// it plays muted and looping while in view (the 720p file, about 6 MB), with a Sound on button; on a phone it waits for
// a tap and then plays with sound (the 480p file, about 2.7 MB, or the upright cut below). "Watch gameplay" plays it with sound from the start.
const heroVideo = document.querySelector('video.gameplay');
if (heroVideo) {
  const frame = heroVideo.closest('.video-frame');
  const start = frame.querySelector('.video-start');
  const sound = frame.querySelector('.video-sound');
  const saveData = navigator.connection && navigator.connection.saveData;
  const wide = window.matchMedia('(min-width: 981px)');
  const ambient = wide.matches && !calmMotion() && !saveData;
  // A phone held upright gets the upright cut of the loop (540 x 960, about 3.4 MB), framed 9:16.
  const upright = window.matchMedia('(max-width: 700px) and (orientation: portrait)').matches && heroVideo.dataset.srcPortrait;
  heroVideo.controls = false;
  if (upright) {
    frame.classList.add('portrait');
    heroVideo.poster = heroVideo.dataset.posterPortrait;
    heroVideo.src = heroVideo.dataset.srcPortrait;
  } else heroVideo.src = ambient ? heroVideo.dataset.srcLarge : heroVideo.dataset.srcSmall;
  // The Sound button belongs to the silent preview; once the player's own controls are up, they carry the volume.
  const showSound = () => {
    sound.hidden = heroVideo.controls;
    sound.setAttribute('aria-pressed', String(!heroVideo.muted));
    sound.textContent = heroVideo.muted ? 'Sound on' : 'Sound off';
  };
  let soundCounted = false;
  const playWithSound = () => {
    if (!soundCounted) { soundCounted = true; track('gameplay-video'); }
    start.hidden = true;
    heroVideo.muted = false;
    heroVideo.controls = true;
    heroVideo.play().catch(() => {});
    showSound();
  };
  start.addEventListener('click', playWithSound);
  sound.addEventListener('click', () => {
    heroVideo.muted = !heroVideo.muted;
    heroVideo.controls = true;
    showSound();
  });
  if (ambient) {
    heroVideo.muted = true;
    heroVideo.preload = 'auto';
    showSound();
    // Plays only while on screen, so it never runs (or downloads more) unseen.
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) heroVideo.play().catch(() => { start.hidden = false; });
        else heroVideo.pause();
      });
    }, { threshold: 0.25 }).observe(heroVideo);
  } else start.hidden = false;
  document.querySelectorAll('[data-watch]').forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault();
    frame.scrollIntoView({ behavior: calmMotion() ? 'auto' : 'smooth', block: 'center' });
    heroVideo.currentTime = 0;
    playWithSound();
  }));
}
function calmMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

// The logo's emblem comes alive once the page has loaded (so it never slows the first paint): an animated copy of
// just the hexagon is laid over it, its first frame identical to the logo. Never under reduced motion.
const logoEmblem = document.querySelector('.logo-emblem');
if (logoEmblem && !calm.matches) {
  window.addEventListener('load', () => {
    logoEmblem.addEventListener('load', () => { logoEmblem.hidden = false; }, { once: true });
    logoEmblem.src = logoEmblem.dataset.motion;
  });
}

// The finishers: each loop is fetched when it comes near, plays only while in view, and never under reduced motion or
// for a visitor who saves data (the picture stays).
if ('IntersectionObserver' in window && !calm.matches && !(navigator.connection && navigator.connection.saveData)) {
  const near = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    target.near = isIntersecting;
    if (!isIntersecting) { if (target.src) target.pause(); return; }
    const first = !target.src; if (first) target.src = target.dataset.src;
    setTimeout(() => { if (target.near) target.play().then(() => target.classList.add('on')).catch(() => {}); }, first ? target.dataset.wait : 0);
  }), { rootMargin: '80px' });
  document.querySelectorAll('.finisher video').forEach((film, i) => { film.dataset.wait = [0, 1300, 600, 900, 300, 1700][i % 6]; near.observe(film); });   // not all in step
}
