import { useQuery } from '@tanstack/react-query';
import { packages } from '../content/packages';
import { getPackages } from '../lib/api';
import { getDataSource } from './dataSource';

export function usePackages() {
  const source = getDataSource();
  return useQuery({
    queryKey: ['public', 'packages', source],
    queryFn: () => source === 'api' ? getPackages() : packages,
  });
}
