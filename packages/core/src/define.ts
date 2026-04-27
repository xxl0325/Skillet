import { SkillValidationError } from './errors.js';
import { type SkillIR, type SkillIRInput, SkillIRSchema } from './schema.js';

export function defineSkill(input: SkillIRInput): SkillIR {
  const result = SkillIRSchema.safeParse(input);
  if (!result.success) {
    throw SkillValidationError.fromZodError(result.error);
  }
  return result.data;
}

export function fromJSON(json: unknown): SkillIR {
  const result = SkillIRSchema.safeParse(json);
  if (!result.success) {
    throw SkillValidationError.fromZodError(result.error);
  }
  return result.data;
}
