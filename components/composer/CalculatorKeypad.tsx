"use client";

import { isOperator, type CalcOperator } from "@/lib/calculator";

interface CalculatorKeypadProps {
  open: boolean;
  expression: string;
  onChangeExpression: (next: string) => void;
  onDone: () => void;
}

export function CalculatorKeypad({
  open,
  expression,
  onChangeExpression,
  onDone,
}: CalculatorKeypadProps) {
  if (!open) return null;

  function appendDigit(digit: string) {
    if (!expression || expression === "0") {
      onChangeExpression(digit);
      return;
    }
    const lastChar = expression[expression.length - 1];
    const secondLast = expression[expression.length - 2];
    if (lastChar === "0" && secondLast && isOperator(secondLast)) {
      onChangeExpression(expression.slice(0, -1) + digit);
      return;
    }
    onChangeExpression(expression + digit);
  }

  function appendDoubleZero() {
    if (!expression || expression === "0") return;
    const lastChar = expression[expression.length - 1];
    if (isOperator(lastChar)) return;
    onChangeExpression(expression + "00");
  }

  function appendOperator(op: CalcOperator) {
    if (!expression) return;
    const lastChar = expression[expression.length - 1];
    if (isOperator(lastChar)) {
      onChangeExpression(expression.slice(0, -1) + op);
      return;
    }
    onChangeExpression(expression + op);
  }

  function handleDelete() {
    if (!expression) return;
    onChangeExpression(expression.slice(0, -1));
  }

  function handleClear() {
    onChangeExpression("");
  }

  const numBtnClass =
    "touch-manipulation h-12 rounded-2xl bg-white/80 dark:bg-zinc-800/80 border border-slate-200/70 dark:border-white/10 hover:bg-slate-100/90 dark:hover:bg-zinc-700/80 active:scale-95 text-xl font-semibold text-slate-900 dark:text-white flex items-center justify-center transition-all cursor-pointer select-none";
  const opBtnClass =
    "touch-manipulation h-12 rounded-2xl bg-blue-500/10 dark:bg-blue-400/15 hover:bg-blue-500/20 dark:hover:bg-blue-400/25 active:scale-95 text-xl font-bold text-blue-600 dark:text-blue-400 flex items-center justify-center transition-all cursor-pointer select-none";

  return (
    <>
      {/* Tap-outside backdrop to close keypad */}
      <div
        aria-hidden="true"
        onClick={onDone}
        className="fixed inset-0 z-40 bg-black/20"
      />

      {/* Sliding 5x4 Calculator Keypad */}
      <div
        role="region"
        aria-label="Bàn phím máy tính"
        className="fixed inset-x-0 bottom-0 z-50 max-w-120 mx-auto rounded-t-[28px] bg-white/90 dark:bg-zinc-900/90 backdrop-blur-2xl border-t border-x border-slate-200/80 dark:border-white/10 shadow-2xl px-3 pt-3 pb-safe"
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto mb-2.5" />

        <div className="grid grid-cols-5 grid-rows-4 gap-2 pb-2">
          {/* Row 1: 7 | 8 | 9 | ÷ | AC */}
          <button
            type="button"
            onClick={() => appendDigit("7")}
            className={numBtnClass}
          >
            7
          </button>
          <button
            type="button"
            onClick={() => appendDigit("8")}
            className={numBtnClass}
          >
            8
          </button>
          <button
            type="button"
            onClick={() => appendDigit("9")}
            className={numBtnClass}
          >
            9
          </button>
          <button
            type="button"
            onClick={() => appendOperator("÷")}
            className={opBtnClass}
          >
            ÷
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="touch-manipulation h-12 rounded-2xl bg-slate-200/70 dark:bg-zinc-700/70 hover:bg-slate-300/70 dark:hover:bg-zinc-600/70 active:scale-95 text-sm font-bold text-slate-700 dark:text-zinc-200 flex items-center justify-center transition-all cursor-pointer select-none"
          >
            AC
          </button>

          {/* Row 2: 4 | 5 | 6 | × | Del */}
          <button
            type="button"
            onClick={() => appendDigit("4")}
            className={numBtnClass}
          >
            4
          </button>
          <button
            type="button"
            onClick={() => appendDigit("5")}
            className={numBtnClass}
          >
            5
          </button>
          <button
            type="button"
            onClick={() => appendDigit("6")}
            className={numBtnClass}
          >
            6
          </button>
          <button
            type="button"
            onClick={() => appendOperator("×")}
            className={opBtnClass}
          >
            ×
          </button>
          <button
            type="button"
            onClick={handleDelete}
            aria-label="Xóa 1 ký tự"
            className="touch-manipulation h-12 rounded-2xl bg-white/80 dark:bg-zinc-800/80 border border-slate-200/70 dark:border-white/10 hover:bg-rose-500/10 active:scale-95 text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center justify-center transition-all cursor-pointer select-none"
          >
            Del
          </button>

          {/* Row 3: 1 | 2 | 3 | - | OK (row-span-2) */}
          <button
            type="button"
            onClick={() => appendDigit("1")}
            className={numBtnClass}
          >
            1
          </button>
          <button
            type="button"
            onClick={() => appendDigit("2")}
            className={numBtnClass}
          >
            2
          </button>
          <button
            type="button"
            onClick={() => appendDigit("3")}
            className={numBtnClass}
          >
            3
          </button>
          <button
            type="button"
            onClick={() => appendOperator("-")}
            className={opBtnClass}
          >
            -
          </button>
          <button
            type="button"
            onClick={onDone}
            className="row-span-2 h-full touch-manipulation rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-lg font-bold text-white flex items-center justify-center shadow-md shadow-blue-500/25 transition-all cursor-pointer select-none"
          >
            OK
          </button>

          {/* Row 4: 0 | 00 (col-span-2) | + | (OK continues) */}
          <button
            type="button"
            onClick={() => appendDigit("0")}
            className={numBtnClass}
          >
            0
          </button>
          <button
            type="button"
            onClick={appendDoubleZero}
            className={`col-span-2 ${numBtnClass}`}
          >
            00
          </button>
          <button
            type="button"
            onClick={() => appendOperator("+")}
            className={opBtnClass}
          >
            +
          </button>
        </div>
      </div>
    </>
  );
}
