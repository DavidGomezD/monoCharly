import Phaser from 'phaser';
import { AUDIO } from '../assets';

// MÚSICA DE FONDO
// A diferencia de los efectos (playSfx), la música es UNA sola y dura toda la
// partida: no debe reiniciarse al pasar de nivel (scene.restart) ni encimarse.
// Por eso se usa el administrador de sonido GLOBAL del juego (scene.sound es el
// mismo para todas las escenas): si la canción ya suena, no se vuelve a crear.
//
// La preferencia "música sí/no" se guarda en el navegador, como los controles.

export const GAME_MUSIC = 'music-game';
const STORAGE_KEY = 'practicaPhaser.music';
const DUCK = 0.35; // en pausa, la música baja al 35% de su volumen

export function isMusicOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setMusicOn(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // sin storage: la preferencia solo dura esta sesión
  }
}

function baseVolume(key: string) {
  return AUDIO.find((a) => a.key === key)?.volume ?? 1;
}

// El tipo general de sonido no declara setVolume; los dos motores reales sí lo tienen
type VolumeSound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;

// Empieza la música en loop (si está activada, existe y no está sonando ya)
export function playMusic(scene: Phaser.Scene, key = GAME_MUSIC) {
  if (!isMusicOn() || !scene.cache.audio.exists(key)) return;
  const existing = scene.sound.get(key);
  if (existing?.isPlaying) return;
  const music = existing ?? scene.sound.add(key, { loop: true, volume: baseVolume(key) });
  music.play();
}

export function stopMusic(scene: Phaser.Scene, key = GAME_MUSIC) {
  scene.sound.get(key)?.stop();
}

// Volumen relativo al normal: 1 = normal, 0.35 = bajita, 2.5 = "¡a todo volumen!"
// (el resultado nunca pasa de 1, el máximo)
export function setMusicLevel(scene: Phaser.Scene, multiplier: number, key = GAME_MUSIC) {
  const music = scene.sound.get(key) as VolumeSound | null;
  music?.setVolume(Math.min(1, baseVolume(key) * multiplier));
}

// Bajar (ducked = true) o restaurar el volumen, por ejemplo al pausar
export function duckMusic(scene: Phaser.Scene, ducked: boolean, key = GAME_MUSIC) {
  setMusicLevel(scene, ducked ? DUCK : 1, key);
}
