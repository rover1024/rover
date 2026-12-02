const readEnv = (value: string | undefined, fallback = '') => {
  const normalized = value?.trim() || '';

  if (!normalized) {
    return fallback;
  }

  if (normalized.startsWith('YOUR_') || normalized.includes('example')) {
    return fallback;
  }

  return normalized;
};

export const externalServices = {
  github: {
    username: readEnv(import.meta.env.PUBLIC_GITHUB_USERNAME, 'rover1024'),
  },
};
