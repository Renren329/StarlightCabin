// This runs beside the built-in editor. Only committed album entries are exported.
;(() => {
  const blank = pristineSamples();
  const originals = blank ? drafts.map(photo => ({...photo})) : [];
  const opener = document.createElement('button');
  opener.id = 'gatePhotos';
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/>
    <circle cx="8" cy="9" r="1.6"/><path d="M3 17l5-4 3 2 5-5 5 6"/></svg>
    <span>放入我的照片</span><small></small><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
  // Recipients open straight into the original welcome screen.
  if (blank) gate.querySelector('.gate-choices').append(opener);

  const replaceAll = document.createElement('button');
  replaceAll.id = 'replaceAllPhotos';
  replaceAll.className = 'text-button';
  replaceAll.textContent = '整组替换';
  replaceAll.setAttribute('aria-haspopup', 'dialog');
  byId('addFiles').after(replaceAll);
  const disclosure = document.createElement('p');
  disclosure.className = 'album-disclosure';
  disclosure.textContent = '批量添加会保留已有照片。想从头选，请点「整组替换」。分享文件包含相册、信件和配乐，请确认后再发送。';
  byId('editMsg').after(disclosure);

  const spots = window.cabinSpots;
  const destinations = [
    ['', {label:'自动安排'}], ['tree', {label:'只挂树'}], ...Object.entries(spots)
  ];
  const treeNote = '所有照片都会挂在圣诞树上';
  const assigned = (album, key) => album.filter(p => p.spot === key).length;
  function automaticPlaces(album, index) {
    return Object.entries(spots)
      .filter(([key]) => window.cabinPhotoSlots(album, key).includes(index))
      .map(([, spot]) => spot.label).join('、');
  }
  const edit = document.createElement('div');
  edit.className = 'spot-field';
  edit.innerHTML = `<label for="editSpot">在小屋里额外展示</label>
    <select id="editSpot" aria-describedby="editSpotNote"></select>
    <p id="editSpotNote" role="status"></p>`;
  byId('editPreview').closest('.edit-image').after(edit);
  const editSpot = byId('editSpot');
  window.refreshSpotEditor = () => {
    const current = drafts[activeSlot]?.spot || '';
    editSpot.disabled = replaceAll.disabled = readingFile;
    editSpot.replaceChildren(...destinations.map(([key, {label, count}]) => {
      const n = count ? assigned(drafts, key) : 0;
      const option = new Option(count ? label + '  ·  ' + n + ' / ' + count : label, key);
      option.disabled = !!count && n >= count && current !== key;
      return option;
    }));
    editSpot.value = current;
    const auto = current ? '' : automaticPlaces(drafts, activeSlot);
    byId('editSpotNote').textContent = treeNote + '。' + (current
      ? (current === 'tree' ? '这张照片只挂在树上。' : '这张照片也会出现在' + spots[current].label + '。')
      : auto ? '这张还会出现在' + auto + '。' : '这张目前只挂在树上。');
  };
  editSpot.onchange = () => {
    const key = editSpot.value;
    if (!readingFile && (!spots[key] || assigned(drafts, key) < spots[key].count)) {
      drafts[activeSlot].spot = key;
      albumDirty = true;
    }
    window.refreshSpotEditor();
  };
  window.refreshSpotEditor();

  const panel = document.createElement('dialog');
  panel.id = 'photoPicker';
  panel.setAttribute('aria-labelledby', 'pickerTitle');
  panel.setAttribute('aria-describedby', 'pickerNote');
  panel.innerHTML = `
    <button id="pickerClose" aria-label="关闭"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
    <h2 id="pickerTitle">把照片挂上树</h2>
    <p class="picker-intro"><strong>${treeNote}</strong>，也可另选一处展示。</p>
    <p id="pickerNote"></p>
    <input id="pickerFiles" type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif">
    <button id="pickerDrop">
      <svg viewBox="0 0 60 46" aria-hidden="true"><path d="M14 36l-8 1-4-29 30-4 .6 5"/>
        <g transform="rotate(7 35 26)"><rect x="14" y="10" width="39" height="32" rx="2"/>
        <path d="M19 33l9-10 5 5 7-8 8 11M20 36h27"/><circle cx="24" cy="18" r="2"/></g>
        <path d="M50 1v10m-5-5h10"/></svg>
      <strong>选择照片</strong>
      <span>可多选，也可以把照片拖到这里</span>
    </button>
    <div id="pickerSelection" hidden>
      <div class="picker-album">
        <div class="picker-tools"><span id="pickerCount"></span>
          <button id="pickerAll">全选</button>
          <button id="pickerAdd">添加</button><button id="pickerReplace">重新选择</button><button id="pickerClear">清空</button>
        </div>
        <div id="pickerGrid"></div>
      </div>
      <div class="spot-section">
        <div id="spotPrompt" aria-live="polite"></div>
        <div id="pickerSpots" role="group" aria-label="额外展示位置"></div>
        <p class="spot-help">数字表示已指定张数和上限。未指定的位置会从「自动安排」里挑选照片。</p>
      </div>
    </div>
    <p id="pickerStatus" role="status"></p>
    <div class="picker-actions" hidden>
      <button id="pickerSave">下载小屋 HTML</button>
      <button id="pickerUse">进入小屋</button>
    </div>`;
  document.body.append(panel);
  const input = byId('pickerFiles'), grid = byId('pickerGrid'), status = byId('pickerStatus');
  const close = byId('pickerClose'), save = byId('pickerSave'), use = byId('pickerUse');
  const drop = byId('pickerDrop'), selection = byId('pickerSelection');
  const spotButtons = byId('pickerSpots'), prompt = byId('spotPrompt'), all = byId('pickerAll');
  const marked = new Set();
  let selected = [], editing = false, appending = false, busy = false, saving = false;
  let revision = 0, applied = 0, job = 0;

  function setBusy(value) {
    busy = value;
    for (const b of panel.querySelectorAll('button,input[type=checkbox]')) b.disabled = b === close ? saving : value;
  }
  function roomLeft(key) {
    return spots[key].count - selected.filter(p => p.spot === key && !marked.has(p)).length;
  }
  function badges() {
    const names = selected.map(p => p.spot ? (spots[p.spot]?.label || '只挂树') : '自动安排');
    for (let i = 0; i < selected.length; i++) {
      const row = grid.children[i], photo = selected[i];
      row.querySelector('input').checked = marked.has(photo);
      row.querySelector('label').title = '照片 ' + (i + 1) + ' · ' + names[i];
      row.querySelector('span').textContent = names[i];
      row.classList.toggle('placed', !!photo.spot);
    }
    all.textContent = marked.size ? '取消勾选' : '全选';
    prompt.textContent = marked.size
      ? '已勾选 ' + marked.size + ' 张，请选展示位置'
      : '先勾选照片，再选展示位置';
    for (const b of spotButtons.children) {
      const key = b.dataset.spot;
      if (!spots[key]) continue;
      const n = assigned(selected, key), limit = spots[key].count;
      b.querySelector('small').textContent = n + '/' + limit;
      b.classList.toggle('occupied', n > 0);
      b.classList.toggle('limited', marked.size > roomLeft(key));
    }
  }
  function placePhotos(key) {
    if (busy) return;
    if (!marked.size) {
      status.textContent = '点照片可勾选，支持一次放多张。';
      return;
    }
    if (spots[key] && marked.size > roomLeft(key)) {
      const left = roomLeft(key);
      status.textContent = spots[key].label + '最多放 ' + spots[key].count + ' 张。' +
        (left ? '请减少勾选，当前可放 ' + left + ' 张。' : '请先把原来的照片移到别处。');
      return;
    }
    for (const photo of marked) photo.spot = key;
    status.textContent = marked.size + ' 张照片' + (spots[key] ? '也会出现在' + spots[key].label :
      key === 'tree' ? '只挂在圣诞树上' : '已恢复自动安排') + '。';
    revision++;
    marked.clear();
    badges();
  }
  for (const [key, {label, count}] of destinations) {
    const b = document.createElement('button');
    b.dataset.spot = key;
    b.textContent = label;
    if (count) b.append(document.createElement('small'));
    b.onclick = () => placePhotos(key);
    spotButtons.append(b);
  }
  all.onclick = () => {
    if (marked.size) marked.clear();
    else selected.forEach(p => marked.add(p));
    status.textContent = '';
    badges();
  };
  function render(message = '') {
    const count = selected.length;
    marked.clear();
    drop.hidden = count > 0;
    panel.classList.toggle('has-photos', !!count);
    (count ? panel.querySelector('.spot-section') : panel).insertBefore(status, count ? null : save.parentElement);
    selection.hidden = save.parentElement.hidden = !count;
    byId('pickerCount').textContent = '共 ' + count + ' 张';
    status.textContent = message;
    grid.replaceChildren(...selected.map((photo, i) => {
      const row = document.createElement('div');
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.setAttribute('aria-label', '勾选第 ' + (i + 1) + ' 张照片');
      box.type = 'checkbox';
      box.onchange = () => {
        if (box.checked) marked.add(photo);
        else marked.delete(photo);
        status.textContent = '';
        if (marked.size === 1) {
          const p = marked.values().next().value;
          const places = p.spot ? '' : automaticPlaces(selected, selected.indexOf(p));
          if (places) status.textContent = '这张照片目前还会出现在' + places + '。';
        }
        badges();
      };
      const thumb = new Image();
      thumb.src = photo.thumb;
      thumb.alt = '照片 ' + (i + 1);
      const button = document.createElement('button');
      button.setAttribute('aria-label', '移除第 ' + (i + 1) + ' 张照片');
      button.innerHTML = '<svg aria-hidden="true"><use href="#i-close"/></svg>';
      button.onclick = () => {
        selected.splice(i, 1);
        revision++;
        render();
        (grid.children[Math.min(i, selected.length - 1)]?.lastElementChild || drop).focus();
      };
      label.append(thumb, box, document.createElement('span'));
      row.append(label, button);
      return row;
    }));
    badges();
  }
  function show(inEditor) {
    if (readingFile || waitingCamera || panel.open) return;
    editing = inEditor;
    byId('pickerTitle').textContent = editing ? '替换全部照片' : '把照片挂上树';
    byId('pickerNote').textContent = editing
      ? '确认后，旧照片和照片留言会全部移除，信件与配乐会保留。关闭此窗口可取消替换。'
      : '照片仅在本机处理。分享文件含照片，请确认收件人。';
    save.hidden = editing;
    use.textContent = editing ? '确认替换' : '进入小屋';
    if (editing) selected = [];
    render();
    panel.showModal();
    (selected.length ? byId('pickerAdd') : drop).focus();
  }
  opener.onclick = () => show(false);
  replaceAll.onclick = () => show(true);

  function choose(append) {
    appending = append;
    input.click();
  }
  drop.onclick = byId('pickerReplace').onclick = () => choose(false);
  byId('pickerAdd').onclick = () => choose(true);
  byId('pickerClear').onclick = () => {
    selected = [];
    revision++;
    render(editing ? '已清空新选择。原相册尚未更改。' : '已清空选择，未选照片时会展示冬日插画。');
    drop.focus();
  };
  async function read(files, append) {
    if (!files.length || busy || !panel.open) return;
    const token = ++job, batch = [];
    setBusy(true);
    // Decode one file at a time. Use canvas pixels, never filenames or EXIF.
    for (const [index, file] of files.entries()) {
      status.textContent = '正在处理第 ' + (index + 1) + ' 张，共 ' + files.length + ' 张…';
      try {
        if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type)) continue;
        const art = await formattedImage(file);
        if (imageData(art.image) && imageData(art.thumb)) batch.push(art);
      } catch { /* Keep the other photos when one cannot be decoded. */ }
      if (token !== job) return;
    }
    if (batch.length) {
      selected = append ? selected.concat(batch) : batch;
      revision++;
    }
    const failed = files.length - batch.length;
    render(failed ? failed + ' 张未读出，请换用 JPG、PNG 或 WebP。' : '');
    setBusy(false);
    grid.scrollTop = append ? grid.scrollHeight : 0;
    (selected.length ? all : drop).focus({preventScroll: true});
  }
  input.onchange = () => {
    const files = Array.from(input.files);
    input.value = '';
    read(files, appending);
  };
  panel.ondragover = event => {
    event.preventDefault();
    event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
  };
  panel.ondrop = event => {
    event.preventDefault();
    read(Array.from(event.dataTransfer.files), true);
  };
  // Keep a confirmed whole-album replacement separate from the editor's
  // append operation, including its undo history and photo annotations.
  function apply() {
    if (!editing && revision === applied) return;
    const next = selected.length
      ? selected.map((art, i) => ({...art, name: '照片 ' + (i + 1), place: '', note: ''}))
      : originals.map(photo => ({...photo}));
    removed = null;
    drafts.splice(0, drafts.length, ...next);
    albumDirty = true;
    showSlot(0, true);
    commitAlbum();
    applied = revision;
    if (editing) editMessage('已替换为 ' + next.length + ' 张新照片。旧照片和留言已移除。');
    else opener.querySelector('small').textContent = selected.length ? selected.length + ' 张' : '';
  }
  function finish(confirm) {
    if (saving) return;
    job++;
    setBusy(false);
    if (!editing || confirm) apply();
    panel.close();
    marked.clear();
    grid.replaceChildren();
    if (editing) selected = [];
    if (confirm && !editing) enter.click();
  }
  close.onclick = () => finish(false);
  use.onclick = () => finish(true);
  panel.onkeydown = event => event.stopPropagation();
  panel.oncancel = event => { event.preventDefault(); finish(false); };
  save.onclick = async () => {
    saving = true;
    setBusy(true);
    status.textContent = '正在打包小屋…';
    try {
      apply();
      await exportGift();
      status.textContent = '已生成独立的 HTML 文件，可从下载列表打开。';
    } catch {
      status.textContent = '生成失败，请减少照片数量后重试。';
    } finally {
      saving = false;
      setBusy(false);
    }
  };
})();
