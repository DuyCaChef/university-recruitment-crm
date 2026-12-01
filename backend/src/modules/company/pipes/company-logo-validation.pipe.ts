import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import * as path from 'path';

export const MAX_COMPANY_LOGO_SIZE = 5 * 1024 * 1024; // 5MB

export const ALLOWED_LOGO_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/webp',
] as const;

export type AllowedLogoMimeType = (typeof ALLOWED_LOGO_MIME_TYPES)[number];

export const LOGO_MIME_TO_EXT: Record<AllowedLogoMimeType, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
};

const ALLOWED_LOGO_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

@Injectable()
export class CompanyLogoValidationPipe implements PipeTransform {
    transform(file: Express.Multer.File): Express.Multer.File {
        if (!file) {
            throw new BadRequestException(
                'Vui lòng đính kèm tệp ảnh logo doanh nghiệp (PNG, JPG hoặc WEBP).',
            );
        }

        // 1. Kiểm tra kích thước (0 < size <= 5MB)
        if (file.size <= 0) {
            throw new BadRequestException('Tệp tải lên rỗng, không hợp lệ.');
        }
        if (file.size > MAX_COMPANY_LOGO_SIZE) {
            throw new BadRequestException(
                'Dung lượng tệp logo không được vượt quá 5MB.',
            );
        }

        // 2. Kiểm tra phần mở rộng tệp
        const ext = path.extname(file.originalname || '').toLowerCase();
        if (!ALLOWED_LOGO_EXTENSIONS.includes(ext)) {
            throw new BadRequestException(
                'Chỉ chấp nhận tệp ảnh có phần mở rộng .png, .jpg, .jpeg hoặc .webp.',
            );
        }

        // 3. Kiểm tra MIME type khai báo
        if (
            !ALLOWED_LOGO_MIME_TYPES.includes(file.mimetype as AllowedLogoMimeType)
        ) {
            throw new BadRequestException(
                'Định dạng MIME không hợp lệ. Hệ thống chỉ hỗ trợ ảnh PNG, JPEG và WEBP.',
            );
        }

        // 4. Kiểm tra chữ ký nhị phân thực tế (Magic Bytes) chống giả mạo đuôi tệp
        if (!this.hasValidImageMagicBytes(file.buffer, file.mimetype)) {
            throw new BadRequestException(
                'Nội dung tệp không khớp với cấu trúc ảnh hợp lệ (sai chữ ký nhị phân).',
            );
        }

        return file;
    }

    private hasValidImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
        if (!buffer || buffer.length < 12) {
            return false;
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (mimeType === 'image/png') {
            return (
                buffer[0] === 0x89 &&
                buffer[1] === 0x50 &&
                buffer[2] === 0x4e &&
                buffer[3] === 0x47 &&
                buffer[4] === 0x0d &&
                buffer[5] === 0x0a &&
                buffer[6] === 0x1a &&
                buffer[7] === 0x0a
            );
        }

        // JPEG: FF D8 FF
        if (mimeType === 'image/jpeg') {
            return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
        }

        // WEBP: "RIFF" (0..3) + "WEBP" (8..11)
        if (mimeType === 'image/webp') {
            const riff = buffer.subarray(0, 4).toString('ascii');
            const webp = buffer.subarray(8, 12).toString('ascii');
            return riff === 'RIFF' && webp === 'WEBP';
        }

        return false;
    }
}