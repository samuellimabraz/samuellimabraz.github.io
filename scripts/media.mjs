/**
 * Makes the clips of the site from the original recordings.
 *
 *   npm run media                  every clip whose recording or settings changed
 *   npm run media -- comp-hook     only this one
 *   npm run media -- --force       all of them again
 *
 * The recordings stay outside the repository, in ../portfolio-media/clips (or in the folder set in PORTFOLIO_MEDIA).
 * A recording has the name of its clip, with any extension. Settings live in media/clips.json:
 *   start, end   seconds of the recording
 *   speed        3 means three times faster
 *   crop         width:height:x:y, as in ffmpeg
 *   filter       any other ffmpeg video filter
 *   poster       second of the finished clip used as its still picture
 *   widths       the sizes to make, in place of the ones chosen from the short side
 *   rate         most kbit/s for each of these widths in H.264, for clips that need more than the usual
 *   av1          false skips AV1, for clips full of grass, where it loses the detail and is never kept
 *
 * Each clip becomes H.264, which plays everywhere, and AV1, which is smaller. AV1 is only kept when it saves at least 12%
 * and looks as good. A recording taller than 700 pixels also gets a second, smaller size. Nothing is enlarged and no
 * metadata is kept.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, '..');
const sources = process.env.PORTFOLIO_MEDIA ?? path.resolve(root, '../portfolio-media/clips');
const out = path.join(root, 'public/media/clips');
const posters = path.join(root, 'src/media/posters');
const manifestFile = path.join(root, 'src/data/clips.generated.json');
const CEILING = { h264: [3200, 1600], av1: [2300, 1150] }; // kbit/s for the 720 and the 480 size
const PIPELINE = 2; // raise it when the encoding below changes, so every clip is made again

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));

const clips = JSON.parse(await readFile(path.join(root, 'media/clips.json'), 'utf8'));
const manifest = JSON.parse(await readFile(manifestFile, 'utf8').catch(() => '{}'));
const files = await readdir(sources).catch(() => {
  console.error(`The folder with the recordings was not found: ${sources}`);
  process.exit(1);
});
const unknown = only.filter((id) => !clips[id]);
if (unknown.length) {
  console.error(`Not in media/clips.json: ${unknown.join(', ')}`);
  process.exit(1);
}
await Promise.all([out, posters].map((d) => mkdir(d, { recursive: true })));

const ffmpeg = (...a) => run('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a.map(String)], { maxBuffer: 1 << 26 });
const probe = async (file) => {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:stream_side_data=rotation:format=duration', '-of', 'json', file]);
  const { streams: [s], format } = JSON.parse(stdout);
  const turned = Math.abs(s.side_data_list?.find((d) => d.rotation)?.rotation ?? 0) % 180 === 90;
  const [n, d] = s.r_frame_rate.split('/').map(Number);
  return { w: turned ? s.height : s.width, h: turned ? s.width : s.height, fps: n / d, duration: Number(format.duration) };
};
const even = (n) => 2 * Math.round(n / 2);
/** how close the finished clip is to the recording, 1 is identical */
const similarity = async (file, input, filter, w, h) => {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', file, ...input, '-lavfi', `[1:v]${filter},scale=${w}:${h}:flags=lanczos[r];[0:v][r]ssim`, '-f', 'null', '-'], { maxBuffer: 1 << 26 });
  return Number(/All:([\d.]+)/.exec(stderr)?.[1] ?? 0);
};

