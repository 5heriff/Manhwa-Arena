import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'apps', 'web', 'public', 'assets');
const BACKUP_DIR = path.join(ROOT_DIR, '.asset-originals-backup');
const IMAGE_EXTS = new Set(['.webp', '.png', '.jpg', '.jpeg']);
const CONCURRENCY = 4;

const args = new Set(process.argv.slice(2));
const isDryRun = args.has('--dry-run');
const isRestore = args.has('--restore');

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function pctReduction(before, after) {
  if (before <= 0) return '0.0%';
  return `${(((before - after) / before) * 100).toFixed(1)}%`;
}

function estimateVramBytes(width, height) {
  return width * height * 4;
}

/**
 * دسته‌بندی دقیق هر فایل تصویر بر اساس مسیر نسبی و ابعاد (بدون تغییر نام یا پسوند).
 */
function classifyAsset(relPosixPath, width, height) {
  const lower = relPosixPath.toLowerCase();
  const baseName = path.posix.basename(lower);
  const aspect = height > 0 ? width / height : 1;

  // 1. آواتارهای کلکسیونی و پرتره‌ها
  if (
    lower.startsWith('cosmetics/avatars/') ||
    baseName.includes('portrait') ||
    baseName.includes('avatar')
  ) {
    return {
      category: 'avatars_portraits',
      maxWidth: 320,
      maxHeight: 320,
      webp: { quality: 84, alphaQuality: 92, effort: 6 },
    };
  }

  // 2. استیکرها
  if (lower.startsWith('cosmetics/stickers/')) {
    return {
      category: 'stickers',
      maxWidth: 384,
      maxHeight: 384,
      webp: { quality: 84, alphaQuality: 94, effort: 6 },
    };
  }

  // 3. هاله‌های ویترین
  if (lower.startsWith('cosmetics/auras/')) {
    return {
      category: 'auras',
      maxWidth: 512,
      maxHeight: 512,
      webp: { quality: 84, alphaQuality: 92, effort: 6 },
    };
  }

  // 4. بنرها و پنل عریض اولتیمیت
  if (lower.startsWith('cosmetics/banners/') || baseName.includes('ult_panel')) {
    return {
      category: 'banners',
      maxWidth: 1200,
      maxHeight: 520,
      webp: { quality: 82, effort: 6 },
    };
  }

  // 5. پس‌زمینه‌های تمام‌صفحه لابی و آرنا
  if (
    lower.startsWith('cosmetics/arenas/') ||
    lower.startsWith('backgrounds/') ||
    (lower.startsWith('ui/') && aspect > 1.5 && (baseName.includes('bg') || baseName.includes('banner'))) ||
    baseName.includes('lobby') ||
    baseName.includes('arena') ||
    baseName.includes('battle_bg') ||
    baseName.includes('_bg')
  ) {
    return {
      category: 'backgrounds_arenas',
      maxWidth: 1600,
      maxHeight: 900,
      webp: { quality: 82, effort: 6 },
    };
  }

  // 6. استندهای تمام‌قد قهرمانان
  if (lower.startsWith('characters/')) {
    return {
      category: 'characters',
      maxWidth: 768,
      maxHeight: 1080,
      webp: { quality: 84, alphaQuality: 92, effort: 6 },
    };
  }

  // 7. تصاویر مهارت‌ها
  if (lower.startsWith('skills/')) {
    return {
      category: 'skills',
      maxWidth: 512,
      maxHeight: 680,
      webp: { quality: 82, effort: 6 },
    };
  }

  // 8. المان‌های UI (صندوقچه، آیکون، نشان)
  if (lower.startsWith('ui/')) {
    return {
      category: 'ui',
      maxWidth: 384,
      maxHeight: 384,
      webp: { quality: 84, alphaQuality: 92, effort: 6 },
    };
  }

  // 9. سایر تصاویر متفرقه
  return {
    category: 'other',
    maxWidth: 1280,
    maxHeight: 1280,
    webp: { quality: 82, alphaQuality: 90, effort: 6 },
  };
}

