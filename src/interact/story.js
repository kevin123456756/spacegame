export const LOGS = {
  log_hub: {
    title: 'TERMINAL DE NAVEGACIÓN',
    body: 'KHIONE-7 · ÓRBITA BAJA POLAR\nInclinación 87.4° · Periodo 92.4 min\n\nCorrección de actitud completada a las 04:12 UTC. La estación completa 84.712 órbitas desde su despliegue. Casco al 91% de vida útil estructural.\n\nADVERTENCIA: energía principal fuera de línea desde el día 847. Sistemas críticos alimentados por baterías auxiliares. Autonomía estimada: 72 horas.\n\nPrioridad de restauración: célula de energía del Reactor A.'
  },
  log_bridge: {
    title: 'DIARIO DE MANDO — CMTA. VEGA',
    body: 'Día 847.\n\nLa tormenta de micrometeoritos nos golpeó peor de lo que escribí en el informe oficial. La célula del reactor se agotó protegiendo el núcleo. Hizo exactamente su trabajo.\n\nHe ordenado sellar los conductos del sector C. La célula de repuesto sigue en su peana, al fondo del Almacén. Nadie cruza ese corredor con la luz en rojo, y no voy a obligar a nadie.\n\nSi alguien lee esto algún día: el espacio no negocia. Nosotros tampoco vamos a empezar.\n\nMantened los sueños encendidos.'
  },
  log_lab: {
    title: 'REGISTRO DEL LABORATORIO — DR. OKAFOR',
    body: 'Muestra 112-B: tercera generación estable bajo LED de espectro completo. Los biofilmes responden al ciclo día/noche artificial aunque nuestro "día" dure 43 minutos.\n\nNota personal: llevo tres semanas calibrando espectrómetros con media planta apagada. La ciencia también es paciencia.\n\nLa lectura de energía del anillo sur cayó un 12%. He etiquetado las muestras sensibles por si hay que criogenizarlas de nuevo. Espero que no. Aquí hasta el moho parece feliz.'
  },
  log_greenhouse: {
    title: 'BITÁCORA DEL BOTÁNICO — ESP. LINDQVIST',
    body: 'Las plantas saben cosas.\n\nCuando bajé la intensidad de las lámparas para ahorrar energía, toda la fila de trigo giró hacia la única ventana que deja ver la Tierra. No hay fototropismo que lo explique. O sí: crecen hacia casa.\n\nHe dejado semillas etiquetadas en el cajón azul. Para quien venga después.\n\nRiego manual hoy. Les hablé a los tomates del partido del jueves. Firmando desde el único lugar de la estación que huele a algo.'
  }
};

export const PLANT_LINES = [
  'Las hojas siguen la luz de la Tierra. Te observan trabajar.',
  'El riego automático falla desde el día 847. Alguien las cuidó a mano.',
  'Huele a tierra húmeda y a persistencia.'
];

const LOG_IDS = Object.keys(LOGS);

export class Story {
  constructor({ ui, audio }) {
    this.ui = ui;
    this.audio = audio;
    this.flags = {
      hasCell: false,
      installed: false,
      powered: false,
      started: false,
      ended: false
    };
    this.logsRead = new Set();
    this.startTime = 0;
    this.endTime = 0;
    this.onPowerRestored = null;
    this._plantIdx = 0;

    this.defs = [
      { id: 'cell', text: 'Recupera la célula de energía en el Almacén', done: false },
      { id: 'socket', text: 'Instala la célula en el zócalo del Reactor', done: false },
      { id: 'bridge', text: 'Restaura la energía principal desde el Puente', done: false },
      { id: 'logs', text: '', done: false }
    ];
    this.refreshObjectives();
  }

  markStarted() {
    this.flags.started = true;
    this.startTime = Date.now();
  }

  refreshObjectives() {
    this.defs[3].text =
      'Descubre los registros de la tripulación (' + this.logsRead.size + '/' + LOG_IDS.length + ')';
    this.ui.setObjectives(this.defs.map((d) => ({ text: d.text, done: d.done })));
  }

  _complete(id, celebrate = true) {
    const d = this.defs.find((x) => x.id === id);
    if (!d || d.done) return;
    d.done = true;
    this.refreshObjectives();
    if (celebrate && this.audio) this.audio.beep(true);
  }

  handle(inter) {
    const id = inter.id;
    switch (id) {
      case 'cell_storage': {
        inter.object3D.visible = false;
        this.flags.hasCell = true;
        this.audio.pickup();
        this.ui.toast('Célula de energía asegurada');
        this.ui.toast('Los servomotores se adaptan al peso…');
        return { pickedUp: true };
      }
      case 'socket_reactor': {
        if (!this.flags.hasCell || this.flags.installed) {
          this.audio.beep(false);
          this.ui.flashToastAlert('ZÓCALO VACÍO — necesitas la célula de energía');
          return {};
        }
        this.flags.installed = true;
        if (inter.object3D.userData && inter.object3D.userData.setFilled) {
          inter.object3D.userData.setFilled(true);
        }
        this.audio.success();
        this._complete('socket');
        this.ui.toast('Célula instalada. El núcleo despierta.');
        return { inserted: true };
      }
      case 'console_bridge': {
        if (!this.flags.installed) {
          this.audio.beep(false);
          this.ui.flashToastAlert('SIN ENERGÍA EN EL ZÓCALO DEL REACTOR');
          return {};
        }
        if (this.flags.powered) return {};
        this.flags.powered = true;
        this.flags.ended = true;
        this.endTime = Date.now();
        this._complete('bridge');
        if (this.onPowerRestored) this.onPowerRestored();
        return { powered: true };
      }
      case 'radio_dorms': {
        const on = !this._radioOn;
        this._radioOn = on;
        this.audio.setRadio(on);
        this.ui.toast(on ? 'Radio encendida — emisoras fantasma del comedor' : 'Radio apagada');
        this.audio.beep(true);
        return { radioOn: on };
      }
      case 'plant_green': {
        const line = PLANT_LINES[this._plantIdx % PLANT_LINES.length];
        this._plantIdx++;
        this.ui.toast(line, 4200);
        this.audio.beep(true);
        return { saidYes: true };
      }
      default: {
        if (LOGS[id]) {
          this.audio.beep(true);
          this.ui.showDialogue({ title: LOGS[id].title, body: LOGS[id].body });
          if (!this.logsRead.has(id)) {
            this.logsRead.add(id);
            this.refreshObjectives();
            if (this.logsRead.size >= LOG_IDS.length) this._complete('logs');
            this.ui.toast('Registro archivado (' + this.logsRead.size + '/' + LOG_IDS.length + ')');
          }
          return { read: true };
        }
        this.audio.beep(true);
        return {};
      }
    }
  }

  radioPosition(v3) {
    if (!this._radioPosSet) {
      this._radioPosSet = true;
      if (this.audio.setRadioPosition) this.audio.setRadioPosition({ x: v3.x, y: v3.y, z: v3.z });
    }
  }

  getStats() {
    const ms = (this.endTime || Date.now()) - this.startTime;
    const totalSec = Math.max(1, Math.floor(ms / 1000));
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return { timeStr: m + ':' + s, logsFound: this.logsRead.size, logsTotal: LOG_IDS.length };
  }
}
