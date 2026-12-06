/**
 * Cloud Logging が解釈できる構造化ログ（1 行 1 JSON）を標準出力に書く。
 * スレッドの本文やエージェントの入出力は、ここに書かない（保持期間を分けるため。design.md 8 章）。
 */
export type Severity = "DEBUG" | "INFO" | "WARNING" | "ERROR";
export type Fields = Record<string, unknown>;

const order: Record<Severity, number> = { DEBUG: 0, INFO: 1, WARNING: 2, ERROR: 3 };
const levelToSeverity = { debug: "DEBUG", info: "INFO", warn: "WARNING", error: "ERROR" } as const;

export interface Logger {
  debug(message: string, fields?: Fields): void;
  info(message: string, fields?: Fields): void;
  warn(message: string, fields?: Fields): void;
  error(message: string, fields?: Fields): void;
}

export function createLogger(level: keyof typeof levelToSeverity = "info"): Logger {
  const min = order[levelToSeverity[level]];
  const write = (severity: Severity, message: string, fields: Fields = {}) => {
    if (order[severity] < min) return;
    const entry: Fields = { severity, message, ...fields };
    if (fields.error instanceof Error) {
      entry.error = { name: fields.error.name, message: fields.error.message, stack: fields.error.stack };
    }
    process.stdout.write(`${JSON.stringify(entry)}\n`);
  };
  return {
    debug: (m, f) => write("DEBUG", m, f),
    info: (m, f) => write("INFO", m, f),
    warn: (m, f) => write("WARNING", m, f),
    error: (m, f) => write("ERROR", m, f),
  };
}

export const silentLogger: Logger = { debug() {}, info() {}, warn() {}, error() {} };
