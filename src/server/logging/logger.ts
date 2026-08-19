import pino, { type DestinationStream, type Logger, type LoggerOptions } from "pino";

const redactPaths = [
  "apiKey",
  "api_key",
  "authorization",
  "password",
  "databaseUrl",
  "DATABASE_URL",
  "DEEPSEEK_API_KEY",
  "DASHSCOPE_API_KEY",
  "headers.authorization",
  "headers.cookie",
  "req.headers.authorization",
  "req.headers.cookie",
  "config.apiKey",
  "config.password",
];

export function createLogger(options: LoggerOptions = {}, destination?: DestinationStream): Logger {
  const baseOptions: LoggerOptions = {
    level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
    base: {
      service: "citekit",
      environment: process.env.NODE_ENV ?? "development",
    },
    redact: {
      paths: redactPaths,
      censor: "[REDACTED]",
    },
    ...options,
  };

  if (process.env.NODE_ENV === "development" && process.env.LOG_PRETTY === "true") {
    return pino(
      baseOptions,
      pino.transport({
        target: "pino-pretty",
        options: { colorize: true, singleLine: true, translateTime: "SYS:standard" },
      }),
    );
  }

  return destination ? pino(baseOptions, destination) : pino(baseOptions);
}

export const logger = createLogger();
