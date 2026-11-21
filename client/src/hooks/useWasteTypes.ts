import { useQuery } from '@tanstack/react-query';
import { wasteTypes } from '../content/wasteTypes';
import { getWasteTypes } from '../lib/api';
import { getDataSource } from './dataSource';

export function useWasteTypes() {
  const source = getDataSource();
  return useQuery({
    queryKey: ['public', 'waste-types', source],
    queryFn: () => source === 'api' ? getWasteTypes() : wasteTypes,
  });
}
