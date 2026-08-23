import './ui.css';

const DEFAULT_CONTROLS = [
  { key: 'WASD', label: 'Moverse' },
  { key: 'RATÓN', label: 'Mirar' },
  { key: 'SHIFT', label: 'Correr' },
  { key: 'E', label: 'Interactuar' },
  { key: 'ESC', label: 'Pausa' }
];

const PROMPT_RE = /^\[([^\]]+)\]\s*(.*)$/;
const TYPE_INTERVAL_MS = 16;

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function chip(label) {
  return el('span', 'gui-key-chip gui-cut-sm', String(label));
}

function button(label, extraCls) {
  const btn = el('button', 'gui-btn gui-cut' + (extraCls ? ' ' + extraCls : ''), label);
  btn.type = 'button';
  return btn;
}

function controlGrid(controls) {
  const grid = el('div', 'gui-controls-grid');
  for (const c of controls || []) {
    const row = el('div', 'gui-controls-row');
    row.appendChild(chip(c.key));
    row.appendChild(el('span', 'gui-controls-label', c.label));
    grid.appendChild(row);
  }
  return grid;
}

export class GameUI {
  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'game-ui';

    this._roomTimer = 0;
    this._dlgTimer = 0;
    this._dlgFull = '';
    this._dlgIdx = 0;
    this._typing = false;
    this._dlgClose = null;
    this._introCb = null;
    this._started = false;
    this._introHideTimer = 0;
    this._pauseCb = null;
    this._endCb = null;
    this._objRows = [];
    this._lastControls = DEFAULT_CONTROLS;

    this._buildCrosshair();
    this._buildRoomTitle();
    this._buildPrompt();
    this._buildToasts();
    this._buildObjectives();
    this._buildDialogue();
    this._buildPause();
    this._buildEnd();
    this._buildIntro();

    const vignette = el('div', 'gui-vignette');
    vignette.setAttribute('aria-hidden', 'true');
    const scanlines = el('div', 'gui-scanlines');
    scanlines.setAttribute('aria-hidden', 'true');

