/**
 * باك "حرب التلج" — خريطة إضافية للمة الشلة.
 * لمة الشلة بتحمّل الملف ده (من السيرفر أول مرة، وبعدين من الجهاز) وتنده:
 *   const game = mount(container, { onExit, onResult, difficulty, quality });
 *   ...
 *   game.destroy();
 */
import { Game } from './game/Game.js';

export const meta = {
  id: 'snowball',
  title: 'حرب التلج',
  version: __PACK_VERSION__,
  api: 1,
};

/**
 * @param {HTMLElement} container  عنصر بمقاس (اللعبة بتملاه)
 * @param {{ onExit?: () => void, onResult?: (r: object) => void, difficulty?: 'easy'|'normal'|'hard', quality?: 'high'|'normal' }} opts
 */
export function mount(container, opts = {}) {
  const game = new Game(container, opts);
  return {
    destroy: () => game.destroy(),
    pause: () => game.state === 'play' && game.pause(true),
    /** للاختبارات بس */
    _game: game,
  };
}

export default { meta, mount };
