import { useQuery } from '@tanstack/react-query';
import { getPackages } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

export function usePackages() {
  return useQuery({
    queryKey: queryKeys.public.packages,
    queryFn: getPackages,
  });
}
