import { validateConfig } from './config';

describe('configuration', () => {
  it('accepts the required settings', () => {
    const config = {
      DATABASE_URL: 'postgresql://localhost/test',
      JWT_SECRET: 'test-secret',
    };
    expect(validateConfig(config)).toBe(config);
  });

  it.each(['DATABASE_URL', 'JWT_SECRET'])(
    'rejects a missing or blank %s',
    (key) => {
      const config = {
        DATABASE_URL: 'postgresql://localhost/test',
        JWT_SECRET: 'test-secret',
      };
      expect(() => validateConfig({ ...config, [key]: ' ' })).toThrow(
        `${key} must be configured`,
      );
      expect(() => validateConfig({ ...config, [key]: undefined })).toThrow(
        `${key} must be configured`,
      );
    },
  );
});
