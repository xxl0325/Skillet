import { z } from 'zod';

export const StepKindSchema = z.enum(['shell', 'prompt', 'tool']);
export type StepKind = z.infer<typeof StepKindSchema>;

const identifierRegex = /^[a-z][a-z0-9-]*$/;
const semverRegex = /^\d+\.\d+\.\d+/;

export const StepSchema = z
  .object({
    id: z.string().regex(identifierRegex, {
      message: 'step.id must match /^[a-z][a-z0-9-]*$/',
    }),
    kind: StepKindSchema,
    description: z.string().min(1, { message: 'step.description is required' }),

    command: z.string().optional(),
    promptFile: z.string().optional(),
    toolName: z.string().optional(),

    inputs: z.record(z.string()).optional(),
    output: z.string().optional(),
  })
  .superRefine((step, ctx) => {
    if (step.kind === 'shell' && !step.command) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'shell step requires "command"',
        path: ['command'],
      });
    }
    if (step.kind === 'prompt' && !step.promptFile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'prompt step requires "promptFile"',
        path: ['promptFile'],
      });
    }
    if (step.kind === 'tool' && !step.toolName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'tool step requires "toolName"',
        path: ['toolName'],
      });
    }
  });

export const SkillIRSchema = z.object({
  schemaVersion: z.literal(0).default(0),
  name: z.string().regex(identifierRegex, {
    message: 'skill.name must match /^[a-z][a-z0-9-]*$/',
  }),
  version: z.string().regex(semverRegex, {
    message: 'skill.version must be semver (x.y.z)',
  }),
  description: z.string().min(10, {
    message: 'skill.description must be at least 10 characters',
  }),
  triggers: z.array(z.string().min(1)).min(1, {
    message: 'skill.triggers must have at least one entry',
  }),
  allowedTools: z.array(z.string()).default([]),
  steps: z.array(StepSchema).min(1, {
    message: 'skill.steps must have at least one step',
  }),
  files: z.array(z.string()).default([]),
});

export type Step = z.infer<typeof StepSchema>;
export type SkillIR = z.infer<typeof SkillIRSchema>;
export type SkillIRInput = z.input<typeof SkillIRSchema>;
