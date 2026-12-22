const themeKey = 'mg-project-theme';
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#11141b' : '#faf9f4';
  document.querySelector('.theme')?.setAttribute('aria-pressed', String(dark));
}
function restoreTheme() {
  try { setTheme(localStorage.getItem(themeKey) === 'dark'); } catch { setTheme(false); }
}
restoreTheme();
window.addEventListener('pageshow', restoreTheme);
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.theme');
  toggle.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark')));
  toggle.addEventListener('click', () => {
    const dark = !document.documentElement.classList.contains('dark');
    setTheme(dark);
    try { localStorage.setItem(themeKey, dark ? 'dark' : 'light'); } catch {}
  });

  const picker = document.querySelector('.lang');
  const buttons = picker.querySelectorAll('button[lang]');
  const translations = [...document.querySelectorAll('[data-id], [data-label], [data-alt], [data-description]')].map(node => {
    const [key, property] = node.hasAttribute('data-id') ? ['id', 'textContent']
      : node.hasAttribute('data-label') ? ['label', 'ariaLabel'] : node.hasAttribute('data-alt') ? ['alt', 'alt'] : ['description','content'];
    return {node, property, en: node[property], id: node.dataset[key]};
  });

  function changeLanguage(lang) {
    document.documentElement.lang = lang;
    const contact = document.body.classList.contains('contact-page');
    for (const link of document.querySelectorAll('a[href^="index.html"],a[href^="contact.html"]')) {
      const path = link.getAttribute('href').split(/[?#]/)[0];
      link.setAttribute('href', path + (lang === 'id' ? '?lang=id' : '') + link.hash);
    }
    if (contact) document.title = lang === 'id' ? 'Mega-Project ID — Kontak' : 'Mega-Project ID — Contact Us';
    else document.title = lang === 'id' ? 'Mega-Project ID — Portofolio Sean' : 'Mega-Project ID — Sean’s portfolio';
    for (const entry of translations) entry.node[entry.property] = entry[lang];
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.lang === lang));
  }
  for (const button of buttons) button.addEventListener('click', () => changeLanguage(button.lang));
  picker.hidden = false;
  if (new URLSearchParams(location.search).get('lang') === 'id') changeLanguage('id');

  const slider = document.querySelector('.slider');
  if (slider) {
    const deck = slider.querySelector('.screens');
    const slides = [...deck.children];
    const [autoplay,prev,next] = slider.querySelectorAll('button');
    const status = slider.querySelector('output');
    const dots = slides.map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', slides[(i+1)%slides.length].querySelector('.screen-title').firstChild.textContent.trim());
      dot.setAttribute('aria-controls', deck.id);
      dot.setAttribute('aria-current', String(i === 0));
      dot.onclick = () => {
        const delta = (i+1-current+slides.length)%slides.length;
        if (delta) move(delta > slides.length/2 ? delta-slides.length : delta);
      };
      slider.querySelector('.dots').append(dot);
      return dot;
    });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const timing = { duration: 490, easing: 'cubic-bezier(.22,.75,.22,1)' };

    // Read the current visual position, including any half-finished transition.
    function positions() {
      const cards = new Map();
      for (const card of slides) {
        if (!card.offsetWidth) continue;
        const style = getComputedStyle(card);
        const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? '' : style.transform);
        const {offsetLeft:left, offsetTop:top, offsetWidth:width, offsetHeight:height} = card;
        cards.set(card, {
          width, height, opacity: Number(style.opacity),
          x: left + width/2 + matrix.e, y: top + height/2 + matrix.f,
          rotation: Math.atan2(matrix.b, matrix.a), scale: Math.hypot(matrix.a, matrix.b),
          className: card.className
        });
      }
      return cards;
    }
    function finishMotion() {
      deck.querySelector('.exiting')?.remove();
      for (const card of slides) card.getAnimations().forEach(animation => { if (!animation.animationName) animation.cancel(); });
    }
    reduced.addEventListener('change', finishMotion);

    function animateMove(before, step) {
      const after = positions();
      const travel = step * (after.size === 1 ? 110 : 120);
      for (const [card, to] of after) {
        const from = before.get(card);
        const transform = from
          ? `translate(${from.x-to.x}px,${from.y-to.y}px) rotate(${from.rotation}rad) scale(${from.scale*from.width/to.width},${from.scale*from.height/to.height})`
          : `translateX(${travel}%) rotate(${to.rotation}rad) scale(.94)`;
        card.animate([
          {transform, opacity: from?.opacity ?? 0},
          ...(from ? [] : [{offset:.5, opacity:1}]),
          {transform: `translate(0px,0px) rotate(${to.rotation}rad) scale(1)`, opacity:1}
        ], timing);
      }
      // The departing card is visual only. Keep it out of focus and layout.
      for (const [card, from] of before) {
        if (after.has(card)) continue;
        const copy = card.cloneNode(true);
        copy.className = from.className + ' exiting';
        copy.hidden = false;
        copy.inert = true;
        copy.removeAttribute('href');
        copy.setAttribute('aria-hidden','true');
        Object.assign(copy.style, {
          left: (from.x-from.width/2)+'px', top: (from.y-from.height/2)+'px',
          width: from.width+'px', height: from.height+'px', zIndex:0
        });
        deck.append(copy);
        const pose = `rotate(${from.rotation}rad) scale(${from.scale})`;
        const exit = copy.animate([
          {transform: 'translateX(0%) '+pose, opacity:from.opacity},
          {offset:.5, opacity:from.opacity},
          {transform: `translateX(${-travel}%) ${pose} scale(.94)`, opacity:0}
        ], timing);
        exit.onfinish = () => copy.remove();
      }
    }
    let current = 1;
    let enabled = !reduced.matches;
    let timer, pressing = false;
    let hovering = matchMedia('(hover:hover)').matches && slider.matches(':hover');

    function labelPlayback() {
      const id = document.documentElement.lang === 'id';
      autoplay.classList.toggle('paused', !enabled);
      autoplay.ariaLabel = enabled
        ? (id ? 'Jeda slide otomatis' : 'Pause slideshow')
        : (id ? 'Putar slide otomatis' : 'Play slideshow');
      autoplay.title = autoplay.ariaLabel;
    }
    function schedule() {
      clearTimeout(timer);
      if (!enabled || document.hidden || pressing || hovering || deck.contains(document.activeElement) || slider.querySelector(':focus-visible')) return;
      timer = setTimeout(() => move(1, true), 5000);
    }
    function setPlayback(on) {
      enabled = on;
      labelPlayback();
      schedule();
    }
    autoplay.onclick = () => setPlayback(!enabled);
    for (const button of buttons) button.addEventListener('click', labelPlayback);
    reduced.addEventListener('change', () => setPlayback(false));
    document.addEventListener('visibilitychange', schedule);
    slider.addEventListener('pointerenter', e => {
      hovering = e.pointerType === 'mouse';
      schedule();
    });
    slider.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    slider.addEventListener('focusin', schedule);
    slider.addEventListener('focusout', () => queueMicrotask(schedule));
    slider.addEventListener('pointerdown', () => { pressing = true; schedule(); });
    function release() {
      if (!pressing) return;
      pressing = false;
      schedule();
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    slider.addEventListener('click', schedule);
    setPlayback(enabled);

    function move(step, automatic = false) {
      const before = reduced.matches ? null : positions();
      finishMotion();
      const refocus = deck.contains(document.activeElement);
      current = (current + step + slides.length) % slides.length;
      const visible = [-1,0,1].map(offset => slides[(current + offset + slides.length) % slides.length]);
      for (const slide of slides) {
        slide.hidden = !visible.includes(slide);
        if (slide.hidden) slide.className = "";
      }
      visible.forEach((slide,i) => {
        slide.className = ['track','peak','radar'][i];
        deck.append(slide);
      });
      if (before) animateMove(before,Math.sign(step));
      const number = (current + slides.length - 1) % slides.length + 1;
      dots.forEach((dot,i) => dot.setAttribute('aria-current',String(i === number-1)));
      if (!automatic) status.textContent = visible[1].querySelector('.screen-title').textContent;
      if (!automatic && document.activeElement.closest('.dots')) dots[number-1].focus({preventScroll:true});
      if (refocus) visible[1].focus({preventScroll:true});
      schedule();
    }
    prev.onclick = () => move(-1);
    next.onclick = () => move(1);
    slider.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    });
    let start, swiped = false;
    deck.addEventListener('dragstart', e => e.preventDefault());
    deck.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return;
      start = [e.clientX,e.clientY];
      swiped = false;
    });
    deck.addEventListener('pointercancel', () => { start = null; });
    deck.addEventListener('pointerup', e => {
      if (!start || !e.isPrimary) return;
      const dx = e.clientX - start[0], dy = e.clientY - start[1];
      start = null;
      if (Math.abs(dx) > Math.max(40,Math.abs(dy)*1.3)) {
        swiped = true;
        move(dx < 0 ? 1 : -1);
      }
    });
    deck.addEventListener('click', e => {
      if (swiped && e.detail) e.preventDefault();
      swiped = false;
    }, true);
  }
});