async function collectFiles(dir, baseDir = dir, filterExts = null) {
  const results = [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return results;
    throw err;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await collectFiles(fullPath, baseDir, filterExts);
      results.push(...sub);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!filterExts || filterExts.has(ext)) {
        const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
        results.push({ fullPath, relPath, ext });
      }
    }
  }
  return results;
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function runWorker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

async function restoreOriginals() {
  const backupFiles = await collectFiles(BACKUP_DIR);
  if (backupFiles.length === 0) {
    console.log('No backup files found in .asset-originals-backup/');
    return;
  }

  let restored = 0;
  for (const file of backupFiles) {
    const targetPath = path.join(ASSETS_DIR, ...file.relPath.split('/'));
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.copyFile(file.fullPath, targetPath);
    restored += 1;
  }

  console.log(`Restored ${restored} original file(s) from .asset-originals-backup/ to apps/web/public/assets/`);
}

function fitInsideDimensions(width, height, maxWidth, maxHeight) {
  if (width <= maxWidth && height <= maxHeight) {
    return { width, height, resized: false };
  }
  const scale = Math.min(maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    resized: true,
  };
}

async function main() {
  if (isRestore) {
    await restoreOriginals();
    return;
  }

  const files = await collectFiles(ASSETS_DIR, ASSETS_DIR, IMAGE_EXTS);
  files.sort((a, b) => a.relPath.localeCompare(b.relPath));

  console.log(
    `${isDryRun ? '[DRY RUN] ' : ''}Scanning ${files.length} image(s) in apps/web/public/assets ...`,
  );

  const report = await runWithConcurrency(files, CONCURRENCY, async (file) => {
    const inputBuf = await fs.readFile(file.fullPath);
    const meta = await sharp(inputBuf).metadata();
    const origWidth = meta.width ?? 0;
    const origHeight = meta.height ?? 0;
    const origBytes = inputBuf.length;
    const origVram = estimateVramBytes(origWidth, origHeight);

    const rule = classifyAsset(file.relPath, origWidth, origHeight);
    const projected = fitInsideDimensions(origWidth, origHeight, rule.maxWidth, rule.maxHeight);

    if (isDryRun) {
      return {
        relPath: file.relPath,
        category: rule.category,
        origWidth,
        origHeight,
        newWidth: projected.width,
        newHeight: projected.height,
        origBytes,
        newBytes: origBytes,
        origVram,
        newVram: estimateVramBytes(projected.width, projected.height),
        action: projected.resized ? 'would_resize' : 'already_within_bounds',
      };
    }

    let pipeline = sharp(inputBuf).resize({
      width: rule.maxWidth,
      height: rule.maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    });

    if (file.ext === '.webp') {
      pipeline = pipeline.webp(rule.webp);
    } else if (file.ext === '.png') {
      pipeline = pipeline.png({ compressionLevel: 9, palette: false });
    } else if (file.ext === '.jpg' || file.ext === '.jpeg') {
      pipeline = pipeline.jpeg({ quality: rule.webp.quality ?? 82, mozjpeg: true });
    }

    const { data: outputBuf, info } = await pipeline.toBuffer({ resolveWithObject: true });
    const newWidth = info.width;
    const newHeight = info.height;
    const newBytes = outputBuf.length;
    const newVram = estimateVramBytes(newWidth, newHeight);
    const dimsReduced = newWidth < origWidth || newHeight < origHeight;
    const bytesReduced = newBytes < origBytes;

    // اگر ابعاد کاهش یافته حتماً جایگزین شود؛ اگر ابعاد تغییر نکرده فقط در صورت کاهش حجم جایگزین شود
    const shouldWrite = dimsReduced || bytesReduced;
    if (!shouldWrite) {
      return {
        relPath: file.relPath,
        category: rule.category,
        origWidth,
        origHeight,
        newWidth: origWidth,
        newHeight: origHeight,
        origBytes,
        newBytes: origBytes,
        origVram,
        newVram: origVram,
        action: 'skipped_no_gain',
      };
    }

    // بکاپ ایمن و Idempotent: فقط اگر فایل خام قبلاً بکاپ نشده باشد
    const backupPath = path.join(BACKUP_DIR, ...file.relPath.split('/'));
    try {
      await fs.access(backupPath);
    } catch {
      await fs.mkdir(path.dirname(backupPath), { recursive: true });
      await fs.writeFile(backupPath, inputBuf);
    }

    // نوشتن اتمیک با فایل موقت و rename
    const tmpPath = `${file.fullPath}.tmp-${process.pid}-${Date.now()}`;
    await fs.writeFile(tmpPath, outputBuf);
    try {
      await fs.rename(tmpPath, file.fullPath);
    } catch (err) {
      await fs.unlink(tmpPath).catch(() => {});
      throw err;
    }

    return {
      relPath: file.relPath,
      category: rule.category,
      origWidth,
      origHeight,
      newWidth,
      newHeight,
      origBytes,
      newBytes,
      origVram,
      newVram,
      action: dimsReduced ? 'resized' : 'recompressed',
    };
  });

  // خلاصه دسته‌بندی
  const byCategory = new Map();
  let totalOrigBytes = 0;
  let totalNewBytes = 0;
  let totalOrigVram = 0;
  let totalNewVram = 0;
  let updatedCount = 0;

  for (const r of report) {
    totalOrigBytes += r.origBytes;
    totalNewBytes += r.newBytes;
    totalOrigVram += r.origVram;
    totalNewVram += r.newVram;
    if (r.action === 'resized' || r.action === 'recompressed' || r.action === 'would_resize') {
      updatedCount += 1;
    }
    const stat = byCategory.get(r.category) ?? {
      count: 0,
      origBytes: 0,
      newBytes: 0,
      origVram: 0,
      newVram: 0,
    };
    stat.count += 1;
    stat.origBytes += r.origBytes;
    stat.newBytes += r.newBytes;
    stat.origVram += r.origVram;
    stat.newVram += r.newVram;
    byCategory.set(r.category, stat);
  }

  console.log('\n=== SUMMARY BY CATEGORY ===');
  for (const [cat, s] of [...byCategory.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(
      `  ${cat.padEnd(20)} | ${String(s.count).padStart(3)} files | Disk: ${formatMB(s.origBytes)} -> ${formatMB(s.newBytes)} (-${pctReduction(s.origBytes, s.newBytes)}) | VRAM: ${formatMB(s.origVram)} -> ${formatMB(s.newVram)} (-${pctReduction(s.origVram, s.newVram)})`,
    );
  }

  console.log('\n=== TOTALS ===');
  console.log(`Files processed: ${report.length} (${isDryRun ? 'would resize' : 'updated'}: ${updatedCount})`);
  console.log(
    `Disk total:      ${formatMB(totalOrigBytes)} -> ${formatMB(totalNewBytes)} (-${pctReduction(totalOrigBytes, totalNewBytes)})`,
  );
  console.log(
    `VRAM estimate:   ${formatMB(totalOrigVram)} -> ${formatMB(totalNewVram)} (-${pctReduction(totalOrigVram, totalNewVram)})`,
  );

  if (isDryRun) {
    console.log('\n=== DRY RUN CATEGORY CHECK (SAMPLE + NON-STANDARD) ===');
    for (const r of report) {
      if (
        r.category === 'backgrounds_arenas' ||
        r.category === 'banners' ||
        r.category === 'ui' ||
        r.category === 'other' ||
        r.relPath.startsWith('cosmetics/')
      ) {
        console.log(
          `  [${r.category.padEnd(18)}] ${`${r.origWidth}x${r.origHeight}`.padEnd(10)} -> ${`${r.newWidth}x${r.newHeight}`.padEnd(10)} | ${r.relPath}`,
        );
      }
    }
  } else {
    console.log('\n=== TOP 10 LARGEST REMAINING FILES ===');
    const largest = [...report].sort((a, b) => b.newBytes - a.newBytes).slice(0, 10);
    for (const r of largest) {
      console.log(
        `  ${formatKB(r.newBytes).padStart(8)} | ${`${r.newWidth}x${r.newHeight}`.padEnd(10)} | [${r.category}] ${r.relPath}`,
      );
    }
  }
}

main().catch((err) => {
  console.error('[optimize-assets] Failed:', err);
  process.exit(1);
});
