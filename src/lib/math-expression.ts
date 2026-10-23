/**
 * Safe arithmetic evaluator (no eval) used to verify AI-generated maths answers.
 * Supports numbers (incl. decimals and thousands separators), + - * / × ÷ x, parentheses and unary minus.
 * Returns null for anything it can't parse.
 */
export function evaluateArithmetic(expression: string): number | null {
  const src = expression
    .replace(/[×xX]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/(\d),(\d{3})/g, "$1$2")
    .replace(/\s+/g, "");
  if (!src || /[^0-9.+\-*/()]/.test(src)) return null;

  let pos = 0;
  const peek = () => src[pos];

  const parseNumber = (): number | null => {
    const match = src.slice(pos).match(/^\d+(?:\.\d+)?|^\.\d+/);
    if (!match) return null;
    pos += match[0].length;
    return parseFloat(match[0]);
  };

  const parseFactor = (): number | null => {
    if (peek() === "-") {
      pos++;
      const inner = parseFactor();
      return inner === null ? null : -inner;
    }
    if (peek() === "(") {
      pos++;
      const inner = parseExpr();
      if (inner === null || peek() !== ")") return null;
      pos++;
      return inner;
    }
    return parseNumber();
  };

  const parseTerm = (): number | null => {
    let value = parseFactor();
    while (value !== null && (peek() === "*" || peek() === "/")) {
      const op = src[pos++];
      const rhs = parseFactor();
      if (rhs === null) return null;
      if (op === "/" && rhs === 0) return null;
      value = op === "*" ? value * rhs : value / rhs;
    }
    return value;
  };

  function parseExpr(): number | null {
    let value = parseTerm();
    while (value !== null && (peek() === "+" || peek() === "-")) {
      const op = src[pos++];
      const rhs = parseTerm();
      if (rhs === null) return null;
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }

  const result = parseExpr();
  return result !== null && pos === src.length && Number.isFinite(result) ? result : null;
}
