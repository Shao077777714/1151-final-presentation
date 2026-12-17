/* Complete illustrated people: each frame already includes body, hair and headwear. */
const WornTraveler = (() => {
  const images = new Map();
  const pending = new WeakMap();

  function lookup(accessory, outfit, facing) {
    if (typeof WORN_TRAVELER_ART === 'undefined') return null;
    const entry = WORN_TRAVELER_ART.accessories[accessory];
    if (!entry) return null;
    const [group, row] = entry;
    const atlas = WORN_TRAVELER_ART.atlases[group + '-' + outfit]
      || WORN_TRAVELER_ART.atlases[group + '-traveler'];
    const column = facing === 'up' ? 2 : ['left', 'right'].includes(facing) ? 1 : 0;
    return { atlas, frame: atlas.frames[row][column], column };
  }
  function cancel(canvas) {
    const job = pending.get(canvas);
    job?.record.waiting.delete(canvas);
    pending.delete(canvas);
  }
  function imageRecord(src) {
    if (images.has(src)) return images.get(src);
    const image = new Image();
    const record = { image, status: 'loading', waiting: new Map() };
    images.set(src, record);
    function settled(status) {
      record.status = status;
      const jobs = [...record.waiting.entries()];
      record.waiting.clear();
      for (const [canvas, job] of jobs) {
        if (pending.get(canvas) !== job) continue;
        pending.delete(canvas);
        if (canvas.isConnected) paintTraveler(canvas, ...job.pose);
      }
    }
    image.addEventListener('load', () => settled(image.naturalWidth ? 'ready' : 'error'), { once: true });
    image.addEventListener('error', () => settled('error'), { once: true });
    image.src = src;
    return record;
  }
  function paint(canvas, ctx, scale, facing, step, outfit, accessory) {
    const art = lookup(accessory, outfit, facing);
    if (!art) return false;
    const record = imageRecord(art.atlas.src);
    canvas.dataset.wornAccessory = accessory;
    canvas.dataset.wornOutfit = outfit;
    canvas.dataset.wornFacing = facing;
    canvas.dataset.artStatus = record.status;
    if (record.status === 'loading') {
      const job = { record, pose: [facing, step, outfit, accessory] };
      record.waiting.set(canvas, job);
      pending.set(canvas, job);
      return false;
    }
    if (record.status === 'error') return false;
    const stride = step === 1 ? 1 : step === 2 ? -1 : 0;
    const angle = stride * .013;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    if (facing === 'left') { ctx.translate(52, 0); ctx.scale(-1, 1); }
    // Rock the complete figure around its soles; every direction keeps its own art.
    ctx.translate(26, 99); ctx.rotate(angle); ctx.translate(-26, -99);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(record.image, ...art.frame.crop, ...art.frame.draw);
    ctx.restore();
    const [hx, hy] = art.frame.hand;
    const handX = 26 + (hx-26)*Math.cos(angle) - (hy-99)*Math.sin(angle);
    canvas.dataset.handX = String(facing === 'left' ? 52-handX : handX);
    canvas.dataset.handY = String(99 + (hx-26)*Math.sin(angle) + (hy-99)*Math.cos(angle));
    canvas.dispatchEvent(new Event('travelerart', { bubbles: true }));
    return true;
  }
  return { paint, cancel, lookup };
})();
