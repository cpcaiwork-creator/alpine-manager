import fs from 'fs'; import { execFileSync } from 'child_process';
const D = new URL('../data/', import.meta.url).pathname;
export const io = { json: async n => JSON.parse(fs.readFileSync(D + n + '.json', 'utf8')), png: async n => { const b = execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\ni=Image.open(sys.argv[1]).convert('RGB');sys.stdout.buffer.write(i.width.to_bytes(4,'little')+i.height.to_bytes(4,'little')+i.tobytes())`, D + n + '.png'], { maxBuffer: 1e8 }); return { w: b.readUInt32LE(0), h: b.readUInt32LE(4), n: 3, d: b.subarray(8) }; } };
