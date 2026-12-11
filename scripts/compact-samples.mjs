// Retain the source recordings for editing. Ship one supported encoding per pitch.
import { readdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

for (const instrument of readdirSync('dist/samples')) {
  const dir = join('dist/samples', instrument);
  for (const file of readdirSync(dir)) {
    const mp3 = file.replace(/\.(wav|ogg)$/, '.mp3');
    if (file !== mp3 && existsSync(join(dir, mp3))) unlinkSync(join(dir, file));
  }
}
