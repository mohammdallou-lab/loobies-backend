import { BadRequestException, Injectable, PipeTransform } from "@nestjs/common";

@Injectable()
export class ParseVariantsJsonPipe implements PipeTransform {
  transform(value: unknown) {
    if (!value || typeof value !== "object") {
      throw new BadRequestException("Invalid request body.");
    }

    const body = value as Record<string, unknown>;

    if (typeof body.variants !== "string") {
      throw new BadRequestException("variants must be a JSON string.");
    }

    let variants: unknown;

    try {
      variants = JSON.parse(body.variants);
    } catch {
      throw new BadRequestException("variants must contain valid JSON.");
    }

    if (!Array.isArray(variants)) {
      throw new BadRequestException("variants must be an array.");
    }

    return {
      ...body,
      variants,
    };
  }
}
