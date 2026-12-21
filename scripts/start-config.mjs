const DEFAULT_FRONTEND_PORT = 3000;
const DEFAULT_API_PORT = 3001;

const parsePort = (value, fallback) => {
  if (typeof value !== 'string' || value.trim() === '') {
    return fallback;
  }

  const port = Number(value.trim());

  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : fallback;
};

export const resolveStartConfig = (env = process.env) => {
  const frontendPort = parsePort(env.PORT, DEFAULT_FRONTEND_PORT);
  const apiPort = parsePort(env.API_PORT, DEFAULT_API_PORT);

  if (frontendPort === apiPort) {
    throw new Error(
      `Порт фронтенда (PORT=${frontendPort}) совпадает с внутренним портом API (API_PORT=${apiPort}). Задайте разные значения.`,
    );
  }

  const configuredApiUrl = typeof env.NEXT_PUBLIC_API_URL === 'string' ? env.NEXT_PUBLIC_API_URL.trim() : '';

  return {
    frontendPort,
    apiPort,
    frontendEnv: {
      ...env,
      NEXT_PUBLIC_API_URL: configuredApiUrl === '' ? `http://localhost:${apiPort}` : configuredApiUrl,
    },
    backendEnv: {
      ...env,
      PORT: String(apiPort),
    },
  };
};
