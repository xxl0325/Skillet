import type { ZodError, ZodIssue } from 'zod';

export interface SkillValidationIssue {
  path: string;
  message: string;
  code: string;
}

export class SkillValidationError extends Error {
  public readonly issues: SkillValidationIssue[];

  constructor(message: string, issues: SkillValidationIssue[]) {
    super(message);
    this.name = 'SkillValidationError';
    this.issues = issues;
  }

  static fromZodError(zodError: ZodError): SkillValidationError {
    const issues: SkillValidationIssue[] = zodError.issues.map(formatIssue);
    const summary = issues
      .map((issue) => `  • ${issue.path || '<root>'}: ${issue.message}`)
      .join('\n');
    return new SkillValidationError(`Invalid skill definition:\n${summary}`, issues);
  }
}

function formatIssue(issue: ZodIssue): SkillValidationIssue {
  return {
    path: issue.path.map(String).join('.'),
    message: issue.message,
    code: issue.code,
  };
}
