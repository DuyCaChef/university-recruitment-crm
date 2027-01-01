import * as path from 'path';
import {
  DEFAULT_SNAPSHOT_FILENAME,
  MAX_SNAPSHOT_FILENAME_LENGTH,
} from '../constants/cv-snapshot.constant';

/**
 * Làm sạch tên file gốc trước khi lưu vào application_cv_snapshots.file_name:
 * - Chặn Path Traversal (../../, ..\\..\\).
 * - Loại bỏ ký tự điều khiển và ký tự nguy hiểm cho HTTP header.
 * - Bảo toàn tên tiếng Việt Unicode (ví dụ: CV_Nguyễn_Khánh_Duy_(2026)#1.pdf).
 * - Đảm bảo phần mở rộng .pdf và độ dài <= 255 ký tự.
 */
export function sanitizeSnapshotFilename(rawName: string): string {
  const normalized = (rawName ?? '').replace(/\\/g, '/');
  const baseName = path.posix.basename(normalized);

  const withoutControlChars = Array.from(baseName)
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('');

  const cleaned = withoutControlChars
    .replace(/[<>:"/\\|?*;'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return DEFAULT_SNAPSHOT_FILENAME;
  }

  const rawWithoutExt = cleaned.toLowerCase().endsWith('.pdf')
    ? cleaned.slice(0, -4)
    : cleaned;

  const trimmedBase = rawWithoutExt
    .replace(/^\.+/, '')
    .replace(/\.+$/, '')
    .trim();

  if (!trimmedBase) {
    return DEFAULT_SNAPSHOT_FILENAME;
  }

  const maxBaseLength = MAX_SNAPSHOT_FILENAME_LENGTH - 4;
  const safeBase = trimmedBase.slice(0, maxBaseLength).trim();

  return safeBase ? `${safeBase}.pdf` : DEFAULT_SNAPSHOT_FILENAME;
}

/**
 * Tạo header Content-Disposition chuẩn RFC 5987:
 * - filename="..." chứa ASCII fallback để tương thích mọi client/proxy.
 * - filename*=UTF-8''... giữ nguyên tên tiếng Việt UTF-8 khi trình duyệt tải/xem.
 */
export function buildContentDispositionHeader(
  fileName: string,
  mode: 'attachment' | 'inline' = 'attachment',
): string {
  const safeName = sanitizeSnapshotFilename(fileName);
  const asciiBase = safeName
    .slice(0, -4)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .trim();

  const asciiFallback = `${asciiBase || 'cv'}.pdf`;
  const utf8Encoded = encodeURIComponent(safeName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `${mode}; filename="${asciiFallback}"; filename*=UTF-8''${utf8Encoded}`;
}
