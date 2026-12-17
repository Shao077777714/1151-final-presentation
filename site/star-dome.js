/* A sky hemisphere viewed from its centre. Positions come from IDs, so new
   messages and replies never move existing stars. No extra rendering library. */
const StarDome = (() => {
  const TAU = Math.PI * 2;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  let camera = null;
  let homeCamera = null;
  let active = null;
  let flight = null;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function hash(value) {
    let n = 2166136261;
    for (const c of String(value)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
    n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function position(id) {
    return { az: hash(id) * TAU, alt: Math.asin(0.18 + hash(id + ':height') * 0.75) };
  }
  function project(point, view, w, h) {
    const delta = point.az - view.yaw;
    const horizontal = Math.cos(point.alt) * Math.cos(delta);
    const depth = Math.sin(point.alt) * Math.sin(view.pitch) + horizontal * Math.cos(view.pitch);
    if (depth <= 0.04) return null;
    const f = h * 0.78;
    return {
      x: w / 2 + Math.cos(point.alt) * Math.sin(delta) * f / depth,
      y: h / 2 - (Math.sin(point.alt) * Math.cos(view.pitch) - horizontal * Math.sin(view.pitch)) * f / depth,
      depth
    };
  }
  const background = Array.from({ length: 1250 }, (_, i) => ({
    az: hash('dust' + i) * TAU,
    alt: Math.asin(hash('height' + i)),
    size: 0.45 + hash('size' + i) * 1.15,
    phase: hash('phase' + i) * TAU
  }));

  function markup(stars) {
    const points = stars.map(s => `<button type="button" hidden class="mood-star dome-star" data-action="read-star" data-id="${esc(s.id)}" style="--light:${moods[s.mood] || '#ffe3ac'}" aria-label="閱讀${esc(s.author)}的${esc(s.mood)}星"><span class="star-sigil" aria-hidden="true">✦</span><span class="star-label">${esc(s.mood)}${s.mine ? ' · 我的星' : ''}</span></button>`).join('');
    const list = stars.map(s => `<li><button type="button" data-dome-read="${esc(s.id)}"><span style="color:${moods[s.mood] || '#ffe3ac'}">✦</span><span>${esc(s.mood)} · ${esc(s.author)}<small>${esc(s.text.slice(0, 36))}</small></span><span aria-hidden="true">↗</span></button></li>`).join('');
    return `<div class="sky-field dome-field play-area" tabindex="0" role="region" aria-label="半球星空，拖曳或用方向鍵環視，點選有光圈的心情星" aria-describedby="dome-help"><canvas class="dome-canvas" aria-hidden="true"></canvas><div class="dome-stars">${points}</div><div class="dome-reticle" aria-hidden="true">＋</div><div class="dome-bearing" aria-hidden="true"></div>${stars.length ? '' : emptyProp('這片夜空正在等第一顆心情星。')}<p class="dome-hint" id="dome-help">拖曳環視 · 點星閱讀<span>也可以用方向鍵探索，或從「星星目錄」選擇。</span></p></div><footer class="room-foot dome-foot"><div class="dome-summary"><span>✧ ${stars.length} 顆心情星</span><span class="dome-visible"></span></div><div class="dome-tools"><button type="button" class="secondary" data-dome-home aria-label="回到初始星空視角">回正視角</button><details class="dome-catalog"><summary>星星目錄</summary><div class="dome-catalog-panel"><h3>散落在夜空的心情</h3><p>選一顆星，前往它的方向。</p><ul>${list || '<li>還沒有心情星。</li>'}</ul></div></details>${btn('✦　發射心情星', 'new-star', '', 'gold')}</div></footer>`;
  }

  function setupCanvas(canvas) {
    const context = canvas.getContext('2d');
    return { context, resize(w, h) {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    } };
  }

  function panBackdrop(host, view, w, h) {
    // Overscan in CSS leaves room to pan the original illustration without
    // exposing its edges. The distant galaxy moves less than nearby stars.
    const x = reduced() ? 0 : -Math.sin(view.yaw - homeCamera.yaw) * w * 0.25;
    const y = reduced() ? 0 : clamp(view.pitch - homeCamera.pitch, -0.9, 0.9) * h * 0.28;
    host.style.setProperty('--sky-pan-x', x + 'px');
    host.style.setProperty('--sky-pan-y', y + 'px');
  }

  function paint(ctx, view, w, h, time = 0) {
    if (!ctx || !w || !h) return;
    ctx.globalAlpha = 1;
    // Keep the original illustrated Milky Way visible beneath the interactive
    // hemisphere and meteor, rather than covering it with a procedural sky.
    ctx.clearRect(0, 0, w, h);
    // Faint altitude arcs make the enclosing dome readable while panning.
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = '#aac8df13';
    for (const altitude of [0, Math.PI / 6, Math.PI / 3]) {
      ctx.beginPath();
      let previous = null;
      for (let i = 0; i <= 180; i++) {
        const p = project({ az: i / 180 * TAU, alt: altitude }, view, w, h);
        if (p && p.x > -w && p.x < w * 2 && p.y > -h && p.y < h * 2) {
          if (previous && Math.abs(p.x - previous.x) < w / 2) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
          previous = p;
        } else previous = null;
      }
      ctx.stroke();
    }
    for (const star of background) {
      const p = project(star, view, w, h);
      if (!p || p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
      ctx.globalAlpha = 0.16 + (1 + Math.sin(time * 0.0006 + star.phase)) * 0.12;
      ctx.fillStyle = star.size > 1.3 ? '#ebdab9' : '#b9cee8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, star.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const shade = ctx.createRadialGradient(w / 2, h / 2, h * 0.12, w / 2, h / 2, Math.max(w, h) * 0.72);
    shade.addColorStop(0, '#02061000');
    shade.addColorStop(1, '#02061055');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  }

  function mount(root, stars) {
    const field = root.querySelector('.dome-field');
    if (!field) return;
    if (!camera) {
      const first = stars.length ? position(stars[0].id) : { az: 0, alt: 0.65 };
      camera = { yaw: first.az, pitch: first.alt };
      homeCamera = { ...camera };
    }
    const home = homeCamera;
    const canvas = field.querySelector('canvas');
    const surface = setupCanvas(canvas);
    const controller = new AbortController();
    const listen = (el, event, fn, opts = {}) => el.addEventListener(event, fn, { ...opts, signal: controller.signal });
    const entries = [...field.querySelectorAll('.dome-star')].map(button => ({ button, point: position(button.dataset.id) }));
    let w = 0, h = 0, raf = 0, last = 0, pointer = null, dragged = false;
    function draw(time = 0) {
      panBackdrop(field, camera, w, h);
      paint(surface.context, camera, w, h, reduced() ? 0 : time);
      let visible = 0;
      for (const { button, point } of entries) {
        const p = project(point, camera, w, h);
        const shown = p && p.x > 32 && p.x < w - 32 && p.y > 38 && p.y < h - 60;
        button.hidden = !shown;
        if (shown) {
          visible++;
          button.style.left = p.x + 'px';
          button.style.top = p.y + 'px';
          button.style.setProperty('--depth', 0.76 + p.depth * 0.24);
        }
      }
      root.querySelector('.dome-visible').textContent = `眼前 ${visible} 顆`;
      const degrees = ((camera.yaw / TAU * 360) % 360 + 360) % 360;
      const direction = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][Math.round(degrees / 45) % 8];
      field.querySelector('.dome-bearing').textContent = `${direction} ${Math.round(degrees)}°　／　仰角 ${Math.round(camera.pitch / Math.PI * 180)}°`;
    }
    function loop(time) {
      raf = 0;
      if (document.hidden || modal.open || !document.getElementById('scope-intro').hidden || flight) return;
      if (time - last > 60) { draw(time); last = time; }
      if (!reduced()) raf = requestAnimationFrame(loop);
    }
    function wake() {
      draw();
      if (!raf && !document.hidden) raf = requestAnimationFrame(loop);
    }
    function move(yaw, pitch) {
      camera.yaw = (yaw + TAU) % TAU;
      camera.pitch = clamp(pitch, 0.06, Math.PI / 2 - 0.025);
      wake();
    }
    function aim(id, focus = true) {
      const point = position(id);
      move(point.az, point.alt);
      if (focus) entries.find(e => e.button.dataset.id === id)?.button.focus({ preventScroll: true });
    }
    listen(field, 'pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      dragged = false;
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: camera.yaw, pitch: camera.pitch };
    });
    listen(field, 'pointermove', e => {
      if (!pointer || e.pointerId !== pointer.id) return;
      const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      if (!dragged) {
        dragged = true;
        field.setPointerCapture(e.pointerId);
        field.focus({ preventScroll: true });
        field.classList.add('is-dragging');
      }
      move(pointer.yaw - dx / (h * 0.78), pointer.pitch + dy / (h * 0.78));
    });
    function release(e) {
      if (!pointer || e.pointerId !== pointer.id) return;
      if (field.hasPointerCapture(e.pointerId)) field.releasePointerCapture(e.pointerId);
      pointer = null;
      field.classList.remove('is-dragging');
    }
    listen(field, 'pointerup', release);
    listen(field, 'pointercancel', release);
    listen(field, 'lostpointercapture', release);
    listen(field, 'click', e => {
      if (dragged && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); }
    }, { capture: true });
    listen(field, 'keydown', e => {
      const step = e.shiftKey ? 0.24 : 0.1;
      const keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (!keys[e.key]) return;
      e.preventDefault();
      field.focus({ preventScroll: true });
      move(camera.yaw + keys[e.key][0], camera.pitch + keys[e.key][1]);
    });
    listen(root.querySelector('[data-dome-home]'), 'click', () => { move(home.yaw, home.pitch); field.focus(); });
    for (const button of root.querySelectorAll('[data-dome-read]')) listen(button, 'click', () => {
      root.querySelector('.dome-catalog').open = false;
      aim(button.dataset.domeRead);
      starDetails(button.dataset.domeRead);
    });
    listen(document, 'visibilitychange', () => {
      cancelAnimationFrame(raf); raf = 0;
      if (!document.hidden) wake();
    });
    // Resume after the telescope or a letter closes, without polling hidden tabs.
    const observer = new MutationObserver(wake);
    observer.observe(modal, { attributes: true, attributeFilter: ['open'] });
    observer.observe(document.getElementById('scope-intro'), { attributes: true, attributeFilter: ['hidden'] });
    const resize = new ResizeObserver(() => {
      w = field.clientWidth; h = field.clientHeight;
      surface.resize(w, h); wake();
    });
    resize.observe(field);
    active = { root, aim, draw, stop() { controller.abort(); observer.disconnect(); resize.disconnect(); cancelAnimationFrame(raf); } };
  }

  function unmount() { active?.stop(); active = null; }
  function reset() { flight?.finish(false); camera = null; homeCamera = null; }

  async function launch(id) {
    if (!active || location.hash !== '#stars') return;
    active.aim(id, false);
    const star = data.stars.find(s => s.id === id);
    if (!star) return;
    if (reduced()) { active.aim(id); return; }
    const dialog = document.createElement('dialog');
    dialog.className = 'star-flight';
    dialog.setAttribute('aria-label', '心情星正在飛往夜空');
    dialog.innerHTML = `<canvas aria-hidden="true"></canvas><div class="flight-caption" role="status"><small>送往夜空的心事</small><p>讓這一束光，替你抵達遠方。</p></div><button type="button" class="secondary flight-skip">略過動畫</button>`;
    document.body.append(dialog);
    const surface = setupCanvas(dialog.querySelector('canvas'));
    const color = moods[star.mood] || '#ffe3ac';
    let w, h, raf = 0, elapsed = 0, last = null, done = false;
    const view = { ...camera };
    return new Promise(resolve => {
      const finish = (focus = true) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        resize.disconnect();
        document.removeEventListener('visibilitychange', visibility);
        preference.removeEventListener('change', motionChanged);
        dialog.close(); dialog.remove(); flight = null;
        if (focus) active?.aim(id);
        resolve();
      };
      flight = { finish };
      const preference = matchMedia('(prefers-reduced-motion: reduce)');
      const motionChanged = () => { if (preference.matches) finish(); };
      preference.addEventListener('change', motionChanged);
      const resize = new ResizeObserver(() => {
        w = dialog.clientWidth; h = dialog.clientHeight;
        panBackdrop(dialog, view, w, h);
        surface.resize(w, h);
      });
      dialog.querySelector('button').onclick = () => finish();
      dialog.addEventListener('cancel', e => { e.preventDefault(); finish(); });
      function visibility() {
        cancelAnimationFrame(raf); last = null;
        if (!document.hidden) raf = requestAnimationFrame(frame);
      }
      document.addEventListener('visibilitychange', visibility);
      const curve = t => {
        const u = 1 - t;
        const destinationY = (active?.root.querySelector('.dome-field').clientHeight || h) / 2;
        return { x: w * (u * u * 0.16 + 2 * u * t * 0.65 + t * t * 0.5), y: h * (u * u * 1.12 + 2 * u * t * 0.68) + t * t * destinationY };
      };
      function frame(time) {
        if (done || document.hidden) return;
        if (last !== null) elapsed += Math.min(time - last, 80);
        last = time;
        const ctx = surface.context;
        if (!ctx) { finish(); return; }
        paint(ctx, view, w, h, time);
        const t = clamp(elapsed / 2100, 0, 1);
        const progress = 1 - (1 - t) ** 2;
        const head = curve(progress);
        if (t < 1) {
          ctx.lineCap = 'round';
          for (let i = 35; i > 0; i--) {
            const p = curve(Math.max(0, progress - i * 0.006));
            const q = curve(Math.max(0, progress - (i - 1) * 0.006));
            ctx.strokeStyle = color;
            ctx.globalAlpha = (1 - i / 36) * 0.85;
            ctx.lineWidth = (1 - i / 36) * (3 + 5 * (1 - t));
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        const burst = clamp((elapsed - 2100) / 1000, 0, 1);
        const glow = elapsed < 2100 ? 23 - t * 11 : 13 + Math.sin(burst * Math.PI) * 95;
        const halo = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, glow);
        halo.addColorStop(0, '#fff8e7'); halo.addColorStop(0.12, color); halo.addColorStop(1, color + '00');
        ctx.fillStyle = halo;
        ctx.fillRect(head.x - glow, head.y - glow, glow * 2, glow * 2);
        ctx.fillStyle = '#fff8e7';
        ctx.beginPath(); ctx.arc(head.x, head.y, 2.5, 0, TAU); ctx.fill();
        if (elapsed >= 2100) {
          // One soft arrival flare; no repeated or screen-filling strobe.
          ctx.globalAlpha = Math.sin(burst * Math.PI) * 0.8;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(head.x, head.y, 8 + burst * 92, 0, TAU); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(head.x - glow * 1.1, head.y); ctx.lineTo(head.x + glow * 1.1, head.y);
          ctx.moveTo(head.x, head.y - glow * 0.65); ctx.lineTo(head.x, head.y + glow * 0.65); ctx.stroke();
          ctx.globalAlpha = 1;
          dialog.querySelector('.flight-caption p').textContent = '你的心情，在這裡亮起。';
        }
        if (elapsed >= 3400) finish();
        else raf = requestAnimationFrame(frame);
      }
      dialog.showModal(); resize.observe(dialog);
      w = dialog.clientWidth; h = dialog.clientHeight; surface.resize(w, h);
      panBackdrop(dialog, view, w, h);
      raf = requestAnimationFrame(frame);
    });
  }
  return { markup, mount, unmount, reset, launch, position, project };
})();