async function make(id) {
  const c = clips[id];
  const name = files.find((f) => path.parse(f).name === id);
  if (!name) return { id, error: `no recording called ${id} in ${sources}` };
  const source = path.join(sources, name);
  const info = await stat(source);
  const key = createHash('sha1').update(JSON.stringify([PIPELINE, c, name, info.size])).digest('hex').slice(0, 12);
  if (!force && manifest[id]?.key === key) return { id, same: true };

  const src = await probe(source);
  const [cw, ch] = c.crop ? c.crop.split(':').map(Number) : [src.w, src.h];
  const start = c.start ?? 0;
  const length = (c.end ?? src.duration) - start;
  const speed = c.speed ?? 1;
  const duration = length / speed;
  const input = ['-ss', start, '-t', length, '-i', source].map(String);
  const fps = Math.min(30, src.fps > 100 ? 30 : src.fps);
  const filter = [c.crop && `crop=${c.crop}`, `setpts=(PTS-STARTPTS)/${speed}`, `fps=${fps.toFixed(3)}`, c.filter].filter(Boolean).join(',');

  // the short side decides the sizes. 720 is as large as any clip is shown, 480 is for cards, phones and slow screens
  const short = Math.min(cw, ch);
  const sizes = c.widths ? c.widths.map((w) => ({ w, h: even((ch * w) / cw) })) : (short >= 700 ? [720, 480] : [short]).map((s) => ({ w: even((cw * s) / short), h: even((ch * s) / short) }));
  const made = [];
  for (const [i, { w, h }] of sizes.entries()) {
    const base = path.join(out, `${id}-${w}`);
    const scale = `${filter},scale=${w}:${h}:flags=lanczos,format=yuv420p`;
    const common = ['-an', '-map_metadata', -1, '-map_chapters', -1, '-movflags', '+faststart'];
    const big = Math.min(w, h) > 600;
    // a ceiling, because grass and noise can take ten times more than the rest
    const ceiling = (codec) => {
      const most = c.rate ? c.rate[i] * (codec === 'av1' ? 0.7 : 1) : CEILING[codec][big ? 0 : 1];
      return ['-maxrate', `${Math.round(most)}k`, '-bufsize', `${Math.round(most * 2)}k`];
    };
    await ffmpeg(...input, '-vf', scale, '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', big ? 25 : 23, ...ceiling('h264'), '-g', Math.round(fps * 4), ...common, `${base}.tmp.mp4`);
    const like = (file) => similarity(file, input, filter, w, h);
    const ssim = await like(`${base}.tmp.mp4`);
    const { size: bytes } = await stat(`${base}.tmp.mp4`);
    await rename(`${base}.tmp.mp4`, `${base}.mp4`);

    const size = { w, h, bytes, ssim, av1Bytes: 0 };
    const tries = [
      [big ? 35 : 32, ceiling('av1')],
      [big ? 29 : 27, ceiling('h264')],
    ];
    for (const [crf, limit] of c.av1 === false ? [] : tries) {
      const file = `${base}.av1.tmp.mp4`;
      await ffmpeg(...input, '-vf', scale, '-c:v', 'libsvtav1', '-preset', 8, '-crf', crf, ...limit, '-g', Math.round(fps * 4), '-svtav1-params', 'tune=0:lp=2', ...common, file);
      const [ssimAv1, { size: av1Bytes }] = await Promise.all([like(file), stat(file)]);
      if (av1Bytes < bytes * 0.88 && ssimAv1 > ssim - 0.012) {
        await rename(file, `${base}.av1.mp4`);
        Object.assign(size, { av1Bytes, ssimAv1 });
        break;
      }
      await rm(file);
      if (av1Bytes >= bytes * 0.88) break;
    }
    made.push(size);
  }
  // the still comes from the recording, not from the finished clip, so it stays sharp
  const { w, h } = sizes[0];
  await ffmpeg(...input, '-vf', `${filter},scale=${w}:${h}:flags=lanczos,trim=start=${Math.min(c.poster ?? 0, duration - 0.2)}`, '-frames:v', 1, '-c:v', 'libwebp', '-quality', 92, '-map_metadata', -1, path.join(posters, `${id}.webp`));

  const keep = new Set(made.flatMap((s) => [`${id}-${s.w}.mp4`, s.av1Bytes && `${id}-${s.w}.av1.mp4`]));
  const old = (await readdir(out)).filter((f) => new RegExp(`^${id}-\\d+(\\.av1)?(\\.tmp)?\\.mp4$`).test(f) && !keep.has(f));
  await Promise.all(old.map((f) => rm(path.join(out, f))));
  return { id, entry: { key, w, h, duration: Number(duration.toFixed(2)), speed, sizes: made } };
}

const queue = Object.keys(clips).filter((id) => !only.length || only.includes(id));
let failed = 0;
const save = () => {
  const ordered = Object.fromEntries(Object.keys(clips).filter((id) => manifest[id]).map((id) => [id, manifest[id]]));
  return writeFile(manifestFile, JSON.stringify(ordered, null, 1) + '\n');
};
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let id; (id = queue.shift()); ) {
      const r = await make(id).catch((e) => ({ id, error: e.stderr || e.message }));
      if (r.error) {
        failed++;
        console.error(`${id}  FAILED  ${r.error}`);
      } else if (!r.same) {
        manifest[id] = r.entry;
        await save();
        console.log(`${id}  ${r.entry.duration} s  ` + r.entry.sizes.map((s) => `${s.w}x${s.h}  H.264 ${(s.bytes / 1e6).toFixed(2)} MB ${s.ssim.toFixed(3)}  ${s.av1Bytes ? `AV1 ${(s.av1Bytes / 1e6).toFixed(2)} MB ${s.ssimAv1.toFixed(3)}` : 'no AV1'}`).join('  |  '));
      }
    }
  }),
);
for (const id of Object.keys(manifest)) if (!clips[id]) delete manifest[id];
await save();
const total = Object.values(manifest).flatMap((c) => c.sizes).reduce((t, s) => t + s.bytes + s.av1Bytes, 0);
console.log(`${Object.keys(manifest).length} clips, ${(total / 1e6).toFixed(1)} MB`);
process.exit(failed ? 1 : 0);
