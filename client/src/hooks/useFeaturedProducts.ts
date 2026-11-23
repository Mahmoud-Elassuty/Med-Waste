import { useQuery } from '@tanstack/react-query';
import { getProducts } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';

export function useFeaturedProducts(limit = 3) {
  return useQuery({
    queryKey: queryKeys.public.products.featured(limit),
    queryFn: () => getProducts({ featured: true, limit }),
  });
}
