import Phaser from 'phaser';

// TEXTO MÁS GRANDE EN CELULAR
// El juego mide 1152 px de ancho, pero en un celular acostado se ve en unos
// 700 px de pantalla: todo el texto queda a ~60 % de su tamaño. Esto agranda
// los textos SOLO en la versión táctil, sin tocar cada escena.
//
// Cómo: envolvemos this.add.text() de Phaser (como un middleware): antes de
// crear el texto, cambiamos su fontSize. Los textos chicos crecen más que los
// títulos, que ya se leen bien.
//
//   16-18 px  -> x1.35   (HUD, ayudas, "A: saltar")
//   20-24 px  -> x1.25   (menús, puntos, avisos)
//   26-34 px  -> x1.15
//   40 px o más: igual (títulos)
//
// Para ajustar, cambia los números de factorFor().

function factorFor(size: number): number {
  if (size <= 18) return 1.35;
  if (size <= 24) return 1.25;
  if (size <= 34) return 1.15;
  return 1;
}

type Style = Phaser.Types.GameObjects.Text.TextStyle;

function enlarge(style: Style): Style {
  const raw = style.fontSize;
  const size = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''));
  if (!size) return style;
  const out: Style = { ...style, fontSize: `${Math.round(size * factorFor(size))}px` };
  // Globos de diálogo: un poco más anchos para que no queden con muchas líneas
  if (style.wordWrap?.width) out.wordWrap = { ...style.wordWrap, width: Math.round(style.wordWrap.width * 1.1) };
  return out;
}

export function enlargeTextForTouch() {
  const factory = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
    text: (x: number, y: number, text: string | string[], style?: Style) => Phaser.GameObjects.Text;
  };
  const original = factory.text;
  factory.text = function (this: unknown, x, y, text, style) {
    return original.call(this, x, y, text, style ? enlarge(style) : style);
  };
}
