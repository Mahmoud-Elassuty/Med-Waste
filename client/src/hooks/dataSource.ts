export type DataSource = 'local' | 'api';

export function getDataSource(configuredSource: string | undefined = import.meta.env.VITE_DATA_SOURCE): DataSource {
  return configuredSource === 'api' ? 'api' : 'local';
}
