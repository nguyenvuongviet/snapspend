export type CalcOperator = "+" | "-" | "×" | "÷";

const OPERATORS = new Set<string>(["+", "-", "×", "÷"]);

export function isOperator(ch: string): ch is CalcOperator {
  return OPERATORS.has(ch);
}

/**
 * Safely evaluates an arithmetic expression containing +, -, ×, ÷ without eval().
 * Returns null if the expression divides by zero or is invalid.
 */
export function evaluateExpression(rawExpr: string): number | null {
  const cleaned = rawExpr.replace(/\s+/g, "");
  if (!cleaned) return 0;

  // Tokenize into numbers and operators; ignore a trailing dangling operator
  const tokens: (number | CalcOperator)[] = [];
  let numBuf = "";

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (isOperator(ch)) {
      if (numBuf.length > 0) {
        tokens.push(Number(numBuf));
        numBuf = "";
      }
      if (tokens.length > 0 && typeof tokens[tokens.length - 1] === "number") {
        tokens.push(ch);
      }
    } else if (ch >= "0" && ch <= "9") {
      numBuf += ch;
    }
  }

  if (numBuf.length > 0) {
    tokens.push(Number(numBuf));
  }

  if (tokens.length === 0) return 0;
  if (typeof tokens[tokens.length - 1] !== "number") {
    tokens.pop();
  }
  if (tokens.length === 0) return 0;

  // Pass 1: × and ÷ (left-to-right)
  const addSubTokens: (number | "+" | "-")[] = [];
  let current = tokens[0] as number;

  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i] as CalcOperator;
    const rhs = tokens[i + 1] as number;

    if (op === "×") {
      current = current * rhs;
    } else if (op === "÷") {
      if (rhs === 0) return null;
      current = current / rhs;
    } else {
      addSubTokens.push(current, op);
      current = rhs;
    }
  }
  addSubTokens.push(current);

  // Pass 2: + and - (left-to-right)
  let result = addSubTokens[0] as number;
  for (let i = 1; i < addSubTokens.length; i += 2) {
    const op = addSubTokens[i] as "+" | "-";
    const rhs = addSubTokens[i + 1] as number;
    result = op === "+" ? result + rhs : result - rhs;
  }

  if (!Number.isFinite(result)) return null;
  return Math.max(0, Math.round(result));
}

/**
 * Formats an expression string with dot thousand separators for display,
 * e.g. "45000+15000×2" -> "45.000 + 15.000 × 2".
 */
export function formatExpressionDisplay(rawExpr: string): string {
  if (!rawExpr) return "";
  return rawExpr
    .replace(/\d+/g, (digits) =>
      digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    )
    .replace(/([+\-×÷])/g, " $1 ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasOperator(rawExpr: string): boolean {
  return /[+\-×÷]/.test(rawExpr);
}
