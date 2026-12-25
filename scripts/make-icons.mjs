// Генерация PNG-иконок PWA из SVG: node scripts/make-icons.mjs
// Нужен sharp (devDependency). Запускай после правки public/icons/*.svg.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const dir = path.resolve('public/icons');
await mkdir(dir, { recursive: true });

const jobs = [
  { src: 'icon.svg', out: 'icon-512.png', size: 512 },
  { src: 'icon.svg', out: 'icon-192.png', size: 192 },
  { src: 'icon.svg', out: 'icon-180.png', size: 180 }, // apple-touch-icon
  { src: 'icon.svg', out: 'icon-152.png', size: 152 }, // iPad
  { src: 'icon.svg', out: 'icon-96.png', size: 96 },
  { src: 'icon.svg', out: 'icon-32.png', size: 32 },
  { src: 'icon-maskable.svg', out: 'icon-maskable-512.png', size: 512 },
  { src: 'icon-maskable.svg', out: 'icon-maskable-192.png', size: 192 },
];

for (const job of jobs) {
  await sharp(path.join(dir, job.src), { density: 384 })
    .resize(job.size, job.size)
    .png()
    .toFile(path.join(dir, job.out));
  console.log(`✓ ${job.out} (${job.size}×${job.size})`);
}

// apple-touch-icon не поддерживает прозрачность — flatten на фон приложения
await sharp(path.join(dir, 'icon.svg'), { density: 384 })
  .resize(180, 180)
  .flatten({ background: '#0a0f1c' })
  .png()
  .toFile(path.join(dir, 'apple-touch-icon.png'));
console.log('✓ apple-touch-icon.png (180×180, flatten)');
