// صفحة التجربة: بتمثّل قايمة الخرايط في لمة الشلة (زرار تحميل/العب) وبتستخدم اللودر الحقيقي
import { cpSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
mkdirSync(root + 'dist/host-demo', { recursive: true });
cpSync(root + 'host-demo/index.html', root + 'dist/host-demo/index.html');
cpSync(root + 'loader/map-pack-loader.js', root + 'dist/host-demo/map-pack-loader.js');
console.log('host demo → dist/host-demo/');