    this.root.append(vignette, scanlines);
    document.body.appendChild(this.root);
  }

  _buildCrosshair() {
    this.crosshairEl = el('div', 'gui-crosshair');
    this.crosshairEl.setAttribute('aria-hidden', 'true');
    this.root.appendChild(this.crosshairEl);
  }

  _buildRoomTitle() {
    this.roomTitleEl = el('div', 'gui-room-title');
    this.root.appendChild(this.roomTitleEl);
  }

  _buildPrompt() {
    this.promptEl = el('div', 'gui-prompt gui-panel gui-cut');
    this.promptEl.setAttribute('role', 'status');
    this.promptEl.classList.add('gui-hidden');
    this.root.appendChild(this.promptEl);
  }

  _buildToasts() {
    this.toastsEl = el('div', 'gui-toasts');
    this.toastsEl.setAttribute('role', 'status');
    this.toastsEl.setAttribute('aria-live', 'polite');
    this.root.appendChild(this.toastsEl);
  }

  _buildObjectives() {
    this.objSec = el('section', 'gui-objectives gui-panel gui-cut');
    this.objSec.appendChild(el('h3', null, 'OBJETIVOS'));
    this.objList = el('ul', 'gui-objectives-list');
    this.objList.setAttribute('role', 'list');
    this.objSec.appendChild(this.objList);
    this.objSec.classList.add('gui-hidden');
    this.root.appendChild(this.objSec);
  }

  _buildDialogue() {
    this.dlgSec = el('aside', 'gui-dialogue gui-panel gui-cut');
    this.dlgSec.setAttribute('role', 'dialog');

    const header = el('header', 'gui-dialogue-header');
    for (const tone of ['red', 'amber', 'green']) {
      const dot = el('span', 'gui-dot ' + tone);
      dot.setAttribute('aria-hidden', 'true');
      header.appendChild(dot);
    }
    this.dlgName = el('span', 'gui-dialogue-name');
    header.appendChild(this.dlgName);

    this.dlgBody = el('div', 'gui-dialogue-body');
    this.dlgText = document.createTextNode('');
    this.dlgCursor = el('span', 'gui-tw-cursor', '▌');
    this.dlgCursor.setAttribute('aria-hidden', 'true');
    this.dlgBody.append(this.dlgText, this.dlgCursor);

    const footer = el('footer', 'gui-dialogue-footer');
    footer.appendChild(chip('E'));
    footer.appendChild(el('span', null, 'CERRAR'));

    this.dlgSec.append(header, this.dlgBody, footer);
    this.dlgSec.addEventListener('click', () => this.advanceTypewriter());
    this.dlgSec.classList.add('gui-hidden');
    this.root.appendChild(this.dlgSec);
  }

  _buildPause() {
    this.pauseSec = el('section', 'gui-pause');
    this.pauseSec.setAttribute('role', 'dialog');
    this.pauseSec.setAttribute('aria-label', 'Pausa');

    const panel = el('div', 'gui-pause-panel gui-center-panel gui-panel gui-cut');
    panel.appendChild(el('h2', 'gui-hud-title', 'PAUSA'));
    this.pauseRecap = el('div', null);
    panel.appendChild(this.pauseRecap);
    this.pauseBtn = button('REANUDAR');
    this.pauseBtn.addEventListener('click', () => {
      const cb = this._pauseCb;
      this.closePause();
      if (cb) cb();
    });
    panel.appendChild(this.pauseBtn);

    this.pauseSec.appendChild(panel);
    this.pauseSec.classList.add('gui-hidden');
    this.root.appendChild(this.pauseSec);
  }

  _buildEnd() {
    this.endSec = el('section', 'gui-end');
    this.endSec.setAttribute('role', 'dialog');
    this.endSec.setAttribute('aria-label', 'Energía restaurada');

    const flash = el('div', 'gui-end-flash');
    flash.setAttribute('aria-hidden', 'true');
    const sweep = el('div', 'gui-end-sweep');
    sweep.setAttribute('aria-hidden', 'true');

    const inner = el('div', 'gui-end-inner');
    inner.appendChild(el('h2', 'gui-hud-title', 'ENERGÍA RESTAURADA'));

    const stats = el('dl', 'gui-end-stats');
    stats.appendChild(el('dt', null, 'Tiempo de misión'));
    this.endTimeVal = el('dd', null, '--:--');
    stats.appendChild(this.endTimeVal);
    stats.appendChild(el('dt', null, 'Registros recuperados'));
    this.endLogsVal = el('dd', null, '0 / 0');
    stats.appendChild(this.endLogsVal);
    inner.appendChild(stats);

    this.endBtn = button('SEGUIR EXPLORANDO');
    this.endBtn.addEventListener('click', () => {
      const cb = this._endCb;
      this._endCb = null;
      this.closeEnd();
      if (cb) cb();
    });
    inner.appendChild(this.endBtn);

    const panel = el('div', 'gui-end-panel gui-center-panel gui-panel gui-cut');
    panel.append(flash, sweep, inner);
    this.endSec.appendChild(panel);
    this.endSec.classList.add('gui-hidden');
    this.root.appendChild(this.endSec);
  }

  _buildIntro() {
    this.introSec = el('section', 'gui-intro');

    const stars = el('div', 'gui-stars');
    const nebula = el('div', 'gui-nebula');
    const horizon = el('div', 'gui-horizon');
    stars.setAttribute('aria-hidden', 'true');
    nebula.setAttribute('aria-hidden', 'true');
    horizon.setAttribute('aria-hidden', 'true');

    const content = el('div', 'gui-intro-content');
    this.introTitle = el('h1', 'gui-intro-title');
    this.introSub = el('p', 'gui-intro-subtitle');
    this.introControlsBox = el('div', null);
    this.introBtn = button('INICIAR');
    this.introBtn.classList.add('gui-intro-start');

    this.loadingWrap = el('div', 'gui-loading gui-hidden');
    const track = el('div', 'gui-loading-track');
    this.loadingFill = el('div', 'gui-loading-fill');
    track.appendChild(this.loadingFill);
    this.loadingPct = el('span', 'gui-loading-pct', '0%');
    this.loadingWrap.append(track, this.loadingPct);

    content.append(this.introTitle, this.introSub, this.introControlsBox, this.introBtn, this.loadingWrap);

    const footer = el('div', 'gui-intro-footer', 'ESTACIÓN KHIONE-7 · SISTEMA DE INTERFAZ v2.1');
    footer.setAttribute('aria-hidden', 'true');

    this.introSec.append(stars, nebula, horizon, content, footer);
    this.introSec.classList.add('gui-hidden');
    this.root.appendChild(this.introSec);

    this.introBtn.addEventListener('click', () => {
      if (this._started) return;
      this._started = true;
      const cb = this._introCb;
      if (cb) cb();
    });
  }

  showIntro(opts) {
    const o = opts || {};
    this._introCb = typeof o.onStart === 'function' ? o.onStart : null;
    this._started = false;
    this.introTitle.textContent = o.title ?? '';
    this.introSub.textContent = o.subtitle ?? '';
    const controls = Array.isArray(o.controls) && o.controls.length ? o.controls : DEFAULT_CONTROLS;
    this._lastControls = controls;
    this.introControlsBox.replaceChildren(controlGrid(controls));
    this.introBtn.textContent = o.buttonLabel ?? 'INICIAR';
    this.hideLoading();
    this.introSec.classList.remove('gui-fade-out', 'gui-hidden');
  }

  closeIntro() {
    const sec = this.introSec;
    if (sec.classList.contains('gui-hidden')) return;
    sec.classList.add('gui-fade-out');
    clearTimeout(this._introHideTimer);
    const finish = () => {
      clearTimeout(this._introHideTimer);
      sec.removeEventListener('transitionend', onEnd);
      sec.classList.add('gui-hidden');
      sec.classList.remove('gui-fade-out');
    };
    const onEnd = (e) => {
      if (e.target === sec && e.propertyName === 'opacity') finish();
    };
    sec.addEventListener('transitionend', onEnd);
    this._introHideTimer = setTimeout(finish, 750);
  }

  setLoading(p01) {
    const p = Math.min(1, Math.max(0, Number(p01) || 0));
    this.loadingWrap.classList.remove('gui-hidden');
    this.loadingFill.style.width = (p * 100).toFixed(1) + '%';
    this.loadingPct.textContent = Math.round(p * 100) + '%';
  }

  hideLoading() {
    this.loadingWrap.classList.add('gui-hidden');
  }

  setPrompt(text) {
    const p = this.promptEl;
    if (text == null || text === '') {
      p.replaceChildren();
      p.classList.remove('pulse');
      p.classList.add('gui-hidden');
      return;
    }
    p.replaceChildren();
    const m = PROMPT_RE.exec(String(text));
    if (m) {
      p.appendChild(chip(m[1]));
      p.appendChild(el('span', 'gui-controls-label', m[2]));
    } else {
      p.appendChild(el('span', 'gui-controls-label', String(text)));
    }
    p.classList.remove('pulse');
    void p.offsetWidth;
    p.classList.add('pulse');
    p.classList.remove('gui-hidden');
  }

  toast(text, ms = 3500) {
    this._pushToast(String(text), ms, false);
  }

  flashToastAlert(text) {
    this._pushToast(String(text), 3500, true);
  }

  _pushToast(text, ms, alert) {
    while (this.toastsEl.children.length >= 4) this.toastsEl.firstElementChild.remove();
    const t = el('div', 'gui-toast gui-panel gui-cut-sm' + (alert ? ' alert' : ''), text);
    this.toastsEl.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 500);
    }, Math.max(0, ms));
  }

  setObjectives(items) {
    const list = Array.isArray(items) ? items : [];
    if (list.length === 0) {
      this._objRows = [];
      this.objList.replaceChildren();
      this.objSec.classList.add('gui-hidden');
      return;
    }
    this.objSec.classList.remove('gui-hidden');
    if (this._objRows.length !== list.length) {
      this.objList.replaceChildren();
      this._objRows = list.map(() => {
        const li = el('li', 'gui-objective');
        li.setAttribute('role', 'listitem');
        const box = el('span', 'gui-check');
        box.setAttribute('aria-hidden', 'true');
        const txt = el('span', 'gui-objective-txt');
        li.append(box, txt);
        this.objList.appendChild(li);
        return { li, txt };
      });
    }
    list.forEach((it, i) => {
      const row = this._objRows[i];
      row.txt.textContent = it.text ?? '';
      row.li.classList.toggle('done', !!it.done);
    });
  }

  showRoomTitle(name) {
    const r = this.roomTitleEl;
    r.textContent = name ?? '';
    r.classList.remove('show');
    void r.offsetWidth;
    r.classList.add('show');
    clearTimeout(this._roomTimer);
    this._roomTimer = setTimeout(() => r.classList.remove('show'), 2400);
  }

  showDialogue(opts) {
    const o = opts || {};
    if (this.isDialogueOpen()) this.closeDialogue();
    this.dlgName.textContent = o.title ?? '';
    this.dlgSec.setAttribute('aria-label', o.title || 'Terminal');
    this.dlgText.data = '';
    this._dlgFull = String(o.body ?? '');
    this._dlgIdx = 0;
    this._typing = true;
    this._dlgClose = typeof o.onClose === 'function' ? o.onClose : null;
    clearInterval(this._dlgTimer);
    this.dlgSec.classList.remove('gui-hidden');
    this.dlgBody.scrollTop = 0;
    this._dlgTimer = setInterval(() => {
      this._dlgIdx++;
      this.dlgText.data = this._dlgFull.slice(0, this._dlgIdx);
      this.dlgBody.scrollTop = this.dlgBody.scrollHeight;
      if (this._dlgIdx >= this._dlgFull.length) {
        clearInterval(this._dlgTimer);
        this._dlgTimer = 0;
        this._typing = false;
      }
    }, TYPE_INTERVAL_MS);
  }

  advanceTypewriter() {
    if (!this.isDialogueOpen() || !this._typing) return;
    clearInterval(this._dlgTimer);
    this._dlgTimer = 0;
    this._typing = false;
    this.dlgText.data = this._dlgFull;
  }

  isDialogueOpen() {
    return !this.dlgSec.classList.contains('gui-hidden');
  }

  closeDialogue() {
    if (!this.isDialogueOpen()) return;
    clearInterval(this._dlgTimer);
    this._dlgTimer = 0;
    this._typing = false;
    this.dlgSec.classList.add('gui-hidden');
    const cb = this._dlgClose;
    this._dlgClose = null;
    if (cb) cb();
  }

  showPause(opts) {
    const o = opts || {};
    this._pauseCb = typeof o.onResume === 'function' ? o.onResume : null;
    this.pauseRecap.replaceChildren(controlGrid(this._lastControls));
    this.pauseSec.classList.remove('gui-hidden');
  }

  closePause() {
    this.pauseSec.classList.add('gui-hidden');
  }

  showEnd(stats, onContinue) {
    const s = stats || {};
    this._endCb = typeof onContinue === 'function' ? onContinue : null;
    this.endTimeVal.textContent = s.timeStr ?? '--:--';
    const found = Number(s.logsFound) || 0;
    const total = Number(s.logsTotal) || 0;
    this.endLogsVal.textContent = found + ' / ' + total;
    this.endLogsVal.classList.toggle('complete', total > 0 && found >= total);
    this.endSec.classList.remove('gui-hidden');
  }

  closeEnd() {
    this.endSec.classList.add('gui-hidden');
  }

  setCrosshairActive(active) {
    this.crosshairEl.classList.toggle('active', !!active);
  }
}
