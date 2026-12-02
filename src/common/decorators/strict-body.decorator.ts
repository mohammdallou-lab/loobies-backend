import { Body } from "@nestjs/common";
import { strictValidationPipe } from "./strict-validation.pipe.js";

export function StrictBody(): ParameterDecorator {
  return Body(strictValidationPipe);
}
