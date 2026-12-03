import { Query } from "@nestjs/common";
import { strictValidationPipe } from "./strict-validation.pipe.js";

export function StrictQuery(): ParameterDecorator {
  return Query(strictValidationPipe);
}
