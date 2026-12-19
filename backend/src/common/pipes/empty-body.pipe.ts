import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Chặn các endpoint không nhận payload (submit, approve, close...)
 * nếu client cố tình gửi kèm dữ liệu trong request body.
 */
@Injectable()
export class EmptyBodyPipe implements PipeTransform {
  transform(value: unknown): undefined {
    // Không gửi body, null hoặc chuỗi rỗng đều hợp lệ
    if (value == undefined || value == null || value == '') {
      return undefined;
    }

    // Từ chối JSON array hoặc giá trị nguyên thủy (string, number, boolean)
    if (typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException(
        'Endpoint này không chấp nhận dữ liệu trong request body.',
      );
    }

    // Từ chối JSON object có bất kỳ trường nào (kể cả khi giá trị là null)
    const keys = Object.keys(value);
    if (keys.length > 0) {
      throw new BadRequestException(
        `Endpoint này không chấp nhận các trường trong request body: ${keys.join(', ')}.`,
      );
    }

    return undefined;
  }
}
