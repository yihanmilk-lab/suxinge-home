import { Injectable } from '@nestjs/common';
import { buildSafetyResponse, classifySafety } from '../safetyRouter.js';

@Injectable()
export class SafetyService {
  classify(value: string) {
    return classifySafety(value);
  }

  response() {
    return buildSafetyResponse();
  }

  blocked(value: string) {
    return this.classify(value).shouldBlockGeneration;
  }
}
