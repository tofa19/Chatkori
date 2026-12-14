export function validateConfig(config: Record<string, unknown>) {
  for (const key of ['DATABASE_URL', 'JWT_SECRET']) {
    const value = config[key];
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`${key} must be configured`);
    }
  }
  return config;
}
