import path from 'node:path';
import { SkillValidationError } from '@skillet/core';
import { Node, Project, SyntaxKind } from 'ts-morph';

export interface ExtractOptions {
  entryPath: string;
  tsConfigPath?: string;
}

export function extractDefineSkillArg(opts: ExtractOptions | string): unknown {
  const { entryPath, tsConfigPath } =
    typeof opts === 'string' ? { entryPath: opts, tsConfigPath: undefined } : opts;

  const absEntry = path.resolve(entryPath);

  const project = tsConfigPath
    ? new Project({ tsConfigFilePath: tsConfigPath })
    : new Project({
        compilerOptions: {
          allowJs: false,
          strict: false,
          target: 99, // ESNext
          moduleResolution: 2, // Node
        },
      });

  const sourceFile = project.addSourceFileAtPath(absEntry);
  project.resolveSourceFileDependencies();

  const exportAssignments = sourceFile.getExportAssignments().filter((ea) => !ea.isExportEquals());
  const exportAssignment = exportAssignments[0];

  if (!exportAssignment) {
    throw locatedError(
      sourceFile,
      sourceFile.getStartLineNumber(),
      1,
      'missing `export default defineSkill({...})`',
    );
  }

  const expr = exportAssignment.getExpression();
  if (!Node.isCallExpression(expr)) {
    throw nodeError(expr, 'default export must be a call expression: defineSkill({...})');
  }

  const callee = expr.getExpression();
  if (!Node.isIdentifier(callee) || callee.getText() !== 'defineSkill') {
    throw nodeError(
      callee,
      `default export must call \`defineSkill\`, got \`${callee.getText()}\``,
    );
  }

  const [first, ...rest] = expr.getArguments();
  if (!first || !Node.isObjectLiteralExpression(first)) {
    throw nodeError(expr, 'defineSkill expects an object literal as its only argument');
  }
  if (rest.length > 0) {
    throw nodeError(expr, 'defineSkill accepts exactly one argument');
  }

  return evaluate(first, new Set());
}

function evaluate(node: Node, seen: Set<Node>): unknown {
  if (seen.has(node)) {
    throw nodeError(node, 'circular reference detected while evaluating');
  }

  if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) {
    return node.getLiteralValue();
  }
  if (Node.isNumericLiteral(node)) {
    return Number(node.getText());
  }
  if (node.getKind() === SyntaxKind.TrueKeyword) return true;
  if (node.getKind() === SyntaxKind.FalseKeyword) return false;
  if (node.getKind() === SyntaxKind.NullKeyword) return null;

  if (Node.isParenthesizedExpression(node)) {
    return evaluate(node.getExpression(), seen);
  }
  if (Node.isAsExpression(node)) {
    return evaluate(node.getExpression(), seen);
  }
  if (Node.isSatisfiesExpression(node)) {
    return evaluate(node.getExpression(), seen);
  }

  if (Node.isArrayLiteralExpression(node)) {
    return node.getElements().map((el) => evaluate(el, seen));
  }

  if (Node.isObjectLiteralExpression(node)) {
    const obj: Record<string, unknown> = {};
    for (const prop of node.getProperties()) {
      if (Node.isPropertyAssignment(prop)) {
        const key = propertyKey(prop.getNameNode());
        obj[key] = evaluate(prop.getInitializerOrThrow(), seen);
      } else {
        throw nodeError(
          prop,
          `unsupported object property kind: ${prop.getKindName()} (use plain "key: value")`,
        );
      }
    }
    return obj;
  }

  if (Node.isTemplateExpression(node)) {
    const parts: string[] = [node.getHead().getLiteralText()];
    for (const span of node.getTemplateSpans()) {
      const val = evaluate(span.getExpression(), seen);
      parts.push(String(val));
      parts.push(span.getLiteral().getLiteralText());
    }
    return parts.join('');
  }

  if (Node.isPrefixUnaryExpression(node)) {
    const op = node.getOperatorToken();
    const operand = evaluate(node.getOperand(), seen);
    if (op === SyntaxKind.MinusToken && typeof operand === 'number') return -operand;
    if (op === SyntaxKind.PlusToken && typeof operand === 'number') return operand;
    if (op === SyntaxKind.ExclamationToken) return !operand;
    throw nodeError(node, `unsupported unary operator: ${node.getText()}`);
  }

  if (Node.isIdentifier(node)) {
    return resolveIdentifier(node, seen);
  }

  throw nodeError(node, `cannot statically resolve ${node.getKindName()}: \`${node.getText()}\``);
}

function propertyKey(nameNode: Node): string {
  if (Node.isIdentifier(nameNode)) return nameNode.getText();
  if (Node.isStringLiteral(nameNode) || Node.isNoSubstitutionTemplateLiteral(nameNode)) {
    return nameNode.getLiteralValue();
  }
  if (Node.isNumericLiteral(nameNode)) return nameNode.getText();
  throw nodeError(nameNode, `unsupported property key kind: ${nameNode.getKindName()}`);
}

function resolveIdentifier(id: Node, seen: Set<Node>): unknown {
  if (!Node.isIdentifier(id)) {
    throw nodeError(id, 'expected identifier');
  }
  const name = id.getText();

  const defs = id.getDefinitionNodes();
  if (defs.length === 0) {
    throw nodeError(id, `cannot resolve identifier \`${name}\``);
  }

  for (const def of defs) {
    if (Node.isVariableDeclaration(def)) {
      const stmt = def.getVariableStatement();
      if (!stmt) {
        throw nodeError(def, `\`${name}\` has no variable statement`);
      }
      if (stmt.getDeclarationKind() !== 'const') {
        throw nodeError(
          def,
          `\`${name}\` must be declared with \`const\` (got \`${stmt.getDeclarationKind()}\`)`,
        );
      }
      const init = def.getInitializer();
      if (!init) {
        throw nodeError(def, `\`${name}\` has no initializer`);
      }
      const nextSeen = new Set(seen);
      nextSeen.add(id);
      return evaluate(init, nextSeen);
    }
  }

  throw nodeError(
    id,
    `cannot statically resolve \`${name}\` (definition kind: ${defs[0]?.getKindName()})`,
  );
}

function nodeError(node: Node, message: string): SkillValidationError {
  const sf = node.getSourceFile();
  const pos = sf.getLineAndColumnAtPos(node.getStart());
  return locatedError(sf, pos.line, pos.column, message);
}

function locatedError(
  sourceFile: ReturnType<Project['getSourceFileOrThrow']> | Node,
  line: number,
  column: number,
  message: string,
): SkillValidationError {
  const filePath =
    'getFilePath' in sourceFile
      ? sourceFile.getFilePath()
      : sourceFile.getSourceFile().getFilePath();
  const loc = `${filePath}:${line}:${column}`;
  return new SkillValidationError(`${message}\n  at ${loc}`, [
    { path: loc, message, code: 'static_eval' },
  ]);
}
