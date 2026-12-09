import { EMPTY_INVENTORY } from '../objects/PowerUps';
import Phaser from 'phaser';
import { PAD, PadButtons } from '../input/gamepad';
import { FONT, FONT_TITLE, REG, START_LIVES } from '../constants';
import { THEME } from '../theme';
import { addBackdrop } from '../ui/backdrop';
import { getHighScore } from '../utils/highScore';
import { controlsSummary } from '../input/controls';
import { isTouchConsole } from '../mobile/touchConsole';
import { duckMusic, isMusicOn, playMusic, setMusicOn, stopMusic } from '../systems/music';

// Pantalla de inicio: título + "Presiona ENTER".
// Todos los textos vienen de theme.ts.
export class MenuScene extends Phaser.Scene {
  private pad!: PadButtons;
  private padReady = false;
  private starting = false;
  private padText!: Phaser.GameObjects.Text;

  constructor() {
    super('MenuScene');
  }

  create() {
    this.pad = new PadButtons(this);
    this.padReady = false;
    this.starting = false;
    const { width, height } = this.scale;
    const c = THEME.colors;
    const touch = isTouchConsole(); // versión móvil: textos de la consola
    addBackdrop(this);

    this.addLogo(width);

    // El protagonista y un perro de cada raza, como "elenco"
    const castY = height * 0.5;
    this.add.image(width / 2 - 150, castY, 'monkey').setScale(2);
    THEME.dogs.forEach((dog, i) => {
      this.add.image(width / 2 + 10 + i * 80, castY + 8, `dog-${dog.id}`).setScale(1.6).setFlipX(true);
    });

    const press = this.add
      .text(width / 2, height * 0.68, touch ? THEME.texts.touch.pressStart : THEME.texts.pressStart, {
        fontFamily: FONT,
        fontSize: '28px',
        color: c.accent
      })
      .setOrigin(0.5);

    // Parpadeo del texto con un tween infinito
    this.tweens.add({ targets: press, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    this.add
      .text(width / 2, height * 0.79, touch ? THEME.texts.touch.controls : controlsSummary(), { // refleja los controles configurados
        fontFamily: FONT,
        fontSize: '18px',
        color: c.text,
        align: 'center',
        lineSpacing: 6
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.88, `HIGH SCORE ${String(getHighScore()).padStart(6, '0')}     ${touch ? THEME.texts.touch.menuHint : THEME.texts.scores.menuHint}`, {
        fontFamily: FONT,
        fontSize: '20px',
        color: c.danger
      })
      .setOrigin(0.5);

    // Música desde el menú. La misma canción sigue sonando al empezar la partida
    // (playMusic no la reinicia si ya suena).
    // Ojo: los navegadores no dejan sonar audio hasta la primera tecla o clic;
    // Phaser deja la música "en espera" y arranca sola con esa primera interacción.
    playMusic(this);
    duckMusic(this, false);

    // Música sí/no: con la tecla M o con un clic
    const musicLabel = () => `${touch ? THEME.texts.touch.music : 'M: música'} ${isMusicOn() ? 'SÍ' : 'NO'}`;
    const musicText = this.add
      .text(width / 2, height * 0.95, musicLabel(), { fontFamily: FONT, fontSize: '18px', color: c.soft })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const toggleMusic = () => {
      const on = !isMusicOn();
      setMusicOn(on);
      if (on) playMusic(this);
      else stopMusic(this);
      musicText.setText(musicLabel());
    };
    musicText.on('pointerdown', toggleMusic);
    this.input.keyboard!.on('keydown-M', toggleMusic);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard!.off('keydown-M', toggleMusic));

    // once: escucha la tecla UNA sola vez (evita arrancar dos veces).
    // La espera evita que un ENTER que venía presionado desde Game Over arranque solo.
    this.time.delayedCall(300, () => {
      this.input.keyboard!.once('keydown-ENTER', () => this.startGame());
      this.input.keyboard!.once('keydown-T', () => this.showScores());
      this.padReady = true;
    });

    // Aviso del control (aparece en cuanto el navegador lo detecta)
    this.padText = this.add
      .text(this.scale.width - 16, 16, '', { fontFamily: FONT, fontSize: '16px', color: c.accent, align: 'right' })
      .setOrigin(1, 0);
  }

  // LOGO del juego (public/assets/ui/logo.png): cae desde arriba con un rebote
  // y luego "respira" muy suave. Si la imagen no cargó, se usa el título en texto.
  private addLogo(width: number) {
    const y = 140;
    if (!this.textures.exists('logo')) {
      this.add
        .text(width / 2, y, THEME.title, {
          fontFamily: FONT_TITLE,
          fontSize: '60px',
          color: THEME.colors.soft,
          stroke: '#3a1d0a',
          strokeThickness: 10
        })
        .setOrigin(0.5);
      this.add
        .text(width / 2, y + 64, THEME.subtitle, { fontFamily: FONT, fontSize: '22px', color: THEME.colors.text })
        .setOrigin(0.5);
      return;
    }
    // El juego usa pixelArt (sin suavizado), pero el logo es una imagen detallada
    // con cromo: con filtro LINEAL se ve suave al escalarse en cualquier pantalla.
    this.textures.get('logo').setFilter(Phaser.Textures.FilterMode.LINEAR);

    const logo = this.add.image(width / 2, -150, 'logo');
    this.tweens.add({
      targets: logo,
      y,
      duration: 900,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: logo, scale: 1.02, duration: 1600, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
      }
    });
  }

  // Control: A o START para jugar
  update() {
    this.pad.update();
    this.padText.setText(
      this.pad.connected ? 'CONTROL CONECTADO\nA: jugar   B: lodo   cruceta: consumibles' : ''
    );
    if (this.padReady && (this.pad.justPressed(PAD.A) || this.pad.justPressed(PAD.START))) this.startGame();
    else if (this.padReady && this.pad.justPressed(PAD.Y)) this.showScores();
  }

  private showScores() {
    if (this.starting) return;
    this.starting = true;
    this.scene.start('ScoresScene', {}); // sin puntaje: solo ver la tabla
  }

  private startGame() {
    if (this.starting) return; // teclado y control podrían pedirlo a la vez
    this.starting = true;
    // El registry es un "store" global del juego (como un Context de React):
    // los datos sobreviven al cambiar o reiniciar escenas.
    this.registry.set(REG.SCORE, 0);
    this.registry.set(REG.LIVES, START_LIVES);
    this.registry.set(REG.LEVEL, 1);
    this.registry.set(REG.ITEMS, { ...EMPTY_INVENTORY });
    this.scene.start('IntroScene'); // la historia; al terminar (o al saltarla) empieza GameScene
  }
}
